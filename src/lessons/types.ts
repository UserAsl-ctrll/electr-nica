import type { Circuit, Measure, Part, Timing } from '../circuit/types'
import type { Pick, Question } from '../practices/types'

/** Valor de una medida del circuito en el instante que se está viendo. */
export type At = (m: Measure) => number

/** El símil dibujado: agua que da vueltas por una tubería. Lo mueven los resultados del simulador. */
export interface Water {
  kind: 'tubo' | 'valvula' | 'grifo' | 'deposito' | 'rueda' | 'ramas'
  /** Caudal, de −1 a 1. */
  flow: number
  /** Empuje de la bomba, de 0 a 1. */
  push: number
  /** Paso libre en el tubo o en el grifo, de 0 a 1. */
  open?: number
  /** Nivel del depósito, de 0 a 1. */
  level?: number
  /** Caudal del hilo que abre el grifo o de la segunda rama. */
  side?: number
  /** Qué está pasando, en una frase. */
  note: string
}

export interface Slider {
  label: string
  unit: string
  min: number
  max: number
  start: number
  /** Recorre décadas en vez de sumar: para resistencias y condensadores. */
  log?: boolean
  step?: number
  /** Si solo hay dos posiciones, sus nombres: se dibuja como dos botones. */
  names?: [string, string]
  set: (v: number) => Record<string, Partial<Part>>
}

export interface Read {
  label: string
  unit: string
  get: (at: At, sliders: number[]) => number
}

/** Un circuito de verdad con mandos. Todo lo que enseña sale del mismo simulador que las prácticas. */
export interface Lab {
  circuit: Circuit
  sliders: Slider[]
  reads: Read[]
  /** Si el circuito cambia con el tiempo, cuánto se simula. Se reproduce en bucle a cámara lenta. */
  timing?: Timing
  water?: (at: At, sliders: number[]) => Water
  /** Dibuja una medida al recorrer entero el primer mando (o, con el tiempo, a lo largo de la simulación). */
  curve?: { read: number; title: string }
  /** `by`: una posición de los mandos que lo cumple. */
  goal?: { text: string; by: number[]; ok: (reads: number[], sliders: number[]) => boolean }
}

export type Widget = 'escala' | 'tapa' | 'pendiente' | 'noria' | 'bits' | 'suma' | 'memoria' | 'cpu' | 'gpu' | 'oblea' | 'simbolos' | 'averia'

export interface Lesson {
  /** No cambiar nunca: es la clave del progreso guardado. */
  id: string
  /** Nombre corto para el mapa. */
  title: string
  question: string
  /** Foto de la pieza de la que se habla, en `assets/componentes`. Sin pieza que fotografiar, `sign`. */
  photo?: string
  sign?: string
  /** Una frase para el mapa. */
  hook: string
  /** Explicado como a un niño. */
  idea: string[]
  /** Dónde deja de valer el símil. */
  breaks: string
  /** Qué hacer con el experimento. */
  tryIt: string
  play: Lab | Widget
  /** Lo que pasa por dentro. */
  inside: string[]
  /** Con números. */
  formulas: { f: string; d: string }[]
  example: { ask: string; steps: string[] }
  /** Cómo se fabrica, si es una pieza. */
  made?: string[]
  why: string
  /** Un paso más, para cuando lo anterior ya sea fácil. */
  deep: string[]
  /** La primera opción es la buena; al enseñarla se barajan. */
  check: { ask: string; options: string[]; why: string }
  exam: (pick: Pick) => Question
  /** Prácticas del taller donde se usa. */
  practices: string[]
}

export interface Stage {
  id: string
  title: string
  about: string
  lessons: Lesson[]
}
