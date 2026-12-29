/** Ficha de la pieza elegida: valor, modelo, aspecto real y, con corriente, lo que está pasando en ella. */
import { useEffect, useState } from 'react'
import { CATALOG, isBox, MOSFETS } from '../circuit/catalog'
import { capCode, colorBands, fmt, nearest, parseValue } from '../circuit/format'
import type { Run } from '../circuit/run'
import { partTitle } from '../circuit/sheet'
import type { Part } from '../circuit/types'
import type { Selection } from './Board'
import type { Bench } from './useBench'

const PAINT: Record<string, string> = {
  negro: '#1c1a1f', marrón: '#7a4524', rojo: '#d1302a', naranja: '#f08020', amarillo: '#f5cc2e', verde: '#2f9450',
  azul: '#2f62c0', violeta: '#7d4fb0', gris: '#8b8d94', blanco: '#ffffff', oro: '#c79a3a', plata: '#c3c6cc',
}

function RealLook({ part }: { part: Part }) {
  if (part.kind === 'R' && part.value! >= 1) {
    const bands = colorBands(part.value!)
    return (
      <figure className="look">
        <svg viewBox="0 0 150 44" width={150} height={44} aria-hidden="true">
          <path d="M0 22H150" stroke="#8b8d94" strokeWidth={4} />
          <path d="M30 6h16l6 4h46l6-4h16a6 6 0 0 1 6 6v20a6 6 0 0 1-6 6h-16l-6-4H52l-6 4H30a6 6 0 0 1-6-6V12a6 6 0 0 1 6-6z" fill="#e3cfa4" stroke="#221c2b" strokeWidth={3} />
          {bands.map((b, i) => (
            <rect key={i} x={[33, 56, 74, 107][i]} y={i === 0 || i === 3 ? 7.5 : 11.5} width={9} height={i === 0 || i === 3 ? 29 : 21} fill={PAINT[b]} />
          ))}
        </svg>
        <figcaption>{bands.slice(0, 3).join(', ')} y {bands[3]}</figcaption>
      </figure>
    )
  }
  if (part.kind === 'C') {
    const code = capCode(part.value!)
    return <p className="hint">{code ? `En la pieza real leerás «${code}».` : 'De este tamaño suele ser electrolítico y tiene polaridad.'}</p>
  }
  if (part.kind === 'NMOS') return <p className="hint">{MOSFETS[part.model!].note}</p>
  return null
}

function ValueField({ part, bench }: { part: Part; bench: Bench }) {
  const { values, unit } = CATALOG[part.kind]
  const [text, setText] = useState('')
  const [bad, setBad] = useState(false)
  useEffect(() => {
    setText(fmt(part.value!, unit!))
    setBad(false)
  }, [part.value, part.id, unit])
  const at = values!.indexOf(nearest(values!, part.value!))
  const commit = () => {
    const v = parseValue(text)
    if (!(v > 0)) return setBad(true)
    const real = nearest(values!, v)
    bench.set(part.id, { value: real })
    setText(fmt(real, unit!))
    setBad(false)
  }
  return (
    <div className="field">
      <label htmlFor="valor">Valor</label>
      <div className="stepper">
        <button type="button" aria-label="Valor comercial anterior" disabled={at <= 0} onClick={() => bench.set(part.id, { value: values![at - 1] })}>−</button>
        <input
          id="valor" value={text} autoComplete="off" aria-invalid={bad}
          onChange={(e) => setText(e.target.value)}
          onFocus={(e) => e.target.select()}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && commit()}
        />
        <button type="button" aria-label="Valor comercial siguiente" disabled={at >= values!.length - 1} onClick={() => bench.set(part.id, { value: values![at + 1] })}>+</button>
      </div>
      {bad && <p className="error">Escribe un número con su prefijo: 220, 4k7, 100n, 10u.</p>}
    </div>
  )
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
      {spec.values && !part.sealed && <ValueField part={part} bench={bench} />}
      {part.duty !== undefined && (
        <div className="field">
          <label htmlFor="ciclo">Ciclo de trabajo: {Math.round(part.duty * 100)} %</label>
          <input id="ciclo" type="range" min={5} max={95} value={Math.round(part.duty * 100)} onChange={(e) => bench.set(part.id, { duty: Number(e.target.value) / 100 })} />
        </div>
      )}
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
