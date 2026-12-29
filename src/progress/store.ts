/** Cuaderno del alumno. Vive en el navegador; sin servidor y sin cuentas. */
import { useSyncExternalStore } from 'react'
import type { Circuit } from '../circuit/types'

export interface Entry {
  /** Veces que se ha dado corriente sin cumplir. */
  fails: number
  /** Placa a medias. */
  draft?: Circuit
  /** Placa que cumplió todos los objetivos. */
  solved?: { at: string; circuit: Circuit }
  /** Aciertos seguidos en el examen y fecha del próximo repaso (AAAA-MM-DD). */
  exam?: { level: number; due: string }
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

function update(id: string, change: (e: Entry) => Partial<Entry>) {
  const old = state[id] ?? { fails: 0 }
  state = { ...state, [id]: { ...old, ...change(old) } }
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    // Sin almacenamiento (modo privado) se sigue pudiendo practicar.
  }
  listeners.forEach((l) => l())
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
