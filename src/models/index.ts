import type { DeviceId } from '../practices/types'
import { robot } from './robot'
import type { Model, Piece } from './types'

/** Añadir un aparato: `with piece(...)` en su modelo de `render/`, `python modelo.py <id>` y su entrada aquí. */
export const MODELS: Partial<Record<DeviceId, Model>> = { robot }
export const modelKey = (id: string) => `desmonta-${id}`
export const findModel = (hash: string) => Object.values(MODELS).find((m) => modelKey(m.id) === hash)

const names = (m: Model, ids: string[]) => ids.map((id) => m.pieces.find((p) => p.id === id)!.name)

/** Qué impide quitar una pieza: las que se apoyan en ella y siguen puestas, salvo las que se van con ella. */
export function blocking(m: Model, off: ReadonlySet<string>, id: string): string[] {
  return names(m, m.pieces.filter((p) => p.needs?.includes(id) && p.on !== id && !off.has(p.id)).map((p) => p.id))
}
/** Qué falta para poner una pieza. Lo que va encima de otra se puede poner aunque esa otra esté fuera. */
export function missing(m: Model, off: ReadonlySet<string>, p: Piece): string[] {
  return names(m, (p.needs ?? []).filter((n) => off.has(n) && p.on !== n))
}
/** Orden para desmontarlo entero, de fuera hacia dentro. */
export const teardown = (m: Model) => m.pieces.filter((p) => p.id !== m.base).reverse().map((p) => p.id)
