import type { Transient, Wave } from '../engine/types'
import type { Bot, Ride } from '../robot/types'

export type Kind =
  | 'R' | 'C' | 'L' | 'D' | 'LED' | 'PD' | 'ZENER' | 'NMOS' | 'PMOS' | 'NPN' | 'PNP' | 'POT' | 'OA' | 'LDO' | 'SW' | 'MOTOR' | 'LOAD' | 'LINE' | 'HB' | 'FT'
  | 'GND' | 'RAIL' | 'PIN' | 'IN' | 'CHIP' | 'MIC' | 'ISRC'

/** Una pieza sobre la placa. Solo datos: se guarda tal cual en el cuaderno. */
export interface Part {
  id: string
  kind: Kind
  x: number
  y: number
  /** Giros de 90° en sentido horario. */
  rot?: number
  /** Ohmios, faradios, henrios, voltios o amperios según el tipo. */
  value?: number
  model?: string
  label?: string
  /** Pertenece al aparato: no se puede quitar. */
  fixed?: boolean
  /** Pertenece al aparato y además su valor no se toca. */
  sealed?: boolean
  on?: boolean
  wave?: Wave
  /** Ciclo de trabajo ajustable de un conmutador (0 a 1). */
  duty?: number
  /** Ajustes del programa que lleva el chip: ganancias, velocidad… */
  knobs?: Record<string, number>
  /** Parámetros internos: resistencia de salida, límites, etc. */
  p?: Record<string, number>
}

/** Terminal: "R1.a" */
export type Pin = string
export type Wire = [Pin, Pin]

export interface Circuit {
  parts: Part[]
  wires: Wire[]
}

export interface Scenario {
  name: string
  set?: Record<string, Partial<Part>>
  /** Cambios en el robot: más peso, menos agarre… */
  bot?: Partial<Bot>
}

/**
 * Lo que se mide del robot en la pista: `dist`, metros avanzados; `dev`, metros a un lado de la línea;
 * `speed`, m/s; `resets`, reinicios del chip.
 */
export type BotSignal = 'dist' | 'dev' | 'speed' | 'resets'
export type Measure = { v: Pin | [Pin, Pin] } | { i: string } | { p: string } | { bot: BotSignal }

export interface Check {
  label: string
  measure: Measure
  /** Cómo se resume la señal en la ventana de medida. En continua da igual. */
  stat?: 'avg' | 'max' | 'min' | 'pp' | 'cross' | 'flips'
  /** Para `cross`: nivel que hay que alcanzar; el resultado es el instante. Para `flips`: nivel que se cuenta al cruzarlo. */
  level?: number
  min?: number
  max?: number
  /** Condiciones en las que se comprueba. Por defecto, todas. */
  in?: string[]
}

export interface Timing extends Transient {
  /** Inicio de la ventana de medida, cuando ya ha pasado el arranque. */
  from: number
}

export interface Bench {
  scenarios: Scenario[]
  checks: Check[]
  timing?: Timing
  /** Si la placa va montada en un robot: pista, ruedas, sensores y programa. */
  ride?: Ride
}
