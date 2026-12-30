/** El banco completo: cajón, placa, pista, condiciones, ficha de la pieza y aparatos de medida. */
import { useCallback, useMemo, useState } from 'react'
import { CATALOG } from '../circuit/catalog'
import { fmt } from '../circuit/format'
import { unitOf, type Report } from '../circuit/run'
import { partTitle, pinTitle } from '../circuit/sheet'
import type { Check, Circuit, Pin } from '../circuit/types'
import type { Task } from '../practices/types'
import { Board, type Selection } from './Board'
import { Inspector } from './Inspector'
import { PartPhoto } from './photos'
import { Scope } from './Scope'
import { Player, Track } from './Track'
import { fresh, type Bench } from './useBench'
import { usePlayback } from './usePlayback'

function range(c: Check): string {
  const u = unitOf(c)
  if (c.min !== undefined && c.max !== undefined) return `entre ${fmt(c.min, u)} y ${fmt(c.max, u)}`
  return c.min !== undefined ? `al menos ${fmt(c.min, u)}` : `como mucho ${fmt(c.max!, u)}`
}

export function Goals({ checks, report }: { checks: Check[]; report: Report | null }) {
  return (
    <ul className="goals">
      {checks.map((c, i) => {
        const all = report?.results.filter((r) => r.check === c) ?? []
        const shown = all.find((r) => !r.ok) ?? all[0]
        return (
          <li key={i} className={shown ? (shown.ok ? 'ok' : 'ko') : ''}>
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

/** Lo que falla, dicho sobre la pieza que falla. */
export function Faults({ report, circuit }: { report: Report | null; circuit: Circuit }) {
  const faults = report?.runs.flatMap((r) => Object.entries(r.faults).map(([id, text]) => ({ id, text }))) ?? []
  const unique = faults.filter((f, i) => faults.findIndex((g) => g.id === f.id) === i)
  const unstable = report?.runs.some((r) => !r.ok)
  return (
    <div role="status">
      {unique.map((f) => (
        <p key={f.id} className="fault"><b>{partTitle(circuit.parts.find((p) => p.id === f.id) ?? { id: f.id, kind: 'GND', x: 0, y: 0 })}</b> {f.text}</p>
      ))}
      {unstable && <p className="fault"><b>Sin resultado</b> El circuito no llega a un estado estable. Revisa las conexiones.</p>}
      {report && !report.passed && !unique.length && !unstable && <p className="hint">Todavía no. Toca los terminales para medir y busca dónde se desvía.</p>}
    </div>
  )
}

export function Workbench({ task, bench, onProbe }: { task: Task; bench: Bench; onProbe?: (pin: Pin) => void }) {
  const { timing, scenarios, checks, ride } = task.bench
  const [selection, setSelection] = useState<Selection>(null)
  const [scene, setScene] = useState(0)
  const [red, setRed] = useState<Pin>(task.probe)
  const [black, setBlack] = useState<Pin | null>(null)
  const [tip, setTip] = useState<'red' | 'black'>('red')
  const [whole, setWhole] = useState(checks.some((c) => c.stat === 'cross'))

  const [view, setView] = useState<'banco' | 'pista'>('banco')

  const { report, circuit } = bench
  const run = report?.runs[scene]
  const play = usePlayback(run, !!ride)
  const has = (pin: Pin | null) => !!pin && run?.node[pin] !== undefined
  const redPin = has(red) ? red : has(task.probe) ? task.probe : Object.keys(run?.node ?? {})[0] ?? task.probe
  const blackPin = has(black) ? black : null
  const y = useCallback((k: number) => (run ? run.signal({ v: blackPin ? [redPin, blackPin] : redPin }, k) : 0), [run, redPin, blackPin])
  const limits = useMemo(
    () =>
      blackPin ? [] : checks
        .filter((c) => 'v' in c.measure && c.measure.v === redPin && (c.stat === 'max' || c.stat === 'min' || c.stat === 'cross'))
        .flatMap((c) => (c.stat === 'cross' ? [c.level!] : [c.min, c.max].filter((v) => v !== undefined))),
    [checks, redPin, blackPin],
  )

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
    <section className="work" aria-label="Banco de trabajo">
      <div className="tools">
        <div className="tray" role="group" aria-label="Cajón de piezas">
          {task.tray.map((k) => (
            <button key={k} type="button" onClick={() => setSelection({ part: bench.add(k) })}>
              <PartPhoto part={fresh(task, k)} /> {task.stock?.[k]?.label ?? CATALOG[k].name}
            </button>
          ))}
          {task.tray.length === 0 && <span className="hint">Aquí no hacen falta piezas nuevas</span>}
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
            if (tip === 'red') {
              setRed(p)
              onProbe?.(p)
            } else setBlack(circuit.parts.some((q) => q.kind === 'GND' && p.startsWith(`${q.id}.`)) ? null : p)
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
  )
}
