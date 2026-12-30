/** Ficha de la pieza elegida: valor, modelo, aspecto real y, con corriente, lo que está pasando en ella. */
import { useEffect, useState } from 'react'
import { CATALOG, isBox, MOSFETS, PMOSFETS, SCHOTTKYS, ZENERS } from '../circuit/catalog'
import { capCode, colorBands, fmt, nearest, parseValue, series } from '../circuit/format'
import type { Run } from '../circuit/run'
import { partTitle } from '../circuit/sheet'
import type { Part } from '../circuit/types'
import { knobText, programOf } from '../robot/brain'
import type { Selection } from './Board'
import { hasPhoto, PartPhoto } from './photos'
import type { Bench } from './useBench'

/** Con qué cara te la encontrarás en la mesa. */
function RealLook({ part }: { part: Part }) {
  const text = lookOf(part)
  if (!hasPhoto(part)) return null
  return (
    <figure className="look">
      <PartPhoto part={part} alt={`${CATALOG[part.kind].name} real`} />
      {text && <figcaption>{text}</figcaption>}
    </figure>
  )
}

function lookOf(part: Part): string | null {
  switch (part.kind) {
    case 'R': {
      if (part.value! < 1) return 'Resistencia de medida: plana, para mucha corriente.'
      const bands = colorBands(part.value!)
      return `Bandas: ${bands.slice(0, 3).join(', ')} y ${bands[3]}.`
    }
    case 'C': {
      const code = capCode(part.value!)
      return code ? `En la tuya leerás «${code}».` : 'De este tamaño suele ser electrolítico. La hoja de montaje te dirá el tipo y dónde va el negativo.'
    }
    case 'D': return SCHOTTKYS[part.model ?? 'SS34'].note
    case 'ZENER': return ZENERS[part.model ?? '5V1'].note
    case 'NMOS': return MOSFETS[part.model!].note
    case 'PMOS': return PMOSFETS[part.model!].note
    default: return null
  }
}

function ValueField({ id, label, unit, values, value, onChange }: { id: string; label: string; unit: string; values: number[]; value: number; onChange: (v: number) => void }) {
  const [text, setText] = useState('')
  const [bad, setBad] = useState(false)
  useEffect(() => {
    setText(fmt(value, unit))
    setBad(false)
  }, [value, id, unit])
  const at = values.indexOf(nearest(values, value))
  const commit = () => {
    const v = parseValue(text)
    if (!(v > 0)) return setBad(true)
    const real = nearest(values, v)
    onChange(real)
    setText(fmt(real, unit))
    setBad(false)
  }
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="stepper">
        <button type="button" aria-label="Valor anterior" disabled={at <= 0} onClick={() => onChange(values[at - 1])}>−</button>
        <input
          id={id} value={text} autoComplete="off" aria-invalid={bad}
          onChange={(e) => setText(e.target.value)}
          onFocus={(e) => e.target.select()}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && commit()}
        />
        <button type="button" aria-label="Valor siguiente" disabled={at >= values.length - 1} onClick={() => onChange(values[at + 1])}>+</button>
      </div>
      {bad && <p className="error">Escribe un número con su prefijo: 220, 4k7, 100n, 10u.</p>}
    </div>
  )
}

const HERTZ = series([1, 2, 5], 1, 1e6)
const VALUE_NAME: Partial<Record<Part['kind'], string>> = { RAIL: 'Voltaje', PD: 'Luz que recibe' }

/** Lo que solo se puede mover en los proyectos: ahí nada está bloqueado. */
function FreeFields({ part, bench }: { part: Part; bench: Bench }) {
  const { wave } = part
  return (
    <>
      {part.kind === 'SW' && <button type="button" className="btn" aria-pressed={!!part.on} onClick={() => bench.set(part.id, { on: !part.on })}>{part.on ? 'Soltar' : 'Pulsar'}</button>}
      {part.kind === 'POT' && (
        <div className="field">
          <label htmlFor="giro">Giro: {Math.round((part.p?.pos ?? 0.5) * 100)} %</label>
          <input id="giro" type="range" min={0} max={100} value={Math.round((part.p?.pos ?? 0.5) * 100)} onChange={(e) => bench.set(part.id, { p: { ...part.p, pos: Number(e.target.value) / 100 } })} />
        </div>
      )}
      {wave && wave.type !== 'dc' && (
        <>
          <ValueField id={`${part.id}-hz`} label="Frecuencia" unit="Hz" values={HERTZ} value={wave.freq} onChange={(freq) => bench.set(part.id, { wave: { ...wave, freq } })} />
          <div className="segment" role="group" aria-label="Forma de la señal">
            <button type="button" aria-pressed={wave.type === 'pulse'} onClick={() => bench.set(part.id, { duty: 0.5, wave: { type: 'pulse', lo: 0, hi: 5, freq: wave.freq, duty: 0.5 } })}>Pulsos</button>
            <button type="button" aria-pressed={wave.type === 'sine'} onClick={() => bench.set(part.id, { duty: undefined, wave: { type: 'sine', dc: 2.5, amp: 2.5, freq: wave.freq } })}>Onda</button>
          </div>
        </>
      )}
    </>
  )
}

/** Ajustes del programa. Con el robot en marcha, la carrera se vuelve a calcular al moverlos. */
function Knobs({ part, bench }: { part: Part; bench: Bench }) {
  const { knobs } = programOf('linea')
  return Object.entries(part.knobs!).map(([id, v]) => {
    const k = knobs[id]
    return part.sealed ? <p key={id}>{k.label}: <b>{knobText(k, v)}</b></p> : (
      <div className="field" key={id}>
        <label htmlFor={`mando-${id}`}>{k.label}: {knobText(k, v)}</label>
        <input id={`mando-${id}`} type="range" min={k.min} max={k.max} step={k.step} value={v}
          onChange={(e) => bench.set(part.id, { knobs: { ...part.knobs, [id]: Number(e.target.value) } })} />
      </div>
    )
  })
}

export function Inspector({ selection, bench, run, onSelect }: { selection: Selection; bench: Bench; run?: Run; onSelect: (s: Selection) => void }) {
  if (selection && 'wire' in selection && bench.circuit.wires[selection.wire])
    return (
      <div className="inspector">
        <h3>Cable</h3>
        <button type="button" className="btn" onClick={() => { bench.cut(selection.wire); onSelect(null) }}>Quitar cable</button>
      </div>
    )
  const part = selection && 'part' in selection ? bench.circuit.parts.find((p) => p.id === selection.part) : undefined
  if (!part)
    return (
      <div className="inspector">
        <p className="hint">
          {bench.on
            ? 'Toca un terminal para poner la punta roja. Toca una pieza para ver su corriente y su potencia.'
            : 'Toca dos terminales para unirlos con un cable. Toca una pieza para cambiar su valor.'}
        </p>
      </div>
    )
  const spec = CATALOG[part.kind]
  const u = run?.usage[part.id]
  const single = isBox(part.kind) || part.kind === 'RAIL'
  const title = part.label ? part.label : `${spec.name} ${part.kind === 'GND' ? '' : part.id}`
  return (
    <div className="inspector">
      <h3>{title}</h3>
      {run?.faults[part.id] && <p className="error">{run.faults[part.id]}</p>}
      {u && part.kind !== 'GND' && (
        <dl className="stats">
          <div><dt>Corriente</dt><dd>{fmt(u.iAvg, 'A')}</dd></div>
          {!single && <div><dt>Potencia</dt><dd>{fmt(u.p, 'W')}</dd></div>}
          {u.iMax > u.iAvg * 1.05 && <div><dt>Pico</dt><dd>{fmt(u.iMax, 'A')}</dd></div>}
        </dl>
      )}
      {spec.values && !part.sealed && part.value !== undefined && <ValueField id={part.id} label={VALUE_NAME[part.kind] ?? 'Valor'} unit={spec.unit!} values={spec.values} value={part.value} onChange={(value) => bench.set(part.id, { value })} />}
      {!part.sealed && <FreeFields part={part} bench={bench} />}
      {part.duty !== undefined && (
        <div className="field">
          <label htmlFor="ciclo">Ciclo de trabajo: {Math.round(part.duty * 100)} %</label>
          <input id="ciclo" type="range" min={5} max={95} value={Math.round(part.duty * 100)} onChange={(e) => bench.set(part.id, { duty: Number(e.target.value) / 100 })} />
        </div>
      )}
      {part.knobs && <Knobs part={part} bench={bench} />}
      {spec.models && spec.models.length > 1 && !part.sealed && (
        <div className="field">
          <label htmlFor="modelo">Modelo</label>
          <select id="modelo" value={part.model} onChange={(e) => bench.set(part.id, { model: e.target.value })}>
            {spec.models.map((m) => <option key={m}>{m}</option>)}
          </select>
        </div>
      )}
      <RealLook part={part} />
      <div className="row">
        <button type="button" className="btn" onClick={() => bench.rotate(part.id)}>Girar</button>
        {!part.fixed && <button type="button" className="btn" onClick={() => { bench.remove(part.id); onSelect(null) }}>Quitar {partTitle(part)}</button>}
      </div>
    </div>
  )
}
