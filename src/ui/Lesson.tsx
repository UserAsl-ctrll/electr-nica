/** Una lección, de lo que entiende cualquiera a lo que necesita quien diseña. */
import { useState } from 'react'
import { LESSONS, lessonKey } from '../lessons'
import type { Lesson as Data, Stage } from '../lessons/types'
import { findPractice } from '../practices'
import { Exam } from './Exam'
import { Lab } from './Lab'
import { macroPhoto, PiecePhoto } from './photos'
import { Sub } from './Text'
import { WIDGETS } from './widgets'

const Texts = ({ of }: { of: string[] }) => of.map((t) => <p key={t}><Sub>{t}</Sub></p>)

export function Emblem({ lesson }: { lesson: Data }) {
  return lesson.photo ? <PiecePhoto name={lesson.photo} /> : <span className="sign" aria-hidden="true">{lesson.sign}</span>
}

function Choice({ check }: { check: Data['check'] }) {
  const [order] = useState(() => check.options.map((o, i) => ({ o, i, r: Math.random() })).sort((a, b) => a.r - b.r))
  const [pick, setPick] = useState<number | null>(null)
  return (
    <div className="choice">
      <h3><Sub>{check.ask}</Sub></h3>
      <div className="options">
        {order.map(({ o, i }) => (
          <button key={i} type="button" aria-pressed={pick === i} className={pick === i ? (i === 0 ? 'ok' : 'ko') : ''} onClick={() => setPick(i)}>
            <span className="mark" aria-hidden="true">{pick === i ? (i === 0 ? '✓' : '✕') : ''}</span><Sub>{o}</Sub>
          </button>
        ))}
      </div>
      <p role="status">{pick === null ? '' : pick === 0 ? <><b className="good">Eso es.</b> <Sub>{check.why}</Sub></> : <b className="error">No es esa. Prueba otra.</b>}</p>
    </div>
  )
}

export function Lesson({ lesson, stage }: { lesson: Data; stage: Stage }) {
  const at = LESSONS.indexOf(lesson)
  const next = LESSONS[at + 1]
  const Widget = typeof lesson.play === 'string' ? WIDGETS[lesson.play] : null
  const uses = lesson.practices.map((id) => findPractice(id)!)
  return (
    <main className="lesson" data-stage={stage.id}>
      <header className="opening">
        <div>
          <a className="back" href="#aprende">Aprende</a>
          <h1>{lesson.question}</h1>
          <div className="tale"><Texts of={lesson.idea} /></div>
          <p className="limits"><b>Hasta aquí llega la comparación.</b> <Sub>{lesson.breaks}</Sub></p>
        </div>
        <figure className={lesson.photo ? 'portrait' : 'portrait plain'}>
          {lesson.photo ? <PiecePhoto name={lesson.photo} alt={lesson.title} /> : <span className="sign">{lesson.sign}</span>}
        </figure>
      </header>

      <section className="play">
        <div className="lead-in"><h2>Pruébalo</h2><p><Sub>{lesson.tryIt}</Sub></p></div>
        {typeof lesson.play === 'string' ? Widget && <Widget /> : <Lab lab={lesson.play} />}
      </section>

      <div className="levels">
        <section><h2>¿Lo has pillado?</h2><div><Choice check={lesson.check} /></div></section>
        <section><h2>Cómo funciona por dentro</h2><div><Texts of={lesson.inside} /></div></section>
        <section>
          <h2>Con números</h2>
          <div>
            <dl className="formulas">{lesson.formulas.map((f) => <div key={f.f}><dt><Sub>{f.f}</Sub></dt><dd><Sub>{f.d}</Sub></dd></div>)}</dl>
            <div className="worked">
              <h3><Sub>{lesson.example.ask}</Sub></h3>
              <ol>{lesson.example.steps.map((s) => <li key={s}><Sub>{s}</Sub></li>)}</ol>
            </div>
          </div>
        </section>
        {lesson.made && <section><h2>Cómo se fabrica</h2><div><Texts of={lesson.made} /></div></section>}
        <section><h2>Por qué importa</h2><div><Texts of={[lesson.why]} /></div></section>
        <section><h2>Un paso más</h2><div><Texts of={lesson.deep} /></div></section>
        <section className="test">
          <h2>Ahora tú, con números</h2>
          <div><Exam practice={{ id: lessonKey(lesson.id), exam: lesson.exam }} /></div>
        </section>
        <section>
          <h2>Úsalo en un aparato</h2>
          <div className="uses">
            {uses.map(({ practice: p, device }) => (
              <a key={p.id} href={`#${p.id}`}><img src={macroPhoto(p.id)} width={800} height={500} alt="" data-device={device.id} loading="lazy" /><b>{p.title}</b><span>{p.piece}. {device.name}</span></a>
            ))}
          </div>
        </section>
      </div>
      <nav className="onward">
        {next ? <a className="btn strong" href={`#${lessonKey(next.id)}`}>Siguiente: {next.question}</a> : <a className="btn strong" href="#proyectos">Empieza un proyecto tuyo</a>}
        <a className="btn" href="#aprende">Ver el camino entero</a>
      </nav>
    </main>
  )
}
