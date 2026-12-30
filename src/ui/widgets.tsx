/** Experimentos que no son un circuito. Cada uno calcula de verdad lo que enseña; la lógica está en lessons/logic.ts. */
import { useEffect, useMemo, useRef, useState, type FC } from 'react'
import { fmt, parseValue } from '../circuit/format'
import { runScenario } from '../circuit/run'
import type { Circuit, Kind, Part, Pin } from '../circuit/types'
import { add, boot, dies, latch, PROGRAM, step, steps, yieldOf, type Bit, type Machine } from '../lessons/logic'
import type { Slider, Widget } from '../lessons/types'
import { DOWN, ground, led, R, rail } from '../practices/kit'
import { Board } from './Board'
import { Knob, show } from './Lab'
import { PartPhoto } from './photos'
import { Symbol, innerText } from './symbols'

const slider = (label: string, unit: string, min: number, max: number, stepBy = 1, log = false): Slider => ({ label, unit, min, max, start: min, step: stepBy, log, set: () => ({}) })
const es = (n: number, d = 2) => n.toLocaleString('es', { maximumFractionDigits: d })
const some = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/* Kilo, mili, micro */
const RUNGS: [string, string, number, string][] = [
  ['G', 'giga', 9, 'Tics por segundo de una CPU'],
  ['M', 'mega', 6, 'Hercios de una emisora de radio'],
  ['k', 'kilo', 3, 'Ohmios de casi todas las resistencias'],
  ['', '', 0, 'Voltios de una pila'],
  ['m', 'mili', -3, 'Amperios de un LED'],
  ['µ', 'micro', -6, 'Faradios de un condensador gordo'],
  ['n', 'nano', -9, 'Segundos que tarda la luz en cruzar un aula'],
  ['p', 'pico', -12, 'Faradios entre dos pistas vecinas'],
]
function Escala() {
  const [text, setText] = useState('0,0047')
  const v = parseValue(text)
  const ok = Number.isFinite(v) && v !== 0
  return (
    <div className="deck wide">
      <div className="field">
        <label htmlFor="numero">Escribe un número. Vale 4k7, 0,000047 o 100n</label>
        <div className="answer"><input id="numero" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" /></div>
      </div>
      <ol className="rungs">
        {RUNGS.map(([p, name, e, who]) => {
          const n = v / 10 ** e
          const best = ok && Math.abs(n) >= 1 && Math.abs(n) < 1000
          return (
            <li key={e} className={best ? 'best' : ''}>
              <b>{ok ? n.toLocaleString('es', { maximumSignificantDigits: 4, useGrouping: true }) : '—'} {p}</b>
              <span>{name || 'sin apodo'}</span>
              <small>{who}</small>
            </li>
          )
        })}
      </ol>
      <p>{ok ? 'Es el mismo número en todos los escalones. El marcado es el que se lee mejor: entre 1 y 999.' : 'Escribe un número distinto de cero.'}</p>
    </div>
  )
}

/* Despejar */
const TRIOS = [
  { top: 'V', left: 'I', right: 'R', units: ['V', 'A', 'Ω'] },
  { top: 'P', left: 'V', right: 'I', units: ['W', 'V', 'A'] },
  { top: 'τ', left: 'R', right: 'C', units: ['s', 'Ω', 'F'] },
]
const RANGES: Record<string, [number, number]> = { V: [1, 24], A: [0.001, 2], Ω: [10, 100e3], F: [1e-9, 1e-3], W: [0.01, 50], s: [1e-6, 10] }
function Tapa() {
  const [t, setT] = useState(0)
  const [hide, setHide] = useState(2)
  const [vals, setVals] = useState([9, 0.02, 450])
  const trio = TRIOS[t]
  const names = [trio.top, trio.left, trio.right]
  const known = [0, 1, 2].filter((i) => i !== hide)
  const result = hide === 0 ? vals[1] * vals[2] : vals[0] / vals[hide === 1 ? 2 : 1]
  const formula = hide === 0 ? `${names[1]} · ${names[2]}` : `${names[0]} / ${names[hide === 1 ? 2 : 1]}`
  const pickTrio = (i: number) => {
    setT(i)
    setVals([[9, 0.02, 450], [6, 12, 0.5], [0.1, 10e3, 10e-6]][i])
  }
  return (
    <div className="deck">
      <div className="triangle" role="group" aria-label="Tapa lo que buscas">
        <svg viewBox="0 0 320 250">
          <path d="M160 14L306 236H14Z" />
          <path d="M87 125H233M160 125V236" />
        </svg>
        {names.map((n, i) => (
          <button key={i} type="button" className={`k${i}`} aria-pressed={hide === i} aria-label={`Buscar ${n}`} onClick={() => setHide(i)}>{hide === i ? '?' : n}</button>
        ))}
      </div>
      <div className="knobs">
        <div className="segment" role="group" aria-label="Fórmula">
          {TRIOS.map((x, i) => <button key={i} type="button" aria-pressed={t === i} onClick={() => pickTrio(i)}>{x.top} = {x.left} · {x.right}</button>)}
        </div>
        {known.map((i) => <Knob key={`${t}-${i}`} s={slider(names[i], trio.units[i], ...RANGES[trio.units[i]], 1, true)} v={vals[i]} onChange={(v) => setVals(vals.map((x, j) => (j === i ? v : x)))} />)}
        <p className="big">{names[hide]} = {formula} = <b>{show(result, trio.units[hide])}</b></p>
      </div>
    </div>
  )
}

/* Derivada e integral */
const level = (t: number) => 2.2 + 1.7 * Math.sin(t * 0.9 - 1.2) + 0.32 * t
const slope = (t: number) => 1.53 * Math.cos(t * 0.9 - 1.2) + 0.32
function Pendiente() {
  const [t, setT] = useState(2.4)
  const T = 8
  const X = (x: number) => 46 + (x / T) * 540
  const Y1 = (v: number) => 176 - v * 24
  const Y2 = (v: number) => 296 - v * 34
  const xs = Array.from({ length: 161 }, (_, i) => (i / 160) * T)
  const line = (f: (x: number) => number, y: (v: number) => number, to = T) => xs.filter((x) => x <= to).map((x, i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${y(f(x)).toFixed(1)}`).join('')
  const s = slope(t)
  const area = level(t) - level(0)
  return (
    <>
      <div className="scene plain">
        <svg viewBox="0 0 600 370" className="plot" role="img" aria-label={`Pendiente ${es(s)} litros por segundo`}>
          <text x={46} y={24}>Agua en el cubo (litros)</text>
          <path d="M46 176H590" className="axis" />
          <path d={line(level, Y1)} className="signal" />
          <path d={`M${X(t) - 70} ${Y1(level(t) - (s * 70 * T) / 540)}L${X(t) + 70} ${Y1(level(t) + (s * 70 * T) / 540)}`} className="tangent" />
          <circle cx={X(t)} cy={Y1(level(t))} r={7} className="here" />
          <text x={46} y={216}>Caudal del grifo (litros por segundo)</text>
          <path d={`${line(slope, Y2, t)}L${X(t)} ${Y2(s)}L${X(t)} ${Y2(0)}H46Z`} className="shade" />
          <path d="M46 296H590" className="axis" />
          <path d={line(slope, Y2)} className="signal two" />
          <circle cx={X(t)} cy={Y2(s)} r={7} className="here" />
          <path d={`M${X(t)} 34V352`} className="cross" />
        </svg>
      </div>
      <div className="deck">
        <div className="knobs"><Knob s={slider('Instante', 's', 0, T, 0.05)} v={t} onChange={setT} /></div>
        <dl className="stats">
          <div><dt>Pendiente de arriba</dt><dd>{es(s)} l/s</dd></div>
          <div><dt>Altura de abajo</dt><dd>{es(s)} l/s</dd></div>
          <div><dt>Área pintada</dt><dd>{es(area)} l</dd></div>
          <div><dt>Agua que ha entrado</dt><dd>{es(area)} l</dd></div>
        </dl>
      </div>
    </>
  )
}

/* La noria */
function Noria() {
  const [f, setF] = useState(100)
  const [a, setA] = useState(3)
  const [ang, setAng] = useState(0.9)
  const [sound, setSound] = useState(false)
  const osc = useRef<{ ctx: AudioContext; o: OscillatorNode; g: GainNode } | null>(null)
  useEffect(() => {
    if (still()) return
    let frame = 0
    let before = 0
    const tick = (now: number) => {
      const dt = before ? Math.min(0.05, (now - before) / 1000) : 0
      before = now
      setAng((x) => (x + (dt * 2 * Math.PI * f) / 400) % (2 * Math.PI))
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [f])
  useEffect(() => {
    if (!sound) return
    const ctx = new AudioContext()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    g.gain.value = 0
    o.connect(g).connect(ctx.destination)
    o.start()
    osc.current = { ctx, o, g }
    return () => void ctx.close()
  }, [sound])
  useEffect(() => {
    if (!osc.current || !sound) return
    osc.current.o.frequency.value = f
    osc.current.g.gain.setTargetAtTime(a * 0.03, osc.current.ctx.currentTime, 0.03)
  }, [f, a, sound])
  const r = a * 22
  const cy = 140
  const span = 0.02
  const pts = Array.from({ length: 361 }, (_, i) => {
    const t = (i / 360) * span
    return `${i ? 'L' : 'M'}${270 + i} ${(cy - r * Math.sin(ang - 2 * Math.PI * f * t)).toFixed(1)}`
  }).join('')
  const px = 130 + r * Math.cos(ang)
  const py = cy - r * Math.sin(ang)
  return (
    <>
      <div className="scene plain">
        <svg viewBox="0 0 640 280" className="plot" role="img" aria-label={`Onda de ${fmt(f, 'Hz')}`}>
          <circle cx={130} cy={cy} r={r} className="rim" />
          <path d={`M10 ${cy}H630`} className="axis" />
          <path d={`M130 ${cy}L${px} ${py}`} className="tangent" />
          <path d={`M${px} ${py}H270`} className="cross" />
          <path d={pts} className="signal" />
          <circle cx={px} cy={py} r={9} className="here" />
          <circle cx={270} cy={py} r={6} className="here" />
          <text x={630} y={270} textAnchor="end">Se ven 20 ms. La noria gira 400 veces más despacio.</text>
        </svg>
      </div>
      <div className="deck">
        <div className="knobs">
          <Knob s={slider('Frecuencia', 'Hz', 50, 1000, 1, true)} v={f} onChange={setF} />
          <Knob s={slider('Amplitud', 'V', 0.5, 5, 0.1)} v={a} onChange={setA} />
          <div className="row">
            <button type="button" className="btn" aria-pressed={sound} onClick={() => setSound(!sound)}>{sound ? 'Callar' : 'Oírla'}</button>
            <button type="button" className="btn" onClick={() => setF(440)}>Poner 440 Hz</button>
          </div>
        </div>
        <dl className="stats">
          <div><dt>Dura cada vuelta</dt><dd>{fmt(1 / f, 's')}</dd></div>
          <div><dt>Vueltas a la vista</dt><dd>{es(f * span, 1)}</dd></div>
          <div><dt>Valor eficaz</dt><dd>{fmt(a / Math.SQRT2, 'V')}</dd></div>
        </dl>
      </div>
    </>
  )
}

/* Binario */
function Bits() {
  const [n, setN] = useState(5)
  const on = [128, 64, 32, 16, 8, 4, 2, 1]
  const parts = on.filter((b) => n & b)
  const letter = n >= 33 && n <= 126 ? String.fromCharCode(n) : null
  return (
    <div className="deck wide">
      <div className="bits" role="group" aria-label="Ocho interruptores">
        {on.map((b) => (
          <button key={b} type="button" aria-pressed={!!(n & b)} aria-label={`Interruptor de ${b}`} onClick={() => setN(n ^ b)}>
            <i aria-hidden="true" /><b>{n & b ? 1 : 0}</b><span>{b}</span>
          </button>
        ))}
      </div>
      <p className="big">{parts.length ? parts.join(' + ') : '0'} = <b>{n}</b></p>
      <dl className="stats">
        <div><dt>Como letra</dt><dd>{letter ?? 'No es una letra'}</dd></div>
        <div><dt>Como gris de una pantalla</dt><dd><i className="swatch" style={{ background: `rgb(${n} ${n} ${n})` }} /> {Math.round((n / 255) * 100)} % de luz</dd></div>
        <div><dt>Como volumen a 3,3 V</dt><dd>{fmt((n / 255) * 3.3, 'V')}</dd></div>
      </dl>
    </div>
  )
}

/* Sumador */
function Suma() {
  const [a, setA] = useState(6)
  const [b, setB] = useState(7)
  const r = add(a, b)
  const cols = [...r.columns].reverse()
  const carryOut = r.out >> 4
  return (
    <div className="deck">
      <div className="knobs">
        <Knob s={slider('Primer número', '', 0, 15)} v={a} onChange={setA} />
        <Knob s={slider('Segundo número', '', 0, 15)} v={b} onChange={setB} />
        <p>Para esto han trabajado <b>{r.gates} puertas NAND</b>: 9 por columna.</p>
      </div>
      <table className="sum" aria-label={`${a} más ${b} en binario`}>
        <tbody>
          <tr className="carry"><th>Me llevo</th><td>{carryOut || ''}</td>{cols.map((c, i) => <td key={i}>{c.carry || ''}</td>)}<td /></tr>
          <tr><th>Primero</th><td />{cols.map((c, i) => <td key={i}>{c.a}</td>)}<td>{a}</td></tr>
          <tr><th>Segundo</th><td>+</td>{cols.map((c, i) => <td key={i}>{c.b}</td>)}<td>{b}</td></tr>
          <tr className="total"><th>Suma</th><td>{carryOut || ''}</td>{cols.map((c, i) => <td key={i}>{c.sum}</td>)}<td>{r.out}</td></tr>
        </tbody>
      </table>
    </div>
  )
}

/* Memoria */
function Memoria() {
  const [q, setQ] = useState<Bit>(0)
  const [power, setPower] = useState(true)
  const [press, setPress] = useState<'S' | 'R' | null>(null)
  const push = (k: 'S' | 'R') => {
    setPress(k)
    if (power) setQ((old) => latch(old, k === 'S' ? 0 : 1, k === 'R' ? 0 : 1))
  }
  const hold = (k: 'S' | 'R') => ({
    onPointerDown: () => push(k), onPointerUp: () => setPress(null), onPointerLeave: () => setPress(null),
    onKeyDown: (e: React.KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && push(k), onKeyUp: () => setPress(null), onBlur: () => setPress(null),
  })
  const wire = (v: number) => (power && v ? 'hot' : 'cold')
  const s = press === 'S' ? 0 : 1
  const r = press === 'R' ? 0 : 1
  return (
    <>
      <div className="scene plain">
        <svg viewBox="0 0 600 270" className="plot gates" role="img" aria-label={power ? `Recuerda un ${q}` : 'Sin corriente'}>
          <path d="M60 60H220" className={wire(s)} /><path d="M60 210H220" className={wire(r)} />
          <path d="M330 75H520M440 75V120L180 160V185H220" className={wire(q)} />
          <path d="M330 195H440V150L180 110V90H220" className={wire(1 - q)} />
          {[75, 195].map((y) => <g key={y}><path d={`M220 ${y - 38}H265a38 38 0 0 1 0 76H220Z`} className="gate-body" /><circle cx={317} cy={y} r={9} className="gate-body" /><text x={262} y={y + 6} textAnchor="middle">NAND</text></g>)}
          <text x={54} y={66} textAnchor="end">{s}</text><text x={54} y={216} textAnchor="end">{r}</text>
          <circle cx={548} cy={75} r={26} className={power && q ? 'bulb on' : 'bulb'} />
          <text x={548} y={82} textAnchor="middle" className="bit">{power ? q : '?'}</text>
        </svg>
      </div>
      <div className="deck">
        <div className="knobs">
          <div className="row">
            <button type="button" className="btn strong" {...hold('S')}>Guardar 1</button>
            <button type="button" className="btn" {...hold('R')}>Guardar 0</button>
          </div>
          <button type="button" className="btn" aria-pressed={!power} onClick={() => { if (!power) setQ(some<Bit>([0, 1])); setPower(!power) }}>{power ? 'Quitar la corriente' : 'Volver a dar corriente'}</button>
        </div>
        <p>{!power ? 'Sin corriente no hay nadie repitiendo la respuesta. Se ha olvidado.' : press ? 'Mientras pulsas, el botón manda sobre los dos.' : `Nadie toca nada y sigue siendo ${q}: cada puerta sostiene a la otra. Al encender sale un valor al azar.`}</p>
      </div>
    </>
  )
}

/* CPU */
function Cpu() {
  const [a, setA] = useState(6)
  const [b, setB] = useState(7)
  const [m, setM] = useState<Machine>(() => boot(6, 7))
  const [auto, setAuto] = useState(false)
  const reset = (x = a, y = b) => { setAuto(false); setM(boot(x, y)) }
  useEffect(() => {
    if (!auto) return
    if (m.halted) return setAuto(false)
    const id = setTimeout(() => setM(step(m)), 320)
    return () => clearTimeout(id)
  }, [auto, m])
  return (
    <div className="deck">
      <div className="cpu">
        <ol start={0} className="listing">
          {PROGRAM.map((l, i) => <li key={i} className={m.pc === i ? 'now' : ''} aria-current={m.pc === i ? 'step' : undefined}><i>{i}</i><b>{l.code}</b><span>{l.say}</span></li>)}
        </ol>
      </div>
      <div className="knobs">
        <dl className="regs">{(['A', 'B', 'T'] as const).map((k) => <div key={k}><dt>{k}</dt><dd>{m.reg[k]}</dd></div>)}</dl>
        <Knob s={slider('Multiplicar A', '', 1, 15)} v={a} onChange={(v) => { setA(v); reset(v, b) }} />
        <Knob s={slider('por B', '', 1, 12)} v={b} onChange={(v) => { setB(v); reset(a, v) }} />
        <div className="row">
          <button type="button" className="btn strong" disabled={m.halted} onClick={() => setM(step(m))}>Un paso</button>
          <button type="button" className="btn" onClick={() => { if (m.halted) setM(boot(a, b)); setAuto(!auto) }}>{auto ? 'Parar' : 'Dejarla sola'}</button>
          <button type="button" className="btn" onClick={() => reset()}>Reiniciar</button>
        </div>
        <p role="status">{m.halted ? `${a} × ${b} = ${m.reg.T}, en ${m.ticks} tics. A 4 GHz serían ${fmt(m.ticks / 4e9, 's')}.` : `Van ${m.ticks} tics de reloj.`}</p>
      </div>
    </div>
  )
}

/* GPU */
const GW = 60
const GH = 36
/** Una bola iluminada sobre un suelo: el color de cada punto se calcula solo con su posición. */
function shade(i: number): string {
  const x = ((i % GW) + 0.5) / GW * 2 - 1
  const y = 1 - ((Math.floor(i / GW) + 0.5) / GH) * 2
  const px = x * 1.67
  const d = px * px + (y - 0.1) ** 2
  if (d < 0.5) {
    const z = Math.sqrt(0.5 - d)
    const l = Math.max(0.12, (px * -0.5 + (y - 0.1) * 0.6 + z * 0.65) / 0.707)
    return `rgb(${60 + 195 * l} ${40 + 80 * l} ${40 + 30 * l})`
  }
  if (y < -0.35) {
    const depth = 0.6 / -y
    const c = (Math.floor(px * depth * 3) + Math.floor(depth * 6)) & 1
    const dark = Math.hypot(px, (y + 0.72) * 3) < 0.6 ? 0.45 : 1
    return `rgb(${(c ? 210 : 110) * dark} ${(c ? 205 : 100) * dark} ${(c ? 225 : 150) * dark})`
  }
  return `rgb(${120 + 60 * y} ${160 + 50 * y} ${215 + 30 * y})`
}
function Gpu() {
  const n = GW * GH
  const [cores, setCores] = useState(500)
  const [chained, setChained] = useState(0)
  const [state, setState] = useState<'idle' | 'run' | 'done'>('idle')
  const refs = [useRef<HTMLCanvasElement>(null), useRef<HTMLCanvasElement>(null)]
  const colors = useMemo(() => Array.from({ length: n }, (_, i) => shade(i)), [n])
  // Un núcleo de CPU pinta 20 puntos en lo que uno de GPU pinta 1.
  const time = [steps(n, 4, 20, !!chained), steps(n, cores, 1, !!chained)]
  const paint = (which: number, from: number, to: number) => {
    const c = refs[which].current?.getContext('2d')
    if (!c) return
    for (let i = Math.floor(from); i < Math.min(n, to); i++) {
      c.fillStyle = colors[i]
      c.fillRect(i % GW, Math.floor(i / GW), 1, 1)
    }
  }
  const clear = () => refs.forEach((r) => r.current?.getContext('2d')?.clearRect(0, 0, GW, GH))
  const change = (f: () => void) => { f(); setState('idle'); clear() }
  useEffect(() => {
    if (state !== 'run') return
    clear()
    const total = Math.max(...time)
    const wall = still() ? 1 : 4500
    let frame = 0
    let begin = 0
    const done = [0, 0]
    const tick = (now: number) => {
      begin ||= now
      const t = Math.min(1, (now - begin) / wall) * total
      ;[0, 1].forEach((w) => {
        // Se pinta por tandas: tantos puntos a la vez como trabajadores.
        const batch = chained ? 1 : w ? cores : 4
        const to = t >= time[w] ? n : Math.floor(((t / time[w]) * n) / batch) * batch
        paint(w, done[w], to)
        done[w] = to
      })
      if (t < total) frame = requestAnimationFrame(tick)
      else setState('done')
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [state])
  const gain = time[0] / time[1]
  return (
    <>
      <div className="scene race">
        {['CPU: 4 núcleos rápidos', `GPU: ${es(cores)} núcleos lentos`].map((t, i) => <figure key={i}><figcaption>{t}</figcaption><canvas ref={refs[i]} width={GW} height={GH} /></figure>)}
      </div>
      <div className="deck">
        <div className="knobs">
          <Knob s={slider('Núcleos de la GPU', '', 16, 2160, 16)} v={cores} onChange={(v) => change(() => setCores(v))} />
          <Knob s={{ ...slider('Cada punto necesita al anterior', '', 0, 1), names: ['No', 'Sí'] }} v={chained} onChange={(v) => change(() => setChained(v))} />
          <button type="button" className="btn strong" disabled={state === 'run'} onClick={() => setState('run')}>Lanzar la carrera</button>
        </div>
        <div>
          <dl className="stats">
            <div><dt>CPU</dt><dd>{es(time[0], 0)} pasos</dd></div>
            <div><dt>GPU</dt><dd>{es(time[1], 0)} pasos</dd></div>
          </dl>
          <p role="status">{state === 'done' ? (gain > 1 ? `La GPU ha terminado ${es(gain, 1)} veces antes.` : `La CPU ha terminado ${es(1 / gain, 1)} veces antes. ${chained ? 'Si hay que ir en fila, solo trabaja uno.' : 'Pocos núcleos lentos no bastan.'}`) : 'Cada núcleo de la CPU va 20 veces más rápido que uno de la GPU.'}</p>
        </div>
      </div>
    </>
  )
}

/* Oblea */
const WAFER_COST = 10000
function Oblea() {
  const [side, setSide] = useState(12)
  const [density, setDensity] = useState(0.1)
  const [seed, setSeed] = useState(1)
  const spots = useMemo(() => {
    let s = seed * 7919
    const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
    return Array.from({ length: Math.round(density * Math.PI * 14.7 ** 2) }, () => {
      const r = 147 * Math.sqrt(rnd())
      const a = 2 * Math.PI * rnd()
      return [r * Math.cos(a), r * Math.sin(a)]
    })
  }, [density, seed])
  const all = useMemo(() => dies(side), [side])
  const bad = all.map(([x, y]) => spots.some(([a, b]) => a >= x && a < x + side && b >= y && b < y + side))
  const good = bad.filter((b) => !b).length
  return (
    <>
      <div className="scene plain">
        <svg viewBox="-155 -155 310 310" className="plot wafer" role="img" aria-label={`${good} chips buenos de ${all.length}`}>
          <circle r={150} className="disc" />
          {all.map(([x, y], i) => <rect key={i} x={x + 0.5} y={y + 0.5} width={side - 1} height={side - 1} className={bad[i] ? 'bad' : 'good'} />)}
          {spots.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={1.8} className="dust" />)}
        </svg>
      </div>
      <div className="deck">
        <div className="knobs">
          <Knob s={slider('Lado del chip en milímetros', '', 5, 30)} v={side} onChange={setSide} />
          <Knob s={slider('Defectos por cm²', '', 0.02, 0.5, 0.02)} v={density} onChange={setDensity} />
          <button type="button" className="btn" onClick={() => setSeed(seed + 1)}>Fabricar otra oblea</button>
        </div>
        <dl className="stats">
          <div><dt>Salen bien</dt><dd>{good} de {all.length}</dd></div>
          <div><dt>En esta oblea</dt><dd>{es((good / all.length) * 100, 0)} %</dd></div>
          <div><dt>Dice la fórmula</dt><dd>{es(yieldOf(side, density) * 100, 0)} %</dd></div>
          <div><dt>Coste de cada chip bueno, si la oblea vale {es(WAFER_COST)} €</dt><dd>{good ? `${es(WAFER_COST / good, 0)} €` : 'Ninguno bueno'}</dd></div>
        </dl>
      </div>
    </>
  )
}

/* Símbolos */
const PIECES: { kind: Kind; name: string; more?: Partial<Part> }[] = [
  { kind: 'R', name: 'Resistencia', more: { value: 220 } }, { kind: 'C', name: 'Condensador', more: { value: 100e-9 } }, { kind: 'L', name: 'Bobina', more: { value: 1e-5 } },
  { kind: 'D', name: 'Diodo', more: { model: 'SS34' } }, { kind: 'LED', name: 'LED', more: { model: 'rojo' } }, { kind: 'NPN', name: 'Transistor NPN' },
  { kind: 'NMOS', name: 'MOSFET', more: { model: 'AO3400' } }, { kind: 'SW', name: 'Pulsador' }, { kind: 'POT', name: 'Potenciómetro' },
  { kind: 'OA', name: 'Operacional' }, { kind: 'MOTOR', name: 'Motor' }, { kind: 'PD', name: 'Fotodiodo' },
]
const partOf = (i: number): Part => ({ id: '', kind: PIECES[i].kind, x: 0, y: 0, ...PIECES[i].more })
const shuffle = <T,>(list: T[]) => list.map((v) => [Math.random(), v] as const).sort((a, b) => a[0] - b[0]).map((v) => v[1])
const deal = (left: number[]) => {
  const answer = left[0]
  return shuffle([answer, ...shuffle(PIECES.map((_, i) => i).filter((i) => i !== answer)).slice(0, 2)])
}
function Simbolos() {
  const [left, setLeft] = useState(() => shuffle(PIECES.map((_, i) => i)))
  const [cards, setCards] = useState(() => deal(left))
  const [miss, setMiss] = useState<number[]>([])
  const [errors, setErrors] = useState(0)
  const [told, setTold] = useState('')
  const start = () => {
    const l = shuffle(PIECES.map((_, i) => i))
    setLeft(l); setCards(deal(l)); setMiss([]); setErrors(0); setTold('')
  }
  if (!left.length) return <div className="deck wide"><p className="big">Las {PIECES.length} piezas, {errors ? `con ${errors} ${errors === 1 ? 'fallo' : 'fallos'}` : 'sin un solo fallo'}.</p><button type="button" className="btn strong" onClick={start}>Otra vez</button></div>
  const part = partOf(left[0])
  const guess = (i: number) => {
    if (i !== left[0]) { setMiss([...miss, i]); setErrors(errors + 1); setTold(`Esa es: ${PIECES[i].name.toLowerCase()}.`); return }
    const rest = left.slice(1)
    setTold(`Sí: ${PIECES[i].name.toLowerCase()}.`); setLeft(rest); setMiss([])
    if (rest.length) setCards(deal(rest))
  }
  return (
    <>
      <div className="scene plain symbol">
        <svg viewBox="-80 -60 160 120" className="board still" role="img" aria-label="Símbolo"><g className="silk"><Symbol part={part} /></g>{innerText(part) && <text y={6} className="inner">{innerText(part)}</text>}</svg>
      </div>
      <div className="deck wide">
        <p>¿Qué pieza es? Quedan {left.length}. <span role="status">{told}</span></p>
        <div className="cards">
          {cards.map((i) => <button key={i} type="button" disabled={miss.includes(i)} onClick={() => guess(i)} aria-label={`Opción ${cards.indexOf(i) + 1}`}><PartPhoto part={partOf(i)} /></button>)}
        </div>
      </div>
    </>
  )
}

/* Averías */
const TORCH: Circuit = {
  parts: [
    rail('V', 6, 6, { value: 5, label: 'Pila' }),
    { id: 'S1', kind: 'SW', x: 12, y: 6, on: true, fixed: true, label: 'Interruptor' },
    R('R1', 18, 6, { value: 330, fixed: true }),
    led('LED1', 23, 9, { ...DOWN, model: 'rojo' }),
    ground('G', 23, 13),
  ],
  wires: [['V.o', 'S1.a'], ['S1.b', 'R1.a'], ['R1.b', 'LED1.a'], ['LED1.k', 'G.g']],
}
const POINTS: [Pin, string][] = [['S1.a', 'Tras la pila'], ['R1.a', 'Tras el interruptor'], ['LED1.a', 'Tras la resistencia'], ['LED1.k', 'Tras el LED']]
/** Un corte se mide a través del propio multímetro, que tiene 10 MΩ. */
const OPEN = 10e6
const FAULTS: { name: string; why: string; change: (c: Circuit) => Circuit }[] = [
  { name: 'Pila gastada', why: 'Ya salen muy pocos voltios de la propia pila.', change: (c) => ({ ...c, parts: c.parts.map((p) => (p.id === 'V' ? { ...p, value: 0.6 } : p)) }) },
  { name: 'Interruptor roto', why: 'Los 5 V llegan hasta él y no pasan al otro lado.', change: (c) => ({ ...c, parts: c.parts.map((p) => (p.id === 'S1' ? { ...p, on: false } : p)) }) },
  { name: 'Resistencia partida', why: 'Tiene 5 V a un lado y nada al otro.', change: (c) => ({ ...c, parts: c.parts.map((p) => (p.id === 'R1' ? { ...p, value: 1e12 } : p)) }) },
  { name: 'LED fundido', why: 'Le llegan los 5 V enteros, sin caída en la resistencia: no pasa corriente. Y a su salida hay 0 V, así que la masa está bien.', change: (c) => ({ ...c, parts: c.parts.map((p) => (p.id === 'LED1' ? { id: 'LED1', kind: 'R' as const, x: p.x, y: p.y, rot: p.rot, value: 1e12 } : p)) }) },
  { name: 'Cable de masa suelto', why: 'Detrás del LED no hay 0 V. Lo que mides ahí es la pila, a través de todo el circuito.', change: (c) => ({ parts: [...c.parts, R('X', 26, 13, { value: OPEN })], wires: [...c.wires.slice(0, -1), ['LED1.k', 'X.a'], ['X.b', 'G.g']] }) },
]
function Averia() {
  const [fault, setFault] = useState(() => some([0, 1, 2, 3, 4]))
  const [seen, setSeen] = useState<Pin[]>([])
  const [guess, setGuess] = useState<number | null>(null)
  const run = useMemo(() => runScenario(FAULTS[fault].change(TORCH), { name: '' }), [fault])
  const right = guess === fault
  const again = () => {
    setFault(some([0, 1, 2, 3, 4].filter((i) => i !== fault)))
    setSeen([])
    setGuess(null)
  }
  return (
    <>
      <div className="scene"><Board circuit={TORCH} probes={seen.length ? { red: seen[seen.length - 1], black: null } : undefined} crop /></div>
      <div className="deck">
        <div className="knobs">
          <h3>Medir respecto a masa</h3>
          <div className="points">
            {POINTS.map(([pin, name]) => (
              <button key={pin} type="button" className="btn" onClick={() => !seen.includes(pin) && setSeen([...seen, pin])}>
                {name}{seen.includes(pin) && <b>{fmt(Math.abs(run.signal({ v: pin }, 0)) < 0.01 ? 0 : run.signal({ v: pin }, 0), 'V', 2)}</b>}
              </button>
            ))}
          </div>
        </div>
        <div className="knobs">
          <h3>¿Qué está roto?</h3>
          <div className="points">{FAULTS.map((f, i) => <button key={f.name} type="button" className="btn" disabled={right} aria-pressed={guess === i} onClick={() => setGuess(i)}>{f.name}</button>)}</div>
          <p role="status">
            {guess === null ? 'En un circuito sano medirías 5 V, 5 V, 1,9 V y 0 V.' : right ? `Eso es, con ${seen.length} ${seen.length === 1 ? 'medida' : 'medidas'}. ${FAULTS[fault].why}` : 'No. Mira entre qué dos puntos deja de cuadrar lo que mides.'}
          </p>
          {right && <button type="button" className="btn strong" onClick={again}>Otra linterna</button>}
        </div>
      </div>
    </>
  )
}

export const WIDGETS: Record<Widget, FC> = {
  escala: Escala, tapa: Tapa, pendiente: Pendiente, noria: Noria, bits: Bits, suma: Suma, memoria: Memoria, cpu: Cpu, gpu: Gpu, oblea: Oblea, simbolos: Simbolos, averia: Averia,
}
/** Lo que se comprueba en los tests: cada avería se distingue de las demás por sus medidas. */
export const faultReadings = () => FAULTS.map((f) => {
  const run = runScenario(f.change(TORCH), { name: '' })
  return POINTS.map(([pin]) => run.signal({ v: pin }, 0))
})
