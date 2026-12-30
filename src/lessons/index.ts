/** El camino completo, en orden. Añadir una lección es añadir una entrada a uno de estos archivos. */
import { electricidad } from './electricidad'
import { matematicas } from './matematicas'
import { ordenador } from './ordenador'
import { piezas } from './piezas'
import { proyectos } from './proyectos'
import type { Stage } from './types'

export const STAGES: Stage[] = [
  { id: 'electricidad', title: 'Qué es la electricidad', about: 'Desde cero. Solo hace falta haber visto agua, canicas y un tobogán.', lessons: electricidad },
  { id: 'matematicas', title: 'Las cuentas que hacen falta', about: 'Ni una más. Cada una se aprende con el circuito que la necesita.', lessons: matematicas },
  { id: 'piezas', title: 'Las piezas', about: 'Qué hace cada una, cómo es por dentro y cómo se fabrica.', lessons: piezas },
  { id: 'ordenador', title: 'De un transistor a un ordenador', about: 'Con un interruptor que mueve a otro interruptor se llega hasta una GPU.', lessons: ordenador },
  { id: 'proyectos', title: 'Tus propios circuitos', about: 'Leer los de otros, encontrar averías y diseñar los tuyos.', lessons: proyectos },
]
export const LESSONS = STAGES.flatMap((s) => s.lessons)
export const lessonKey = (id: string) => `tema-${id}`
export const findLesson = (hash: string) => {
  const stage = STAGES.find((s) => s.lessons.some((l) => lessonKey(l.id) === hash))
  return stage && { stage, lesson: stage.lessons.find((l) => lessonKey(l.id) === hash)! }
}
