/** Todo sobre el Arduino Uno: su ficha, sus patillas una a una, los montajes y un examen. */
import { useState } from 'react'
import { MISSIONS } from '../arduino/missions'
import { BOARDS, CAUTIONS, QUIZ, SPECS, STORY, USES, type Board } from '../arduino/sheet'
import { pinLabel, UNO_PINS, type PinType } from '../arduino/uno'
import photo from '../assets/arduino.webp'
import { modelKey } from '../models'
import { useProgress } from '../progress/store'
import { FREE } from './Desk'

const TYPES: [PinType, string][] = [
  ['alimentación', 'Dan corriente a tus piezas, o la reciben.'], ['masa', 'La vuelta de todos los circuitos: el 0.'], ['digital', 'Mandan o escuchan: 5 voltios o 0.'],
  ['pwm', 'Digitales que además regulan. Llevan la marca ~.'], ['analógica', 'Miden cualquier tensión entre 0 y 5 voltios.'], ['control', 'Para casos especiales.'],
]
const ROWS: [keyof Board, string][] = [['chip', 'Chip'], ['speed', 'Velocidad'], ['ram', 'Memoria de trabajo'], ['flash', 'Programa'], ['pins', 'Patillas digitales'], ['analog', 'Entradas analógicas'], ['volts', 'Voltaje'], ['wireless', 'Sin cables'], ['pick', 'Elígela si…']]

export function Arduino() {
  const progress = useProgress()
  const done = (id: string) => progress[id]?.table?.done
  const n = MISSIONS.filter((m) => done(m.id)).length
  const next = MISSIONS.find((m) => !done(m.id)) ?? MISSIONS[0]
  const [pin, setPin] = useState('D9')
  const info = UNO_PINS.find((p) => p.id === pin)!
  const [rivals, setRivals] = useState<string>('ESP32')
  const pair = [BOARDS[0], BOARDS.find((b) => b.name === rivals)!]
  return (
    <main className="learn uno" data-device="uno">
      <header className="welcome">
        <div>
          <h1>Arduino Uno</h1>
          <p>Una placa que hace caso a tu programa: enciende luces, lee sensores y mueve motores. Aquí la desmontas en 3D, la cableas y la programas. Si te equivocas, algo se quema; pero no te cuesta dinero.</p>
          <p>{n === 0 ? `${MISSIONS.length} montajes, del primer LED a un robot que no choca.` : `Llevas ${n} de ${MISSIONS.length} montajes.`}</p>
          <div className="row">
            <a className="btn" href={`#${modelKey('uno')}`}>Desmóntala en 3D</a>
            <a className="btn" href={`#${FREE}`}>Tu mesa libre</a>
          </div>
        </div>
        <a className="now" href={`#${next.id}`}>
          <span className="thumb"><img src={photo} width={1100} height={800} alt="" /></span>
          <span>{n === 0 ? 'Empieza por aquí' : n === MISSIONS.length ? 'Repite el primero' : 'Sigue por aquí'}</span>
          <b>{next.title}</b>
          <small>{next.brief}</small>
        </a>
      </header>

      <section className="leg" data-device="uno">
        <div className="title"><h2>Montajes</h2><p>Cableas, enciendes y el circuito se calcula de verdad mientras tu programa corre. Cada uno trae un reto y una manera de romperlo.</p></div>
        <ol className="mounts">
          {MISSIONS.map((m) => (
            <li key={m.id} className={done(m.id) ? 'lit' : m === next ? 'here' : ''}>
              <a href={`#${m.id}`}><b>{m.title}</b><small>{m.skill}</small><small className="state">{progress[m.id]?.table?.dared ? 'Montaje y reto superados' : done(m.id) ? 'Funciona. Te falta el reto' : ''}</small></a>
            </li>
          ))}
        </ol>
      </section>

      <div className="page dossier">
        <section>
          <h2>Patilla a patilla</h2>
          <p>Toca una para saber qué hace. El color dice de qué tipo es.</p>
          <div className="pinout">
            {[['Lado digital', UNO_PINS.filter((p) => p.id === 'AREF' || p.id === 'GND3' || p.id[0] === 'D').sort((a, b) => place(a.id) - place(b.id))], ['Lado de alimentación y analógico', ['IOREF', 'RESET', '3V3', '5V', 'GND', 'GND2', 'VIN', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5'].map((id) => UNO_PINS.find((p) => p.id === id)!)]].map(([name, pins]) => (
              <div key={name as string} role="group" aria-label={name as string}>
                {(pins as typeof UNO_PINS).map((p) => <button key={p.id} type="button" data-kind={p.type} aria-pressed={pin === p.id} onClick={() => setPin(p.id)}>{pinLabel(p.id)}</button>)}
              </div>
            ))}
          </div>
          <div className="pin-card" data-kind={info.type} role="status"><h3>{pinLabel(info.id)}, {info.type === 'pwm' ? 'digital que regula (PWM)' : info.type}</h3><p>{info.what}</p></div>
          <ul className="kinds">{TYPES.map(([t, what]) => <li key={t} data-kind={t}><b>{t}</b> {what}</li>)}</ul>
        </section>
        <section>
          <h2>Lo que dice su ficha, y qué significa</h2>
          <dl className="specs">{SPECS.map((s) => <div key={s.name}><dt>{s.name}<b>{s.value}</b></dt><dd>{s.means}</dd></div>)}</dl>
        </section>
        <section>
          <h2>Seis maneras de cargártela</h2>
          <ul className="cautions">{CAUTIONS.map((c) => <li key={c.title}><h3>{c.title}</h3><p>{c.why}</p></li>)}</ul>
        </section>
        <section>
          <h2>Para qué sirve de verdad</h2>
          <ul className="cautions">{USES.map((u) => <li key={u.title}><h3>{u.title}</h3><p>{u.how}</p>{u.mission && <a href={`#${u.mission}`}>Montar algo parecido</a>}</li>)}</ul>
        </section>
        <section>
          <h2>¿Uno u otra placa?</h2>
          <label>Compárala con <select value={rivals} onChange={(e) => setRivals(e.target.value)}>{BOARDS.slice(1).map((b) => <option key={b.name}>{b.name}</option>)}</select></label>
          <table><thead><tr><th scope="col"><span className="sr">Dato</span></th>{pair.map((b) => <th key={b.name} scope="col">{b.name}</th>)}</tr></thead>
            <tbody>{ROWS.map(([k, name]) => <tr key={k}><th scope="row">{name}</th>{pair.map((b) => <td key={b.name}>{b[k]}</td>)}</tr>)}</tbody></table>
        </section>
        <section>
          <h2>De dónde sale</h2>
          {STORY.map((t) => <p key={t}>{t}</p>)}
        </section>
        <Quiz />
      </div>
    </main>
  )
}
/** Orden en la tira, de izquierda a derecha con el USB a la izquierda. */
const place = (id: string) => (id === 'AREF' ? 0 : id === 'GND3' ? 1 : 15 - Number(id.slice(1)))

function Quiz() {
  const [at, setAt] = useState(0)
  const [pick, setPick] = useState<number | null>(null)
  const [right, setRight] = useState(0)
  const q = QUIZ[at]
  if (!q) return (
    <section><h2>{right} de {QUIZ.length}</h2><p>{right === QUIZ.length ? 'Te la sabes.' : 'Las que has fallado traen su porqué: repite y verás.'}</p>
      <button type="button" className="btn strong" onClick={() => { setAt(0); setRight(0); setPick(null) }}>Repetir</button></section>
  )
  const answer = (i: number) => { if (pick === null) { setPick(i); if (i === q.right) setRight(right + 1) } }
  return (
    <section className="quiz">
      <h2>¿Te la sabes? {at + 1} de {QUIZ.length}</h2>
      <p>{q.ask}</p>
      <ul>{q.options.map((o, i) => <li key={o}><button type="button" className={pick === null ? '' : i === q.right ? 'ok' : i === pick ? 'ko' : ''} disabled={pick !== null} onClick={() => answer(i)}>{o}</button></li>)}</ul>
      {pick !== null && (
        <div role="status"><p><b className={pick === q.right ? 'good' : 'error'}>{pick === q.right ? 'Sí.' : 'No.'}</b> {q.why}</p>
          <button type="button" className="btn strong" onClick={() => { setAt(at + 1); setPick(null) }}>{at + 1 === QUIZ.length ? 'Ver el resultado' : 'Siguiente'}</button></div>
      )}
    </section>
  )
}
