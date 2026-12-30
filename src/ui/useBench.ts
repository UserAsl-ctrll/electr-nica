/** Estado del banco: la placa, su historial y las averías. Toda edición pasa por aquí. */
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react'
import { bodyBox, CATALOG, pinPosition } from '../circuit/catalog'
import { COLS, ROWS } from '../circuit/route'
import { evaluate } from '../circuit/run'
import type { Circuit, Kind, Part, Pin } from '../circuit/types'
import { resume } from '../practices'
import type { Task } from '../practices/types'
import { getEntry, recordFail, recordSolved, saveDraft } from '../progress/store'

const extent = (p: Part) => {
  const [x0, y0, x1, y1] = bodyBox(p)
  const pins = Object.keys(CATALOG[p.kind].pins).map((n) => pinPosition(p, n))
  return [Math.min(x0, ...pins.map((q) => q[0])), Math.min(y0, ...pins.map((q) => q[1])), Math.max(x1, ...pins.map((q) => q[0])), Math.max(y1, ...pins.map((q) => q[1]))]
}
const inside = (p: Part) => {
  const [x0, y0, x1, y1] = extent(p)
  return x0 >= 0 && y0 >= 0 && x1 <= COLS && y1 <= ROWS
}
const overlap = (a: Part, b: Part, gap = 0) => {
  const [ax0, ay0, ax1, ay1] = extent(a)
  const [bx0, by0, bx1, by1] = extent(b)
  return ax0 - gap <= bx1 && bx0 <= ax1 + gap && ay0 - gap <= by1 && by0 <= ay1 + gap
}
const fits = (p: Part, all: Part[], gap = 0) => inside(p) && !all.some((q) => q.id !== p.id && overlap(p, q, gap))

/** Hueco libre más cercano al centro. */
function place(part: Part, all: Part[]): Part {
  let best: Part | null = null
  let score = Infinity
  for (const gap of [1, 0])
    if (!best)
      for (let y = 1; y < ROWS; y++)
        for (let x = 1; x < COLS; x++) {
          const p = { ...part, x, y }
          const d = Math.abs(x - COLS / 2) + Math.abs(y - ROWS / 2)
          if (d < score && fits(p, all, gap)) {
            best = p
            score = d
          }
        }
  return best ?? { ...part, x: 16, y: 10 }
}

/** Una pieza tal como sale del cajón. */
export const fresh = (practice: Task, kind: Kind): Part => ({
  id: '', kind, x: 0, y: 0, value: CATALOG[kind].start, model: CATALOG[kind].models?.[0], ...practice.stock?.[kind],
})

const load = (p: Task) => {
  const draft = getEntry(p.id)?.draft
  return draft ? resume(p, draft) : p.start
}

export function useBench(practice: Task) {
  const [history, setHistory] = useState(() => ({ past: [] as Circuit[], now: load(practice), future: [] as Circuit[] }))
  const [on, setOn] = useState(false)
  const circuit = history.now

  const deferred = useDeferredValue(circuit)
  const report = useMemo(() => (on ? evaluate(deferred, practice.bench) : null), [on, deferred, practice])

  const edit = useCallback((change: (c: Circuit) => Circuit, keep = true) => {
    setHistory((h) => {
      const now = change(h.now)
      return now === h.now ? h : { past: keep ? [...h.past.slice(-80), h.now] : h.past, now, future: [] }
    })
  }, [])

  useEffect(() => {
    if (circuit !== practice.start || getEntry(practice.id)?.draft) saveDraft(practice.id, circuit)
  }, [circuit, practice])

  useEffect(() => {
    if (report?.passed) recordSolved(practice.id, deferred)
  }, [report, deferred, practice])

  return {
    circuit,
    report,
    on,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    power() {
      if (!on && practice.bench.checks.length && !evaluate(circuit, practice.bench).passed) recordFail(practice.id)
      setOn(!on)
    },
    undo: () => setHistory((h) => (h.past.length ? { past: h.past.slice(0, -1), now: h.past[h.past.length - 1], future: [h.now, ...h.future] } : h)),
    redo: () => setHistory((h) => (h.future.length ? { past: [...h.past, h.now], now: h.future[0], future: h.future.slice(1) } : h)),
    reset() {
      setOn(false)
      edit(() => practice.start)
    },
    /** Cambia la placa entera. Se puede deshacer. */
    load: (c: Circuit) => edit(() => c),
    add(kind: Kind): string {
      const spec = CATALOG[kind]
      let n = 1
      while (circuit.parts.some((p) => p.id === `${spec.ref}${n}`)) n++
      const id = `${spec.ref}${n}`
      edit((c) => ({ ...c, parts: [...c.parts, place({ ...fresh(practice, kind), id }, c.parts)] }))
      return id
    },
    set: (id: string, change: Partial<Part>) => edit((c) => ({ ...c, parts: c.parts.map((p) => (p.id === id ? { ...p, ...change } : p)) })),
    /** Mueve sin tocar el historial; `begin` lo apunta una sola vez por arrastre. */
    begin: () => setHistory((h) => ({ past: [...h.past.slice(-80), h.now], now: h.now, future: [] })),
    move: (id: string, x: number, y: number) =>
      edit((c) => {
        const old = c.parts.find((p) => p.id === id)!
        const p = { ...old, x, y }
        return (x === old.x && y === old.y) || !fits(p, c.parts) ? c : { ...c, parts: c.parts.map((q) => (q.id === id ? p : q)) }
      }, false),
    rotate: (id: string) =>
      edit((c) => {
        const old = c.parts.find((p) => p.id === id)!
        const turned = { ...old, rot: ((old.rot ?? 0) + 1) % 4 }
        const p = fits(turned, c.parts) ? turned : { ...place(turned, c.parts.filter((q) => q.id !== id)) }
        return { ...c, parts: c.parts.map((q) => (q.id === id ? p : q)) }
      }),
    remove: (id: string) =>
      edit((c) => ({ parts: c.parts.filter((p) => p.id !== id), wires: c.wires.filter(([a, b]) => !a.startsWith(`${id}.`) && !b.startsWith(`${id}.`)) })),
    connect: (a: Pin, b: Pin) =>
      edit((c) => (a === b || c.wires.some(([p, q]) => (p === a && q === b) || (p === b && q === a)) ? c : { ...c, wires: [...c.wires, [a, b]] })),
    cut: (i: number) => edit((c) => ({ ...c, wires: c.wires.filter((_, j) => j !== i) })),
  }
}
export type Bench = ReturnType<typeof useBench>
