/** El símil, dibujado: una bomba, una tubería que vuelve y una pieza en medio. Lo mueve el simulador. */
import { useEffect, useRef } from 'react'
import type { Water as Data } from '../lessons/types'

const GAP = 30
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const unit = (x = 0) => Math.max(0, Math.min(1, x))

/** Gotas que corren por un camino: los trazos de una línea discontinua, desplazados en cada fotograma. */
function Drops({ d, flow, small }: { d: string; flow: number; small?: boolean }) {
  const path = useRef<SVGPathElement>(null)
  const speed = useRef(0)
  // La raíz deja ver que algo se mueve aunque pase muy poco.
  speed.current = Math.sign(flow) * Math.min(1.2, Math.abs(flow)) ** 0.6 * 190
  useEffect(() => {
    if (still()) return
    let frame = 0
    let before = 0
    let at = 0
    const tick = (now: number) => {
      const dt = before ? Math.min(0.05, (now - before) / 1000) : 0
      before = now
      at = (at + speed.current * dt) % GAP
      path.current?.setAttribute('stroke-dashoffset', String(-at))
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [])
  return <path ref={path} d={d} className="drops" strokeWidth={small ? 6 : 11} strokeDasharray={`0.1 ${GAP - 0.1}`} />
}

function Wheel({ x, y, flow }: { x: number; y: number; flow: number }) {
  const g = useRef<SVGGElement>(null)
  const speed = useRef(0)
  speed.current = Math.max(-1.2, Math.min(1.2, flow)) * 200
  useEffect(() => {
    if (still()) return
    let frame = 0
    let before = 0
    let at = 0
    const tick = (now: number) => {
      const dt = before ? Math.min(0.05, (now - before) / 1000) : 0
      before = now
      at = (at + speed.current * dt) % 360
      g.current?.setAttribute('transform', `translate(${x} ${y}) rotate(${at})`)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [x, y])
  return (
    <g ref={g} transform={`translate(${x} ${y})`} className="wheel">
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <path key={a} d="M-5 -14L-7 -56H7L5 -14Z" transform={`rotate(${a})`} />)}
      <circle r={20} />
      <circle r={5} className="hub" />
    </g>
  )
}

const X = 400
const LOOP = `M90 250V60H${X}V250Z`

export function Water({ water: w }: { water: Data }) {
  const open = unit(w.open ?? 1)
  const narrow = 5 + open * 13
  const tank = 60 + 110 * unit(w.level)
  return (
    <figure className="water">
      <svg viewBox="0 0 500 310" role="img" aria-label={w.note}>
        {w.kind === 'ramas' && <path d={`M250 60V250`} className="pipe" />}
        <path d={LOOP} className="pipe" />
        {w.kind === 'ramas' && <path d={`M250 60V250`} className="bore" />}
        <path d={LOOP} className="bore" />

        {w.kind === 'tubo' && open > 0 && open < 0.98 && [-1, 1].map((s) => (
          <path key={s} className="solid" d={`M${X + s * 21} 105C${X + s * 21} 130 ${X + s * narrow} 130 ${X + s * narrow} 155C${X + s * narrow} 180 ${X + s * 21} 180 ${X + s * 21} 205Z`} />
        ))}
        {w.kind === 'ramas' && [-1, 1].map((s) => (
          <path key={s} className="solid" d={`M${X + s * 21} 105C${X + s * 21} 130 ${X + s * open * 18} 130 ${X + s * open * 18} 155C${X + s * open * 18} 180 ${X + s * 21} 180 ${X + s * 21} 205Z`} />
        ))}
        {w.kind === 'deposito' && (
          <g>
            <rect x={X - 62} y={66} width={124} height={176} rx={10} className="tank" />
            <rect x={X - 54} y={242 - tank} width={108} height={tank - 8} rx={4} className="fill" />
          </g>
        )}

        {w.kind === 'ramas' ? (
          <>
            <Drops d="M250 250H90V60H250" flow={w.flow + unit(w.side)} />
            <Drops d="M250 60V250" flow={w.flow} />
            {open > 0 && <Drops d={`M250 60H${X}V250H250`} flow={w.side ?? 0} />}
          </>
        ) : w.kind === 'deposito' ? (
          <>
            <Drops d={`M${X - 70} 250H90V60H${X - 70}`} flow={w.flow} />
            {w.side !== undefined && <Drops d={`M${X + 60} 200H480V292`} flow={w.side} small />}
          </>
        ) : <Drops d={LOOP} flow={w.flow} />}

        {w.kind === 'tubo' && open === 0 && <path className="solid" d={`M${X - 22} 135H${X + 22}V175H${X - 22}Z`} />}
        {w.kind === 'valvula' && (
          <g>
            <path className="solid" d={`M${X - 34} 148h16v18h-16ZM${X + 18} 148h16v18h-16Z`} />
            <path className="flap" d="M0 0H40" transform={`translate(${X - 19} 156) rotate(${open * 75})`} />
            <circle cx={X - 19} cy={156} r={6} className="hub" />
          </g>
        )}
        {w.kind === 'grifo' && (
          <g>
            <path className="gate" d={`M${X - 20 + open * 40} 143H${X + 66}V169H${X - 20 + open * 40}Z`} />
            <path className="solid" d={`M${X + 66} 128h14v56h-14Z`} />
            {w.side ? (
              <>
                <path d={`M${X + 88} 20V156`} className="pipe thin" /><path d={`M${X + 88} 20V156`} className="bore thin" />
                <Drops d={`M${X + 88} 20V156`} flow={w.side} small />
              </>
            ) : null}
          </g>
        )}
        {w.kind === 'rueda' && (
          <g>
            <circle cx={X} cy={155} r={66} className="tank" />
            <Wheel x={X} y={155} flow={w.flow} />
          </g>
        )}

        <g transform="translate(90 155)">
          <circle r={46} className="pump" />
          <path className="push" d={`M0 ${26 - unit(w.push) * 6}V${10 - unit(w.push) * 34}M-13 ${22 - unit(w.push) * 34}L0 ${8 - unit(w.push) * 34}L13 ${22 - unit(w.push) * 34}`} strokeWidth={3 + unit(w.push) * 6} />
        </g>
      </svg>
      <figcaption aria-live="off">{w.note}</figcaption>
    </figure>
  )
}
