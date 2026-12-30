import { useCallback, useMemo, useState } from 'react'
import { CATALOG } from '../circuit/catalog'
import { fmt } from '../circuit/format'
import { unitOf, type Report } from '../circuit/run'
import { partTitle, pinTitle } from '../circuit/sheet'
import type { Check, Pin } from '../circuit/types'
import type { DeviceInfo } from '../practices'
import type { Practice as Data } from '../practices/types'
import { useProgress } from '../progress/store'
import { Board, type Selection } from './Board'
import { Exam } from './Exam'
import { Inspector } from './Inspector'
import { macroPhoto, PartPhoto } from './photos'
import { Scope } from './Scope'
import { Sub } from './Text'
import { Player, Track } from './Track'
import { fresh, useBench } from './useBench'
import { usePlayback } from './usePlayback'

function range(c: Check): string {
  const u = unitOf(c)
  if (c.min !== undefined && c.max !== undefined) return `entre ${fmt(c.min, u)} y ${fmt(c.max, u)}`
  return c.min !== undefined ? `al menos ${fmt(c.min, u)}` : `como mucho ${fmt(c.max!, u)}`
}

function Goals({ practice, report }: { practice: Data; report: Report | null }) {
  return (
    <ul className="goals">
      {practice.bench.checks.map((c) => {
        const all = report?.results.filter((r) => r.check === c) ?? []
        const shown = all.find((r) => !r.ok) ?? all[0]
        return (
          <li key={c.label} className={shown ? (shown.ok ? 'ok' : 'ko') : ''}>
            <span className="mark" aria-hidden="true">{shown ? (shown.ok ? '✓' : '✕') : ''}</span>
            <div>
              <b>{c.label}</b>
              <span>{range(c)}</span>
            </div>
            {shown && (
              <output>
                {Number.isFinite(shown.value) ? fmt(shown.value, unitOf(c)) : 'No llega'}
                <span className="sr">{shown.ok ? ' cumple' : ' no cumple'}</span>
              </output>
            )}
          </li>
        )
      })}
    </ul>
  )
}

export function Practice({ practice, device }: { practice: Data; device: DeviceInfo }) {
  const bench = useBench(practice)
  const entry = useProgress()[practice.id]
  const { timing, scenarios, checks, ride } = practice.bench
  const [selection, setSelection] = useState<Selection>(null)
  const [scene, setScene] = useState(0)
  const [hints, setHints] = useState(0)
  const [red, setRed] = useState<Pin>(practice.probe)
  const [black, setBlack] = useState<Pin | null>(null)
  const [tip, setTip] = useState<'red' | 'black'>('red')
  const [whole, setWhole] = useState(checks.some((c) => c.stat === 'cross'))

  const [view, setView] = useState<'banco' | 'pista'>('banco')

  const { report, circuit } = bench
  const run = report?.runs[scene]
  const play = usePlayback(run, !!ride)
  const has = (pin: Pin | null) => !!pin && run?.node[pin] !== undefined
  const redPin = has(red) ? red : practice.probe
  const blackPin = has(black) ? black : null
  const y = useCallback((k: number) => (run ? run.signal({ v: blackPin ? [redPin, blackPin] : redPin }, k) : 0), [run, redPin, blackPin])
  const limits = useMemo(
    () =>
      blackPin ? [] : checks
        .filter((c) => 'v' in c.measure && c.measure.v === redPin && (c.stat === 'max' || c.stat === 'min' || c.stat === 'cross'))
        .flatMap((c) => (c.stat === 'cross' ? [c.level!] : [c.min, c.max].filter((v) => v !== undefined))),
    [checks, redPin, blackPin],
  )

  const faults = report?.runs.flatMap((r) => Object.entries(r.faults).map(([id, text]) => ({ id, text, scene: r.scenario.name }))) ?? []
  const unique = faults.filter((f, i) => faults.findIndex((g) => g.id === f.id) === i)
  const unstable = report?.runs.some((r) => !r.ok)
  const at = device.practices.indexOf(practice)
  const next = device.practices[at + 1]
  const power = () => {
    bench.power()
    if (!ride || bench.on) return
    setView('pista')
    play.start()
  }
  const nameOf = (pin: Pin) => {
    const [id, t] = pin.split('.')
    const p = circuit.parts.find((q) => q.id === id)
    return p ? pinTitle(p, t) : id
  }

  return (
    <main className="practice" data-device={device.id}>
      <header className="task">
        <a href={`#${device.id}`} className="back">{device.name}</a>
        <img className="macro" src={macroPhoto(practice.id)} width={800} height={500} alt={`${practice.piece}, de cerca`} />
        <h1>{practice.title}</h1>
        <p>{practice.brief}</p>
      </header>

      <section className="work" aria-label="Banco de trabajo">
        <div className="tools">
          <div className="tray" role="group" aria-label="Cajón de piezas">
            {practice.tray.map((k) => (
              <button key={k} type="button" onClick={() => setSelection({ part: bench.add(k) })}>
                <PartPhoto part={fresh(practice, k)} /> {CATALOG[k].name}
              </button>
            ))}
            {practice.tray.length === 0 && <span className="hint">Aquí no hacen falta piezas nuevas</span>}
          </div>
          <div className="row">
            <button type="button" onClick={bench.undo} disabled={!bench.canUndo}>Deshacer</button>
            <button type="button" onClick={bench.redo} disabled={!bench.canRedo}>Rehacer</button>
            <button type="button" onClick={() => { bench.reset(); setSelection(null) }}>Empezar de cero</button>
          </div>
        </div>
        {ride && (
          <div className="views" role="group" aria-label="Qué se ve">
            <button type="button" aria-pressed={view === 'banco'} onClick={() => setView('banco')}>Banco</button>
            <button type="button" aria-pressed={view === 'pista'} onClick={() => setView('pista')}>Pista</button>
          </div>
        )}
        {ride && view === 'pista' && <Track course={ride.course} run={run} play={play} />}
        {(!ride || view === 'banco') && <div className="table">
          <Board circuit={circuit} bench={bench} run={run} at={ride ? play.k : undefined} selection={selection} onSelect={setSelection}
            probes={{ red: redPin, black: blackPin }}
            onProbe={(p) => {
              if (tip === 'red') setRed(p)
              else setBlack(circuit.parts.some((q) => q.kind === 'GND' && p.startsWith(`${q.id}.`)) ? null : p)
            }} />
        </div>}
        {run?.trip && <Player run={run} play={play} />}
        <div className="panel">
          <div className="control">
            <button type="button" className={`power${bench.on ? ' on' : ''}`} aria-pressed={bench.on} onClick={power}>
              <i aria-hidden="true" />{bench.on ? 'Apagar' : 'Encender'}
            </button>
            {scenarios.length > 1 && (
              <fieldset className="scenes" disabled={!bench.on}>
                <legend>Condiciones</legend>
                {scenarios.map((s, i) => {
                  const bad = report && (report.results.some((r) => r.scenario === s.name && !r.ok) || Object.keys(report.runs[i].faults).length > 0)
                  return (
                    <button key={s.name} type="button" aria-pressed={scene === i} onClick={() => { setScene(i); play.start() }}>
                      {report && <span className={bad ? 'ko' : 'ok'} aria-label={bad ? 'No cumple' : 'Cumple'}>{bad ? '✕' : '✓'}</span>} {s.name}
                    </button>
                  )
                })}
              </fieldset>
            )}
          </div>
          <Inspector selection={selection} bench={bench} run={run} onSelect={setSelection} />
        </div>
        {run && (
          <div className="meter">
            <div className="row">
              <div className="segment" role="group" aria-label="Punta que mueves al tocar">
                <button type="button" aria-pressed={tip === 'red'} onClick={() => setTip('red')}>Punta roja: {nameOf(redPin)}</button>
                <button type="button" aria-pressed={tip === 'black'} onClick={() => setTip('black')}>Punta negra: {blackPin ? nameOf(blackPin) : 'masa'}</button>
              </div>
              {timing && !ride && (
                <div className="segment" role="group" aria-label="Tramo que se ve">
                  <button type="button" aria-pressed={whole} onClick={() => setWhole(true)}>Desde el arranque</button>
                  <button type="button" aria-pressed={!whole} onClick={() => setWhole(false)}>Detalle</button>
                </div>
              )}
            </div>
            {timing ? <Scope t={run.t} y={y} from={run.from} whole={whole || !!ride} limits={limits} mark={ride && play.k} onMark={ride && ((k) => play.go(run.t[k]))} /> : <p className="digits">{fmt(y(0), 'V', 4)}</p>}
          </div>
        )}
      </section>

      <aside className="brief">
        <section>
          <h2>Qué tiene que cumplir</h2>
          <Goals practice={practice} report={report} />
          <div role="status">
            {unique.map((f) => (
              <p key={f.id} className="fault"><b>{partTitle(circuit.parts.find((p) => p.id === f.id) ?? { id: f.id, kind: 'GND', x: 0, y: 0 })}</b> {f.text}</p>
            ))}
            {unstable && <p className="fault"><b>Sin resultado</b> El circuito no llega a un estado estable. Revisa las conexiones.</p>}
            {report && !report.passed && !unique.length && !unstable && <p className="hint">Todavía no. Toca los terminales para medir y busca dónde se desvía.</p>}
          </div>
        </section>
        {entry?.solved && (
          <section className="done">
            <h2>{report?.passed || !report ? 'Circuito reparado' : 'Ya lo habías reparado'}</h2>
            <div className="row">
              <a className="btn strong" href={`#hoja-${practice.id}`}>Ver hoja de montaje</a>
              {next && <a className="btn" href={`#${next.id}`}>Siguiente: {next.piece}</a>}
            </div>
            <h3>Ahora sin simulador</h3>
            <Exam practice={practice} />
          </section>
        )}
        <section>
          <h2>La idea</h2>
          {practice.idea.map((t) => <p key={t}><Sub>{t}</Sub></p>)}
          <dl className="formulas">
            {practice.formulas.map((f) => <div key={f.f}><dt><Sub>{f.f}</Sub></dt><dd><Sub>{f.d}</Sub></dd></div>)}
          </dl>
        </section>
        <section>
          <h2>Pistas</h2>
          {hints > 0 && <ol className="hints">{practice.hints.slice(0, hints).map((h) => <li key={h}><Sub>{h}</Sub></li>)}</ol>}
          {hints < practice.hints.length && (
            <button type="button" className="btn" onClick={() => setHints(hints + 1)}>{hints ? 'Otra pista' : 'Dame una pista'}</button>
          )}
        </section>
      </aside>
    </main>
  )
}
