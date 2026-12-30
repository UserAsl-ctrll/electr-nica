import type { CourseId } from './course'
import type { ProgramId } from './brain'

/** El robot, en unidades del sistema internacional. Lo marcado con * es una estimación, no un dato de fabricante. */
export interface Bot {
  /** Masa. */
  m: number
  /** Inercia al girar sobre sí mismo*. */
  inertia: number
  /** Radio de la rueda y distancia entre ruedas. */
  r: number
  track: number
  /** Agarre de la goma con el suelo* y parte del peso que cae sobre las ruedas. */
  mu: number
  load: number
  /** Rozamiento de la rueda loca* y su distancia al eje. */
  muC: number
  castor: number
  /** Sensores: distancia por delante del eje y separación entre los dos. */
  ahead: number
  apart: number
}

/** Cómo se une la placa al robot. */
export interface Ride {
  course: CourseId
  /** Motores (o entradas del puente) de la rueda izquierda y la derecha. Sin ellos, manda el programa. */
  wheels?: [string, string]
  /** Tensión del puente interno, si las ruedas no están dibujadas en la placa. */
  volts?: number
  /** Sensores de línea izquierdo y derecho. */
  eyes?: [string, string]
  brain?: {
    program: ProgramId
    /** Terminal que lo alimenta: por debajo de 2,7 V se reinicia. */
    supply?: string
    /** Pieza que guarda los ajustes. */
    knobs?: string
    /** Salidas que van a las ruedas izquierda y derecha. */
    out?: string[]
    /** Tensión de esas salidas a 1. Por defecto, 3,3 V. */
    logic?: number
    /** Pieza que entrega la posición de la línea y terminal por el que la lee. */
    line?: string
    reads?: string
  }
  bot?: Partial<Bot>
}
