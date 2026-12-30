/**
 * Une la placa y el robot. En cada paso, la corriente que ha calculado el simulador mueve las ruedas,
 * y la velocidad de las ruedas y lo que ven los sensores vuelven al circuito.
 */
import type { Netlist } from '../circuit/run'
import type { BotSignal, Part } from '../circuit/types'
import type { BeforeStep, Device, Transient, Wave } from '../engine/types'
import { BOT, MOTOR, rest, step } from './bot'
import { FULL, programOf, TICK } from './brain'
import { black, COURSES, legs, locate, type Course } from './course'
import type { Bot, Ride } from './types'

/** Por debajo de esta tensión el chip se reinicia (ATmega328P, detector ajustado a 2,7 V)… */
export const BROWNOUT = 2.7
/** …y tarda esto en volver a arrancar. */
const BOOT = 0.065
/** Resistencia del puente interno. */
const BRIDGE = 0.36
/** Voltios por metro que entrega la barra de sensores, y su ruido. */
const PER_METER = 50
const NOISE = 0.004
const REACH = 0.033

export interface Trip {
  course: Course
  bot: Bot
  x: Float64Array
  y: Float64Array
  th: Float64Array
  /** Cierto mientras el chip está reiniciándose. */
  down: Uint8Array
  /** Muestra en la que se cae de la mesa. */
  fell?: number
  /** Corriente de cada motor. */
  il: Float64Array
  ir: Float64Array
  signals: Record<BotSignal, Float64Array>
}

/** Azar repetible: la misma práctica da siempre la misma carrera. */
function gauss(seed: number) {
  const u = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u())
}

export function drive(net: Netlist, parts: Part[], ride: Ride, timing: Transient, tweak?: Partial<Bot>): { trip: Trip; before: BeforeStep } {
  const course: Course = COURSES[ride.course]
  const path = legs(course)
  const bot: Bot = { ...BOT, ...ride.bot, ...tweak }
  const h = timing.stop / timing.steps
  const N = timing.steps + 1
  const line = () => new Float64Array(N)
  const trip: Trip = {
    course, bot, x: line(), y: line(), th: line(), down: new Uint8Array(N), il: line(), ir: line(),
    signals: { dist: line(), dev: line(), speed: line(), resets: line() },
  }
  const byId = new Map(parts.map((p) => [p.id, p]))
  const mine = (id: string, k: Device['k']) => net.devices.findIndex((d, j) => net.owners[j] === id && d.k === k)

  /** Convierte una fuente de la placa en una que manda el robot. */
  const source = (j: number) => {
    const wave: Wave & { type: 'dc' } = { type: 'dc', v: 0 }
    const d = net.devices[j]
    if (d && 'wave' in d) net.devices[j] = { ...d, wave }
    return (v: number) => void (wave.v = v)
  }

  const wheels = (ride.wheels ?? []).map((id) => {
    if (byId.get(id)?.kind !== 'MOTOR') return { id, emf: null, amps: -1 }
    // La inercia y el rozamiento ya los lleva el robot: en su lugar, la tensión que genera el motor al girar.
    const c = mine(id, 'C')
    net.devices[c] = { k: 'V', n: net.devices[c].n as [number, number], wave: { type: 'dc', v: 0 } }
    const f = mine(id, 'F')
    net.devices[f] = { k: 'R', n: net.devices[f].n as [number, number], r: 1e9 }
    return { id, emf: source(c), amps: net.gauge[id]! }
  })
  const eyes = (ride.eyes ?? []).map((id) => ({ part: byId.get(id)!, light: source(mine(id, 'SINK')) }))
  const brain = ride.brain
  const program = brain && programOf(brain.program)
  const knobs = (brain?.knobs && byId.get(brain.knobs)?.knobs) || {}
  const outs = (brain?.out ?? []).map((id) => source(mine(id, 'V')))
  const bar = brain?.line ? source(mine(brain.line, 'V')) : null
  const noise = gauss(7)

  let s = rest()
  let born = 0 // cuándo arrancó el chip
  let asleep = 0 // hasta cuándo está reiniciándose
  let resets = 0
  let last: number | null = null
  let volts: [number, number] = [0, 0]
  let tick = 0
  let offset = 0 // desvío de los sensores respecto a la línea

  const look = () => {
    const ahead = (side: number) =>
      locate(path, s.x + bot.ahead * Math.cos(s.th) - side * Math.sin(s.th), s.y + bot.ahead * Math.sin(s.th) + side * Math.cos(s.th)).off
    eyes.forEach(({ part, light }, i) => light((part.value ?? 0) + (part.p?.white ?? 0) * (1 - black(ahead(((i ? -1 : 1) * bot.apart) / 2)))))
    if (bar) {
      // Si pierde la línea, la barra se queda clavada en el último lado por el que la vio.
      offset = Math.max(-REACH, Math.min(REACH, -ahead(0)))
      bar(1.65 + PER_METER * offset + NOISE * noise())
    }
  }
  const note = (k: number) => {
    const at = locate(path, s.x, s.y)
    trip.x[k] = s.x
    trip.y[k] = s.y
    trip.th[k] = s.th
    trip.signals.dist[k] = at.s
    trip.signals.dev[k] = Math.abs(at.off)
    trip.signals.speed[k] = s.v
    trip.signals.resets[k] = resets
  }
  look()
  note(0)

  const before: BeforeStep = (k, v, i) => {
    const t = (k - 1) * h
    if (brain && program) {
      const supply = brain.supply ? v(net.node[brain.supply], k - 1) : 3.3
      if (t < asleep) {
        // Sigue parado mientras no vuelva la tensión.
        if (supply < BROWNOUT) asleep = t + BOOT
        else if (t + h >= asleep) [born, last, tick] = [t, null, t]
      } else if (supply < BROWNOUT && k > 1) {
        asleep = t + BOOT
        resets++
      }
      trip.down[k] = t < asleep ? 1 : 0
      if (t < asleep) volts = [0, 0]
      else if (t >= tick) {
        tick += TICK
        const now = brain.reads ? (v(net.node[brain.reads], k - 1) - 1.65) / PER_METER : 0
        const edge = course.edge === undefined ? Infinity : course.edge - s.x - bot.ahead
        volts = program.run({ t: t - born, line: now, last: last ?? now, edge }, knobs)
        last = now
      }
      outs.forEach((set, n) => set(((brain.logic ?? 3.3) * Math.max(0, volts[n])) / FULL))
    }
    const amps = [0, 1].map((n) => {
      const wheel = wheels[n]
      if (wheel && wheel.amps >= 0) return i(wheel.amps, k - 1)
      const u = wheel ? (v(net.node[`${wheel.id}.o`], k - 1) > 1.65 ? (ride.volts ?? FULL) : 0) : volts[n]
      return (u - MOTOR.kv * (n ? s.wr : s.wl)) / (MOTOR.r + BRIDGE)
    })
    const hill = course.hill && s.x > course.hill.from && s.x < course.hill.to ? (course.hill.deg * Math.PI) / 180 : 0
    if (course.edge !== undefined && s.x + bot.castor > course.edge) trip.fell ??= k
    if (trip.fell === undefined) s = step(s, amps[0], amps[1], h, bot, hill)
    trip.il[k] = amps[0]
    trip.ir[k] = amps[1]
    wheels.forEach((w, n) => w.emf?.(MOTOR.kv * (n ? s.wr : s.wl)))
    look()
    note(k)
  }
  return { trip, before }
}
