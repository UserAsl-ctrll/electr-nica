import { useState } from 'react'
import { LESSONS, lessonKey, STAGES } from '../lessons'
import { DEVICES, PRACTICES } from '../practices'
import { MISSIONS } from '../arduino/missions'
import { isDue, statusOf, useProgress } from '../progress/store'
import { Exam } from './Exam'

const day = (iso: string) => new Date(`${iso}T12:00`).toLocaleDateString('es', { day: 'numeric', month: 'short' })

export function Notebook() {
  const progress = useProgress()
  const [open, setOpen] = useState<string | null>(null)
  const solved = PRACTICES.filter(({ practice: p }) => progress[p.id]?.solved).length
  const known = PRACTICES.filter(({ practice: p }) => statusOf(progress[p.id]) === 'dominado').length
  // Los repasos que tocaban al abrir la página no desaparecen al contestarlos.
  const [due] = useState(() =>
    [...LESSONS.map((l) => ({ id: lessonKey(l.id), name: l.title, exam: l.exam })), ...PRACTICES.map(({ practice: p }) => ({ id: p.id, name: p.skill, exam: p.exam }))].filter((p) => isDue(progress[p.id])),
  )
  const learned = (id: string) => (progress[lessonKey(id)]?.exam?.level ?? 0) > 0

  return (
    <main className="page">
      <h1>Cuaderno</h1>
      <p className="lead">
        {solved === 0
          ? 'Aquí verás lo que ya sabes hacer y lo que toca repasar.'
          : `Has reparado ${solved} de ${PRACTICES.length} circuitos y sabes calcular ${known} sin ayuda del simulador.`}
      </p>
      {due.length > 0 && (
        <section>
          <h2>Repasos de hoy</h2>
          <div className="reviews">
            {due.map((p) => (
              <article key={p.id}><h3>{p.name}</h3><Exam practice={p} /></article>
            ))}
          </div>
        </section>
      )}
      <section className="ledger">
        <h2><a href="#aprende">Temas aprendidos: {LESSONS.filter((l) => learned(l.id)).length} de {LESSONS.length}</a></h2>
        {STAGES.map((s) => (
          <p key={s.id} className="themes">
            <b>{s.title}</b>
            {s.lessons.map((l) => <a key={l.id} href={`#${lessonKey(l.id)}`} className={learned(l.id) ? 'lit' : ''}>{learned(l.id) && '✓ '}{l.title}</a>)}
          </p>
        ))}
      </section>
      <section className="ledger">
        <h2><a href="#arduino">Montajes de Arduino: {MISSIONS.filter((m) => progress[m.id]?.table?.done).length} de {MISSIONS.length}</a></h2>
        <p className="themes">
          {MISSIONS.map((m) => <a key={m.id} href={`#${m.id}`} className={progress[m.id]?.table?.done ? 'lit' : ''}>{progress[m.id]?.table?.done && '✓ '}{m.title}</a>)}
        </p>
      </section>
      {DEVICES.map((d) => (
        <section key={d.id} data-device={d.id} className="ledger">
          <h2><a href={`#${d.id}`}>{d.name}</a></h2>
          <ul>
            {d.practices.map((p) => {
              const e = progress[p.id]
              const s = statusOf(e)
              return (
                <li key={p.id} className={s}>
                  <span className="mark" aria-hidden="true">{s === 'pendiente' ? '' : '✓'}</span>
                  <div>
                    <a href={`#${p.id}`}>{p.skill}</a>
                    <span>
                      {s === 'pendiente'
                        ? e?.fails ? `${e.fails} ${e.fails === 1 ? 'intento' : 'intentos'}, sin terminar` : p.title
                        : `${s === 'dominado' ? 'Dominado' : 'Reparado, falta el cálculo'}. ${e!.fails === 0 ? 'A la primera' : `${e!.fails} ${e!.fails === 1 ? 'fallo' : 'fallos'} antes de lograrlo`}`}
                      {e?.exam && `. Repaso el ${day(e.exam.due)}`}
                    </span>
                  </div>
                  {e?.solved && (
                    <div className="row">
                      <button type="button" className="btn" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? null : p.id)}>Calcular</button>
                      <a className="btn" href={`#hoja-${p.id}`}>Hoja de montaje</a>
                    </div>
                  )}
                  {open === p.id && <Exam practice={p} />}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </main>
  )
}
