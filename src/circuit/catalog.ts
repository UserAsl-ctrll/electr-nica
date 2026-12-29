/**
 * Catálogo de piezas: terminales, tamaño, modelo eléctrico y límites físicos.
 * Para añadir una pieza nueva basta con una entrada aquí y su símbolo en ui/symbols.tsx.
 */
import type { Device, Wave } from '../engine/types'
import type { Kind, Part } from './types'
import { E24, E6, fmt, series } from './format'

export interface Usage {
  /** Potencia media disipada (W). */
  p: number
  /** Corriente media en valor absoluto y corriente máxima (A). */
  iAvg: number
  iMax: number
  /** Tensión máxima y mínima entre el primer terminal y el de referencia (V). */
  vMax: number
  vMin: number
}

type Net = (terminal: string) => number
/** Añade un dispositivo y devuelve su índice. */
type Emit = (d: Device) => number

export interface Spec {
  name: string
  /** Prefijo de la referencia: R1, C1… */
  ref: string
  /** Terminales en la rejilla, con la pieza sin girar y centrada en (0,0). */
  pins: Record<string, [number, number]>
  /** Caja ocupada por el cuerpo: x0, y0, x1, y1. */
  body: [number, number, number, number]
  /** Terminales entre los que se mide la tensión de la pieza. */
  across: [string, string | null]
  unit?: 'Ω' | 'F' | 'H'
  values?: number[]
  start?: number
  models?: string[]
  /** Traduce la pieza a dispositivos del motor. Devuelve el índice del que marca su corriente. */
  build: (part: Part, net: Net, emit: Emit, inner: () => number) => number | null
  /** Mensaje de avería si se supera un límite físico. */
  limit?: (u: Usage, part: Part) => string | null
}

export const LEDS: Record<string, { is: number; nf: number; vf: number; color: string }> = {
  rojo: { is: 2e-20, nf: 1.8, vf: 1.9, color: '#ff4b3a' },
  verde: { is: 8e-23, nf: 2.5, vf: 3.0, color: '#4be36b' },
}

export const MOSFETS: Record<string, { vth: number; kp: number; bv: number; pmax: number; note: string }> = {
  AO3400: { vth: 1.05, kp: 11, bv: 30, pmax: 1.4, note: 'Conduce con 2,5 V en la puerta. 30 V, 5,8 A.' },
  '2N7002': { vth: 2.1, kp: 0.115, bv: 60, pmax: 0.35, note: 'Pequeña señal. 60 V, 115 mA.' },
  IRF520: { vth: 3, kp: 0.53, bv: 100, pmax: 1.5, note: 'Necesita 10 V en la puerta. 100 V, 9 A.' },
}

export const PMOSFETS: typeof MOSFETS = {
  AO3401: { vth: 1, kp: 2.2, bv: 30, pmax: 1.4, note: 'Canal P. Conduce cuando la puerta baja 2,5 V o más respecto al surtidor. 30 V, 4 A.' },
}

/** El 3904 y el 3906 son pareja: mismos datos, polaridad contraria. */
export const NPN = { is: 6.7e-15, br: 4, icMax: 0.2, pmax: 0.35 }
export const SCHOTTKYS: Record<string, { is: number; rs: number; iMax: number; vr: number; note: string }> = {
  SS34: { is: 1e-6, rs: 0.04, iMax: 3, vr: 40, note: 'Potencia. 40 V y 3 A' },
  BAT54: { is: 1e-7, rs: 1.5, iMax: 0.2, vr: 30, note: 'Pequeña señal, poca fuga. 30 V y 200 mA' },
}
/** `rd`: lo que se resiste a partir de su tensión. `pmax`: potencia que aguanta (en el supresor, durante un pulso). */
export const ZENERS: Record<string, { vz: number; rd: number; pmax: number; note: string }> = {
  '3V3': { vz: 3.3, rd: 10, pmax: 0.5, note: 'Zener de 3,3 V y 500 mW (BZX55C3V3)' },
  '5V1': { vz: 5.1, rd: 7, pmax: 0.5, note: 'Zener de 5,1 V y 500 mW (BZX55C5V1)' },
  '12V': { vz: 12, rd: 10, pmax: 0.5, note: 'Zener de 12 V y 500 mW (BZX55C12)' },
  TVS5: { vz: 6, rd: 0.4, pmax: 50, note: 'Supresor de descargas para líneas de 5 V (tipo ESD9B5)' },
}
const zener = (p: Part) => ZENERS[p.model ?? '5V1']
const schottky = (p: Part) => SCHOTTKYS[p.model ?? 'SS34']

const twoPins = { a: [-2, 0], b: [2, 0] } satisfies Spec['pins']
const diodePins = { a: [-2, 0], k: [2, 0] } satisfies Spec['pins']
const slab: Spec['body'] = [-1, -1, 1, 1]
/** Los módulos del aparato asoman por un solo terminal; la masa la comparten por dentro. */
const box: Spec['body'] = [-7, -1, -1, 1]
const o = { o: [0, 0] } satisfies Spec['pins']

const sourceWave = (part: Part, on = part.on !== false): Wave => {
  if (!on) return { type: 'dc', v: 0 }
  if (part.wave?.type === 'pulse' && part.duty !== undefined) return { ...part.wave, duty: part.duty }
  return part.wave ?? { type: 'dc', v: part.value ?? 0 }
}

const source: Spec['build'] = (part, net, emit, inner) => {
  if (part.p?.hiz) {
    // Pin todavía sin configurar: no manda, solo se cuela algo de corriente de fuga.
    const n = inner()
    emit({ k: 'V', n: [n, 0], wave: { type: 'dc', v: part.p.hiz } })
    return emit({ k: 'R', n: [n, net('o')], r: 10e6 })
  }
  if (part.p?.od) {
    // Drenador abierto: el pin solo sabe tirar a masa o soltar la línea.
    const g = inner()
    emit({ k: 'V', n: [g, 0], wave: sourceWave(part) })
    return emit({ k: 'M', n: [net('o'), g, 0], vth: 1, kp: 0.05, bv: 30 })
  }
  let n = inner()
  emit({ k: 'V', n: [n, 0], wave: sourceWave(part) })
  if (part.p?.noise) {
    const clean = n
    n = inner()
    emit({ k: 'V', n: [n, clean], wave: { type: 'sine', dc: 0, amp: part.p.noise, freq: part.p.noiseHz } })
  }
  let out = net('o')
  if (part.p?.ls) {
    const mid = inner()
    emit({ k: 'L', n: [mid, out], l: part.p.ls })
    out = mid
  }
  return emit({ k: 'R', n: [n, out], r: part.p?.rout ?? 0.05 })
}

const overcurrent = (max: number) => (u: Usage) =>
  u.iAvg > max ? `Da como mucho ${fmt(max, 'A')} y le piden ${fmt(u.iAvg, 'A')}.` : null

const bjtLimit = (u: Usage) =>
  u.iAvg > NPN.icMax ? `Aguanta ${fmt(NPN.icMax, 'A')} de colector y pasan ${fmt(u.iAvg, 'A')}.`
  : u.p > NPN.pmax ? `Disipa ${fmt(u.p, 'W')} y aguanta ${fmt(NPN.pmax, 'W')}.` : null

export const CATALOG: Record<Kind, Spec> = {
  R: {
    name: 'Resistencia', ref: 'R', pins: twoPins, body: slab, across: ['a', 'b'],
    unit: 'Ω', values: series(E24, 1, 10e6), start: 1000,
    build: (p, n, emit) => emit({ k: 'R', n: [n('a'), n('b')], r: p.value! }),
    limit: (u, p) => {
      const max = p.p?.pmax ?? 0.25
      return u.p > max ? `Disipa ${fmt(u.p, 'W')} y aguanta ${fmt(max, 'W')}. Se quema.` : null
    },
  },
  C: {
    name: 'Condensador', ref: 'C', pins: twoPins, body: slab, across: ['a', 'b'],
    unit: 'F', values: series(E6, 10e-12, 1000e-6), start: 100e-9,
    build: (p, n, emit) => emit({ k: 'C', n: [n('a'), n('b')], c: p.value! }),
    limit: (u) => (u.vMax > 25 ? `Soporta 25 V y ve ${fmt(u.vMax, 'V')}. Revienta.` : null),
  },
  L: {
    name: 'Bobina', ref: 'L', pins: twoPins, body: slab, across: ['a', 'b'],
    unit: 'H', values: series(E6, 100e-9, 1e-3), start: 10e-6,
    build: (p, n, emit, inner) => {
      const m = inner()
      emit({ k: 'L', n: [m, n('b')], l: p.value! })
      return emit({ k: 'R', n: [n('a'), m], r: p.p?.dcr ?? 0.1 })
    },
    limit: (u, p) => {
      const max = p.p?.isat ?? 4
      return u.iMax > max ? `El núcleo se satura a ${fmt(max, 'A')} y pasan ${fmt(u.iMax, 'A')}.` : null
    },
  },
  D: {
    name: 'Diodo Schottky', ref: 'D', pins: diodePins, body: slab, across: ['a', 'k'],
    models: Object.keys(SCHOTTKYS),
    build: (p, n, emit, inner) => {
      const m = inner()
      emit({ k: 'D', n: [m, n('k')], is: schottky(p).is, nf: 1.05 })
      return emit({ k: 'R', n: [n('a'), m], r: schottky(p).rs })
    },
    limit: (u, p) => {
      const m = schottky(p)
      return u.iAvg > m.iMax ? `Aguanta ${fmt(m.iMax, 'A')} y pasan ${fmt(u.iAvg, 'A')}. Se funde.`
        : u.vMin < -m.vr ? `Soporta ${m.vr} V en inversa y ve ${fmt(-u.vMin, 'V')}.` : null
    },
  },
  ZENER: {
    name: 'Diodo Zener', ref: 'D', pins: diodePins, body: slab, across: ['a', 'k'],
    models: Object.keys(ZENERS),
    build: (p, n, emit, inner) => {
      // En directa es un diodo normal; en inversa, otro diodo que espera a la tensión Zener.
      const m = inner()
      const w = inner()
      const x = inner()
      emit({ k: 'D', n: [m, n('k')], is: 1e-14, nf: 1 })
      emit({ k: 'D', n: [n('k'), w], is: 1e-14, nf: 1 })
      emit({ k: 'V', n: [w, x], wave: { type: 'dc', v: zener(p).vz - 0.7 } })
      emit({ k: 'R', n: [x, m], r: zener(p).rd })
      return emit({ k: 'R', n: [n('a'), m], r: 0.05 })
    },
    limit: (u, p) => (u.p > zener(p).pmax ? `Disipa ${fmt(u.p, 'W')} y aguanta ${fmt(zener(p).pmax, 'W')}. Se quema.` : null),
  },
  LED: {
    name: 'LED', ref: 'LED', pins: diodePins, body: slab, across: ['a', 'k'],
    models: Object.keys(LEDS),
    build: (p, n, emit) => {
      const m = LEDS[p.model ?? 'rojo']
      return emit({ k: 'D', n: [n('a'), n('k')], is: m.is, nf: m.nf })
    },
    limit: (u) =>
      u.iAvg > 0.03 ? `Aguanta 30 mA y pasan ${fmt(u.iAvg, 'A')}. Se quema.`
      : u.vMin < -5 ? 'Está al revés y supera los 5 V que aguanta en inversa.' : null,
  },
  PD: {
    name: 'Fotodiodo', ref: 'PD', pins: diodePins, body: slab, across: ['a', 'k'],
    build: (p, n, emit) => {
      emit({ k: 'D', n: [n('a'), n('k')], is: 1e-12, nf: 1.1 })
      return emit({ k: 'I', n: [n('k'), n('a')], wave: p.wave ?? { type: 'dc', v: p.value! } })
    },
  },
  NMOS: {
    name: 'MOSFET canal N', ref: 'Q', pins: { g: [-2, 0], d: [1, -2], s: [1, 2] }, body: [-1, -1, 2, 1], across: ['d', 's'],
    models: Object.keys(MOSFETS),
    build: (p, n, emit) => {
      const m = MOSFETS[p.model ?? 'AO3400']
      emit({ k: 'D', n: [n('s'), n('d')], is: 1e-12, nf: 1 }) // diodo parásito
      return emit({ k: 'M', n: [n('d'), n('g'), n('s')], vth: m.vth, kp: m.kp, bv: m.bv })
    },
    limit: (u, p) => {
      const m = MOSFETS[p.model ?? 'AO3400']
      if (u.vMax > m.bv) return `Soporta ${m.bv} V entre drenador y surtidor y recibe picos de ${fmt(u.vMax, 'V')}.`
      return u.p > m.pmax ? `Disipa ${fmt(u.p, 'W')} y aguanta ${fmt(m.pmax, 'W')}. Se quema.` : null
    },
  },
  PMOS: {
    name: 'MOSFET canal P', ref: 'Q', pins: { g: [-2, 0], s: [1, -2], d: [1, 2] }, body: [-1, -1, 2, 1], across: ['s', 'd'],
    models: Object.keys(PMOSFETS),
    build: (p, n, emit) => {
      const m = PMOSFETS[p.model ?? 'AO3401']
      emit({ k: 'D', n: [n('d'), n('s')], is: 1e-12, nf: 1 })
      return emit({ k: 'M', n: [n('d'), n('g'), n('s')], vth: m.vth, kp: m.kp, bv: m.bv, p: true })
    },
    limit: (u, p) => {
      const m = PMOSFETS[p.model ?? 'AO3401']
      if (u.vMax > m.bv) return `Soporta ${m.bv} V entre surtidor y drenador y recibe picos de ${fmt(u.vMax, 'V')}.`
      return u.p > m.pmax ? `Disipa ${fmt(u.p, 'W')} y aguanta ${fmt(m.pmax, 'W')}. Se quema.` : null
    },
  },
  NPN: {
    name: 'Transistor NPN', ref: 'Q', pins: { b: [-2, 0], c: [1, -2], e: [1, 2] }, body: [-1, -1, 2, 1], across: ['c', 'e'],
    models: ['MMBT3904'],
    build: (p, n, emit) => emit({ k: 'Q', n: [n('c'), n('b'), n('e')], is: NPN.is, bf: p.p?.bf ?? 100, br: NPN.br }),
    limit: bjtLimit,
  },
  PNP: {
    name: 'Transistor PNP', ref: 'Q', pins: { b: [-2, 0], e: [1, -2], c: [1, 2] }, body: [-1, -1, 2, 1], across: ['c', 'e'],
    models: ['MMBT3906'],
    build: (p, n, emit) => emit({ k: 'Q', n: [n('c'), n('b'), n('e')], is: NPN.is, bf: p.p?.bf ?? 100, br: NPN.br, p: true }),
    limit: bjtLimit,
  },
  POT: {
    name: 'Potenciómetro', ref: 'RV', pins: { a: [0, -2], w: [2, 0], b: [0, 2] }, body: [-1, -1, 1, 1], across: ['a', 'b'],
    unit: 'Ω',
    // `p.pos`: giro del mando, de 0 (abajo) a 1 (arriba). El cursor nunca llega del todo a los extremos.
    build: (p, n, emit) => {
      const pos = p.p?.pos ?? 0.5
      emit({ k: 'R', n: [n('w'), n('b')], r: Math.max(2, p.value! * pos) })
      return emit({ k: 'R', n: [n('a'), n('w')], r: Math.max(2, p.value! * (1 - pos)) })
    },
  },
  OA: {
    name: 'Operacional', ref: 'U', pins: { n: [-3, -1], p: [-3, 1], o: [3, 0] }, body: [-2, -2, 2, 2], across: ['o', null],
    build: (p, n, emit) => emit({ k: 'OA', n: [n('p'), n('n'), n('o')], vdd: p.p?.vdd ?? 3.3, gain: 1e5 }),
    limit: overcurrent(0.03),
  },
  LDO: {
    name: 'Regulador 3,3 V', ref: 'U', pins: { i: [-3, 0], o: [3, 0], g: [0, 2] }, body: [-2, -1, 2, 1], across: ['i', 'o'],
    models: ['ME6211'],
    build: (_, n, emit) => {
      emit({ k: 'R', n: [n('i'), n('g')], r: 1e5 }) // consumo propio del regulador
      return emit({ k: 'LDO', n: [n('i'), n('o'), n('g')], vref: 3.3, rout: 0.1, rdrop: 0.4 })
    },
    limit: (u) => (u.p > 0.5 ? `Disipa ${fmt(u.p, 'W')} y aguanta 500 mW.` : overcurrent(0.5)(u)),
  },
  SW: {
    name: 'Pulsador', ref: 'S', pins: twoPins, body: slab, across: ['a', 'b'],
    build: (p, n, emit) => emit({ k: 'R', n: [n('a'), n('b')], r: p.on ? 0.05 : 1e12 }),
  },
  MOTOR: {
    name: 'Motor', ref: 'M', pins: twoPins, body: slab, across: ['a', 'b'],
    build: (p, n, emit, inner) => {
      const m = inner()
      emit({ k: 'L', n: [m, n('b')], l: p.p?.l ?? 50e-6 })
      return emit({ k: 'R', n: [n('a'), m], r: p.value! })
    },
  },
  LOAD: {
    name: 'Carga', ref: 'X', pins: twoPins, body: slab, across: ['a', 'b'], unit: 'Ω',
    build: (p, n, emit) => emit({ k: 'R', n: [n('a'), n('b')], r: p.value! }),
  },
  LINE: {
    name: 'Pista larga', ref: 'T', pins: { a: [-3, 0], b: [3, 0] }, body: [-2, -1, 2, 1], across: ['a', 'b'],
    // Línea de transmisión: escalera de bobinas y condensadores con impedancia `value` y retardo `td`.
    build: (p, n, emit, inner) => {
      const N = 12
      const l = (p.value! * p.p!.td) / N
      const c = p.p!.td / p.value! / N
      let at = n('a')
      const first = emit({ k: 'C', n: [at, 0], c: c / 2 })
      for (let k = 1; k <= N; k++) {
        const next = k === N ? n('b') : inner()
        emit({ k: 'L', n: [at, next], l })
        emit({ k: 'C', n: [next, 0], c: k === N ? c / 2 : c })
        at = next
      }
      return first + 1
    },
  },
  GND: {
    name: 'Masa', ref: 'G', pins: { g: [0, 0] }, body: [-1, 1, 1, 2], across: ['g', null],
    build: () => null,
  },
  RAIL: {
    name: 'Alimentación', ref: 'V', pins: o, body: [-3, -3, 3, -1], across: ['o', null], build: source,
    limit: (u, p) => overcurrent(p.p?.imax ?? 5)(u),
  },
  PIN: {
    name: 'Salida del chip', ref: 'P', pins: o, body: box, across: ['o', null], build: source,
    limit: (u, p) => overcurrent(p.p?.imax ?? 0.04)(u),
  },
  IN: {
    name: 'Entrada del chip', ref: 'P', pins: o, body: box, across: ['o', null],
    build: (p, n, emit, inner) => {
      const m = inner()
      emit({ k: 'V', n: [m, 0], wave: { type: 'dc', v: p.p?.bias ?? 0 } })
      if (p.p?.cin) emit({ k: 'C', n: [n('o'), 0], c: p.p.cin })
      return emit({ k: 'R', n: [n('o'), m], r: 10e6 })
    },
    limit: (u, p) => {
      const max = p.p?.vmax ?? 3.6
      return u.vMax > max ? `La entrada soporta ${fmt(max, 'V')} y recibe ${fmt(u.vMax, 'V')}.`
        : u.vMin < (p.p?.vmin ?? -0.3) ? `La entrada recibe ${fmt(u.vMin, 'V')}, por debajo de masa.` : null
    },
  },
  CHIP: {
    name: 'Consumo del chip', ref: 'P', pins: o, body: box, across: ['o', null],
    build: (p, n, emit) => {
      if (p.p?.cin) emit({ k: 'C', n: [n('o'), 0], c: p.p.cin })
      return emit({ k: 'SINK', n: [n('o'), 0], wave: sourceWave(p) })
    },
    limit: (u, p) => {
      const max = p.p?.vmax ?? 3.6
      return u.vMax > max ? `Soporta ${fmt(max, 'V')} y recibe ${fmt(u.vMax, 'V')}. El chip muere.` : null
    },
  },
  MIC: {
    name: 'Micrófono electret', ref: 'MK', pins: o, body: box, across: ['o', null],
    build: (p, n, emit) => emit({ k: 'SINK', n: [n('o'), 0], wave: sourceWave(p) }),
  },
  ISRC: {
    name: 'Corriente de retorno', ref: 'I', pins: o, body: box, across: ['o', null],
    build: (p, n, emit) => emit({ k: 'I', n: [0, n('o')], wave: sourceWave(p) }),
  },
}

/** Módulos de un solo terminal que se dibujan como un borde de chip con su rótulo. */
export const isBox = (k: Kind) => k === 'PIN' || k === 'IN' || k === 'CHIP' || k === 'MIC' || k === 'ISRC'

export function rotate([x, y]: [number, number], rot = 0): [number, number] {
  for (let i = 0; i < ((rot % 4) + 4) % 4; i++) [x, y] = [-y, x]
  return [x + 0, y + 0]
}

export function pinPosition(part: Part, pin: string): [number, number] {
  const [x, y] = rotate(CATALOG[part.kind].pins[pin], part.rot)
  return [part.x + x, part.y + y]
}

export function bodyBox(part: Part): [number, number, number, number] {
  const [x0, y0, x1, y1] = CATALOG[part.kind].body
  const [ax, ay] = rotate([x0, y0], part.rot)
  const [bx, by] = rotate([x1, y1], part.rot)
  return [part.x + Math.min(ax, bx), part.y + Math.min(ay, by), part.x + Math.max(ax, bx), part.y + Math.max(ay, by)]
}
