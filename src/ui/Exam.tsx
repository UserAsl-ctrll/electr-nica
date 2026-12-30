/** Un cálculo sin simulador, con números nuevos cada vez. Es lo que separa «me salió» de «lo sé». */
import { useState } from 'react'
import { fmt, parseValue } from '../circuit/format'
import type { Practice } from '../practices/types'
import { recordExam, useProgress } from '../progress/store'
import { Sub } from './Text'

const roll = (p: Pick<Practice, 'exam'>) => p.exam((o) => o[Math.floor(Math.random() * o.length)])
const longDate = (iso: string) => new Date(`${iso}T12:00`).toLocaleDateString('es', { day: 'numeric', month: 'long' })

export function Exam({ practice }: { practice: Pick<Practice, 'id' | 'exam'> }) {
  const [q, setQ] = useState(() => roll(practice))
  const [text, setText] = useState('')
  const [result, setResult] = useState<'right' | 'wrong' | 'unread' | null>(null)
  const entry = useProgress()[practice.id]
  const done = result === 'right' || result === 'wrong'

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const v = parseValue(text)
    if (Number.isNaN(v)) return setResult('unread')
    const right = Math.abs(v / q.answer - 1) <= (q.tol ?? 0.03)
    setResult(right ? 'right' : 'wrong')
    recordExam(practice.id, right)
  }
  return (
    <form className="exam" onSubmit={submit}>
      <p><Sub>{q.text}</Sub></p>
      <div className="answer">
        <input aria-label={`Tu respuesta${q.unit ? ` en ${q.unit}` : ''}`} value={text} onChange={(e) => setText(e.target.value)} disabled={done} placeholder={q.unit === 'Ω' ? 'Ej.: 4,7k' : ''} autoComplete="off" />
        {q.unit && <span>{q.unit}</span>}
        {!done && <button className="btn strong">Comprobar</button>}
      </div>
      {result === 'unread' && <p className="error">No entiendo ese número. Puedes usar prefijos: 4,7k, 100n, 2m.</p>}
      {done && (
        <div role="status">
          <p className={result === 'right' ? 'good' : 'error'}>{result === 'right' ? 'Correcto.' : `No. Eran ${q.unit === '%' || q.unit === 'h' ? `${q.answer.toFixed(1).replace('.', ',')} ${q.unit}` : fmt(q.answer, q.unit)}.`}</p>
          <p>{q.why}</p>
          {entry?.exam && <p className="hint">Próximo repaso: {longDate(entry.exam.due)}.</p>}
          <button type="button" className="btn" onClick={() => { setQ(roll(practice)); setText(''); setResult(null) }}>Otro con números distintos</button>
        </div>
      )}
    </form>
  )
}
