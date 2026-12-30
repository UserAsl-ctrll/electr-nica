/** Osciloscopio de un canal: la tensión entre la punta roja y la negra. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { fmt } from '../circuit/format'

interface Props {
  t: Float64Array
  /** Señal en la muestra k. */
  y: (k: number) => number
  from: number
  whole: boolean
  limits: number[]
  /** Muestra señalada, si la señal va sincronizada con la pista. Tocar la gráfica la mueve. */
  mark?: number
  onMark?: (k: number) => void
  unit?: string
}

export function ticks(lo: number, hi: number, n: number): number[] {
  const raw = (hi - lo) / n
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw * 0.999)!
  const out: number[] = []
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-6; v += step) out.push(Math.abs(v) < step * 1e-6 ? 0 : v)
  return out
}

const H = 210
const PAD = { l: 58, r: 14, t: 12, b: 26 }

export function Scope({ t, y, from, whole, limits, mark, onMark, unit = 'V' }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(600)
  const [hover, setHover] = useState<number | null>(null)
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, e.contentRect.width)))
    ro.observe(box.current!)
    return () => ro.disconnect()
  }, [])

  const k0 = whole ? 0 : from
  const k1 = t.length - 1
  const view = useMemo(() => {
    let min = Infinity
    let max = -Infinity
    let sum = 0
    for (let k = k0; k <= k1; k++) {
      const v = y(k)
      min = Math.min(min, v)
      max = Math.max(max, v)
      sum += v
    }
    // Los límites solo amplían la escala si están cerca de la señal; si no, la aplastarían.
    const near = limits.filter((l) => l > min - (max - min) * 2 - 0.05 && l < max + (max - min) * 2 + 0.05)
    let lo = Math.min(min, ...near)
    let hi = Math.max(max, ...near)
    const pad = Math.max((hi - lo) * 0.1, Math.abs(hi) * 0.02, unit === 'V' ? 1e-3 : 1e-6)
    lo -= pad
    hi += pad
    return { min, max, avg: sum / (k1 - k0 + 1), lo, hi, near }
  }, [y, k0, k1, limits])

  const iw = w - PAD.l - PAD.r
  const ih = H - PAD.t - PAD.b
  const X = (k: number) => PAD.l + ((t[k] - t[k0]) / (t[k1] - t[k0])) * iw
  const Y = (v: number) => PAD.t + (1 - (v - view.lo) / (view.hi - view.lo)) * ih

  const path = useMemo(() => {
    // Un mínimo y un máximo por columna de píxeles: no se pierde ningún pico.
    const n = k1 - k0 + 1
    const cols = Math.max(1, Math.floor(iw))
    let d = ''
    const point = (k: number) => (d += `${d ? 'L' : 'M'}${X(k).toFixed(1)} ${Y(y(k)).toFixed(1)}`)
    if (n <= cols * 2) for (let k = k0; k <= k1; k++) point(k)
    else
      for (let c = 0; c < cols; c++) {
        const a = k0 + Math.floor((c * n) / cols)
        const b = k0 + Math.floor(((c + 1) * n) / cols)
        let lo = a
        let hi = a
        for (let k = a; k < b; k++) {
          if (y(k) < y(lo)) lo = k
          if (y(k) > y(hi)) hi = k
        }
        point(Math.min(lo, hi))
        if (lo !== hi) point(Math.max(lo, hi))
      }
    return d
  }, [y, k0, k1, iw, view])

  const span = t[k1] - t[k0]
  const tx = ticks(0, span, Math.max(3, Math.floor(iw / 110)))
  const ty = ticks(view.lo, view.hi, 4)
  const sample = (x: number) => Math.min(k1, Math.max(k0, k0 + Math.round(((x - PAD.l) / iw) * (k1 - k0))))
  const kh = hover === null ? (mark ?? null) : sample(hover)

  return (
    <div className="scope" ref={box}>
      <svg
        width={w}
        height={H}
        role="img"
        aria-label={`Medida: mínima ${fmt(view.min, unit)}, máxima ${fmt(view.max, unit)}, media ${fmt(view.avg, unit)}`}
        onPointerMove={(e) => setHover(e.clientX - e.currentTarget.getBoundingClientRect().left)}
        onPointerDown={(e) => onMark?.(sample(e.clientX - e.currentTarget.getBoundingClientRect().left))}
        onPointerLeave={() => setHover(null)}
      >
        {ty.map((v) => (
          <g key={v}>
            <path d={`M${PAD.l} ${Y(v)}H${w - PAD.r}`} className="grid" />
            <text x={PAD.l - 8} y={Y(v) + 4} textAnchor="end">{fmt(v, unit)}</text>
          </g>
        ))}
        {tx.map((v) => {
          const x = PAD.l + (v / span) * iw
          return (
            <g key={v}>
              <path d={`M${x} ${PAD.t}V${H - PAD.b}`} className="grid" />
              <text x={x} y={H - 8} textAnchor={v === 0 ? 'start' : x > w - 50 ? 'end' : 'middle'}>{fmt(v, 's')}</text>
            </g>
          )
        })}
        {view.near.map((l) => <path key={l} d={`M${PAD.l} ${Y(l)}H${w - PAD.r}`} className="limit" />)}
        <path d={path} className="signal" />
        {kh !== null && (
          <g>
            <path d={`M${X(kh)} ${PAD.t}V${H - PAD.b}`} className="cross" />
            <circle cx={X(kh)} cy={Y(y(kh))} r={5} className="here" />
          </g>
        )}
      </svg>
      <dl className="stats">
        {kh !== null ? (
          <>
            <div><dt>En</dt><dd>{fmt(t[kh] - t[k0], 's')}</dd></div>
            <div><dt>{unit === 'V' ? 'Tensión' : 'Corriente'}</dt><dd>{fmt(y(kh), unit)}</dd></div>
          </>
        ) : (
          <>
            <div><dt>Mínima</dt><dd>{fmt(view.min, unit)}</dd></div>
            <div><dt>Máxima</dt><dd>{fmt(view.max, unit)}</dd></div>
            <div><dt>Media</dt><dd>{fmt(view.avg, unit)}</dd></div>
            <div><dt>Pico a pico</dt><dd>{fmt(view.max - view.min, unit)}</dd></div>
          </>
        )}
        {view.near.length > 0 && <div className="legend"><dt><i /></dt><dd>Límites del encargo</dd></div>}
      </dl>
    </div>
  )
}
