/**
 * La mesa encendida: una placa, sus cables y sus piezas, con el programa y el circuito en el mismo reloj.
 * El programa corre hasta que toca una patilla; entonces el circuito avanza hasta ese instante y responde.
 */
import { fmt } from '../circuit/format'
import { live, type Device, type Live } from '../engine'
import { compile, ProgramError, type Code, type Value } from './compile'
import { KIT, type Moment, type PartSpec, type Running } from './kit'
import { pinId, PWM, UNO_WORDS } from './uno'
import { text, Vm } from './vm'

export type Term = string // «D1.a», «uno.D13»
export interface Build {
  parts: PartSpec[]
  wires: [Term, Term][]
}
export interface Fault {
  part: string
  text: string
}

const OPEN = 1e9
/** Lo que cuesta cada orden en la placa real, en segundos. */
const COST: Record<string, number> = { analogRead: 112e-6, analogWrite: 8e-6, digitalRead: 4e-6, digitalWrite: 5e-6 }
/** Paso más largo entre cálculos: con motores o condensadores hay que ir más fino. */
const STEP = { fast: 0.02, slow: 0.0005 }
/** Justo después de un flanco pasan cosas en microsegundos (el pico de un motor, por ejemplo): se empieza fino y se va abriendo. */
const EDGE = 2e-6
const WIRE = 0.03

interface Pin {
  mode: 0 | 1 | 2
  out: 0 | 1
  /** Onda que genera el chip por su cuenta: regulación, tono o servo. */
  wave?: { period: number; high: number; from: number; until: number }
  node: number
  up: Device & { k: 'R' }
  down: Device & { k: 'R' }
  jUp: number
  jDown: number
  clampHi: number
  clampLo: number
  hot: number
  heat: number
  read: 0 | 1
  dead?: boolean
}

export class Table {
  t = 0
  readonly faults: Fault[] = []
  /** Lo que ha escrito el programa, línea a línea. La última está a medias. */
  readonly serial: string[] = ['']
  error: ProgramError | null = null
  resets = 0
  /** Corriente de cada cable, promediada. */
  readonly amps: number[]
  /** El LED «L» de la placa. */
  builtin = 0
  readonly look: Record<string, Record<string, number>> = {}

  private readonly devices: Device[] = []
  private readonly nodes = new Map<Term, number>()
  private count = 1
  private readonly live: Live
  private readonly run: { spec: PartSpec; r: Running; dead: boolean; v: Moment['v'] }[] = []
  private readonly knobs: Record<string, number> = {}
  private readonly pins = new Map<number, Pin>()
  private readonly loose = new Map<number, Pick<Pin, 'mode' | 'out' | 'wave'>>()
  private readonly slow: boolean
  private readonly wireAt: number[]
  private readonly v5: number
  private readonly fuse: Device & { k: 'R' }
  private readonly fuseAt: number
  private reg = -1
  private fuseHeat = 0
  private regHeat = 0
  private vm: Vm | null = null
  private readonly code: Code | null = null
  private waiting: { pin: number; level: number; phase: 0 | 1 | 2; from: number; end: number } | null = null
  private readonly cache = new Map<string, Float64Array>()
  private readonly servos = new Map<Value, number>()
  private low = 0
  /** Paso máximo ahora mismo. */
  private stride = EDGE
  private booted = false

  constructor(readonly build: Build, program: string | null) {
    const node = (t: Term) => {
      if (/^uno\.GND/.test(t)) return 0
      if (!this.nodes.has(t)) this.nodes.set(t, this.count++)
      return this.nodes.get(t)!
    }
    const emit = (d: Device) => this.devices.push(d) - 1
    const inner = () => this.count++

    // Alimentación: el USB, su fusible y lo que gasta la propia placa.
    this.v5 = node('uno.5V')
    const usb = inner()
    emit({ k: 'V', n: [usb, 0], wave: { type: 'dc', v: 5 } })
    this.fuse = { k: 'R', n: [usb, this.v5], r: 0.35 }
    this.fuseAt = emit(this.fuse)
    emit({ k: 'SINK', n: [this.v5, 0], wave: { type: 'dc', v: 0.045 } })
    const used = new Set(build.wires.flat())
    if (used.has('uno.3V3')) this.reg = emit({ k: 'LDO', n: [this.v5, node('uno.3V3'), 0], vref: 3.3, rout: 0.4, rdrop: 0.5 })
    if (used.has('uno.VIN')) emit({ k: 'LDO', n: [node('uno.VIN'), this.v5, 0], vref: 5.05, rout: 0.3, rdrop: 0.5, vdrop: 1.1 })

    for (const spec of build.parts) {
      const r = KIT[spec.kind].build({ net: (p) => node(`${spec.id}.${p}`), emit, inner, spec })
      this.run.push({ spec, r, dead: false, v: (p) => this.live.v(node(`${spec.id}.${p}`)) })
      this.look[spec.id] = r.look
      const k = KIT[spec.kind].knob
      if (k) { this.knobs[spec.id] = k.start; r.turn?.(k.start) }
    }
    for (let n = 0; n < 20; n++) {
      const id = `uno.${pinId(n)}`
      if (!used.has(id)) { this.loose.set(n, { mode: 0, out: 0 }); continue }
      const at = node(id)
      const up: Pin['up'] = { k: 'R', n: [this.v5, at], r: OPEN }
      const down: Pin['down'] = { k: 'R', n: [at, 0], r: OPEN }
      const [jUp, jDown] = [emit(up), emit(down)]
      // Los diodos con los que el chip se protege si le entra más de 5 V o menos de 0.
      const clampHi = emit({ k: 'D', n: [at, this.v5], is: 1e-13, nf: 1.1 })
      const clampLo = emit({ k: 'D', n: [0, at], is: 1e-13, nf: 1.1 })
      this.pins.set(n, { mode: 0, out: 0, node: at, up, down, jUp, jDown, clampHi, clampLo, hot: 0, heat: 0, read: 0 })
    }
    this.wireAt = build.wires.map(([a, b]) => emit({ k: 'R', n: [node(a), node(b)], r: WIRE }))
    this.amps = build.wires.map(() => 0)
    this.slow = build.parts.some((p) => KIT[p.kind].slow)
    this.live = live(this.devices, this.count)

    if (program !== null) {
      try {
        this.code = compile(program, UNO_WORDS)
        this.vm = new Vm(this.code)
      } catch (e) {
        if (!(e instanceof ProgramError)) throw e
        this.error = e
      }
    }
    this.go(1e-6)
    this.booted = true
  }

  /** Tensión de un terminal respecto a la masa de la placa. */
  volts(t: Term): number {
    if (/^uno\.GND/.test(t)) return 0
    const n = this.nodes.get(t)
    return n === undefined ? 0 : this.live.v(n)
  }
  /** Corriente que da la placa por su línea de 5 V, en amperios. */
  get usb() { return this.live.i(this.fuseAt) }
  get blown() { return this.fuse.r > 1 }
  /** Línea del programa que se está ejecutando. */
  get line() { return this.vm?.line ?? 0 }
  knob(id: string) { return this.knobs[id] }
  turn(id: string, k: number) {
    this.knobs[id] = k
    const p = this.run.find((r) => r.spec.id === id)
    if (p && !p.dead) p.r.turn?.(k)
    this.stride = EDGE
  }
  isDead(id: string) { return id === 'uno' ? [...this.pins.values()].some((p) => p.dead) : !!this.run.find((r) => r.spec.id === id)?.dead }

  private pin(n: number, line: number) {
    const p = this.pins.get(n) ?? this.loose.get(n)
    if (!p) throw new ProgramError(`El Arduino Uno no tiene patilla ${n}: van de la 0 a la 13 y de A0 a A5.`, line)
    return p
  }

  /** Nivel que saca cada patilla durante el paso que empieza ahora. */
  private drive() {
    for (const p of this.pins.values()) {
      let level = p.out
      if (p.wave) {
        if (this.t >= p.wave.until - 1e-9) { p.wave = undefined; p.out = level = 0 }
        else level = (((this.t - p.wave.from) / p.wave.period + 1e-7) % 1) * p.wave.period < p.wave.high - 1e-9 ? 1 : 0
      }
      const on = p.mode === 1 && !p.dead
      p.up.r = on && level ? 25 : (p.mode === 2 || (p.mode === 0 && p.out)) && !p.dead ? 35e3 : OPEN
      p.down.r = on && !level ? 25 : OPEN
    }
    const l = this.pins.get(13) ?? this.loose.get(13)!
    this.builtin = l.mode === 1 && l.out ? 1 : 0
  }

  private nextEdge(): number {
    let next = Infinity
    for (const { wave: w } of this.pins.values()) {
      if (!w) continue
      const k = Math.floor((this.t - w.from) / w.period + 1e-7)
      const start = w.from + k * w.period
      next = Math.min(next, this.t < start + w.high - 1e-9 ? start + w.high : start + w.period, w.until)
    }
    for (const r of this.run) if (r.r.next && !r.dead) next = Math.min(next, r.r.next())
    return next
  }

  /** Avanza el circuito hasta `target`, parando en cada flanco. */
  private go(target: number) {
    while (this.t < target - 1e-10) {
      this.drive()
      const edge = this.nextEdge()
      const h = Math.max(1e-7, Math.min(target, edge, this.t + this.stride) - this.t)
      this.solve(h)
      this.t += h
      this.after(h)
      this.stride = this.t >= edge - 1e-10 ? EDGE : this.slow ? Math.min(STEP.slow, this.stride * 12) : STEP.fast
      if (this.waiting && this.pulse(h)) return
    }
  }

  private solve(h: number) {
    if (this.slow) { this.live.step(h); return }
    // Sin memoria, el mismo circuito da siempre lo mismo: se guarda cada combinación ya resuelta.
    let key = ''
    for (const d of this.devices) key += d.k === 'R' ? d.r + ',' : d.k === 'V' || d.k === 'SINK' ? (d.wave as { v: number }).v + ',' : ''
    const known = this.cache.get(key)
    if (known) { this.live.restore(known); return }
    this.live.step(h)
    if (this.cache.size > 400) this.cache.clear()
    this.cache.set(key, this.live.state())
  }

  private after(h: number) {
    const m = { live: this.live, t: this.t, h, knob: 0 }
    for (const p of this.run) {
      if (p.dead) { p.r.after?.({ ...m, v: p.v }); continue }
      const broke = p.r.after?.({ ...m, v: p.v })
      if (broke) { p.dead = true; p.r.kill(); this.faults.push({ part: p.spec.id, text: broke }) }
    }
    const k = 1 - Math.exp(-h / 0.03)
    this.wireAt.forEach((j, i) => { this.amps[i] += (this.live.i(j) - this.amps[i]) * k })

    for (const [n, p] of this.pins) {
      if (p.dead) continue
      const out = Math.max(Math.abs(p.up.r < 100 ? this.live.i(p.jUp) : 0), Math.abs(p.down.r < 100 ? this.live.i(p.jDown) : 0))
      const leak = Math.max(this.live.i(p.clampHi), this.live.i(p.clampLo))
      p.hot += (out - p.hot) * k
      p.heat = p.hot > 0.04 || leak > 0.02 ? p.heat + h : 0
      if (p.heat > 0.12) {
        p.dead = true
        const v = this.live.v(p.node)
        this.faults.push({ part: 'uno', text: leak > 0.02 ? `A la patilla ${pinId(n)} le llegan ${fmt(v, 'V')} y solo admite de 0 a 5: se ha quemado.` : `La patilla ${pinId(n)} da ${fmt(p.hot, 'A')} y aguanta 40 mA: se ha quemado.` })
      }
    }
    // Fusible del USB: salta con un cortocircuito y no vuelve hasta desenchufar.
    const usb = this.usb
    this.fuseHeat = Math.max(0, this.fuseHeat + (usb * usb - 0.3) * h)
    if (this.fuseHeat > 0.25 && !this.blown) {
      this.fuse.r = 1e6
      this.faults.push({ part: 'uno', text: `Le piden ${fmt(usb, 'A')} al USB, que da 0,5 A: ha saltado el fusible de la placa. ${this.shorted() ? 'Hay un camino directo de 5 V a GND.' : 'Lo que más gasta necesita sus propias pilas.'}` })
    }
    if (this.reg >= 0) {
      const i = this.live.i(this.reg)
      this.regHeat = i > 0.15 ? this.regHeat + h : 0
      if (this.regHeat > 0.2) {
        this.regHeat = -Infinity
        this.faults.push({ part: 'uno', text: `La salida de 3,3 V da ${fmt(i, 'A')} y llega a 150 mA: el regulador se recalienta.` })
      }
    }
    // Si los 5 V se hunden, el chip se apaga y vuelve a empezar.
    const v5 = this.live.v(this.v5)
    if (v5 < 2.7) this.low += h
    else if (this.low > 1e-4) {
      this.low = 0
      this.reset()
    }
    if (v5 >= 2.7) this.low = 0
  }
  private shorted() { return this.live.v(this.v5) < 1.5 }
  private get off() { return this.low > 1e-4 }

  /** Botón de reinicio. */
  reset() {
    if (!this.code || !this.booted) return
    this.vm = new Vm(this.code, this.t)
    this.resets++
    this.waiting = null
    this.servos.clear()
    for (const p of [...this.pins.values(), ...this.loose.values()]) { p.mode = 0; p.out = 0; p.wave = undefined }
  }

  /** Avanza la mesa entera `seconds` segundos. */
  advance(seconds: number) {
    const end = this.t + seconds
    let guard = 0
    while (this.t < end - 1e-9) {
      const vm = this.vm
      if (!vm || this.error || this.off || this.waiting) { this.go(end); if (this.waiting || !vm || this.error || this.off || this.t >= end - 1e-9) continue }
      if (!vm) continue
      if (vm.t < this.t) vm.t = this.t
      try {
        const io = vm.run(end) === 'io'
        // Un programa que pregunta sin parar no exige recalcular cada vez: el circuito no se mueve en microsegundos.
        if (!io || !this.idle(vm)) this.go(Math.min(end, vm.t))
        if (this.vm === vm && io) this.serve(vm)
      } catch (e) {
        if (!(e instanceof ProgramError)) throw e
        this.error = e
      }
      if (++guard > 2e6) break
    }
  }

  /** ¿La orden pendiente ni cambia nada ni llega después de un cambio? Entonces el circuito puede ir un poco por detrás. */
  private idle(vm: Vm): boolean {
    if (this.stride === EDGE || vm.t - this.t > 5e-4 || vm.t > this.nextEdge()) return false
    const { name, args } = vm.pending!
    if (name === 'digitalRead' || name === 'analogRead' || name.startsWith('Serial')) return true
    const p = this.pins.get(args[0] as number) ?? this.loose.get(args[0] as number)
    return !!p && !p.wave && ((name === 'digitalWrite' && p.out === (args[1] ? 1 : 0)) || (name === 'noTone' && !p.out))
  }

  /** ¿No hay nada que fije la tensión de esta patilla? Entonces recoge ruido del aire. */
  private floating(p: Pin): boolean {
    if (p.mode === 2 || p.out) return false
    const group = Array.from({ length: this.count }, (_, i) => i)
    const root = (i: number): number => (group[i] === i ? i : (group[i] = root(group[i])))
    for (const d of this.devices) {
      if (d.k === 'R' ? d.r < 5e6 && d !== p.up && d !== p.down : d.k === 'V' || d.k === 'L' || d.k === 'D' && !(d.n.includes(p.node) && d.is === 1e-13) || d.k === 'LDO') group[root(d.n[0])] = root(d.n[1])
      else if (d.k === 'Q') { group[root(d.n[0])] = root(d.n[2]); group[root(d.n[1])] = root(d.n[2]) }
    }
    return root(p.node) !== root(0)
  }
  private volt(n: number): number {
    const p = this.pins.get(n)
    if (!p || this.floating(p)) return 2.3 + 1.6 * Math.sin(2 * Math.PI * 50 * this.t + n) + 0.7 * Math.sin(2 * Math.PI * 7.3 * this.t + 2 * n)
    return this.live.v(p.node)
  }
  private level(n: number): 0 | 1 {
    const p = this.pins.get(n)
    if (!p) { const l = this.loose.get(n)!; if (l.mode === 1) return l.out; if (l.mode === 2) return 1 }
    const share = this.volt(n) / this.live.v(this.v5)
    if (!p) return share > 0.5 ? 1 : 0
    return (p.read = share > 0.6 ? 1 : share < 0.3 ? 0 : p.read)
  }

  /** pulseIn: espera a que empiece el pulso, lo cronometra y contesta. Cierto cuando ha terminado. */
  private pulse(h: number): boolean {
    const w = this.waiting!
    const on = this.level(w.pin) === w.level
    if (w.phase === 0 && !on) w.phase = 1
    else if (w.phase === 1 && on) { w.phase = 2; w.from = this.t - h }
    else if (w.phase === 2 && !on) return this.answer(Math.round((this.t - h - w.from) * 1e6))
    if (this.t >= w.end) return this.answer(0)
    return false
  }
  private answer(us: number) {
    this.waiting = null
    this.vm!.t = this.t
    this.vm!.resume(us, 1e-6)
    return true
  }

  private print(s: string) {
    const lines = s.split('\n')
    this.serial[this.serial.length - 1] += lines[0]
    this.serial.push(...lines.slice(1))
    if (this.serial.length > 300) this.serial.splice(0, this.serial.length - 300)
  }

  /** Cumple la orden que ha pedido el programa. */
  private serve(vm: Vm) {
    const { name, args, line } = vm.pending!
    if (!this.idle(vm) && !name.startsWith('Serial') && !name.endsWith('Read')) this.stride = EDGE
    const [a, b] = args as number[]
    let back: Value = 0
    switch (name) {
      case 'pinMode': {
        const p = this.pin(a, line)
        p.mode = b as Pin['mode']
        if (b === 2) p.out = 0
        break
      }
      case 'digitalWrite': { const p = this.pin(a, line); p.wave = undefined; p.out = b ? 1 : 0; break }
      case 'digitalRead': this.pin(a, line); back = this.level(a); break
      case 'analogRead': {
        const n = a < 6 && a >= 0 ? a + 14 : a
        this.pin(n, line)
        if (n < 14) throw new ProgramError(`La patilla ${a} no puede medir tensiones: usa de A0 a A5.`, line)
        back = Math.max(0, Math.min(1023, Math.floor((this.volt(n) / this.live.v(this.v5)) * 1024)))
        break
      }
      case 'analogWrite': {
        const p = this.pin(a, line)
        p.mode = 1
        const duty = Math.max(0, Math.min(255, b))
        p.out = duty > 127 ? 1 : 0
        if (!PWM.includes(a) || duty === 0 || duty === 255) p.wave = undefined
        else {
          const period = a === 5 || a === 6 ? 1.024e-3 : 2.048e-3
          p.wave = { period, high: (period * duty) / 255, from: Math.floor(this.t / period) * period, until: Infinity }
        }
        break
      }
      case 'tone': {
        const p = this.pin(a, line)
        if (b < 31) { p.wave = undefined; break }
        p.mode = 1
        const ms = args[2] as number | undefined
        const old = p.wave
        const period = 1 / b
        p.wave = { period, high: period / 2, from: old && Math.abs(old.period - period) < 1e-9 ? old.from : this.t, until: ms ? this.t + ms / 1000 : Infinity }
        break
      }
      case 'noTone': { const p = this.pin(a, line); p.wave = undefined; p.out = 0; break }
      case 'pulseIn': {
        this.pin(a, line)
        this.waiting = { pin: a, level: b, phase: 0, from: 0, end: this.t + ((args[2] as number) || 1e6) / 1e6 }
        this.pulse(0)
        return
      }
      case 'Serial.print':
      case 'Serial.println': {
        const base = args[1] as number | undefined
        const body = args.length === 0 ? '' : typeof a === 'string' ? a
          : Number.isInteger(a) && base && [2, 8, 16].includes(base) ? a.toString(base).toUpperCase() : text(a, 'float', base ?? 2)
        this.print(body + (name === 'Serial.println' ? '\n' : ''))
        break
      }
      case 'Serial.read': back = -1; break
      case 'Servo.attach': { this.pin(b, line).mode = 1; this.servos.set(args[0], b); this.pulseTo(b, 1500); break }
      case 'Servo.detach': { const n = this.servos.get(args[0]); if (n !== undefined) this.pin(n, line).wave = undefined; break }
      case 'Servo.write':
      case 'Servo.writeMicroseconds': {
        const n = this.servos.get(args[0])
        if (n === undefined) throw new ProgramError('Este servo no está conectado a ninguna patilla: falta attach(patilla) en setup().', line)
        this.pulseTo(n, name === 'Servo.write' ? 544 + (1856 * Math.max(0, Math.min(180, b))) / 180 : b)
        break
      }
      case 'Servo.read': { const w = this.pin(this.servos.get(args[0]) ?? 0, line).wave; back = w ? Math.round(((w.high * 1e6 - 544) / 1856) * 180) : 0; break }
    }
    vm.resume(back, COST[name] ?? 4e-6)
  }
  private pulseTo(n: number, us: number) {
    const p = this.pin(n, 0)
    const from = p.wave?.period === 0.02 ? p.wave.from : this.t
    p.wave = { period: 0.02, high: us / 1e6, from, until: Infinity }
  }
}
