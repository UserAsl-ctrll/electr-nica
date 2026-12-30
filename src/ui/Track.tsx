/** La pista: enseña la carrera que ha calculado el simulador, vista desde arriba o de lado. */
import { useMemo } from 'react'
import side from '../assets/robot/lado.webp'
import top from '../assets/robot/arriba.webp'
import frame from '../assets/robot/encuadre.json'
import { fmt } from '../circuit/format'
import type { Run } from '../circuit/run'
import { COURSES, legs, TAPE, type Course, type CourseId } from '../robot/course'
import type { Trip } from '../robot/drive'
import type { Playback } from './usePlayback'

const MM = 1000
/** Trozo de suelo que se ve, en milímetros. */
const W = 900
const H = 400
/** De lado hay menos que ver: se acerca más. */
const NEAR = 0.7
/** Corriente que marca el amperímetro; por debajo de 1 mA, nada. */
const amps = (i: number) => (Math.abs(i) < 1e-3 ? '0 mA' : fmt(i, 'A', 2))
const at = (x: number, y: number) => `${(x * MM).toFixed(1)} ${(-y * MM).toFixed(1)}`

/** Trazo de la línea negra. */
function tape(c: Course): string {
  return legs(c).map((l, i) => {
    const a = l.th + l.k * l.len
    const end: [number, number] = l.k
      ? [l.x + (Math.sin(a) - Math.sin(l.th)) / l.k, l.y - (Math.cos(a) - Math.cos(l.th)) / l.k]
      : [l.x + l.len * Math.cos(l.th), l.y + l.len * Math.sin(l.th)]
    const arc = l.k ? `A${MM / Math.abs(l.k)} ${MM / Math.abs(l.k)} 0 ${Math.abs(l.k * l.len) > Math.PI ? 1 : 0} ${l.k > 0 ? 0 : 1} ` : 'L'
    return `${i ? '' : `M${at(l.x, l.y)}`}${arc}${at(...end)}`
  }).join('')
}

function trail(trip: Trip, from: number, to: number): string {
  const step = Math.max(1, Math.floor(trip.x.length / 700))
  let d = ''
  for (let k = from; k <= to; k += step) d += `${d ? 'L' : 'M'}${at(trip.x[k], trip.y[k])}`
  return d + (to > from ? `L${at(trip.x[to], trip.y[to])}` : '')
}

/** Lo que merece la pena mirar de una carrera: ahí se para la imagen. */
function events(run: Run): { name: string; k: number }[] {
  const { trip } = run
  if (!trip) return []
  const { resets, dev } = trip.signals
  const out: { name: string; k: number }[] = []
  const reset = resets.findIndex((r) => r > 0)
  if (reset > 0) out.push({ name: 'Primer reinicio', k: reset })
  if (trip.fell !== undefined) out.push({ name: 'Se cae', k: trip.fell })
  if (!trip.course.edge) {
    const worst = dev.reduce((b, v, k) => (v > dev[b] ? k : b), 0)
    if (dev[worst] > 0.005) out.push({ name: 'Mayor desvío', k: worst })
  }
  return out
}

function Ruler({ from, to, y }: { from: number; to: number; y: number }) {
  const marks = []
  for (let c = Math.ceil(from / 100); c * 100 <= to; c++) marks.push(c)
  return (
    <g className="ruler">
      {marks.map((c) => (
        <g key={c}>
          <path d={`M${c * 100} ${y}v${c % 5 ? 8 : 14}`} />
          {c >= 0 && c % 2 === 0 && <text x={c * 100} y={y + 30}>{c * 10} cm</text>}
        </g>
      ))}
    </g>
  )
}

const box = (f: { x: number; y: number; w: number; h: number }) => ({ x: f.x, y: f.y, width: f.w, height: f.h })

function FromAbove({ course, trip, k }: { course: Course; trip?: Trip; k: number }) {
  const line = useMemo(() => tape(course), [course])
  const whole = useMemo(() => (trip ? trail(trip, 0, trip.x.length - 1) : ''), [trip])
  const [x, y, th] = trip ? [trip.x[k], trip.y[k], trip.th[k]] : [0, 0, 0]
  const vx = x * MM - W * 0.42
  const vy = -y * MM - H / 2
  return (
    <svg className="track" viewBox={`${vx} ${vy} ${W} ${H}`} preserveAspectRatio="xMidYMid slice" role="img" aria-label="Robot en la pista, visto desde arriba">
      <defs>
        <pattern id="losa" width={300} height={300} patternUnits="userSpaceOnUse"><path d="M0 0H300V300" className="joint" /></pattern>
      </defs>
      <rect x={vx} y={vy} width={W} height={H} className="floor" />
      <rect x={vx} y={vy} width={W} height={H} fill="url(#losa)" />
      <path d={line} className="tape" strokeWidth={TAPE * MM} />
      <Ruler from={vx} to={vx + W} y={vy + H - 38} />
      <path d={whole} className="ahead" />
      {trip && <path d={trail(trip, 0, k)} className="trail" />}
      <image href={top} {...box(frame.arriba)} transform={`translate(${at(x, y)}) rotate(${(-th * 180) / Math.PI})`} className={trip?.down[k] ? 'down' : ''} />
    </svg>
  )
}

function FromSide({ course, trip, k, t }: { course: Course; trip?: Trip; k: number; t?: Float64Array }) {
  const { hill, edge } = course
  const tilt = hill ? (hill.deg * Math.PI) / 180 : 0
  // El simulador mide metros de suelo; de lado, la cuesta se dibuja inclinada.
  const place = (s: number): [number, number, number] => {
    if (!hill || s <= hill.from) return [s, 0, 0]
    const up = Math.min(s, hill.to) - hill.from
    const rest = Math.max(0, s - hill.to)
    return [hill.from + up * Math.cos(tilt) + rest, up * Math.sin(tilt), s < hill.to ? tilt : 0]
  }
  const [x, y, a] = place(trip ? trip.x[k] : 0)
  const [w, h] = [W * NEAR, H * NEAR]
  const vx = x * MM - w * 0.42
  const vy = -y * MM - h * (hill ? 0.62 : 0.58)
  const ground = edge !== undefined
    ? `M-2000 0H${edge * MM}V44H-2000Z`
    : `M-2000 0H${hill!.from * MM}L${at(...(place(hill!.to).slice(0, 2) as [number, number]))}h2000V2000H-2000Z`
  let pose = `translate(${at(x, y)}) rotate(${(-a * 180) / Math.PI})`
  if (trip?.fell !== undefined && t && k > trip.fell && edge !== undefined) {
    // Al perder el apoyo vuelca por el borde y cae.
    const s = t[k] - t[trip.fell]
    const turn = Math.min(100, 600 * s * s)
    pose = `translate(0 ${4905 * Math.max(0, s - 0.3) ** 2}) rotate(${turn} ${edge * MM} 0) ${pose}`
  }
  return (
    <svg className="track" viewBox={`${vx} ${vy} ${w} ${h}`} preserveAspectRatio="xMidYMid slice" role="img" aria-label="Robot en la pista, visto de lado">
      <rect x={vx} y={vy} width={w} height={h} className="wall" />
      <image href={side} {...box(frame.lado)} transform={pose} className={trip?.down[k] ? 'down' : ''} />
      <path d={ground} className="ground" />
      {edge !== undefined && <Ruler from={Math.max(vx, 0)} to={edge * MM - 1} y={4} />}
      {hill && <path d={`M${at(...(place(hill.to).slice(0, 2) as [number, number]))}v-90h46l-12 16 12 16h-46`} className="flag" />}
    </svg>
  )
}

export function Track({ course: id, run, play }: { course: CourseId; run?: Run; play: Playback }) {
  const course: Course = COURSES[id]
  const { trip } = run ?? {}
  const { k } = play
  return (
    <div className="ride">
      {course.hill || course.edge ? <FromSide course={course} trip={trip} k={k} t={run?.t} /> : <FromAbove course={course} trip={trip} k={k} />}
      {!run && <p className="cue">Enciende el robot para verlo rodar</p>}
    </div>
  )
}

/** Mandos de la carrera y lo que marcan los instrumentos en ese instante. */
export function Player({ run, play }: { run: Run; play: Playback }) {
  const trip = run.trip!
  const { k } = play
  const marks = useMemo(() => events(run), [run])
  const pack = run.parts.find((p) => p.kind === 'RAIL' && p.p?.rout)
  return (
    <div className="player">
      <div className="row">
        <button type="button" className="btn strong" onClick={play.toggle}>{play.playing ? 'Pausa' : 'Reproducir'}</button>
        <button type="button" className="btn" aria-pressed={play.slow} onClick={() => play.setSlow(!play.slow)}>Cámara lenta</button>
        {marks.map((m) => <button key={m.name} type="button" className="btn" onClick={() => play.go(run.t[m.k])}>{m.name}</button>)}
      </div>
      <input type="range" aria-label="Instante de la carrera" min={0} max={play.stop} step={play.stop / 1000} value={Math.min(play.time, play.stop)}
        aria-valuetext={fmt(run.t[k], 's')} onChange={(e) => play.go(Number(e.target.value))} />
      <dl className="stats">
        <div><dt>Tiempo</dt><dd>{run.t[k].toFixed(2).replace('.', ',')} s</dd></div>
        <div><dt>Velocidad</dt><dd>{trip.fell !== undefined && k > trip.fell ? 'Se ha caído' : `${Math.round(trip.signals.speed[k] * 100)} cm/s`}</dd></div>
        <div><dt>Motor izquierdo</dt><dd>{amps(trip.il[k])}</dd></div>
        <div><dt>Motor derecho</dt><dd>{amps(trip.ir[k])}</dd></div>
        {pack && <div><dt>{pack.label}</dt><dd>{fmt(run.signal({ v: `${pack.id}.o` }, k), 'V')}</dd></div>}
        {trip.signals.resets[trip.x.length - 1] > 0 && <div><dt>Chip</dt><dd className={trip.down[k] ? 'error' : ''}>{trip.down[k] ? 'Reiniciándose' : 'En marcha'}</dd></div>}
      </dl>
    </div>
  )
}
