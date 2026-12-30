import { CATALOG } from '../circuit/catalog'
import type { Circuit } from '../circuit/types'
import { altavoz } from './altavoz'
import { consola } from './consola'
import { dron } from './dron'
import { gafas } from './gafas'
import { placa } from './placa'
import { robot } from './robot'
import type { DeviceId, Practice, Task } from './types'
import { vga } from './vga'

export interface DeviceInfo {
  id: DeviceId
  name: string
  /** Qué parte de la electrónica se aprende abriéndolo. */
  about: string
  practices: Practice[]
}

/** El robot abre el taller; los demás van en orden de dificultad. Añadir una práctica es añadir una entrada a uno de estos archivos. */
const RAW: DeviceInfo[] = [
  { id: 'robot', name: 'Robot rastreador', about: 'Motores, sensores y control. Cada reparación se demuestra en la pista.', practices: robot },
  { id: 'consola', name: 'Consola ESP32', about: 'Ley de Ohm, entradas digitales, divisores y alimentación.', practices: consola },
  { id: 'vga', name: 'Tarjeta gráfica VGA', about: 'Tiempos RC, señales rápidas y paso de digital a analógico.', practices: vga },
  { id: 'dron', name: 'Dron', about: 'Potencia: motores, transistores, filtros y convertidores.', practices: dron },
  { id: 'gafas', name: 'Gafas inteligentes', about: 'Sensores, bajo consumo y amplificación de señales pequeñas.', practices: gafas },
  { id: 'altavoz', name: 'Altavoz Bluetooth', about: 'Audio: volumen, filtros, osciladores y amplificadores de potencia.', practices: altavoz },
  { id: 'placa', name: 'Placa base', about: 'Buses, pistas rápidas, mucha corriente y alimentación de respaldo.', practices: placa },
]

/** Une cada número con su unidad para que nunca queden en líneas distintas. */
const tie = (s: string) => s.replace(/(\d) (?=(?:[kMGmµnp]?(?:V|A|Ω|F|H|W|s|Hz|Ah)|%)(?![\p{L}]))/gu, '$1\u00a0')

export const DEVICES: DeviceInfo[] = RAW.map((d) => ({
  ...d,
  practices: d.practices.map((p) => ({
    ...p, title: tie(p.title), brief: tie(p.brief), real: tie(p.real), idea: p.idea.map(tie), hints: p.hints.map(tie),
  })),
}))

export const PRACTICES = DEVICES.flatMap((d) => d.practices.map((practice) => ({ practice, device: d })))
export const findPractice = (id: string) => PRACTICES.find((p) => p.practice.id === id)

/**
 * Recupera una placa guardada. Las piezas del aparato se toman siempre de la práctica actual, y del
 * guardado solo lo que el alumno puede cambiar: así se puede corregir una práctica sin romper progresos.
 */
export function resume(p: Task, saved: Circuit): Circuit {
  const old = new Map(saved.parts.map((part) => [part.id, part]))
  const parts = p.start.parts.filter((part) => part.fixed || old.has(part.id)).map((part) => {
    const s = old.get(part.id)
    if (!s) return part
    const mine = { ...part, x: s.x, y: s.y, rot: s.rot }
    if (part.duty !== undefined) mine.duty = s.duty ?? part.duty
    if (part.knobs) mine.knobs = { ...part.knobs, ...s.knobs }
    if (!part.sealed) {
      mine.value = s.value
      mine.model = s.model
      mine.on = s.on
      mine.wave = s.wave
      mine.p = part.p || s.p ? { ...part.p, ...s.p } : undefined
    }
    return mine
  })
  const own = saved.parts.filter((s) => !s.fixed && !parts.some((q) => q.id === s.id))
  const all = [...parts, ...own]
  const pins = new Set(all.flatMap((q) => Object.keys(CATALOG[q.kind].pins).map((t) => `${q.id}.${t}`)))
  return { parts: all, wires: saved.wires.filter(([a, b]) => pins.has(a) && pins.has(b)) }
}

/** Punto de partida con la solución de referencia aplicada. */
export function solved(p: Pick<Practice, 'start' | 'solution'>): Circuit {
  const { add = [], set = {}, wires = [], cut = [] } = p.solution
  const isCut = (a: string, b: string) => cut.some(([x, y]) => (x === a && y === b) || (x === b && y === a))
  return {
    parts: [...p.start.parts.map((part) => ({ ...part, ...set[part.id] })), ...add],
    wires: [...p.start.wires.filter(([a, b]) => !isCut(a, b)), ...wires],
  }
}
