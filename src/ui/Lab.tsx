/** Un circuito pequeño con mandos: a un lado el símil, al otro el esquema, y debajo los números del simulador. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { fmt } from '../circuit/format'
import { applyScenario, runScenario, type Run } from '../circuit/run'
import type { At, Lab as Data, Slider } from '../lessons/types'
import { Board } from './Board'
import { Scope, ticks } from './Scope'
import { Water } from './Water'

/** Lo que dura una vuelta de la simulación en pantalla, en segundos. */
const LOOP = 6

export function simulate(lab: Data, values: number[]): Run {
  const circuit = lab.sliders.reduce((c, s, i) => applyScenario(c, { name: '', set: s.set(values[i]) }), lab.circuit)
  return runScenario(circuit, { name: '' }, lab.timing)
}
export const readAt = (run: Run, k: number): At => (m) => run.signal(m, k)

const round = (v: number, s: Slider) => (s.log ? Number(v.toPrecision(2)) : Number((Math.round(v / (s.step ?? 1)) * (s.step ?? 1)).toPrecision(6)))
const toValue = (s: Slider, f: number) => round(s.log ? s.min * (s.max / s.min) ** f : s.min + f * (s.max - s.min), s)
const toRatio = (s: Slider, v: number) => (s.log ? Math.log(v / s.min) / Math.log(s.max / s.min) : (v - s.min) / (s.max - s.min))

export function show(v: number, unit: string): string {
  if (!Number.isFinite(v) || Math.abs(v) > 1e9) return '—'
  if (['', '%', 'h', 'rpm', '×'].includes(unit)) return `${v.toLocaleString('es', { maximumSignificantDigits: 3 })}${unit ? ` ${unit}` : ''}`
  return fmt(v, unit)
}

export function Knob({ s, v, onChange }: { s: Slider; v: number; onChange: (v: number) => void }) {
  if (s.names)
    return (
      <div className="field" role="group" aria-label={s.label}>
        <span className="name">{s.label}</span>
        <div className="segment">
          {s.names.map((n, i) => <button key={n} type="button" aria-pressed={v === i} onClick={() => onChange(i)}>{n}</button>)}
        </div>
      </div>
    )
  const steps = s.log ? 400 : Math.round((s.max - s.min) / (s.step ?? 1))
  return (
    <label className="field">
      <span className="name">{s.label}: <b>{show(v, s.unit)}</b></span>
      <input type="range" min={0} max={steps} value={Math.round(toRatio(s, v) * steps)} aria-valuetext={show(v, s.unit)}
        onChange={(e) => onChange(toValue(s, Number(e.target.value) / steps))} />
    </label>
  )
}

/** Gráfica de una medida al recorrer un mando entero. */
function Curve({ s, unit, points, at }: { s: Slider; unit: string; points: [number, number][]; at: [number, number] }) {
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(600)
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, e.contentRect.width)))
    ro.observe(box.current!)
    return () => ro.disconnect()
  }, [])
  const H = 220
  const L = 66
  const ys = points.map((p) => p[1])
  const lo = Math.min(0, ...ys)
  const hi = Math.max(...ys) * 1.08 || 1
  const X = (v: number) => L + toRatio(s, v) * (w - L - 16)
  const Y = (v: number) => 12 + (1 - (v - lo) / (hi - lo)) * (H - 40)
  const n = Math.max(3, Math.floor(w / 120))
  const tx = s.log
    ? Array.from({ length: 12 }, (_, i) => 10 ** (Math.ceil(Math.log10(s.min) - 1e-9) + i)).filter((v) => v <= s.max * 1.001)
    : ticks(s.min, s.max, n)
  return (
    <div className="scope" ref={box}>
      <svg width={w} height={H} role="img" aria-label={`Con ${show(at[0], s.unit)}, ${show(at[1], unit)}`}>
        {ticks(lo, hi, 4).map((v) => (
          <g key={v}><path d={`M${L} ${Y(v)}H${w - 16}`} className="grid" /><text x={L - 8} y={Y(v) + 4} textAnchor="end">{show(v, unit)}</text></g>
        ))}
        {tx.map((v) => (
          <g key={v}><path d={`M${X(v)} 12V${H - 28}`} className="grid" /><text x={X(v)} y={H - 9} textAnchor={X(v) > w - 40 ? 'end' : 'middle'}>{show(v, s.unit)}</text></g>
        ))}
        <path d={points.map(([x, y], i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join('')} className="signal" />
        <path d={`M${X(at[0])} 12V${H - 28}`} className="cross" />
        <circle cx={X(at[0])} cy={Y(at[1])} r={6} className="here" />
      </svg>
    </div>
  )
}

export function Lab({ lab }: { lab: Data }) {
  const [values, setValues] = useState(() => lab.sliders.map((s) => s.start))
  const run = useMemo(() => simulate(lab, values), [lab, values])
  const last = run.t.length - 1
  const from = run.from
  const [phase, setPhase] = useState(0)
  const [playing, setPlaying] = useState(() => !!lab.timing && !window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  useEffect(() => {
    if (!playing || !lab.timing) return
    let frame = 0
    let before = 0
    const tick = (now: number) => {
      const dt = before ? Math.min(0.1, (now - before) / 1000) : 0
      before = now
      setPhase((p) => (p + dt / LOOP) % 1)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, lab])

  const k = lab.timing ? from + Math.round(phase * (last - from)) : 0
  const at = readAt(run, k)
  const reads = lab.reads.map((r) => r.get(at, values))
  const curve = lab.curve
  const rest = values.slice(1).join()
  const points = useMemo(() => {
    if (!curve || lab.timing) return []
    const s = lab.sliders[0]
    return Array.from({ length: 81 }, (_, i): [number, number] => {
      const v = s.log ? s.min * (s.max / s.min) ** (i / 80) : s.min + (i / 80) * (s.max - s.min)
      const all = [v, ...values.slice(1)]
      return [v, lab.reads[curve.read].get(readAt(simulate(lab, all), 0), all)]
    })
  }, [lab, curve, rest])
  const signal = useMemo(() => (j: number) => (curve ? lab.reads[curve.read].get(readAt(run, j), values) : 0), [lab, curve, run, values])
  const fault = Object.values(run.faults)[0]
  const done = lab.goal?.ok(reads, values)
  const shown = { ...lab.circuit, parts: run.parts }

  return (
    <div className="lab">
      <div className={`scene${lab.water ? ' two' : ''}`}>
        {lab.water && <Water water={lab.water(at, values)} />}
        <Board circuit={shown} run={run} at={lab.timing && k} crop />
      </div>
      <div className="deck">
        <div className="knobs">
          {lab.sliders.map((s, i) => <Knob key={s.label} s={s} v={values[i]} onChange={(v) => setValues(values.map((x, j) => (j === i ? v : x)))} />)}
          {lab.timing && (
            <button type="button" className="btn" onClick={() => setPlaying(!playing)}>
              {playing ? 'Parar el tiempo' : 'Seguir'}
            </button>
          )}
        </div>
        <dl className="stats">
          {lab.reads.map((r, i) => <div key={r.label}><dt>{r.label}</dt><dd>{show(reads[i], r.unit)}</dd></div>)}
        </dl>
      </div>
      {fault && <p className="fault" role="status"><b>Se ha estropeado algo</b> {fault}</p>}
      {lab.goal && (
        <p className={`quest${done ? ' ok' : ''}`} role="status"><span className="mark" aria-hidden="true">{done ? '✓' : ''}</span>{done ? `Conseguido: ${lab.goal.text.charAt(0).toLowerCase()}${lab.goal.text.slice(1)}.` : `Reto: ${lab.goal.text.charAt(0).toLowerCase()}${lab.goal.text.slice(1)}.`}</p>
      )}
      {curve && (
        <div className="graph">
          <h3>{curve.title}</h3>
          {lab.timing
            ? <Scope t={run.t} y={signal} from={from} whole={from === 0} limits={[]} unit={lab.reads[curve.read].unit} mark={k} onMark={(j) => { setPlaying(false); setPhase((j - from) / (last - from)) }} />
            : <Curve s={lab.sliders[0]} unit={lab.reads[curve.read].unit} points={points} at={[values[0], reads[curve.read]]} />}
        </div>
      )}
    </div>
  )
}
