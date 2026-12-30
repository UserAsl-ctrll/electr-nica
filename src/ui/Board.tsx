/** La placa: dibuja el circuito y traduce los gestos (ratón, dedo y teclado) en ediciones o medidas. */
import { useMemo, useRef, useState } from 'react'
import { bodyBox, CATALOG, isBox, LEDS, pinPosition } from '../circuit/catalog'
import { fmt } from '../circuit/format'
import { COLS, ROWS, route, type Point } from '../circuit/route'
import type { Run } from '../circuit/run'
import { partValue, pinTitle } from '../circuit/sheet'
import type { Circuit, Part, Pin } from '../circuit/types'
import { innerText, Symbol } from './symbols'
import type { Bench } from './useBench'

const G = 20
export type Selection = { part: string } | { wire: number } | null

/** De apagado a encendido: un solo tono, más claro cuanta más tensión. */
function heat(v: number, max: number): string {
  const f = Math.min(1, Math.max(0, v / (max || 1)))
  return `color-mix(in oklab, #ffd84a ${Math.round(f * 100)}%, #8794a6)`
}

function sub(p: Part): string {
  if (p.knobs) return `Kp ${p.knobs.kp}, Kd ${p.knobs.kd}`
  if (p.kind === 'MIC') return 'Señal'
  if (p.p?.hiz) return 'Sin configurar'
  if (p.duty !== undefined) return `Ciclo ${Math.round(p.duty * 100)} %`
  if (p.kind === 'IN') return p.p?.vmax ? `Máx. ${fmt(p.p.vmax, 'V')}` : 'Entrada'
  if (p.wave?.type === 'pulse') return p.kind === 'CHIP' ? `${fmt(p.wave.lo, 'A')} en ráfagas` : `0 a ${fmt(p.wave.hi, 'V')}`
  if (p.wave?.type === 'sine') return `${fmt(p.wave.dc, 'V')} ± ${fmt(p.wave.amp, 'V')}`
  return fmt(p.value ?? 0, p.kind === 'CHIP' || p.kind === 'ISRC' ? 'A' : 'V')
}

/** Hueco entre el símbolo vertical y su rótulo. */
const CLEAR: Partial<Record<Part['kind'], number>> = { LED: 38, PD: 38, SW: 34, MOTOR: 28, LOAD: 28 }

const line = (pts: Point[]) => `M${pts.map(([x, y]) => `${x * G} ${y * G}`).join('L')}`

/** Marco alrededor de las piezas, con sitio para sus rótulos. */
function frame(c: Circuit): string {
  const boxes = c.parts.flatMap((p) => {
    const [a, b, d, e] = bodyBox(p)
    return [[a, b], [d, e], ...Object.keys(CATALOG[p.kind].pins).map((n) => pinPosition(p, n))]
  })
  const xs = boxes.map((q) => q[0] * G)
  const ys = boxes.map((q) => q[1] * G)
  const [x0, y0, x1, y1] = [Math.min(...xs) - 24, Math.min(...ys) - 24, Math.max(...xs) + 90, Math.max(...ys) + 16]
  return `${x0} ${y0} ${x1 - x0} ${y1 - y0}`
}

function PartView({ part, run }: { part: Part; run?: Run }) {
  const [x0, y0, x1, y1] = bodyBox(part)
  const fault = run?.faults[part.id]
  const cx = ((x0 + x1) / 2) * G
  const cy = ((y0 + y1) / 2) * G
  const mark = fault && (
    <g className="burnt" transform={isBox(part.kind) || part.kind === 'RAIL' ? `translate(${x0 * G} ${y0 * G})` : `translate(${cx} ${cy})`}>
      <path d="M0 -26l7 13 14-7-4 15 15 5-15 6 4 14-14-6-7 13-7-13-14 6 4-14-15-6 15-5-4-15 14 7z" />
      <text y={7}>!</text>
    </g>
  )
  if (isBox(part.kind) || part.kind === 'RAIL') {
    const [px, py] = [part.x * G, part.y * G]
    const top = part.kind === 'RAIL'
    const ex = top ? px : part.rot === 2 ? x0 * G : x1 * G
    const ey = top ? y1 * G : py
    return (
      <>
        <path d={`M${px} ${py}L${ex} ${ey}`} className="silk" />
        <rect x={x0 * G} y={y0 * G} width={(x1 - x0) * G} height={(y1 - y0) * G} rx={top ? 20 : 3} className={top ? 'module rail' : 'module'} />
        <text x={cx} y={cy - 2} className="module-name">{part.label}</text>
        <text x={cx} y={cy + 13} className="module-sub">{sub(part)}</text>
        {mark}
      </>
    )
  }
  const glow = part.kind === 'LED' && run ? Math.min(1, Math.sqrt(run.usage[part.id].iAvg / 0.01)) : 0
  const upright = (part.rot ?? 0) % 2 === 1
  const three = ['NMOS', 'PMOS', 'NPN', 'PNP'].includes(part.kind)
  const pot = part.kind === 'POT' && !(part.rot ?? 0)
  const big = part.kind === 'OA' || part.kind === 'LDO'
  const bridge = part.kind === 'HB'
  const eye = part.kind === 'FT' && !(part.rot ?? 0)
  const value = partValue(part)
  const [tx, ty, anchor] = three ? [(part.x + 2) * G - 6, part.y * G - [2, 18, 2, -14][part.rot ?? 0], 'start'] as const
    : bridge ? [part.x * G, part.y * G - (value ? 4 : -6), 'middle'] as const
    : eye ? [part.x * G + 20, part.y * G - 2, 'start'] as const
    : pot ? [part.x * G - 18, part.y * G - 2, 'end'] as const
    : big ? [part.x * G, y0 * G - (value ? 24 : 8), 'middle'] as const
    : upright ? [part.x * G + (CLEAR[part.kind] ?? 24), part.y * G - 2, 'start'] as const
    : [part.x * G, part.y * G - (value ? 44 : part.kind === 'LOAD' ? 21 : 28), 'middle'] as const
  const inner = innerText(part)
  return (
    <>
      {glow > 0 && !fault && <circle cx={cx} cy={cy} r={18 + 26 * glow} fill={LEDS[part.model ?? 'rojo'].color} opacity={0.25 + 0.5 * glow} />}
      <g transform={`translate(${part.x * G} ${part.y * G}) rotate(${(part.rot ?? 0) * 90})`} className={part.fixed ? 'silk' : 'silk added'}>
        <Symbol part={part} />
      </g>
      {inner && <text x={part.x * G} y={part.y * G + 6} className="inner">{inner}</text>}
      {part.kind !== 'GND' && (
        <text x={tx} y={ty} textAnchor={anchor} className="ref">
          {part.label ?? part.id}
          {value && <tspan x={tx} dy={16} className="val">{value}</tspan>}
        </text>
      )}
      {mark}
    </>
  )
}

interface Props {
  circuit: Circuit
  /** Sin banco, la placa es solo un dibujo (hoja de montaje). */
  bench?: Bench
  run?: Run
  /** Instante que se enseña; sin él, el valor medio. */
  at?: number
  selection?: Selection
  onSelect?: (s: Selection) => void
  probes?: { red: Pin; black: Pin | null }
  onProbe?: (pin: Pin) => void
  /** Recorta el dibujo a lo que ocupa el circuito. */
  crop?: boolean
}

export function Board({ circuit, bench, run, at, selection, onSelect, probes, onProbe, crop }: Props) {
  const svg = useRef<SVGSVGElement>(null)
  const routes = useMemo(() => route(circuit), [circuit])
  const [from, setFrom] = useState<Pin | null>(null)
  const [cursor, setCursor] = useState<Point | null>(null)
  const drag = useRef<{ id: string; dx: number; dy: number; moved: boolean } | null>(null)
  const pulling = useRef(false)
  const live = !!run

  const toGrid = (e: React.PointerEvent): Point => {
    const m = svg.current!.getScreenCTM()!.inverse()
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m)
    return [p.x / G, p.y / G]
  }
  const avg = (pin: Pin) => {
    if (!run || run.node[pin] === undefined) return 0
    if (at !== undefined) return run.signal({ v: pin }, at)
    let s = 0
    const step = Math.max(1, Math.floor((run.t.length - run.from) / 200))
    let n = 0
    for (let k = run.from; k < run.t.length; k += step, n++) s += run.signal({ v: pin }, k)
    return s / n
  }
  const top = run ? Math.max(0.1, ...circuit.wires.map(([a]) => avg(a))) : 1

  const usePin = (pin: Pin) => {
    if (live) return onProbe?.(pin)
    if (!bench) return
    if (from && from !== pin) {
      bench.connect(from, pin)
      setFrom(null)
      setCursor(null)
    } else setFrom(from ? null : pin)
  }

  function pinDown(e: React.PointerEvent, pin: Pin) {
    if (!bench) return
    e.stopPropagation()
    if (live) return onProbe?.(pin)
    if (from) return usePin(pin)
    setFrom(pin)
    pulling.current = true
    ;(e.target as Element).releasePointerCapture?.(e.pointerId)
  }

  function partDown(e: React.PointerEvent, part: Part) {
    if (!bench) return
    e.stopPropagation()
    onSelect?.({ part: part.id })
    setFrom(null)
    const [x, y] = toGrid(e)
    drag.current = { id: part.id, dx: part.x - x, dy: part.y - y, moved: false }
    svg.current!.setPointerCapture(e.pointerId)
  }

  function move(e: React.PointerEvent) {
    const g = toGrid(e)
    if (drag.current && bench) {
      const x = Math.round(g[0] + drag.current.dx)
      const y = Math.round(g[1] + drag.current.dy)
      const p = circuit.parts.find((q) => q.id === drag.current!.id)!
      if (x === p.x && y === p.y) return
      if (!drag.current.moved) bench.begin()
      drag.current.moved = true
      bench.move(p.id, x, y)
    } else if (from) setCursor(g)
  }

  function up(e: React.PointerEvent) {
    drag.current = null
    if (!pulling.current) return
    pulling.current = false
    const pin = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-pin]')?.getAttribute('data-pin')
    if (pin && from && pin !== from) usePin(pin)
    else if (!pin) {
      setFrom(null)
      setCursor(null)
    }
  }

  function key(e: React.KeyboardEvent) {
    if (!bench) return
    if (e.key === 'Escape') {
      setFrom(null)
      onSelect?.(null)
    }
    if (!selection) return
    if ('wire' in selection) {
      if (e.key === 'Delete' || e.key === 'Backspace') {
        bench.cut(selection.wire)
        onSelect?.(null)
      }
      return
    }
    const p = circuit.parts.find((q) => q.id === selection.part)
    if (!p) return
    const step: Record<string, Point> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
    if (step[e.key]) {
      e.preventDefault()
      bench.begin()
      bench.move(p.id, p.x + step[e.key][0], p.y + step[e.key][1])
    } else if (e.key.toLowerCase() === 'r') bench.rotate(p.id)
    else if ((e.key === 'Delete' || e.key === 'Backspace') && !p.fixed) {
      bench.remove(p.id)
      onSelect?.(null)
    }
  }

  const pins = circuit.parts.flatMap((p) => Object.keys(CATALOG[p.kind].pins).map((n) => ({ pin: `${p.id}.${n}`, at: pinPosition(p, n) })))
  const start = from && pins.find((p) => p.pin === from)?.at
  const press = (f: () => void) => (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      f()
    }
  }
  const shown = run?.parts ?? circuit.parts
  const partOf = (p: Part) => {
    const s = shown.find((q) => q.id === p.id)
    return s ? { ...s, x: p.x, y: p.y, rot: p.rot } : p
  }

  return (
    <svg
      ref={svg}
      className={`board${bench ? '' : ' still'}${live ? ' live' : ''}${from ? ' wiring' : ''}`}
      viewBox={crop ? frame(circuit) : `-10 -10 ${COLS * G + 20} ${ROWS * G + 20}`}
      role={bench ? 'application' : 'img'}
      aria-label="Placa del circuito"
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onPointerDown={() => {
        if (!bench) return
        onSelect?.(null)
        setFrom(null)
        setCursor(null)
      }}
      onKeyDown={key}
    >
      <defs>
        <pattern id="grid" width={G} height={G} patternUnits="userSpaceOnUse" x={-G / 2} y={-G / 2}>
          <circle cx={G / 2} cy={G / 2} r={1.1} className="dot" />
        </pattern>
      </defs>
      {bench && <rect x={-10} y={-10} width={COLS * G + 20} height={ROWS * G + 20} fill="url(#grid)" />}
      {routes.paths.map((pts, i) => (
        <g key={i} className={selection && 'wire' in selection && selection.wire === i ? 'wire picked' : 'wire'}>
          <path d={line(pts)} className="trace" style={run ? { stroke: heat(avg(circuit.wires[i][0]), top) } : undefined} />
          {bench && (
            <path
              d={line(pts)}
              className="grab"
              onPointerDown={(e) => {
                e.stopPropagation()
                setFrom(null)
                onSelect?.({ wire: i })
              }}
            />
          )}
        </g>
      ))}
      {routes.joints.map(({ at }, i) => <circle key={i} cx={at[0] * G} cy={at[1] * G} r={5} className="joint" />)}
      {circuit.parts.map((p) => {
        const [x0, y0, x1, y1] = bodyBox(p)
        return (
          <g
            key={p.id}
            className={selection && 'part' in selection && selection.part === p.id ? 'part picked' : 'part'}
            onPointerDown={(e) => partDown(e, p)}
            tabIndex={bench ? 0 : undefined}
            onFocus={() => bench && onSelect?.({ part: p.id })}
            aria-label={bench ? `${CATALOG[p.kind].name} ${p.label ?? p.id}` : undefined}
          >
            <rect x={x0 * G - 4} y={y0 * G - 4} width={(x1 - x0) * G + 8} height={(y1 - y0) * G + 8} rx={6} className="body" />
            <PartView part={partOf(p)} run={run} />
          </g>
        )
      })}
      {start && cursor && <path d={line([start, cursor])} className="pull" />}
      {pins.map(({ pin, at }) => (
        <g
          key={pin}
          data-pin={pin}
          className={`pin${from === pin ? ' from' : ''}`}
          onPointerDown={(e) => pinDown(e, pin)}
          tabIndex={bench ? 0 : undefined}
          onKeyDown={bench && press(() => usePin(pin))}
          aria-label={bench ? `Terminal ${pinTitle(circuit.parts.find((p) => pin.startsWith(`${p.id}.`))!, pin.split('.')[1])}` : undefined}
        >
          <circle cx={at[0] * G} cy={at[1] * G} r={5.5} className="pad" />
          {bench && <circle cx={at[0] * G} cy={at[1] * G} r={15} className="hit" />}
        </g>
      ))}
      {(live || !bench) && probes && (
        <>
          {probes.black && <ProbeTip at={pins.find((p) => p.pin === probes.black)?.at} color="black" />}
          <ProbeTip at={pins.find((p) => p.pin === probes.red)?.at} color="red" />
        </>
      )}
    </svg>
  )
}

function ProbeTip({ at, color }: { at?: Point; color: 'red' | 'black' }) {
  if (!at) return null
  const s = color === 'red' ? 1 : -1
  return (
    <g className={`probe ${color}`} transform={`translate(${at[0] * G} ${at[1] * G})`}>
      <path d={`M0 0L${s * 12} -20`} className="needle" />
      <path d={`M${s * 12} -20L${s * 30} -50`} className="grip" />
    </g>
  )
}
