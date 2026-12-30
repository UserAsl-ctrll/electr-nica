/** Reproduce una carrera ya calculada: pausar o ir despacio no cambia el resultado. */
import { useEffect, useState } from 'react'
import type { Run } from '../circuit/run'

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function usePlayback(run: Run | undefined, active: boolean) {
  const [time, setTime] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [slow, setSlow] = useState(false)
  const last = run ? run.t.length - 1 : 0
  const stop = run ? run.t[last] : 0

  useEffect(() => {
    if (!playing || !stop || !active) return
    let frame = 0
    let before = performance.now()
    const tick = (now: number) => {
      // El reloj del fotograma puede ir algo por detrás del que se leyó al arrancar.
      const dt = Math.min(0.1, Math.max(0, now - before) / 1000) * (slow ? 0.1 : 1)
      before = now
      setTime((t) => Math.min(stop, t + dt))
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, slow, stop, active])

  const done = stop > 0 && time >= stop
  return {
    /** Muestra que se está viendo. */
    k: stop ? Math.min(last, Math.round((time / stop) * last)) : 0,
    time,
    stop,
    playing: playing && !done,
    slow,
    setSlow,
    /** Empieza la carrera desde el principio; sin animación, enseña el final. */
    start: () => {
      const s = still()
      setTime(s ? 1e9 : 0)
      setPlaying(!s)
    },
    toggle: () => {
      if (done) setTime(0)
      setPlaying(done || !playing)
    },
    go: (t: number) => {
      setPlaying(false)
      setTime(t)
    },
  }
}
export type Playback = ReturnType<typeof usePlayback>
