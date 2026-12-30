/** El mapa: todas las lecciones en orden, sobre una pista de cobre que se va encendiendo. */
import { LESSONS, lessonKey, STAGES } from '../lessons'
import { useProgress } from '../progress/store'
import { Emblem } from './Lesson'

export function Learn() {
  const progress = useProgress()
  const learned = (id: string) => (progress[lessonKey(id)]?.exam?.level ?? 0) > 0
  const n = LESSONS.filter((l) => learned(l.id)).length
  const next = LESSONS.find((l) => !learned(l.id)) ?? LESSONS[0]
  const stage = STAGES.find((s) => s.lessons.includes(next))!
  return (
    <main className="learn">
      <header className="welcome" data-stage={stage.id}>
        <div>
          <h1>Electrónica desde cero</h1>
          <p>Cada tema empieza con una comparación que entendería un niño y sube hasta las cuentas de verdad. No hace falta comprar nada: los circuitos se prueban aquí.</p>
          <p>{n === 0 ? `Son ${LESSONS.length} temas. Se da por aprendido el que resuelves con números.` : `Llevas ${n} de ${LESSONS.length} temas.`}</p>
        </div>
        <a className="now" href={`#${lessonKey(next.id)}`}>
          <span className="thumb"><Emblem lesson={next} /></span>
          <span>{n === 0 ? 'Empieza por aquí' : n === LESSONS.length ? 'Repasa desde el principio' : 'Sigue por aquí'}</span>
          <b>{next.question}</b>
          <small>{next.hook}</small>
        </a>
      </header>
      {STAGES.map((s) => (
        <section key={s.id} className="leg" data-stage={s.id}>
          <div className="title"><h2>{s.title}</h2><p>{s.about}</p></div>
          <ol>
            {s.lessons.map((l) => (
              <li key={l.id} className={learned(l.id) ? 'lit' : l === next ? 'here' : ''}>
                <a href={`#${lessonKey(l.id)}`}>
                  <span className="thumb"><Emblem lesson={l} /></span>
                  <b>{l.title}</b>
                  <small>{l.hook}</small>
                  {learned(l.id) && <span className="sr">Aprendido</span>}
                </a>
              </li>
            ))}
          </ol>
        </section>
      ))}
      <section className="leg last" data-stage="proyectos">
        <div className="title"><h2>Y después, lo que tú quieras</h2><p>Una mesa vacía con todas las piezas. Montas, enciendes y mides, sin que nadie te diga qué hacer.</p><a className="btn strong" href="#proyectos">Ir a proyectos</a></div>
      </section>
    </main>
  )
}
