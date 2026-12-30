/** Un aparato en 3D: mirarlo por piezas, encontrarlas y montarlo desde cero. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { findLesson, lessonKey } from '../lessons'
import { blocking, missing, modelKey, teardown } from '../models'
import type { Model as Data, Piece } from '../models/types'
import { DEVICES, findPractice } from '../practices'
import { getEntry, recordModel } from '../progress/store'
import { devicePhoto } from './photos'
import type { Hit, Scene3D } from './scene'

type Mode = 'mirar' | 'buscar' | 'montar'
const MODES: [Mode, string][] = [['mirar', 'Desmontar'], ['buscar', 'Encontrar'], ['montar', 'Montar']]
/** Nombre en mitad de una frase: solo baja la primera letra, para no estropear «LED», «AA» o «3,3 V». */
const low = (name: string) => (/^[A-Z]{2}/.test(name) ? name : name[0].toLowerCase() + name.slice(1))
const list = (names: string[]) => (names.length < 2 ? names.map(low).join('') : `${names.slice(0, -1).map(low).join(', ')} y ${low(names.at(-1)!)}`)
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`
const shuffle = <T,>(all: T[]) => all.map((v) => [Math.random(), v] as const).sort((a, b) => a[0] - b[0]).map((v) => v[1])
const NONE: ReadonlySet<string> = new Set()
const ROUND = 8

export function Model({ model }: { model: Data }) {
  const device = DEVICES.find((d) => d.id === model.id)
  const key = modelKey(model.id)
  const byId = useMemo(() => new Map(model.pieces.map((p) => [p.id, p])), [model])
  const all = useMemo(() => teardown(model), [model])

  const box = useRef<HTMLDivElement>(null)
  const scene = useRef<Scene3D | null>(null)
  const [ready, setReady] = useState<'cargando' | 'sí' | 'no'>('cargando')
  const [mode, setMode] = useState<Mode>('mirar')
  const [off, setOff] = useState<ReadonlySet<string>>(NONE)
  const [sel, setSel] = useState<string | null>(null)
  const [say, setSay] = useState<{ text: string; bad?: boolean } | null>(null)
  const [errors, setErrors] = useState(0)
  /** Hueco que se ha pedido ver. */
  const [shown, setShown] = useState<string | null>(null)
  const [quiz, setQuiz] = useState<{ asks: Piece[]; at: number; right: number; missed: boolean }>({ asks: [], at: 0, right: 0, missed: false })
  const [named, setNamed] = useState(false)
  const since = useRef(0)
  const [result, setResult] = useState<{ seconds: number; errors: number } | null>(null)

  const piece = sel ? byId.get(sel)! : null
  const twins = (a: string, b: string) => a === b || (!!byId.get(a)!.same && byId.get(a)!.same === byId.get(b)!.same)

  const mount = (id: string) => setOff((o) => new Set([...o].filter((x) => x !== id)))
  const start = (m: Mode) => {
    setMode(m)
    setSel(null)
    setSay(null)
    setErrors(0)
    setResult(null)
    setOff(m === 'montar' ? new Set(all) : NONE)
    since.current = Date.now()
    if (m === 'buscar') setQuiz({ asks: shuffle(model.pieces.filter((p) => p.clue)).slice(0, ROUND), at: 0, right: 0, missed: false })
    scene.current?.focus(null)
  }

  const choose = (id: string) => {
    setSel(id)
    setShown(null)
    setSay(null)
    if (mode === 'montar') {
      const wait = missing(model, off, byId.get(id)!)
      if (wait.length) setSay({ text: `Todavía no. Antes va: ${list(wait)}.`, bad: true })
    } else scene.current?.focus(id)
  }
  const toggle = (id: string) => {
    const p = byId.get(id)!
    const inWay = off.has(id) ? missing(model, off, p) : blocking(model, off, id)
    if (inWay.length) return setSay({ text: off.has(id) ? `Antes hay que poner: ${list(inWay)}.` : `No sale. Quita antes: ${list(inWay)}.`, bad: true })
    setSay(null)
    if (off.has(id)) mount(id)
    else setOff(new Set([...off, id]))
  }
  const answer = (id: string) => {
    const ask = quiz.asks[quiz.at]
    if (!ask) return
    if (!twins(ask.id, id)) {
      setQuiz({ ...quiz, missed: true })
      setSel(null)
      return setSay({ text: `Eso es: ${low(byId.get(id)!.name)}. Prueba otra vez.`, bad: true })
    }
    const right = quiz.right + (quiz.missed ? 0 : 1)
    setSay({ text: `Sí, ${low(ask.name)}. ${ask.what}` })
    setSel(id)
    setQuiz({ ...quiz, at: quiz.at + 1, right, missed: false })
    if (quiz.at + 1 === quiz.asks.length) recordModel(key, { found: right })
  }
  const place = (holes: string[]) => {
    if (!sel) return
    const id = holes.find((x) => twins(sel, x))
    if (!id) {
      setErrors(errors + 1)
      return setSay({ text: `Ahí no encaja. ${piece!.what}`, bad: true })
    }
    mount(id)
    setSel(null)
    setSay({ text: `${byId.get(id)!.name}: en su sitio.` })
    if (off.size === 1) {
      const done = { seconds: (Date.now() - since.current) / 1000, errors }
      setResult(done)
      recordModel(key, { built: done })
    }
  }
  const tap = (h: Hit | null) => {
    if (mode === 'buscar') return h ? answer(h.id) : undefined
    if (mode === 'mirar') return h ? choose(h.id) : (setSel(null), setSay(null))
    if (!h) return
    if (h.holes.length) return place(h.holes)
    if (off.has(h.id)) return choose(h.id)
    setSay({ text: `${byId.get(h.id)!.name} ya está en su sitio.` })
  }

  // La escena se abre una vez y siempre llama a la versión actual de `tap`.
  const tapNow = useRef(tap)
  tapNow.current = tap
  useEffect(() => {
    let alive = true
    import('./scene')
      .then(({ openScene }) => openScene(box.current!, model, (h) => tapNow.current(h)))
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
  }, [model])

  const ghosts = useMemo(
    () => (mode !== 'montar' || !sel ? NONE : shown ? new Set([shown]) : new Set(all.filter((id) => off.has(id) && missing(model, off, byId.get(id)!).length === 0))),
    [mode, sel, shown, off, all, model, byId],
  )
  useEffect(() => scene.current?.setOff(off, ghosts), [off, ghosts, ready])
  useEffect(() => scene.current?.select(sel, mode === 'mirar' && !!sel && !off.has(sel)), [sel, mode, off, ready])

  useEffect(() => scene.current?.names(named && mode !== 'buscar'), [named, mode, ready])

  const asking = quiz.asks[quiz.at]
  const best = getEntry(key)?.model
  const practice = piece?.practice ? findPractice(piece.practice) : undefined
  const lesson = piece?.lesson ? findLesson(lessonKey(piece.lesson)) : undefined
  /** Un hueco libre para la pieza elegida. */
  const home = piece && (ghosts.has(piece.id) ? piece.id : all.find((id) => ghosts.has(id) && twins(id, piece.id)))
  const waiting = all.filter((id) => off.has(id)).reverse()

  return (
    <main className="model" data-device={model.id}>
      <div className="view">
        <div ref={box} className="canvas" role="img" aria-label={`${model.name} en 3D`} />
        {ready !== 'sí' && (
          <div className="loading">
            {device && <img src={devicePhoto(device.id)} width={1600} height={1240} alt="" />}
            <p>{ready === 'no' ? 'Este navegador no puede mostrar 3D. Actualízalo o prueba en otro.' : 'Cargando el modelo…'}</p>
          </div>
        )}
        <div className="looks" role="group" aria-label="Desde dónde mirar">
          <button type="button" onClick={() => { setSel(null); scene.current?.focus(null) }}>Entero</button>
          <button type="button" onClick={() => scene.current?.look('arriba')}>Arriba</button>
          <button type="button" onClick={() => scene.current?.look('abajo')}>Abajo</button>
          <button type="button" onClick={() => scene.current?.look('frente')}>Frente</button>
          {mode !== 'buscar' && <button type="button" aria-pressed={named} onClick={() => setNamed(!named)}>Nombres</button>}
        </div>
      </div>

      <aside className="bench">
        <header>
          <a className="back" href={`#${model.back}`}>{model.name}</a>
          <div className="segment" role="group" aria-label="Qué quieres hacer">
            {MODES.map(([m, name]) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => start(m)}>{name}</button>)}
          </div>
        </header>

        {mode === 'mirar' && !piece && (
          <section>
            <h1>{model.name}</h1>
            <p>Gíralo con el dedo. Toca una pieza para saber qué es y quítala para ver lo que hay debajo.</p>
            <div className="row">
              <button type="button" className="btn strong" disabled={off.size === all.length} onClick={() => setOff(new Set(all))}>Desmontarlo entero</button>
              {off.size > 0 && <button type="button" className="btn" onClick={() => setOff(NONE)}>Volver a montarlo</button>}
            </div>
          </section>
        )}
        {mode === 'mirar' && piece && (
          <section>
            <h1>{piece.name}</h1>
            <p>{piece.what}</p>
            {say && <p role="status" className={say.bad ? 'error' : ''}>{say.text}</p>}
            <div className="row">
              {piece.id !== model.base && <button type="button" className="btn strong" onClick={() => toggle(piece.id)}>{off.has(piece.id) ? 'Ponerla en su sitio' : 'Quitarla'}</button>}
              {lesson && <a className="btn" href={`#${lessonKey(lesson.lesson.id)}`}>{lesson.lesson.question}</a>}
            </div>
            {practice && <p>Se avería así: <a href={`#${practice.practice.id}`}>{practice.practice.title}</a></p>}
          </section>
        )}

        {mode === 'buscar' && (
          <section>
            {asking ? (
              <>
                <p className="count">{quiz.at + 1} de {quiz.asks.length}</p>
                <h1>{asking.clue}</h1>
                <button type="button" className="btn" onClick={() => { setQuiz({ ...quiz, missed: true }); scene.current?.focus(asking.id) }}>Acércame a ella</button>
              </>
            ) : (
              <>
                <h1>{quiz.right} de {quiz.asks.length} a la primera</h1>
                <button type="button" className="btn strong" onClick={() => start('buscar')}>Otra ronda</button>
              </>
            )}
            <p role="status" className={say?.bad ? 'error' : ''}>{say?.text}</p>
          </section>
        )}

        {mode === 'montar' && (
          <section>
            {result ? (
              <>
                <h1>Montado en {clock(result.seconds)}</h1>
                <p>{result.errors === 0 ? 'Sin un solo error.' : `Con ${result.errors} ${result.errors === 1 ? 'error' : 'errores'}.`}{best?.built && ` Tu mejor marca: ${clock(best.built.seconds)} y ${best.built.errors} ${best.built.errors === 1 ? 'error' : 'errores'}.`}</p>
                <button type="button" className="btn strong" onClick={() => start('montar')}>Otra vez</button>
              </>
            ) : (
              <>
                <p className="count">{all.length - off.size} de {all.length} puestas, {errors} {errors === 1 ? 'error' : 'errores'}</p>
                <h1>{piece ? piece.name : 'Elige una pieza'}</h1>
                {!piece && !say && <p>De la bandeja o de la lista. Luego toca el hueco donde va.</p>}
                {piece && home && <p>{shown ? 'Es ese: tócalo.' : '¿Dónde va? Toca su hueco.'} {!shown && <button type="button" className="link" onClick={() => { setErrors(errors + 1); setShown(home); scene.current?.focus(home, true) }}>Enséñamelo (suma un error)</button>}</p>}
                <p role="status" className={say?.bad ? 'error' : ''}>{say?.text}</p>
              </>
            )}
          </section>
        )}

        {(mode === 'mirar' || (mode === 'montar' && !result)) && (
          <ul className="parts" aria-label={mode === 'montar' ? 'Piezas en la bandeja' : 'Todas las piezas'}>
            {(mode === 'montar' ? waiting.map((id) => byId.get(id)!) : model.pieces).map((p) => (
              <li key={p.id}><button type="button" aria-pressed={sel === p.id} className={off.has(p.id) && mode === 'mirar' ? 'out' : ''} onClick={() => choose(p.id)}>{p.name}</button></li>
            ))}
          </ul>
        )}
      </aside>
    </main>
  )
}
