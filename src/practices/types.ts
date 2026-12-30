import type { Bench, Circuit, Kind, Part, Pin, Wire } from '../circuit/types'

export type DeviceId = 'consola' | 'dron' | 'vga' | 'gafas' | 'placa' | 'altavoz' | 'robot'

/** Una pregunta con número. La respuesta nunca es cero: se corrige por error relativo. */
export interface Question {
  text: string
  answer: number
  unit: string
  /** Error relativo admitido. */
  tol?: number
  /** Cuenta resuelta, para enseñarla al corregir. */
  why: string
}

/** Sorteo de datos para que cada examen salga con números distintos. */
export type Pick = <T>(options: T[]) => T

/** Lo que necesita el banco para funcionar. Lo cumplen las prácticas y los proyectos libres. */
export interface Task {
  /** No cambiar nunca: es la clave del progreso guardado. */
  id: string
  start: Circuit
  /** Piezas que se pueden sacar del cajón. */
  tray: Kind[]
  /** Datos con los que salen del cajón ciertas piezas (por ejemplo, bobinas de alta corriente). */
  stock?: Partial<Record<Kind, Partial<Part>>>
  bench: Bench
  /** Dónde empieza la punta roja. */
  probe: Pin
}

export interface Practice extends Task {
  title: string
  /** Pieza del aparato que se toca para entrar. */
  piece: string
  /** Lo que sabrás hacer al terminar. */
  skill: string
  brief: string
  idea: string[]
  formulas: { f: string; d: string }[]
  hints: string[]
  /** Qué cambia al montarlo con piezas reales. */
  real: string
  /** Una solución válida. Los tests exigen que funcione y que el punto de partida no. */
  solution: { add?: Part[]; set?: Record<string, Partial<Part>>; wires?: Wire[]; cut?: Wire[] }
  exam: (pick: Pick) => Question
}
