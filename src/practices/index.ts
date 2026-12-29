import type { Circuit } from '../circuit/types'
import { consola } from './consola'
import { dron } from './dron'
import { gafas } from './gafas'
import type { DeviceId, Practice } from './types'
import { vga } from './vga'

export interface DeviceInfo {
  id: DeviceId
  name: string
  /** Qué parte de la electrónica se aprende abriéndolo. */
  about: string
  practices: Practice[]
}

/** En orden de dificultad. Añadir una práctica es añadir una entrada a uno de estos archivos. */
export const DEVICES: DeviceInfo[] = [
  { id: 'consola', name: 'Consola ESP32', about: 'Ley de Ohm, entradas digitales, divisores y alimentación.', practices: consola },
  { id: 'vga', name: 'Tarjeta gráfica VGA', about: 'Tiempos RC, señales rápidas y paso de digital a analógico.', practices: vga },
  { id: 'dron', name: 'Dron', about: 'Potencia: motores, transistores, filtros y convertidores.', practices: dron },
  { id: 'gafas', name: 'Gafas inteligentes', about: 'Sensores, bajo consumo y amplificación de señales pequeñas.', practices: gafas },
]

export const PRACTICES = DEVICES.flatMap((d) => d.practices.map((practice) => ({ practice, device: d })))
export const findPractice = (id: string) => PRACTICES.find((p) => p.practice.id === id)

/** Punto de partida con la solución de referencia aplicada. */
export function solved(p: Practice): Circuit {
  const { add = [], set = {}, wires = [], cut = [] } = p.solution
  const isCut = (a: string, b: string) => cut.some(([x, y]) => (x === a && y === b) || (x === b && y === a))
  return {
    parts: [...p.start.parts.map((part) => ({ ...part, ...set[part.id] })), ...add],
    wires: [...p.start.wires.filter(([a, b]) => !isCut(a, b)), ...wires],
  }
}
