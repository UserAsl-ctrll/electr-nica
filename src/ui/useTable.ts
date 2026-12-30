/** La mesa encendida, a ritmo de reloj: avanza la simulación entre fotograma y fotograma y avisa de lo que hay que repintar. */
import { useCallback, useEffect, useRef, useState } from 'react'
import { KIT, type PartSpec } from '../arduino/kit'
import { GLANCE, watcher, type Goal } from '../arduino/missions'
import { Table, type Build } from '../arduino/table'

/** Milisegundos de cálculo por fotograma: el resto queda para dibujar. */
const BUDGET = 11
/** Cada cuánto se refrescan los números, en milisegundos: más rápido no se leen. */
const REFRESH = 120

export const startKnobs = (parts: PartSpec[]) => Object.fromEntries(parts.flatMap((p) => (KIT[p.kind].knob ? [[p.id, KIT[p.kind].knob!.start]] : [])))

export function useTable(paint: (t: Table | null, dt: number) => void) {
  const [table, setTable] = useState<Table | null>(null)
  const [, tick] = useState(0)
  const [met, setMet] = useState<boolean[]>([])
  /** Velocidad pedida y la que de verdad se consigue. */
  const [speed, setSpeed] = useState(1)
  const [real, setReal] = useState(1)
  const [knobs, setKnobs] = useState<Record<string, number>>({})
  const goals = useRef<Goal[]>([])
  const paintNow = useRef(paint)
  paintNow.current = paint

  const on = useCallback((build: Build, code: string | null, watch: Goal[]) => {
    const t = new Table(build, code)
    for (const p of build.parts) if (p.id in knobs) t.turn(p.id, KIT[p.kind].knob?.press ? 0 : knobs[p.id])
    goals.current = watch
    setMet(watch.map(() => false))
    setTable(t)
    return t
  }, [knobs])
  const off = useCallback(() => { setTable(null); paintNow.current(null, 0) }, [])
  const turn = (id: string, k: number) => {
    setKnobs((all) => ({ ...all, [id]: k }))
    table?.turn(id, k)
  }

  useEffect(() => {
    if (!table) return
    const watch = watcher(goals.current)
    let [frame, last, shown, glance, ratio] = [0, performance.now(), 0, 0, 1]
    const step = (now: number) => {
      frame = requestAnimationFrame(step)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const end = table.t + dt * speed
      const from = table.t
      const start = performance.now()
      while (table.t < end - 1e-9 && performance.now() - start < BUDGET) {
        table.advance(Math.min(0.002, end - table.t))
        if (table.t >= glance) { glance = table.t + GLANCE; watch(table) }
      }
      ratio += ((table.t - from) / Math.max(1e-6, dt) - ratio) * 0.05
      paintNow.current(table, table.t - from)
      if (now - shown > REFRESH) {
        shown = now
        setMet([...watch(table)])
        setReal(ratio)
        tick((n) => n + 1)
      }
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [table, speed])

  return { table, on, off, met, speed, setSpeed, real, knobs, setKnobs, turn }
}
