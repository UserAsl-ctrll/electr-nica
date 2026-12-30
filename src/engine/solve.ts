/**
 * Simulador de circuitos: análisis nodal modificado con Newton-Raphson.
 * Continua y transitorio (Gear de orden 2: no inventa oscilaciones al
 * conmutar y apenas amortigua las reales; el primer paso y los pasos partidos usan Euler implícito).
 */
import type { BeforeStep, Device, Solution, Transient, Wave } from './types'

export const VT = 0.025852 // kT/q a 27 °C, la misma temperatura que usa SPICE
const GMIN = 1e-12
const MAX_ITER = 120
/** Resistencia de salida de los operacionales. */
export const OA_ROUT = 10

export function waveAt(w: Wave, t: number): number {
  if (w.type === 'dc') return w.v
  if (w.type === 'sine') return w.dc + w.amp * Math.sin(2 * Math.PI * w.freq * t)
  const phase = (t * w.freq + (w.phase ?? 0) + 1e-9) % 1
  const edge = (w.edge ?? 0) * w.freq
  if (phase < w.duty) return phase > w.duty - edge ? w.lo + ((w.hi - w.lo) * (w.duty - phase)) / edge : w.hi
  return phase > 1 - edge ? w.hi - ((w.hi - w.lo) * (1 - phase)) / edge : w.lo
}

export function waveAvg(w: Wave): number {
  if (w.type === 'dc') return w.v
  if (w.type === 'sine') return w.dc
  return w.lo + (w.hi - w.lo) * w.duty
}

/**
 * Resuelve A·x = b (A por filas, se destruye). Devuelve falso si es singular.
 * En un circuito cada nodo toca a pocos vecinos: solo se opera con las columnas que no son cero.
 */
function luSolve(A: Float64Array, b: Float64Array, n: number): boolean {
  const cols = new Int32Array(n)
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r * n + c]) > Math.abs(A[p * n + c])) p = r
    const pivot = A[p * n + c]
    if (!(Math.abs(pivot) > 1e-18)) return false
    if (p !== c) {
      for (let j = c; j < n; j++) {
        const tmp = A[c * n + j]
        A[c * n + j] = A[p * n + j]
        A[p * n + j] = tmp
      }
      const tmp = b[c]
      b[c] = b[p]
      b[p] = tmp
    }
    let used = 0
    for (let j = c + 1; j < n; j++) if (A[c * n + j] !== 0) cols[used++] = j
    for (let r = c + 1; r < n; r++) {
      if (A[r * n + c] === 0) continue
      const f = A[r * n + c] / A[c * n + c]
      for (let k = 0; k < used; k++) A[r * n + cols[k]] -= f * A[c * n + cols[k]]
      b[r] -= f * b[c]
    }
  }
  for (let r = n - 1; r >= 0; r--) {
    let s = b[r]
    for (let j = r + 1; j < n; j++) s -= A[r * n + j] * b[j]
    b[r] = s / A[r * n + r]
  }
  return true
}

/** Frena los saltos de tensión en una unión PN para que la exponencial no se dispare. */
function limitJunction(v: number, old: number, vt: number, is: number): number {
  const crit = vt * Math.log(vt / (Math.SQRT2 * is))
  if (v <= crit || Math.abs(v - old) <= 2 * vt) return v
  if (old <= 0) return vt * Math.log(v / vt)
  const arg = 1 + (v - old) / vt
  return arg > 0 ? old + vt * Math.log(arg) : crit
}

function junction(v: number, is: number, vt: number): [i: number, g: number] {
  const e = Math.exp(Math.min(v / vt, 200))
  return [is * (e - 1), (is / vt) * e + GMIN]
}

/** Corriente de drenador y sus derivadas respecto a vgs y vds. */
function mosfet(vgs: number, vds: number, vth: number, kp: number, bv: number): [number, number, number] {
  if (vds < 0) {
    // Con la tensión invertida, drenador y surtidor intercambian el papel.
    const [i, gm, gds] = mosfet(vgs - vds, -vds, vth, kp, Infinity)
    return [-i, -gm, gm + gds]
  }
  const vov = vgs - vth
  let i = 0
  let gm = 0
  let gds = 1e-9
  if (vov > 0) {
    if (vds < vov) {
      i = kp * (vov * vds - (vds * vds) / 2)
      gm = kp * vds
      gds += kp * (vov - vds)
    } else {
      i = (kp / 2) * vov * vov
      gm = kp * vov
    }
  }
  if (vds > bv) {
    i += (vds - bv) / 0.1
    gds += 1 / 0.1
  }
  return [i + 1e-9 * vds, gm, gds]
}

/** El canal P es un canal N visto en un espejo: tensiones y corriente cambian de signo. */
const fet = (vgs: number, vds: number, d: Extract<Device, { k: 'M' }>): [number, number, number] => {
  if (!d.p) return mosfet(vgs, vds, d.vth, d.kp, d.bv)
  const [i, gm, gds] = mosfet(-vgs, -vds, d.vth, d.kp, d.bv)
  return [-i, gm, gds]
}

function ldoCurrent(vin: number, vout: number, vg: number, d: Extract<Device, { k: 'LDO' }>) {
  const reg = (d.vref - (vout - vg)) / d.rout
  const drop = (vin - vout - (d.vdrop ?? 0)) / d.rdrop
  if (Math.min(reg, drop) <= 0) return { i: 0, gin: 1e-9, gout: -1e-9, gg: 0 }
  if (reg < drop) return { i: reg, gin: 0, gout: -1 / d.rout, gg: 1 / d.rout }
  return { i: drop, gin: 1 / d.rdrop, gout: -1 / d.rdrop, gg: 0 }
}

/** Fracción de corriente que toma una carga según su tensión: nada a 0 V, toda desde 0,5 V. */
const sinkFactor = (v: number) => Math.min(1, v / 0.5)

/** Tensión a partir de la cual el rozamiento seco ya frena con toda su fuerza. */
export const DRY = 0.03
const dryFactor = (v: number) => Math.min(1, Math.max(-1, v / DRY))

/** Margen de tensión en el que un interruptor pasa de abierto a cerrado. */
export const SWITCH_WIDTH = 0.05
function switchG(vc: number, d: Extract<Device, { k: 'S' }>): [g: number, slope: number] {
  const s = 1 / (1 + Math.exp(-Math.min(200, Math.max(-200, (vc - d.vt) / SWITCH_WIDTH))))
  return [1e-9 + s / d.ron, (s * (1 - s)) / SWITCH_WIDTH / d.ron]
}

const hasBranch = (d: Device) => d.k === 'V' || d.k === 'L' || d.k === 'OA'

/** Lo común a todas las simulaciones: plantea las ecuaciones de un circuito y las resuelve en un instante. */
function machine(devices: Device[], nodes: number) {
  // Incógnitas: tensiones de los nodos 1..nodes-1 y corrientes de las ramas V, L y OA.
  const nv = nodes - 1
  const branch = new Int32Array(devices.length).fill(-1)
  let size = nv
  devices.forEach((d, j) => {
    if (hasBranch(d)) branch[j] = size++
  })

  const A = new Float64Array(size * size)
  const b = new Float64Array(size)
  const junctions = new Float64Array(devices.length * 2)
  /** Cierto si en la última pasada hubo que frenar alguna unión: aún no se puede dar por resuelto. */
  let limited = false
  const limit = (v: number, slot: number, vt: number, is: number) => {
    const r = limitJunction(v, junctions[slot], vt, is)
    if (Math.abs(r - v) > 1e-6) limited = true
    junctions[slot] = r
    return r
  }
  const at = (x: Float64Array, n: number) => (n === 0 ? 0 : x[n - 1])

  const add = (r: number, c: number, g: number) => {
    if (r > 0 && c > 0) A[(r - 1) * size + (c - 1)] += g
  }
  const conductance = (p: number, m: number, g: number) => {
    add(p, p, g)
    add(m, m, g)
    add(p, m, -g)
    add(m, p, -g)
  }
  /** Corriente i que sale de p y entra en m. */
  const current = (p: number, m: number, i: number) => {
    if (p > 0) b[p - 1] -= i
    if (m > 0) b[m - 1] += i
  }
  const branchRow = (br: number, p: number, m: number) => {
    if (p > 0) {
      A[(p - 1) * size + br] += 1
      A[br * size + (p - 1)] += 1
    }
    if (m > 0) {
      A[(m - 1) * size + br] -= 1
      A[br * size + (m - 1)] -= 1
    }
  }

  /** `prev` y `prev2` son las dos muestras anteriores; sin `prev` se busca el reposo. */
  type Mode = { t: number; dt: number; prev: Float64Array | null; prev2?: Float64Array; init?: Transient['init']; gain: number }

  function stamp(x: Float64Array, m: Mode) {
    A.fill(0)
    b.fill(0)
    for (let n = 0; n < nv; n++) A[n * size + n] += GMIN
    // Derivada: dy/dt = (k0·y − historia(y)) / dt
    const k0 = m.prev2 ? 1.5 : 1
    const past = (read: (f: Float64Array) => number) => (m.prev2 ? 2 * read(m.prev!) - 0.5 * read(m.prev2) : read(m.prev!))
    const value = (w: Wave) => (m.prev === null && m.init === 'avg' ? waveAvg(w) : waveAt(w, m.t))

    devices.forEach((d, j) => {
      const br = branch[j]
      switch (d.k) {
        case 'R':
          conductance(d.n[0], d.n[1], 1 / d.r)
          break
        case 'C': {
          if (!m.prev) break // en reposo, un condensador es un circuito abierto
          const g = d.c / m.dt
          conductance(d.n[0], d.n[1], k0 * g)
          current(d.n[0], d.n[1], -g * past((f) => at(f, d.n[0]) - at(f, d.n[1])))
          break
        }
        case 'L': {
          branchRow(br, d.n[0], d.n[1])
          const r = m.prev ? d.l / m.dt : 1e-6 // en reposo, una bobina es un cable
          A[br * size + br] -= m.prev ? k0 * r : r
          if (m.prev) b[br] -= r * past((f) => f[br])
          break
        }
        case 'V':
          branchRow(br, d.n[0], d.n[1])
          b[br] += value(d.wave)
          break
        case 'I':
          current(d.n[0], d.n[1], value(d.wave))
          break
        case 'SINK': {
          const i = value(d.wave)
          const v = at(x, d.n[0]) - at(x, d.n[1])
          if (v < 0.5) conductance(d.n[0], d.n[1], i / 0.5)
          else current(d.n[0], d.n[1], i)
          break
        }
        case 'F': {
          const v = at(x, d.n[0]) - at(x, d.n[1])
          if (Math.abs(v) < DRY) conductance(d.n[0], d.n[1], d.i / DRY)
          else current(d.n[0], d.n[1], d.i * dryFactor(v))
          break
        }
        case 'S': {
          const [P, N, H, L] = d.n
          const v = at(x, P) - at(x, N)
          const vc = at(x, H) - at(x, L)
          const [g, slope] = switchG(vc, d)
          conductance(P, N, g)
          add(P, H, v * slope)
          add(P, L, -v * slope)
          add(N, H, -v * slope)
          add(N, L, v * slope)
          current(P, N, -v * slope * vc)
          break
        }
        case 'D': {
          const vt = d.nf * VT
          const v = limit(at(x, d.n[0]) - at(x, d.n[1]), 2 * j, vt, d.is)
          const [i, g] = junction(v, d.is, vt)
          conductance(d.n[0], d.n[1], g)
          current(d.n[0], d.n[1], i - g * v)
          break
        }
        case 'M': {
          const [D, G, S] = d.n
          const vgs = at(x, G) - at(x, S)
          const vds = at(x, D) - at(x, S)
          const [i, gm, gds] = fet(vgs, vds, d)
          add(D, D, gds)
          add(D, G, gm)
          add(D, S, -gds - gm)
          add(S, D, -gds)
          add(S, G, -gm)
          add(S, S, gds + gm)
          current(D, S, i - gm * vgs - gds * vds)
          break
        }
        case 'Q': {
          const [C, B, E] = d.n
          const s = d.p ? -1 : 1 // un PNP es un NPN visto en un espejo
          const vbe = limit(s * (at(x, B) - at(x, E)), 2 * j, VT, d.is)
          const vbc = limit(s * (at(x, B) - at(x, C)), 2 * j + 1, VT, d.is)
          const [icc, gf] = junction(vbe, d.is, VT)
          const [iec, gr] = junction(vbc, d.is, VT)
          const ic = icc - iec * (1 + 1 / d.br)
          const ib = icc / d.bf + iec / d.br
          const dc = [gf, -gr * (1 + 1 / d.br)]
          const db = [gf / d.bf, gr / d.br]
          const rows: [number, number, number, number][] = [
            [C, dc[0], dc[1], ic],
            [B, db[0], db[1], ib],
            [E, -dc[0] - db[0], -dc[1] - db[1], -ic - ib],
          ]
          for (const [n, gbe, gbc, i] of rows) {
            add(n, B, gbe + gbc)
            add(n, E, -gbe)
            add(n, C, -gbc)
            if (n > 0) b[n - 1] -= s * (i - gbe * vbe - gbc * vbc)
          }
          break
        }
        case 'OA': {
          // Salida = vdd/2 + vdd/2 · tanh(ganancia · vd / (vdd/2))
          const [P, N, O] = d.n
          if (O > 0) {
            A[(O - 1) * size + br] += 1
            A[br * size + (O - 1)] += 1
          }
          A[br * size + br] -= OA_ROUT
          const half = d.vdd / 2
          const vd = at(x, P) - at(x, N)
          const th = Math.tanh((m.gain * d.gain * vd) / half)
          const g = m.gain * d.gain * (1 - th * th)
          if (P > 0) A[br * size + (P - 1)] -= g
          if (N > 0) A[br * size + (N - 1)] += g
          b[br] += half + half * th - g * vd
          break
        }
        case 'LDO': {
          const [I, O, G] = d.n
          const c = ldoCurrent(at(x, I), at(x, O), at(x, G), d)
          const gs: [number, number][] = [
            [I, c.gin],
            [O, c.gout],
            [G, c.gg],
          ]
          let lin = c.i
          for (const [n, g] of gs) {
            add(I, n, g)
            add(O, n, -g)
            lin -= g * at(x, n)
          }
          current(I, O, lin)
          break
        }
      }
    })
  }

  function newton(x: Float64Array, m: Mode): boolean {
    for (let it = 0; it < MAX_ITER; it++) {
      limited = false
      stamp(x, m)
      if (!luSolve(A, b, size)) return false
      let done = !limited
      const damp = it > 40 ? 0.3 : 1
      for (let j = 0; j < size; j++) {
        const dx = b[j] - x[j]
        if (!Number.isFinite(dx)) return false
        const abs = j < nv ? 1e-6 : 1e-9
        if (Math.abs(dx) > abs + 1e-4 * Math.abs(b[j])) done = false
        x[j] += damp * dx
      }
      if (done && it > 0) return true
    }
    return false
  }

  /** Punto de reposo. Si no converge a la primera, sube la ganancia de los operacionales poco a poco. */
  function rest(t: number, init: Transient['init']): { x: Float64Array; ok: boolean } {
    const x = new Float64Array(size)
    if (newton(x, { t, dt: 0, prev: null, init, gain: 1 })) return { x, ok: true }
    x.fill(0)
    junctions.fill(0)
    let ok = false
    for (let g = 1e-5; g <= 1.01; g *= Math.sqrt(10)) ok = newton(x, { t, dt: 0, prev: null, init, gain: Math.min(g, 1) })
    return { x, ok }
  }

  /** Avanza un paso; si no converge lo parte por la mitad. */
  const advance = (from: Float64Array, t0: number, h: number, depth: number, prev2?: Float64Array): Float64Array | null => {
    const next = from.slice()
    if (newton(next, { t: t0 + h, dt: h, prev: from, prev2, gain: 1 })) return next
    if (depth === 0) return null
    const mid = advance(from, t0, h / 2, depth - 1)
    return mid && advance(mid, t0 + h / 2, h / 2, depth - 1)
  }

  /** Corriente del dispositivo j. `cap`: la de un condensador, que depende de las muestras anteriores. */
  function currentOf(j: number, x: Float64Array, t: number, cap: (vd: (f: Float64Array) => number, c: number) => number): number {
    const d = devices[j]
    const vd = at(x, d.n[0]) - at(x, d.n[1])
    switch (d.k) {
      case 'R':
        return vd / d.r
      case 'C':
        return cap((f) => at(f, d.n[0]) - at(f, d.n[1]), d.c)
      case 'V':
      case 'L':
        return x[branch[j]]
      case 'OA':
        return -x[branch[j]] // corriente que entrega la salida
      case 'I':
        return waveAt(d.wave, t)
      case 'SINK':
        return waveAt(d.wave, t) * sinkFactor(vd)
      case 'F':
        return d.i * dryFactor(vd)
      case 'S':
        return vd * switchG(at(x, d.n[2]) - at(x, d.n[3]), d)[0]
      case 'D':
        return junction(vd, d.is, d.nf * VT)[0]
      case 'M':
        return fet(at(x, d.n[1]) - at(x, d.n[2]), at(x, d.n[0]) - at(x, d.n[2]), d)[0]
      case 'Q': {
        const [C, B, E] = d.n
        const s = d.p ? -1 : 1
        const icc = junction(s * (at(x, B) - at(x, E)), d.is, VT)[0]
        const iec = junction(s * (at(x, B) - at(x, C)), d.is, VT)[0]
        return s * (icc - iec * (1 + 1 / d.br))
      }
      case 'LDO':
        return ldoCurrent(at(x, d.n[0]), at(x, d.n[1]), at(x, d.n[2]), d).i
    }
  }

  return { size, at, rest, advance, currentOf }
}

export function solve(devices: Device[], nodes: number, tran?: Transient, before?: BeforeStep): Solution {
  const { size, at, rest, advance, currentOf } = machine(devices, nodes)
  const frames: Float64Array[] = []
  let ok = true
  const t = new Float64Array(tran ? tran.steps + 1 : 1)

  const v = (n: number, k: number) => at(frames[k], n)
  const i = (j: number, k: number) =>
    currentOf(j, frames[k], t[k], (vd, c) => {
      if (k === 0) return 0
      const dv = k > 1 ? 1.5 * vd(frames[k]) - 2 * vd(frames[k - 1]) + 0.5 * vd(frames[k - 2]) : vd(frames[k]) - vd(frames[k - 1])
      return (c * dv) / (t[k] - t[k - 1])
    })

  if (!tran) {
    const r = rest(0, 'op')
    frames.push(r.x)
    ok = r.ok
  } else {
    const dt = tran.stop / tran.steps
    let x: Float64Array
    if (tran.init === 'zero') x = new Float64Array(size)
    else {
      const r = rest(0, tran.init)
      x = r.x
      ok = r.ok
    }
    frames.push(x)

    for (let k = 1; k <= tran.steps; k++) {
      t[k] = k * dt
      before?.(k, v, i)
      const next = advance(x, (k - 1) * dt, dt, 8, k > 1 ? frames[k - 2] : undefined)
      if (!next) {
        ok = false
        frames.push(x)
      } else {
        frames.push(next)
        x = next
      }
    }
  }

  return { t, v, i, ok }
}

/** Un circuito encendido, sin final previsto: se avanza a pasos y entre uno y otro se pueden mover sus valores. */
export interface Live {
  /** Avanza `h` segundos. Falso si no hay solución. */
  step: (h: number) => boolean
  v: (node: number) => number
  /** Corriente que entra por el primer terminal del dispositivo. */
  i: (device: number) => number
  /** Todas las incógnitas, para guardar un instante y volver a él. */
  state: () => Float64Array
  restore: (x: Float64Array) => void
}

export function live(devices: Device[], nodes: number): Live {
  const { size, at, advance, currentOf } = machine(devices, nodes)
  let x = new Float64Array(size)
  let last = x
  let dt = 1
  return {
    step(h) {
      const next = advance(x, 0, h, 8)
      if (!next) return false
      last = x
      dt = h
      x = next as Float64Array<ArrayBuffer>
      return true
    },
    v: (n) => at(x, n),
    i: (j) => currentOf(j, x, 0, (vd, c) => (c * (vd(x) - vd(last))) / dt),
    state: () => x,
    restore(y) {
      last = x = y as Float64Array<ArrayBuffer>
    },
  }
}
