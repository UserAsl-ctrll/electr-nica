/** Cuaderno del alumno. Vive en el navegador; sin servidor y sin cuentas. */
import { useSyncExternalStore } from 'react'
import type { PartSpec } from '../arduino/kit'
import type { Check, Circuit } from '../circuit/types'

/** Un proyecto del alumno: la mesa libre que él ha abierto. */
export interface Project {
  name: string
  /** Encargo del que salió. */
  from: string
  /** Segundos que se simulan; 0 si nada cambia con el tiempo. */
  span: number
  /** Objetivos que se ha puesto él. */
  goals: Check[]
}

export interface Entry {
  /** Veces que se ha dado corriente sin cumplir. */
  fails: number
  /** Placa a medias. */
  draft?: Circuit
  /** Placa que cumplió todos los objetivos. */
  solved?: { at: string; circuit: Circuit }
  /** Aciertos seguidos en el examen y fecha del próximo repaso (AAAA-MM-DD). */
  exam?: { level: number; due: string }
  project?: Project
  /** Mejores marcas con el aparato en 3D. */
  model?: { built?: Built; found?: number }
  table?: TableEntry
}

/** Un montaje de la mesa de Arduino: cómo se dejó y qué se ha conseguido con él. */
export interface TableEntry {
  parts?: PartSpec[]
  wires?: [string, string][]
  code?: string
  /** Fechas en las que se cumplieron los objetivos y el reto. */
  done?: string
  dared?: string
}

export interface Built {
  seconds: number
  errors: number
}
export type Progress = Record<string, Entry>

const KEY = 'destripa:cuaderno:v1'
/** Días hasta el siguiente repaso según los aciertos seguidos. */
const GAPS = [1, 3, 7, 16, 35, 90]

const read = (): Progress => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}')
  } catch {
    return {}
  }
}

let state = read()
const listeners = new Set<() => void>()

function save(next: Progress) {
  state = next
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    // Sin almacenamiento (modo privado) se sigue pudiendo practicar.
  }
  listeners.forEach((l) => l())
}
function update(id: string, change: (e: Entry) => Partial<Entry>) {
  const old = state[id] ?? { fails: 0 }
  save({ ...state, [id]: { ...old, ...change(old) } })
}

export const useProgress = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )

export const getEntry = (id: string): Entry | undefined => state[id]
export const saveDraft = (id: string, draft: Circuit) => update(id, () => ({ draft }))
export const recordFail = (id: string) => update(id, (e) => ({ fails: e.fails + 1 }))
export const recordSolved = (id: string, circuit: Circuit) =>
  update(id, (e) => ({ solved: { at: e.solved?.at ?? today(), circuit }, draft: circuit }))

const better = (a: Built, b?: Built) => !b || a.errors < b.errors || (a.errors === b.errors && a.seconds < b.seconds)
/** Guarda la marca solo si mejora la anterior: primero cuentan los errores y luego el tiempo. */
export const recordModel = (id: string, m: { built?: Built; found?: number }) =>
  update(id, ({ model: old = {} }) => ({
    model: { built: m.built && better(m.built, old.built) ? m.built : old.built, found: Math.max(m.found ?? 0, old.found ?? 0) },
  }))

export const recordTable = (id: string, change: TableEntry) => update(id, (e) => ({ table: { ...e.table, ...change } }))

export function createProject(project: Project): string {
  const id = `proyecto-${Date.now().toString(36)}`
  update(id, () => ({ project }))
  return id
}
export const changeProject = (id: string, change: Partial<Project>) => update(id, (e) => ({ project: { ...e.project!, ...change } }))
export function removeProject(id: string) {
  const { [id]: _, ...rest } = state
  save(rest)
}

export function nextExam(level: number, right: boolean, from = new Date()): { level: number; due: string } {
  const next = right ? level + 1 : 0
  const due = new Date(from)
  due.setDate(due.getDate() + (right ? GAPS[Math.min(next - 1, GAPS.length - 1)] : 1))
  return { level: next, due: isoDay(due) }
}
export const recordExam = (id: string, right: boolean) => update(id, (e) => ({ exam: nextExam(e.exam?.level ?? 0, right) }))

export function isoDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export const today = () => isoDay(new Date())

export type Status = 'pendiente' | 'reparado' | 'dominado'
export function statusOf(e?: Entry): Status {
  if (!e?.solved) return 'pendiente'
  return e.exam && e.exam.level > 0 ? 'dominado' : 'reparado'
}
export const isDue = (e?: Entry) => !!e?.exam && e.exam.due <= today()
