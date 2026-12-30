/** La mesa de Arduino: cablear en 3D, programar y ver qué pasa de verdad. Con un montaje guiado o vacía. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { KIT, lux, type PartKind, type PartSpec } from '../arduino/kit'
import { MISSIONS, type Mission } from '../arduino/missions'
import { CHEATS } from '../arduino/sheet'
import type { Build, Table, Term } from '../arduino/table'
import { pinLabel, UNO_PINS } from '../arduino/uno'
import { fmt } from '../circuit/format'
import { findLesson, lessonKey } from '../lessons'
import { getEntry, recordTable, today, useProgress } from '../progress/store'
import { Editor } from './Editor'
import { canExport, copyText, saveText } from './native'
import { buzz } from './sound'
import type { Table3D } from './table3d'
import { startKnobs, useTable } from './useTable'

export const FREE = 'mesa-libre'
const BLANK = `void setup() {
  pinMode(13, OUTPUT);
}

void loop() {
  digitalWrite(13, HIGH);   // el LED «L» de la placa
  delay(500);
  digitalWrite(13, LOW);
  delay(500);
}
`
/** Sitios donde aparecen las piezas nuevas de la mesa libre. */
const SPOTS = [[-20, 52], [24, 52], [66, 46], [66, 8], [-20, -54], [24, -54], [66, -34], [-66, 50], [-70, -50], [100, 26], [100, -20], [0, 84], [50, 84], [0, -86], [50, -86]]
type Tab = 'montaje' | 'programa' | 'serie'
type Wires = [Term, Term][]

const partName = (p: PartSpec, all: PartSpec[]) => {
  const name = (x: PartSpec) => (x.kind === 'LED' ? `LED ${x.color ?? 'rojo'}` : x.kind === 'R' ? `Resistencia de ${fmt(x.value ?? 220, 'Ω')}` : KIT[x.kind].name)
  return all.filter((x) => name(x) === name(p)).length > 1 ? `${name(p)} (${p.id})` : name(p)
}
function termName(t: Term, parts: PartSpec[]): string {
  const [id, pin] = t.split('.')
  if (id === 'uno') return pin[0] === 'D' ? `Patilla ${pinLabel(pin)}` : pinLabel(pin)
  const p = parts.find((x) => x.id === id)
  return p ? `${partName(p, parts)}: ${KIT[p.kind].pins[pin]}` : t
}
/** ¿Hay un camino de cables entre dos terminales? Las tres GND son la misma. */
function joined(wires: Wires, a: Term, b: Term): boolean {
  const same = (t: Term) => t.replace(/^(uno\.GND)\d$/, '$1')
  const seen = new Set([same(a)])
  for (let grew = true; grew;) {
    grew = false
    for (const [x, y] of wires) for (const [p, q] of [[x, y], [y, x]]) if (seen.has(same(p)) && !seen.has(same(q))) { seen.add(same(q)); grew = true }
  }
  return seen.has(same(b))
}

/** Por debajo de un microamperio son fugas: para quien mira, cero. */
const amps = (x: number) => fmt(Math.abs(x) < 1e-6 ? 0 : x, 'A')
const LOOK: Record<string, [string, (x: number) => string]> = {
  i: ['Corriente', amps], w: ['Calor', (x) => fmt(x, 'W')], hz: ['Frecuencia', (x) => (x ? fmt(x, 'Hz') : 'fija')], rpm: ['Giro', (x) => `${Math.abs(Math.round(x))} rpm`],
  goal: ['Le piden', (x) => `${Math.round(x)}°`], lux: ['Luz', (x) => `${x < 10 ? x.toFixed(1).replace('.', ',') : Math.round(x)} lux`], r: ['Resistencia', (x) => fmt(x, 'Ω')],
  deg: ['Temperatura', (x) => `${x.toFixed(1).replace('.', ',')} °C`], cm: ['Distancia', (x) => `${Math.round(x)} cm`], v: ['Tensión', (x) => fmt(x, 'V')], peak: ['Pico de tensión', (x) => fmt(x, 'V')],
}

export function Desk({ mission }: { mission?: Mission }) {
  const id = mission?.id ?? FREE
  const saved = useMemo(() => getEntry(id)?.table, [id])
  const progress = useProgress()[id]?.table
  const [parts, setParts] = useState<PartSpec[]>(saved?.parts ?? mission?.parts ?? [])
  const [wires, setWires] = useState<Wires>(saved?.wires ?? [])
  const [code, setCode] = useState<string | null>(mission && mission.code === null ? null : (saved?.code ?? mission?.code ?? BLANK))
  const [phase, setPhase] = useState<'base' | 'reto'>('base')
  const [tab, setTab] = useState<Tab>('montaje')
  const [from, setFrom] = useState<Term | null>(null)
  const [chosen, setChosen] = useState<string | null>(null)
  const [say, setSay] = useState<string | null>(null)
  const [wrecked, setWrecked] = useState(false)
  const [mute, setMute] = useState(false)
  const [ready, setReady] = useState<'cargando' | 'sí' | 'no'>('cargando')

  const box = useRef<HTMLDivElement>(null)
  const scene = useRef<Table3D | null>(null)
  const sim = useTable((t, dt) => {
    scene.current?.show(t, dt)
    const b = t && !mute && Object.entries(t.look).find(([k, l]) => l.hz > 0 && parts.find((p) => p.id === k)?.kind === 'BUZ')
    buzz(b ? b[1].hz : 0)
  })
  const { table, met, knobs } = sim
  const goals = !mission ? [] : phase === 'base' ? mission.goals : mission.dare.goals
  const build: Build = { parts, wires }
  const won = goals.length > 0 && met.length === goals.length && met.every(Boolean)
  const fault = table?.faults[0]

  // Lo que se cambia se guarda solo. Una avería hecha a propósito, no.
  useEffect(() => { if (!wrecked) recordTable(id, { parts, wires, code: code ?? undefined }) }, [id, parts, wires, code, wrecked])
  useEffect(() => {
    if (won && !wrecked && !fault) recordTable(id, phase === 'base' ? { done: getEntry(id)?.table?.done ?? today() } : { dared: today() })
  }, [won, wrecked, fault, phase, id])
  useEffect(() => () => buzz(0), [])

  const cut = () => { sim.off(); buzz(0) }
  const power = (b = build, watch = goals) => {
    setFrom(null)
    setSay(null)
    const t = sim.on(b, code, watch)
    if (t.error) setTab('programa')
  }
  const rewire = (next: Wires) => { if (table) cut(); setFrom(null); setSay(null); setWires(next) }
  const connect = (a: Term, b: Term) => {
    if (wires.some(([x, y]) => (x === a && y === b) || (x === b && y === a))) return rewire(wires.filter(([x, y]) => !((x === a && y === b) || (x === b && y === a))))
    rewire([...wires, [a, b]])
  }
  const change = (next: PartSpec[]) => { if (table) cut(); setParts(next) }
  const edit = (pid: string, by: Partial<PartSpec>) => change(parts.map((p) => (p.id === pid ? { ...p, ...by } : p)))

  const tapTerm = (t: Term) => {
    setChosen(null)
    if (table) {
      const pin = UNO_PINS.find((p) => `uno.${p.id}` === t)
      return setSay(`${termName(t, parts)}: ${fmt(table.volts(t), 'V')}. ${pin ? pin.what : 'Apaga para cambiar cables.'}`)
    }
    setSay(null)
    if (!from) return setFrom(t)
    setFrom(null)
    if (from !== t) connect(from, t)
  }
  const step = mission?.wires.find(([a, b]) => !joined(wires, a, b))

  // La escena se abre una vez y siempre llama a la versión actual de cada función.
  const now = useRef({ tapTerm, sim, edit: (pid: string, x: number, y: number) => setParts((all) => all.map((p) => (p.id === pid ? { ...p, x, y } : p))) })
  now.current = { ...now.current, tapTerm, sim }
  useEffect(() => {
    let alive = true
    import('./table3d')
      .then(({ openTable }) => openTable(box.current!, {
        term: (t) => now.current.tapTerm(t),
        part: (pid) => { setChosen(pid === 'uno' ? null : pid); setSay(null) },
        press: (pid, down) => now.current.sim.turn(pid, down ? 1 : 0),
        move: (pid, x, y) => now.current.edit(pid, x, y),
      }))
      .then((s) => {
        if (!alive) return s.dispose()
        scene.current = s
        setReady('sí')
      })
      .catch(() => alive && setReady('no'))
    return () => {
      alive = false
      scene.current?.dispose()
      scene.current = null
    }
  }, [])
  const dead = table ? parts.filter((p) => table.isDead(p.id)).map((p) => p.id).join() : ''
  useEffect(() => scene.current?.set({ parts, wires, chosen, dead: new Set(dead.split(',')) }), [parts, wires, chosen, dead, ready])
  const ask = table || wrecked ? [] : from ? (step && step.slice(0, 2).includes(from) ? step.slice(0, 2).filter((t) => t !== from) : []) : step ? step.slice(0, 2) : []
  const askKey = `${ask}|${from}`
  useEffect(() => scene.current?.hint(ask, from, Object.fromEntries([...ask, ...(from ? [from] : [])].map((t) => [t, termName(t, parts)]))), [askKey, parts, ready])

  const start = (next: 'base' | 'reto') => { cut(); setPhase(next); setWrecked(false); setSay(null) }
  const wreck = () => {
    if (!mission) return
    const broken = mission.wreck.change({ parts, wires: mission.wires.map(([a, b]) => [a, b]) })
    setWrecked(true)
    setWires(broken.wires)
    setTab('montaje')
    power(broken, [])
  }
  const mend = () => {
    cut()
    setWrecked(false)
    if (mission) setWires(mission.wires.map(([a, b]) => [a, b]))
  }
  const add = (kind: PartKind) => {
    const letter = { SW: 'S', POT: 'P', LDR: 'L', TMP: 'T', BUZ: 'Z', NPN: 'Q', MOTOR: 'M', SERVO: 'V', SONAR: 'U', BAT: 'B', CE: 'C', LED: 'D', D: 'D', R: 'R' }[kind]
    let n = 1
    while (parts.some((p) => p.id === letter + n)) n++
    const [x, y] = SPOTS.find(([a, b]) => parts.every((p) => Math.hypot(p.x - a, p.y - b) > 24)) ?? [0, 100]
    change([...parts, { id: letter + n, kind, x, y, value: KIT[kind].values?.[kind === 'R' ? 1 : 2], color: KIT[kind].colors?.[0] }])
    setChosen(letter + n)
  }

  const part = parts.find((p) => p.id === chosen)
  const lesson = mission?.lesson ? findLesson(lessonKey(mission.lesson)) : undefined
  const allKnobs = { ...startKnobs(parts), ...knobs }
  const index = mission ? MISSIONS.indexOf(mission) : -1
  const after = mission && MISSIONS[index + 1]
  const list = [...new Map(parts.map((p) => [partName(p, [p]), parts.filter((x) => partName(x, [x]) === partName(p, [p])).length]))]

  return (
    <main className="model rig" data-device="uno">
      <div className="view">
        <div ref={box} className="canvas" role="img" aria-label="Mesa en 3D con un Arduino Uno y sus piezas" />
        {ready !== 'sí' && <div className="loading"><p>{ready === 'no' ? 'Este navegador no puede mostrar 3D. Actualízalo o prueba en otro.' : 'Preparando la mesa…'}</p></div>}
        <div className="looks" role="group" aria-label="Desde dónde mirar">
          <button type="button" onClick={() => scene.current?.focus()}>Entera</button>
          {ask.length > 0 && <button type="button" onClick={() => scene.current?.focus(ask)}>Acercar</button>}
          {parts.some((p) => p.kind === 'BUZ') && <button type="button" aria-pressed={mute} onClick={() => setMute(!mute)}>Sin sonido</button>}
        </div>
        {fault ? (
          <div className="alarm" role="alert">
            <p><b>{fault.part === 'uno' ? 'Arduino' : partName(parts.find((p) => p.id === fault.part)!, parts)}.</b> {fault.text}</p>
            {wrecked ? <button type="button" className="btn" onClick={mend}>Volver a dejarlo bien</button> : <button type="button" className="btn" onClick={cut}>Apagar y poner una nueva</button>}
          </div>
        ) : say && <div className="alarm calm" role="status"><p>{say}</p><button type="button" className="btn" onClick={() => setSay(null)}>Vale</button></div>}
        <div className="panelboard">
          {parts.filter((p) => KIT[p.kind].knob).map((p) => {
            const k = KIT[p.kind].knob!
            const x = allKnobs[p.id]
            if (k.press) return <button key={p.id} type="button" className="btn press" onPointerDown={() => sim.turn(p.id, 1)} onPointerUp={() => sim.turn(p.id, 0)} onPointerLeave={() => sim.turn(p.id, 0)} onKeyDown={(e) => e.key === ' ' && sim.turn(p.id, 1)} onKeyUp={(e) => e.key === ' ' && sim.turn(p.id, 0)}>Mantén pulsado</button>
            return (
              <label key={p.id}>
                <span>{k.label} <b>{k.log ? (lux(x) < 10 ? lux(x).toFixed(1).replace('.', ',') : Math.round(lux(x))) : Math.round(x)} {k.unit}</b></span>
                <input type="range" min={k.min} max={k.max} step={(k.max - k.min) / 200} value={x} onChange={(e) => sim.turn(p.id, Number(e.target.value))} />
              </label>
            )
          })}
          <button type="button" className={`btn strong switch${table ? ' on' : ''}`} onClick={() => (table ? cut() : power())}>{table ? 'Apagar' : 'Encender'}</button>
        </div>
      </div>

      <aside className="bench">
        <header>
          <a className="back" href="#arduino">Arduino</a>
          <h1>{mission?.title ?? 'Tu mesa libre'}</h1>
          {code !== null && <div className="segment" role="group" aria-label="Qué quieres ver">
            <button type="button" aria-pressed={tab === 'montaje'} onClick={() => setTab('montaje')}>Montaje</button>
            <button type="button" aria-pressed={tab === 'programa'} onClick={() => setTab('programa')}>Programa</button>
            <button type="button" aria-pressed={tab === 'serie'} onClick={() => setTab('serie')}>Serie</button>
          </div>}
        </header>

        {mission && (
          <section className="aims">
            {phase === 'reto' && <p><b>Reto.</b> {mission.dare.text}</p>}
            <ul>{goals.map((g, i) => <li key={g.label} className={met[i] && !wrecked ? 'ok' : ''}>{g.label}</li>)}</ul>
            {won && !wrecked && !fault && (
              <div className="won" role="status">
                <p><b>{phase === 'base' ? 'Funciona, y lo has medido.' : 'Reto superado.'}</b></p>
                <div className="row">
                  {phase === 'base' && <button type="button" className="btn strong" onClick={() => start('reto')}>Ir al reto</button>}
                  {after ? <a className={phase === 'reto' ? 'btn strong' : 'btn'} href={`#${after.id}`}>Siguiente: {after.title}</a> : <a className="btn" href={`#${FREE}`}>Ir a tu mesa libre</a>}
                </div>
              </div>
            )}
          </section>
        )}

        {tab === 'montaje' && (
          <>
            {table && <Readings table={table} parts={parts} chosen={part} real={sim.real} speed={sim.speed} onSpeed={sim.setSpeed} />}
            {part && (
              <section className="grabbed">
                <h2>{partName(part, parts)}</h2>
                <p>{KIT[part.kind].what}</p>
                {KIT[part.kind].values && <label>Valor <select value={part.value} onChange={(e) => edit(part.id, { value: Number(e.target.value) })}>{KIT[part.kind].values!.map((v) => <option key={v} value={v}>{fmt(v, part.kind === 'CE' ? 'F' : 'Ω')}</option>)}</select></label>}
                {KIT[part.kind].colors && <label>Color <select value={part.color} onChange={(e) => edit(part.id, { color: e.target.value as PartSpec['color'] })}>{KIT[part.kind].colors!.map((c) => <option key={c}>{c}</option>)}</select></label>}
                <p className="hint">Arrástrala en la mesa para moverla.</p>
                <div className="row">
                  <button type="button" className="btn" onClick={() => edit(part.id, { rot: ((part.rot ?? 0) + 90) % 360 })}>Girarla</button>
                  {!mission && <button type="button" className="btn" onClick={() => { change(parts.filter((p) => p !== part)); setWires(wires.filter((w) => !w.some((t) => t.startsWith(`${part.id}.`)))); setChosen(null) }}>Quitarla</button>}
                  <button type="button" className="btn" onClick={() => setChosen(null)}>Listo</button>
                </div>
              </section>
            )}
            {!mission && (
              <section>
                <h2>Añadir una pieza</h2>
                <div className="drawer">{(Object.keys(KIT) as PartKind[]).map((k) => <button key={k} type="button" onClick={() => add(k)}>{KIT[k].name}</button>)}</div>
                {parts.length === 0 && <p>Elige piezas y cabléalas: toca un terminal y luego el otro. Todo lo que montes se guarda solo.</p>}
              </section>
            )}
            {mission && !progress?.done && !table && wires.length === 0 && <section><p>{mission.brief}</p></section>}
            {mission && !wrecked && (
              <section>
                <h2>{step ? 'Conecta los cables' : 'Cables puestos'}</h2>
                {step && <p>{from ? 'Ahora toca el otro extremo.' : 'Toca en la mesa los dos puntos que brillan, o usa el botón.'}</p>}
                <ol className="wires">
                  {mission.wires.map(([a, b, why]) => {
                    const ok = joined(wires, a, b)
                    const here = step?.[0] === a && step[1] === b
                    return (
                      <li key={a + b} className={ok ? 'ok' : here ? 'here' : ''}>
                        <b>{termName(a, parts)} → {termName(b, parts)}</b>
                        {(here || ok) && <span>{why}</span>}
                        {here && <button type="button" className="btn" onClick={() => connect(a, b)}>Conectar</button>}
                      </li>
                    )
                  })}
                </ol>
                <div className="row">
                  {step && <button type="button" className="btn" onClick={() => rewire(mission.wires.map(([a, b]) => [a, b]))}>Ponlos todos</button>}
                  {wires.length > 0 && <button type="button" className="btn" onClick={() => rewire([])}>Quitar todos</button>}
                </div>
              </section>
            )}
            {mission && (
              <section>
                <h2>Por qué funciona</h2>
                {mission.idea.map((t) => <p key={t}>{t}</p>)}
                {lesson && <a className="btn" href={`#${lessonKey(lesson.lesson.id)}`}>{lesson.lesson.question}</a>}
              </section>
            )}
            {mission && (progress?.done || wrecked) && (
              <section>
                <h2>Rómpelo a propósito</h2>
                <p>{mission.wreck.text}</p>
                <div className="row">{wrecked ? <button type="button" className="btn strong" onClick={mend}>Volver a dejarlo bien</button> : <button type="button" className="btn" onClick={wreck}>{mission.wreck.name}</button>}</div>
              </section>
            )}
            {wires.length > 0 && (!mission || wires.some(([a, b]) => !mission.wires.some(([x, y]) => (x === a && y === b) || (x === b && y === a)))) && (
              <section>
                <h2>Todos tus cables</h2>
                <ul className="wires">{wires.map(([a, b]) => <li key={a + b}><b>{termName(a, parts)} → {termName(b, parts)}</b><button type="button" className="btn" onClick={() => connect(a, b)}>Quitar</button></li>)}</ul>
              </section>
            )}
            {parts.length > 0 && (!mission || progress?.done) && (
              <section>
                <h2>Hacerlo de verdad</h2>
                <p>Lo mismo que hay en la mesa, con piezas de tienda:</p>
                <ul className="shopping"><li>1 × Arduino Uno y su cable USB</li>{list.map(([name, n]) => <li key={name}>{n} × {name}</li>)}<li>{wires.length} cables de prototipo</li></ul>
                {code !== null && <div className="row"><button type="button" className="btn" onClick={() => copyText(code)}>Copiar el programa</button>{canExport && <button type="button" className="btn" onClick={() => saveText(`${id}.ino`, code)}>Guardar .ino</button>}</div>}
              </section>
            )}
          </>
        )}

        {tab === 'programa' && code !== null && (
          <section className="coding">
            {phase === 'reto' && mission && <p>{mission.dare.text}</p>}
            <Editor code={code} onChange={setCode} error={table?.error} line={table && !table.error ? table.line : 0} />
            <div className="row">
              <button type="button" className="btn strong" onClick={() => power()}>{table ? 'Cargar los cambios' : 'Cargar y encender'}</button>
              {mission && code !== mission.code && <button type="button" className="btn" onClick={() => { cut(); setCode(mission.code) }}>Volver al original</button>}
            </div>
            {phase === 'reto' && mission?.dare.code && <details><summary>Ver una solución</summary><pre>{mission.dare.code}</pre></details>}
            <details><summary>Chuleta de órdenes</summary><dl className="cheats">{CHEATS.map(([c, what]) => <div key={c}><dt><code>{c}</code></dt><dd>{what}</dd></div>)}</dl></details>
          </section>
        )}

        {tab === 'serie' && (
          <section>
            <p className="hint">Lo que tu programa escribe con Serial.print. Es la mejor forma de saber qué está pensando.</p>
            <pre className="serial" aria-live="off">{table ? table.serial.slice(-200).join('\n') || 'Todavía no ha escrito nada.' : 'Enciende la mesa para ver lo que escribe.'}</pre>
          </section>
        )}
      </aside>
    </main>
  )
}

function Readings({ table, parts, chosen, real, speed, onSpeed }: { table: Table; parts: PartSpec[]; chosen?: PartSpec; real: number; speed: number; onSpeed: (s: number) => void }) {
  const shown = chosen ? [chosen] : parts.filter((p) => ['LED', 'MOTOR', 'SERVO', 'BUZ', 'NPN'].includes(p.kind))
  return (
    <section className="meters">
      <dl>
        <div><dt>USB</dt><dd>{fmt(table.usb, 'A')} de 500 mA</dd></div>
        {shown.map((p) => (
          <div key={p.id}>
            <dt>{partName(p, parts)}</dt>
            <dd>
              {Object.entries(table.look[p.id]).filter(([k]) => k in LOOK && (chosen || k === 'i' || k === 'rpm' || k === 'goal' || k === 'hz' && p.kind === 'BUZ')).map(([k, x]) => `${LOOK[k][0]} ${LOOK[k][1](x)}`).join(', ')}
              {p.kind === 'SERVO' && `, está en ${Math.round(table.look[p.id].angle)}°`}
            </dd>
          </div>
        ))}
        {chosen && Object.entries(KIT[chosen.kind].pins).map(([pin, name]) => <div key={pin}><dt>{name}</dt><dd>{fmt(table.volts(`${chosen.id}.${pin}`), 'V')}</dd></div>)}
      </dl>
      <div className="segment" role="group" aria-label="Velocidad del tiempo">
        {[[1, 'Tiempo real'], [0.1, 'Lento ×10'], [0.002, 'Lento ×500']].map(([s, name]) => <button key={s} type="button" aria-pressed={speed === s} onClick={() => onSpeed(s as number)}>{name}</button>)}
      </div>
      {speed === 1 && real < 0.85 && <p className="hint">Este circuito cuesta de calcular: va a cámara lenta, al {Math.round(real * 100)} % de su velocidad real.</p>}
    </section>
  )
}
