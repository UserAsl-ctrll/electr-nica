/** El robot contra cuentas hechas a mano y contra datos del fabricante que no se usaron para ajustarlo. */
import { expect, it } from 'vitest'
import { runScenario } from '../src/circuit/run'
import type { Circuit, Timing } from '../src/circuit/types'
import { BOT, MOTOR, rest, step, type State } from '../src/robot/bot'
import { black, COURSES, legs, along, locate } from '../src/robot/course'
import { PROGRAMS } from '../src/robot/brain'
import { PRACTICES, solved } from '../src/practices'

const near = (a: number, b: number, rel: number) => expect(Math.abs(a / b - 1), `${a} y debía ser ${b}`).toBeLessThan(rel)
const I0 = MOTOR.tc / MOTOR.kt

/** Un motor solo, conectado a una fuente, calculado por el simulador de circuitos. */
const bench = (volts: number): Circuit => ({
  parts: [
    { id: 'V1', kind: 'RAIL', x: 0, y: 0, value: volts, p: { rout: 1e-6 } }, { id: 'M1', kind: 'MOTOR', x: 5, y: 5, model: 'N20' },
    { id: 'G1', kind: 'GND', x: 9, y: 9 },
  ],
  wires: [['V1.o', 'M1.a'], ['M1.b', 'G1.g']],
})
const spin = (volts: number, timing?: Timing) => runScenario(bench(volts), { name: '' }, timing)

/** Robot sobre la pista con tensión fija en cada rueda. */
function run(uL: number, uR: number, secs: number, h = 0.0005, bot = BOT, slope = 0) {
  let s: State = rest()
  const amps = (u: number, w: number) => (u - MOTOR.kv * w) / MOTOR.r
  for (let k = 0; k < Math.round(secs / h); k++) s = step(s, amps(uL, s.wl), amps(uR, s.wr), h, bot, slope)
  return s
}

it('el motor parado consume lo que dice la ley de Ohm', () => {
  const r = spin(6, { stop: 0.004, steps: 4000, from: 0, init: 'zero' })
  const peak = Math.max(...[...r.t].map((_, k) => r.signal({ i: 'M1' }, k)))
  near(peak, 1.6, 0.06) // el pico se queda algo corto porque el eje ya ha empezado a girar
})

it('en vacío llega a las 310 rpm del catálogo', () => {
  const i = spin(6).signal({ i: 'M1' }, 0)
  near(i, 0.1, 0.005)
  near((((6 - i * MOTOR.r) / MOTOR.kv) * 60) / (2 * Math.PI), 310, 0.005)
})

it('acierta el rendimiento y la potencia que publica el fabricante', () => {
  let best = { eff: 0, rpm: 0 }
  let power = 0
  for (let i = I0; i < 1.6; i += 0.001) {
    const w = (6 - i * MOTOR.r) / MOTOR.kv
    const out = (MOTOR.kt * i - MOTOR.tc) * w
    power = Math.max(power, out)
    if (out / (6 * i) > best.eff) best = { eff: out / (6 * i), rpm: (w * 60) / (2 * Math.PI) }
  }
  expect(Math.abs(best.eff - 0.37)).toBeLessThan(0.02)
  near(best.rpm, 250, 0.05)
  near(power, 1.3, 0.06)
})

it('tarda en arrancar lo que dice su constante de tiempo', () => {
  const r = spin(6, { stop: 0.1, steps: 20000, from: 0, init: 'zero' })
  const tau = ((MOTOR.j + 0.15 * 0.016 ** 2) * MOTOR.r) / (MOTOR.kt * MOTOR.kv)
  const speed = (k: number) => 6 - MOTOR.r * r.signal({ i: 'M1' }, k)
  const end = 6 - MOTOR.r * I0
  const k = [...r.t].findIndex((_, n) => n > 200 && speed(n) >= end * (1 - Math.exp(-1)))
  near(r.t[k], tau, 0.03)
})

it('en recta alcanza su velocidad y no se tuerce', () => {
  const s = run(6, 6, 1)
  near(s.v, (BOT.r * (6 - MOTOR.r * (I0 + (BOT.muC * BOT.m * 9.81 * (1 - BOT.load) * BOT.r) / 2 / MOTOR.kt))) / MOTOR.kv, 0.005)
  expect(Math.abs(s.y)).toBeLessThan(1e-9)
})

it('con una rueda más rápida describe el círculo que toca', () => {
  const free = { ...BOT, muC: 0 }
  let s = run(3, 4, 0.5, 0.0005, free)
  const radius = s.v / s.w
  near(radius, ((BOT.track / 2) * (s.wr + s.wl)) / (s.wr - s.wl), 0.001)
})

it('por debajo de la tensión de arranque no se mueve ni una micra', () => {
  const u = MOTOR.r * (I0 + (BOT.muC * BOT.m * 9.81 * (1 - BOT.load) * BOT.r) / 2 / MOTOR.kt)
  expect(Math.abs(run(u * 0.97, u * 0.97, 1).x)).toBeLessThan(1e-7)
  expect(run(u * 1.03, u * 1.03, 1).x).toBeGreaterThan(0.001)
})

it('cuesta abajo y sin corriente, la reductora lo sujeta', () => {
  expect(Math.abs(run(0, 0, 0.5, 0.0005, BOT, 0.1).x)).toBeLessThan(1e-3)
})

it('las ruedas patinan en vez de acelerar más que su agarre', () => {
  const s = run(6, 6, 0.02)
  expect(s.v / 0.02).toBeLessThan(BOT.mu * 9.81 * BOT.load * 1.01)
  expect(s.wl * BOT.r).toBeGreaterThan(s.v * 1.2)
})

it('con la mitad de paso llega al mismo sitio', () => {
  const a = run(4, 4.4, 5)
  const b = run(4, 4.4, 5, 0.00025)
  expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(0.002)
})

it('la pista sabe dónde está cada punto', () => {
  const ls = legs(COURSES.curvas)
  for (const l of ls)
    for (const f of [0.05, 0.5, 0.95]) {
      const [x, y] = along(l, f * l.len)
      const a = l.th + l.k * f * l.len
      const at = locate(ls, x - 0.01 * Math.sin(a), y + 0.01 * Math.cos(a))
      expect(at.s).toBeCloseTo(l.s + f * l.len, 6)
      expect(at.off).toBeCloseTo(0.01, 6)
    }
  expect([black(0), black(0.0095), black(0.02)]).toSatisfy(([a, b, c]: number[]) => a === 1 && Math.abs(b - 0.5) < 1e-9 && c === 0)
})

it('la misma práctica da siempre la misma carrera', () => {
  const p = PRACTICES.find((q) => q.practice.id === 'curvas')!.practice
  const go = () => runScenario(solved(p), p.bench.scenarios[0], p.bench.timing, p.bench.ride).trip!
  expect(go().y).toEqual(go().y)
})

it('el programa de Arduino lleva las ganancias del alumno', () => {
  const code = PROGRAMS.linea.sketch({ kp: 310, kd: 12.5, base: 4 })
  expect(code).toContain('KP = 310.0')
  expect(code).toContain('KD = 12.5')
  expect(code).toContain('BASE = 4.0')
})
