/** El entregable: todo lo necesario para montar el circuito en la mesa y comprobar que va bien. */
import { useMemo, useState } from 'react'
import { evaluate } from '../circuit/run'
import { sheet, sheetText } from '../circuit/sheet'
import { toSpice } from '../circuit/spice'
import { programOf } from '../robot/brain'
import { resume, type DeviceInfo } from '../practices'
import type { Practice } from '../practices/types'
import { useProgress } from '../progress/store'
import { Board } from './Board'
import { canExport, copyText, printPage, saveText } from './native'
import { macroPhoto, PartPhoto } from './photos'

export function Sheet({ practice, device }: { practice: Practice; device: DeviceInfo }) {
  const solved = useProgress()[practice.id]?.solved
  const [copied, setCopied] = useState('')
  const data = useMemo(() => {
    if (!solved) return null
    const circuit = resume(practice, solved.circuit)
    const { scenarios, timing, ride } = practice.bench
    const knobs = circuit.parts.find((p) => p.id === ride?.brain?.knobs)?.knobs
    return {
      circuit,
      sketch: ride?.brain && knobs ? programOf(ride.brain.program).sketch?.(knobs) : undefined,
      ...sheet(circuit, evaluate(circuit, practice.bench)),
      spice: toSpice(circuit, scenarios[0], ride && timing ? { ...timing, init: 'zero' } : timing, practice.title),
    }
  }, [solved, practice])

  if (!solved || !data)
    return (
      <main className="page">
        <h1>Hoja de montaje</h1>
        <p className="lead">Se crea con tu propio diseño cuando el circuito cumple todos los objetivos.</p>
        <a className="btn strong" href={`#${practice.id}`}>Ir al circuito</a>
      </main>
    )

  const copy = (what: string, text: string) =>
    copyText(text).then(() => setCopied(`${what} en el portapapeles.`), () => setCopied('El navegador no deja copiar. Selecciona el texto a mano.'))

  return (
    <main className="page sheet" data-device={device.id}>
      <a className="back" href={`#${practice.id}`}>Volver al circuito</a>
      <h1>{practice.piece}</h1>
      <p className="lead">{practice.skill}. {device.name}.</p>
      <img className="macro" src={macroPhoto(practice.id)} width={800} height={500} alt="" />
      <div className="row actions">
        <button type="button" className="btn strong" onClick={() => copy('Hoja copiada', sheetText(`${practice.piece}: ${practice.skill}`, data, practice.real))}>Copiar hoja</button>
        {canExport && <button type="button" className="btn" onClick={() => printPage(practice.piece)}>Imprimir o guardar en PDF</button>}
        <span role="status">{copied}</span>
      </div>
      <div className="plan"><Board circuit={data.circuit} /></div>
      <section>
        <h2>Piezas</h2>
        <div className="scroll">
          <table>
            <thead><tr><th>Ref.</th><th><span className="sr">Foto</span></th><th>Pieza</th><th>Valor</th><th>Cómo reconocerla</th></tr></thead>
            <tbody>{data.bom.map((b) => <tr key={b.refs[0]}><td>{b.refs.join(', ')}</td><td className="shot"><PartPhoto part={b.part} /></td><td>{b.name}</td><td>{b.value}</td><td>{b.note}</td></tr>)}</tbody>
          </table>
        </div>
      </section>
      <section>
        <h2>Conexiones</h2>
        <p>Todo lo que está en la misma línea va unido entre sí.</p>
        <ul className="nets">{data.connections.map((c) => <li key={c.name}><b>{c.name}</b> {c.pins.join(' + ')}</li>)}</ul>
      </section>
      <section>
        <h2>{practice.bench.ride ? 'Qué tiene que salir en la mesa y en la pista' : 'Qué tiene que marcar tu multímetro'}</h2>
        <div className="scroll">
          <table>
            <thead><tr><th>Medida</th><th>Condición</th><th>Valor</th></tr></thead>
            <tbody>{data.measures.map((m) => <tr key={m.label + m.scenario}><td>{m.label}</td><td>{m.scenario}</td><td>{m.value}</td></tr>)}</tbody>
          </table>
        </div>
        <p>Con resistencias del 5 %, una diferencia de hasta un 10 % es normal.{practice.bench.ride && ' El agarre, la inercia y el peso son estimaciones: tu robot recorrerá otra distancia, pero mejorará en lo mismo.'}</p>
      </section>
      <section>
        <h2>Al montarlo de verdad</h2>
        <p>{practice.real}</p>
      </section>
      {data.sketch && (
        <section>
          <h2>Programa para Arduino</h2>
          <p>Lleva tus ganancias. Pensado para una placa de 3,3 V con el DRV8833.</p>
          <pre>{data.sketch}</pre>
          <div className="row">
            <button type="button" className="btn" onClick={() => copy('Programa copiado', data.sketch!)}>Copiar programa</button>
          </div>
        </section>
      )}
      <section className="spice">
        <h2>Para LTspice o ngspice</h2>
        {practice.bench.ride && <p>Solo lleva la parte eléctrica: la pista y el programa no caben en este formato.</p>}
        <pre>{data.spice}</pre>
        <div className="row">
          <button type="button" className="btn" onClick={() => copy('Circuito copiado', data.spice)}>Copiar</button>
          {canExport && <button type="button" className="btn" onClick={() => saveText(`${practice.id}.cir`, data.spice)}>Descargar .cir</button>}
        </div>
      </section>
    </main>
  )
}
