/** La mesa propia: lista de proyectos, encargos para empezar y el banco libre. */
import { useMemo, useState } from 'react'
import { parseValue } from '../circuit/format'
import { pinTitle } from '../circuit/sheet'
import type { Check, Pin } from '../circuit/types'
import { findLesson, lessonKey } from '../lessons'
import { solved } from '../practices'
import { changeProject, createProject, removeProject, useProgress, type Entry } from '../progress/store'
import { briefOf, BRIEFS, newProject, partName, SPANS, taskOf } from '../projects'
import { Board } from './Board'
import { Sub } from './Text'
import { useBench } from './useBench'
import { Faults, Goals, Workbench } from './Workbench'

const Miniature = ({ entry, from }: { entry?: Entry; from: (typeof BRIEFS)[number] }) => (
  <span className="mini"><Board circuit={entry?.draft ?? from.start} crop /></span>
)

export function Projects() {
  const mine = Object.entries(useProgress()).filter(([, e]) => e.project)
  const open = (b: (typeof BRIEFS)[number]) => { window.location.hash = createProject(newProject(b)) }
  return (
    <main className="projects" data-stage="proyectos">
      <header className="welcome">
        <div>
          <h1>Tus proyectos</h1>
          <p>Una mesa con todas las piezas y nadie que te diga cómo hacerlo. Lo que montes se guarda en este dispositivo y, cuando funcione, tendrás su hoja con la lista de piezas y las conexiones.</p>
        </div>
      </header>
      {mine.length > 0 && (
        <section>
          <h2>Los que tienes abiertos</h2>
          <ul className="desk">
            {mine.reverse().map(([id, e]) => (
              <li key={id}><a href={`#${id}`}><Miniature entry={e} from={briefOf(e.project!)} /><b>{e.project!.name}</b><small>{!e.solved ? 'A medias' : briefOf(e.project!).bench.checks.length + e.project!.goals.length ? 'Funciona' : 'Sin objetivos'}</small></a></li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2>Empezar uno</h2>
        <ul className="desk">
          {BRIEFS.map((b) => (
            <li key={b.id}><button type="button" onClick={() => open(b)}><Miniature from={b} /><b>{b.title}</b><small><Sub>{b.about}</Sub></small></button></li>
          ))}
        </ul>
      </section>
    </main>
  )
}

function NewGoal({ options, onAdd }: { options: [string, Check['measure']][]; onAdd: (c: Check) => void }) {
  const [which, setWhich] = useState(0)
  const [min, setMin] = useState('')
  const [max, setMax] = useState('')
  const [bad, setBad] = useState(false)
  const at = Math.min(which, options.length - 1)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const [a, b] = [min, max].map((t) => (t.trim() ? parseValue(t) : undefined))
    const wrong = (a === undefined && b === undefined) || Number.isNaN(a) || Number.isNaN(b) || (a !== undefined && b !== undefined && a > b)
    setBad(wrong)
    if (wrong) return
    onAdd({ label: options[at][0], measure: options[at][1], min: a, max: b })
    setMin('')
    setMax('')
  }
  return (
    <form className="new-goal" onSubmit={submit}>
      <label className="field"><span className="name">Qué se mide</span>
        <select value={at} onChange={(e) => setWhich(Number(e.target.value))}>{options.map(([n], i) => <option key={i} value={i}>{n}</option>)}</select>
      </label>
      <div className="row">
        <label className="field"><span className="name">Como poco</span><input value={min} onChange={(e) => setMin(e.target.value)} placeholder="5m" autoComplete="off" /></label>
        <label className="field"><span className="name">Como mucho</span><input value={max} onChange={(e) => setMax(e.target.value)} placeholder="20m" autoComplete="off" /></label>
      </div>
      {bad && <p className="error">Escribe al menos un límite, y que el menor vaya primero. Vale 5m, 3,3 o 100u.</p>}
      <button className="btn">Añadir objetivo</button>
    </form>
  )
}

export function Project({ id, entry }: { id: string; entry: Entry }) {
  const project = entry.project!
  const brief = briefOf(project)
  const task = useMemo(() => taskOf(id, project), [id, project.from, project.span, project.goals])
  const bench = useBench(task)
  const [probe, setProbe] = useState<Pin>(task.probe)
  const [asked, setAsked] = useState(false)
  const { circuit, report } = bench
  const probed = circuit.parts.find((p) => probe.startsWith(`${p.id}.`))
  const options: [string, Check['measure']][] = [
    ...(probed ? [[`Voltaje en ${pinTitle(probed, probe.split('.')[1])}`, { v: probe }] as [string, Check['measure']]] : []),
    ...circuit.parts.filter((p) => p.kind !== 'GND').map((p): [string, Check['measure']] => [`Corriente de ${partName(p)}`, { i: p.id }]),
  ]
  const moves = circuit.parts.some((p) => p.wave || p.kind === 'C' || p.kind === 'L')
  return (
    <main className="practice" data-stage="proyectos">
      <header className="task">
        <a href="#proyectos" className="back">Tus proyectos</a>
        <label className="rename"><span className="sr">Nombre del proyecto</span><input value={project.name} onChange={(e) => changeProject(id, { name: e.target.value })} /></label>
        <p><Sub>{brief.brief}</Sub></p>
      </header>

      <Workbench task={task} bench={bench} onProbe={setProbe} />

      <aside className="brief">
        <section>
          <h2>Qué tiene que cumplir</h2>
          {task.bench.checks.length > 0 ? <Goals checks={task.bench.checks} report={report} /> : <p className="hint">Todavía nada. Ponte un objetivo para saber cuándo has terminado.</p>}
          {project.goals.length > 0 && <button type="button" className="btn" onClick={() => changeProject(id, { goals: project.goals.slice(0, -1) })}>Quitar el último objetivo</button>}
          {task.bench.checks.length > 0 ? <Faults report={report} circuit={circuit} /> : report && <Faults report={{ ...report, passed: true }} circuit={circuit} />}
          <details><summary>Añadir un objetivo tuyo</summary><NewGoal options={options} onAdd={(c) => changeProject(id, { goals: [...project.goals, c] })} /></details>
        </section>
        {report?.passed && (
          <section className="done">
            <h2>{task.bench.checks.length ? 'Funciona' : 'Encendido y nada se quema'}</h2>
            <a className="btn strong" href={`#hoja-${id}`}>Ver hoja de montaje</a>
          </section>
        )}
        <section>
          <h2>Tiempo que se mira</h2>
          <label className="field"><span className="sr">Duración de la simulación</span>
            <select value={project.span} onChange={(e) => changeProject(id, { span: Number(e.target.value) })}>{SPANS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
          </label>
          <p className="hint">{moves && !project.span ? 'Hay piezas que cambian con el tiempo. Elige una duración para verlas en el osciloscopio.' : 'Con «Nada cambia» ves valores fijos. Con una duración, el osciloscopio.'}</p>
        </section>
        <section>
          <h2>Te puede servir</h2>
          <div className="row">{brief.lessons.map((l) => <a key={l} className="btn" href={`#${lessonKey(l)}`}>{findLesson(lessonKey(l))!.lesson.question}</a>)}</div>
          {brief.solution.add && <button type="button" className="btn" onClick={() => bench.load(solved(brief))}>Enséñame una forma de hacerlo</button>}
          {brief.solution.add && <p className="hint">Sustituye lo que hay en la mesa. Con «Deshacer» recuperas lo tuyo.</p>}
        </section>
        <section>
          {asked
            ? <div className="row"><button type="button" className="btn strong" onClick={() => { removeProject(id); window.location.hash = 'proyectos' }}>Sí, borrar «{project.name}»</button><button type="button" className="btn" onClick={() => setAsked(false)}>No</button></div>
            : <button type="button" className="btn" onClick={() => setAsked(true)}>Borrar proyecto</button>}
        </section>
      </aside>
    </main>
  )
}
