/**
 * Las piezas de la mesa: terminales, modelo eléctrico y lo que aguantan antes de romperse.
 * Cada una se traduce a dispositivos del mismo simulador que usan las prácticas. Para añadir otra basta con una entrada.
 */
import { fmt } from '../circuit/format'
import { LEDS } from '../circuit/catalog'
import type { Device, Live } from '../engine'

export type PartKind = 'R' | 'LED' | 'SW' | 'POT' | 'LDR' | 'TMP' | 'BUZ' | 'NPN' | 'D' | 'MOTOR' | 'SERVO' | 'SONAR' | 'BAT' | 'CE'

export interface PartSpec {
  id: string
  kind: PartKind
  /** Ohmios en una resistencia, faradios en un condensador. */
  value?: number
  /** Color de un LED. */
  color?: 'rojo' | 'verde' | 'amarillo'
  /** Sitio en la mesa, en milímetros, y giro en grados. */
  x: number
  y: number
  rot?: number
}

/** Lo que se puede tocar con la mesa encendida: pulsar, girar, tapar la luz… */
export interface Knob {
  label: string
  min: number
  max: number
  start: number
  unit: string
  log?: boolean
  /** Se pulsa y se suelta. */
  press?: boolean
}

export interface Ctx {
  net: (pin: string) => number
  emit: (d: Device) => number
  inner: () => number
  spec: PartSpec
}
export interface Moment {
  live: Live
  /** Instante al acabar el paso y lo que ha durado, en segundos. */
  t: number
  h: number
  knob: number
  v: (pin: string) => number
}
export interface Running {
  /** Se llama tras cada paso. Si devuelve un texto, la pieza se ha roto y dice por qué. */
  after?: (m: Moment) => string | void
  /** Cambia sus valores según el mando. */
  turn?: (knob: number) => void
  /** Próximo instante en el que cambia por su cuenta. */
  next?: () => number
  /** Se rompe: deja de conducir. */
  kill: () => void
  /** Lo que se ve y se mide: brillo, ángulo, vueltas… */
  look: Record<string, number>
}

export interface Kind {
  name: string
  /** Pieza del modelo 3D. */
  model: string
  what: string
  /** Terminales con su nombre completo. */
  pins: Record<string, string>
  knob?: Knob
  values?: number[]
  colors?: PartSpec['color'][]
  /** Tiene memoria (carga, giro): su estado depende de lo que pasó antes. */
  slow?: boolean
  build: (c: Ctx) => Running
}

const OPEN = 1e9
/** Media de los últimos `tau` segundos. */
const smooth = (old: number, x: number, h: number, tau: number) => old + (x - old) * (1 - Math.exp(-h / tau))
/** Aguanta un exceso un rato: devuelve cierto cuando se le acaba. */
const patience = (seconds: number) => {
  let hot = 0
  return (over: boolean, h: number) => {
    hot = over ? hot + h : Math.max(0, hot - h)
    return hot >= seconds
  }
}
/** Mide cuántas veces por segundo se enciende algo. */
const rhythm = (look: Record<string, number>) => {
  let on = false
  let rise = -1
  return (now: boolean, t: number) => {
    if (now && !on) {
      if (rise >= 0) look.hz = 1 / (t - rise)
      rise = t
    }
    if (rise >= 0 && look.hz && t - rise > 2.2 / look.hz) look.hz = 0
    on = now
  }
}

/** Salida de un módulo con electrónica dentro: tira hacia su alimentación o hacia su masa. */
const output = (c: Ctx, pin: string, plus: string, minus: string, r: number) => {
  const hi: Device = { k: 'R', n: [c.net(plus), c.net(pin)], r: OPEN }
  const lo: Device = { k: 'R', n: [c.net(pin), c.net(minus)], r: OPEN }
  c.emit(hi); c.emit(lo)
  return (level: 0 | 1 | null) => {
    ;(hi as { r: number }).r = level === 1 ? r : OPEN
    ;(lo as { r: number }).r = level === 0 ? r : OPEN
  }
}

export const LED_COLORS = { rojo: LEDS.rojo, verde: LEDS.verde, amarillo: { is: 1e-20, nf: 1.85, vf: 2, color: '#ffc629' } }

export const lux = (k: number) => 10 ** k

export const KIT: Record<PartKind, Kind> = {
  R: {
    name: 'Resistencia', model: 'resistencia', what: 'Frena la corriente. Sin sentido: da igual cómo la pongas.',
    pins: { a: 'una pata', b: 'la otra pata' }, values: [100, 220, 330, 1000, 2200, 4700, 10000, 100000],
    build: (c) => {
      const d: Device = { k: 'R', n: [c.net('a'), c.net('b')], r: c.spec.value ?? 220 }
      const j = c.emit(d)
      const look = { i: 0, w: 0 }
      const tired = patience(1.5)
      return {
        look, kill: () => { d.r = OPEN },
        after: ({ live, h }) => {
          const i = live.i(j)
          look.i = smooth(look.i, i, h, 0.02)
          look.w = smooth(look.w, i * i * d.r, h, 0.05)
          if (tired(look.w > 0.4, h)) return `Disipa ${fmt(look.w, 'W')} y es de 0,25 W: se ha quemado.`
        },
      }
    },
  },
  LED: {
    name: 'LED', model: 'led', what: 'Da luz cuando la corriente entra por la pata larga. Necesita una resistencia que se la limite.',
    pins: { a: 'pata larga (+)', k: 'pata corta (−)' }, colors: ['rojo', 'amarillo', 'verde'],
    build: (c) => {
      const m = LED_COLORS[c.spec.color ?? 'rojo']
      const mid = c.inner()
      const d: Device = { k: 'D', n: [c.net('a'), mid], is: m.is, nf: m.nf }
      const j = c.emit(d)
      const r: Device = { k: 'R', n: [mid, c.net('k')], r: 6 }
      c.emit(r)
      const look: Record<string, number> = { i: 0, hz: 0 }
      const beat = rhythm(look)
      const hot = patience(0.25)
      return {
        look, kill: () => { r.r = OPEN },
        after: ({ live, t, h }) => {
          look.i = smooth(look.i, live.i(j), h, 0.012)
          beat(look.i > 0.0008, t)
          if (hot(look.i > 0.03, h) || look.i > 0.15) return `Pasan ${fmt(look.i, 'A')} y aguanta 20 mA: se ha quemado. Le falta una resistencia en serie.`
        },
      }
    },
  },
  SW: {
    name: 'Pulsador', model: 'pulsador', what: 'Une sus dos lados mientras lo aprietas.',
    pins: { a: 'un lado', b: 'el otro lado' }, knob: { label: 'Pulsador', min: 0, max: 1, start: 0, unit: '', press: true },
    build: (c) => {
      const d: Device = { k: 'R', n: [c.net('a'), c.net('b')], r: OPEN }
      c.emit(d)
      const look = { on: 0 }
      return { look, kill: () => { d.r = OPEN }, turn: (k) => { d.r = k > 0.5 ? 0.05 : OPEN; look.on = k > 0.5 ? 1 : 0 } }
    },
  },
  POT: {
    name: 'Potenciómetro', model: 'potenciometro', what: 'Una resistencia de 10 kΩ con una pata del medio que se desliza de punta a punta.',
    pins: { a: 'extremo izquierdo', w: 'cursor (el del medio)', b: 'extremo derecho' }, knob: { label: 'Mando', min: 0, max: 100, start: 30, unit: '%' },
    build: (c) => {
      const up: Device = { k: 'R', n: [c.net('w'), c.net('a')], r: 5e3 }
      const dn: Device = { k: 'R', n: [c.net('w'), c.net('b')], r: 5e3 }
      const [i, j] = [c.emit(up), c.emit(dn)]
      const look = { turn: 0.3 }
      const hot = patience(0.5)
      return {
        look, kill: () => { up.r = dn.r = OPEN },
        turn: (k) => { look.turn = k / 100; up.r = 20 + 1e4 * look.turn; dn.r = 20 + 1e4 * (1 - look.turn) },
        after: ({ live, h }) => {
          const worst = Math.max(Math.abs(live.i(i)), Math.abs(live.i(j)))
          if (hot(worst > 0.03, h)) return `Pasan ${fmt(worst, 'A')} por el cursor y aguanta unos 10 mA: se ha quemado la pista.`
        },
      }
    },
  },
  LDR: {
    name: 'Fotorresistencia (LDR)', model: 'ldr', what: 'Una resistencia que baja con la luz: de más de 100 kΩ a oscuras a unos cientos de ohmios al sol.',
    pins: { a: 'una pata', b: 'la otra pata' }, knob: { label: 'Luz', min: 0, max: 4, start: 2.5, unit: 'lux', log: true },
    build: (c) => {
      const d: Device = { k: 'R', n: [c.net('a'), c.net('b')], r: 1e4 }
      c.emit(d)
      const look = { lux: 300, r: 1e4 }
      return { look, kill: () => { d.r = OPEN }, turn: (k) => { look.lux = lux(k); look.r = d.r = 15e3 * (look.lux / 10) ** -0.7 } }
    },
  },
  TMP: {
    name: 'Sensor de temperatura TMP36', model: 'tmp36', what: 'Da una tensión según los grados: 0,5 V a 0 °C y 10 mV más por cada grado.',
    pins: { v: 'alimentación (+)', o: 'señal', g: 'masa (−)' }, knob: { label: 'Temperatura', min: -10, max: 60, start: 21, unit: '°C' },
    build: (c) => {
      const s = c.inner()
      const v: Device = { k: 'V', n: [s, c.net('g')], wave: { type: 'dc', v: 0 } }
      const r: Device = { k: 'R', n: [s, c.net('o')], r: 100 }
      c.emit(v); c.emit(r); c.emit({ k: 'R', n: [c.net('v'), c.net('g')], r: 1e5 })
      const look = { deg: 21 }
      const bad = patience(0.2)
      let on = false
      const put = () => { v.wave = { type: 'dc', v: on ? 0.5 + look.deg / 100 : 0 } }
      return {
        look, kill: () => { r.r = OPEN },
        turn: (k) => { look.deg = k; put() },
        after: ({ v: at, h }) => {
          const vcc = at('v') - at('g')
          if ((vcc > 2.5) !== on) { on = vcc > 2.5; put() }
          if (bad(vcc < -1, h)) return 'Está conectado al revés: se calienta y se rompe en segundos.'
        },
      }
    },
  },
  BUZ: {
    name: 'Zumbador', model: 'zumbador', what: 'Una lámina que se dobla con la tensión. Para que suene hay que encender y apagar muchas veces por segundo.',
    pins: { p: 'positivo (+)', n: 'negativo (−)' },
    build: (c) => {
      const d: Device = { k: 'R', n: [c.net('p'), c.net('n')], r: 1500 }
      c.emit(d)
      const look: Record<string, number> = { hz: 0 }
      const beat = rhythm(look)
      return { look, kill: () => { d.r = OPEN }, after: ({ v, t }) => beat(v('p') - v('n') > 1.2, t) }
    },
  },
  NPN: {
    name: 'Transistor PN2222', model: 'transistor', what: 'Un interruptor que se cierra con una corriente pequeña en la base. Aguanta 600 mA.',
    pins: { e: 'emisor', b: 'base', c: 'colector' },
    build: (c) => {
      const [C, B, E] = [c.net('c'), c.net('b'), c.net('e')]
      const open: Device = { k: 'R', n: [C, c.inner()], r: 0.05 }
      c.emit(open)
      const cc = open.n[1]
      const q = c.emit({ k: 'Q', n: [cc, B, E], is: 1e-14, bf: 180, br: 4 })
      // A partir de 45 V entre colector y emisor, el transistor se perfora.
      const burst = c.inner()
      const z = c.emit({ k: 'D', n: [cc, burst], is: 1e-12, nf: 1 })
      c.emit({ k: 'V', n: [burst, E], wave: { type: 'dc', v: 45 } })
      const base: Device = { k: 'R', n: [B, E], r: 1e7 }
      c.emit(base)
      const look = { i: 0, w: 0, peak: 0 }
      let blows = 0
      let over = false
      const hot = patience(0.6)
      return {
        look, kill: () => { open.r = OPEN },
        after: ({ live, v, h }) => {
          const i = live.i(q)
          const vce = v('c') - v('e')
          look.i = smooth(look.i, i, h, 0.02)
          look.w = smooth(look.w, i * vce, h, 0.1)
          look.peak = Math.max(look.peak * Math.exp(-h / 0.5), vce)
          const now = live.i(z) > 1e-3
          if (now && !over) blows++
          over = now
          if (blows >= 2) return `Al cortar la corriente del motor aparece un pico de más de ${Math.round(look.peak)} V y aguanta 40: se ha perforado. Le falta un diodo en paralelo con el motor.`
          if (hot(look.w > 0.7, h)) return `Disipa ${fmt(look.w, 'W')} y aguanta 0,6 W: se ha quemado.`
          if (hot(look.i > 0.7, h)) return `Pasan ${fmt(look.i, 'A')} y aguanta 600 mA: se ha quemado.`
        },
      }
    },
  },
  D: {
    name: 'Diodo 1N4007', model: 'diodo', what: 'Deja pasar la corriente en un solo sentido: sale por el lado de la raya.',
    pins: { a: 'ánodo', k: 'cátodo (la raya)' },
    build: (c) => {
      const mid = c.inner()
      const j = c.emit({ k: 'D', n: [c.net('a'), mid], is: 7e-9, nf: 1.8 })
      const r: Device = { k: 'R', n: [mid, c.net('k')], r: 0.05 }
      c.emit(r)
      const look = { i: 0 }
      const hot = patience(0.3)
      return {
        look, kill: () => { r.r = OPEN },
        after: ({ live, h }) => {
          look.i = smooth(look.i, live.i(j), h, 0.01)
          if (hot(look.i > 1.5, h)) return `Pasan ${fmt(look.i, 'A')} y aguanta 1 A: se ha quemado.`
        },
      }
    },
  },
  MOTOR: {
    name: 'Motor de 6 V', model: 'motor', slow: true, what: 'Cambia corriente por giro. Al arrancar pide mucho más que girando, y al cortarlo suelta un pico de tensión.',
    pins: { a: 'un cable', b: 'el otro cable' },
    build: (c) => {
      // Al girar genera una tensión proporcional a la velocidad: en ella, la inercia es un condensador.
      const [m, e] = [c.inner(), c.inner()]
      const r: Device = { k: 'R', n: [c.net('a'), m], r: 12 }
      const j = c.emit(r)
      c.emit({ k: 'L', n: [m, e], l: 4e-3 })
      c.emit({ k: 'C', n: [e, c.net('b')], c: 8e-3 })
      c.emit({ k: 'F', n: [e, c.net('b')], i: 0.045 })
      const look = { i: 0, rpm: 0, angle: 0 }
      return {
        look, kill: () => { r.r = OPEN },
        after: ({ live, v, h }) => {
          look.i = smooth(look.i, live.i(j), h, 0.02)
          look.rpm = ((live.v(e) - v('b')) / 0.0084) * (60 / (2 * Math.PI))
          look.angle += look.rpm * 6 * h
        },
      }
    },
  },
  SERVO: {
    name: 'Servo SG90', model: 'servo', what: 'Un motor que va al ángulo que le digas. La orden es un pulso: 1,5 ms es el centro.',
    pins: { s: 'señal (naranja)', v: 'alimentación (rojo)', g: 'masa (marrón)' },
    build: (c) => {
      const load: Device = { k: 'SINK', n: [c.net('v'), c.net('g')], wave: { type: 'dc', v: 0.008 } }
      c.emit(load); c.emit({ k: 'R', n: [c.net('s'), c.net('g')], r: 1e5 })
      const look = { angle: 90, goal: 90 }
      let high = 0
      const bad = patience(0.1)
      return {
        look, kill: () => { load.n = [c.net('g'), c.net('g')] },
        after: ({ v, h }) => {
          const vcc = v('v') - v('g')
          if (bad(vcc < -1, h)) return 'Tiene la alimentación al revés: se ha quemado la electrónica de dentro.'
          if (v('s') - v('g') > 2) high += h
          else {
            if (high > 4e-4 && high < 2.6e-3) look.goal = Math.min(180, Math.max(0, ((high * 1e6 - 544) / 1856) * 180))
            high = 0
          }
          const far = vcc > 4 ? look.goal - look.angle : 0
          look.angle += Math.sign(far) * Math.min(Math.abs(far), 500 * h)
          load.wave = { type: 'dc', v: Math.abs(far) > 0.5 ? 0.22 : 0.008 }
        },
      }
    },
  },
  SONAR: {
    name: 'Sensor de distancia HC-SR04', model: 'sonar', what: 'Grita un pitido que no oyes y te dice cuánto tarda el eco: 58 µs por cada centímetro.',
    pins: { v: 'alimentación (+)', t: 'disparo (Trig)', e: 'eco (Echo)', g: 'masa (−)' },
    knob: { label: 'Distancia al obstáculo', min: 3, max: 200, start: 60, unit: 'cm' },
    build: (c) => {
      c.emit({ k: 'R', n: [c.net('v'), c.net('g')], r: 330 }); c.emit({ k: 'R', n: [c.net('t'), c.net('g')], r: 1e5 })
      const echo = output(c, 'e', 'v', 'g', 150)
      const look = { cm: 60 }
      let [high, rise, fall] = [0, Infinity, Infinity]
      let dead = false
      const bad = patience(0.1)
      return {
        look, kill: () => { dead = true; echo(null) }, turn: (k) => { look.cm = k },
        next: () => Math.min(rise, fall),
        after: ({ v, t, h }) => {
          const vcc = v('v') - v('g')
          if (bad(vcc < -1, h)) return 'Tiene la alimentación al revés: se ha quemado.'
          if (dead) return
          if (vcc < 4) { echo(null); rise = fall = Infinity; return }
          if (rise === Infinity && fall === Infinity) echo(0)
          if (v('t') - v('g') > 2) high += h
          else {
            if (high > 9e-6 && fall === Infinity) { rise = t + 460e-6; fall = rise + (look.cm * 2) / 34300 }
            high = 0
          }
          if (t >= rise - 1e-9) { echo(1); rise = Infinity }
          if (t >= fall - 1e-9) { echo(0); fall = Infinity }
        },
      }
    },
  },
  BAT: {
    name: 'Portapilas de 6 V', model: 'portapilas', what: 'Cuatro pilas AA en fila. Da mucha más corriente que la placa: es lo que quieren los motores.',
    pins: { p: 'positivo (rojo)', n: 'negativo (negro)' },
    build: (c) => {
      const m = c.inner()
      c.emit({ k: 'V', n: [m, c.net('n')], wave: { type: 'dc', v: 6 } })
      const r: Device = { k: 'R', n: [m, c.net('p')], r: 0.8 }
      const j = c.emit(r)
      const look = { i: 0 }
      const hot = patience(0.4)
      return {
        look, kill: () => { r.r = OPEN },
        after: ({ live, h }) => {
          look.i = smooth(look.i, live.i(j), h, 0.02)
          if (hot(look.i > 3, h)) return `Están en cortocircuito: salen ${fmt(look.i, 'A')}. Las pilas se calientan y pueden reventar.`
        },
      }
    },
  },
  CE: {
    name: 'Condensador electrolítico', model: 'condensador', slow: true, what: 'Guarda carga. Tiene polaridad: la franja marca el negativo.',
    pins: { p: 'positivo (pata larga)', n: 'negativo (la franja)' }, values: [10e-6, 47e-6, 100e-6, 470e-6, 1000e-6],
    build: (c) => {
      const m = c.inner()
      const r: Device = { k: 'R', n: [c.net('p'), m], r: 0.4 }
      c.emit(r); c.emit({ k: 'C', n: [m, c.net('n')], c: c.spec.value ?? 100e-6 })
      const look = { v: 0 }
      const bad = patience(0.3)
      return {
        look, kill: () => { r.r = OPEN },
        after: ({ v, h }) => {
          look.v = v('p') - v('n')
          if (bad(look.v < -1.5, h)) return 'Tiene la polaridad al revés: se hincha y revienta.'
        },
      }
    },
  },
}
