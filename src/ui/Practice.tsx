import { useState } from 'react'
import type { DeviceInfo } from '../practices'
import type { Practice as Data } from '../practices/types'
import { useProgress } from '../progress/store'
import { LESSONS } from '../lessons'
import { Exam } from './Exam'
import { macroPhoto } from './photos'
import { Sub } from './Text'
import { useBench } from './useBench'
import { Faults, Goals, Workbench } from './Workbench'

export function Practice({ practice, device }: { practice: Data; device: DeviceInfo }) {
  const bench = useBench(practice)
  const entry = useProgress()[practice.id]
  const [hints, setHints] = useState(0)
  const { report } = bench
  const next = device.practices[device.practices.indexOf(practice) + 1]
  const themes = LESSONS.filter((l) => l.practices.includes(practice.id))

  return (
    <main className="practice" data-device={device.id}>
      <header className="task">
        <a href={`#${device.id}`} className="back">{device.name}</a>
        <img className="macro" src={macroPhoto(practice.id)} width={800} height={500} alt={`${practice.piece}, de cerca`} />
        <h1>{practice.title}</h1>
        <p>{practice.brief}</p>
      </header>

      <Workbench task={practice} bench={bench} />

      <aside className="brief">
        <section>
          <h2>Qué tiene que cumplir</h2>
          <Goals checks={practice.bench.checks} report={report} />
          <Faults report={report} circuit={bench.circuit} />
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
        {themes.length > 0 && (
          <section>
            <h2>Si algo no te suena</h2>
            <div className="row">{themes.map((l) => <a key={l.id} className="btn" href={`#tema-${l.id}`}>{l.question}</a>)}</div>
          </section>
        )}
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
