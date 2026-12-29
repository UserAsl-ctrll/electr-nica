/** Portada: un aparato abierto. Cada pieza lleva a su práctica. */
import { useLayoutEffect, useRef, useState } from 'react'
import { DEVICES, type DeviceInfo } from '../practices'
import type { DeviceId, Practice } from '../practices/types'
import { statusOf, useProgress } from '../progress/store'
import { Consola } from './art/Consola'
import { Dron } from './art/Dron'
import { Gafas } from './art/Gafas'
import { Vga } from './art/Vga'

const ART: Record<DeviceId, () => React.ReactNode> = { consola: Consola, vga: Vga, dron: Dron, gafas: Gafas }
const STATUS = { pendiente: 'Por reparar', reparado: 'Reparado', dominado: 'Dominado' }

/** Reparte las etiquetas a los lados, cerca de su pieza, para que las líneas no se crucen. */
function sides(ps: Practice[]) {
  const byX = [...ps].sort((a, b) => a.spot[0] - b.spot[0])
  const half = Math.ceil(ps.length / 2)
  const byY = (a: Practice, b: Practice) => a.spot[1] - b.spot[1]
  return { left: byX.slice(0, half).sort(byY), right: byX.slice(half).sort(byY) }
}

export function Home({ device }: { device: DeviceInfo }) {
  const progress = useProgress()
  const stage = useRef<HTMLDivElement>(null)
  const art = useRef<SVGSVGElement>(null)
  const tags = useRef(new Map<string, HTMLAnchorElement>())
  const [lines, setLines] = useState<{ id: string; d: string }[]>([])
  const [hot, setHot] = useState<string | null>(null)
  const { left, right } = sides(device.practices)
  const next = device.practices.find((p) => !progress[p.id]?.solved)
  const Art = ART[device.id]

  useLayoutEffect(() => {
    const draw = () => {
      if (!stage.current || !art.current) return
      const s = stage.current.getBoundingClientRect()
      const m = art.current.getScreenCTM()
      if (!m) return
      setLines(
        device.practices.map((p) => {
          const spot = new DOMPoint(...p.spot).matrixTransform(m)
          const tag = tags.current.get(p.id)!.getBoundingClientRect()
          const onLeft = tag.left + tag.width / 2 < spot.x
          const x = (onLeft ? tag.right : tag.left) - s.left
          const y = tag.top + tag.height / 2 - s.top
          const sx = spot.x - s.left
          const sy = spot.y - s.top
          const elbow = x + (onLeft ? 1 : -1) * Math.min(28, Math.abs(sx - x) / 3)
          return { id: p.id, d: `M${x} ${y}H${elbow}L${sx} ${sy}` }
        }),
      )
    }
    draw()
    const ro = new ResizeObserver(draw)
    ro.observe(stage.current!)
    document.fonts?.ready.then(draw)
    return () => ro.disconnect()
  }, [device])

  const order = (p: Practice) => ({ order: device.practices.indexOf(p) })
  const tag = (p: Practice) => {
    const s = statusOf(progress[p.id])
    return (
      <li key={p.id} style={order(p)}>
        <a
          ref={(el) => { if (el) tags.current.set(p.id, el); else tags.current.delete(p.id) }}
          href={`#${p.id}`}
          className={`tag ${s}${p === next ? ' next' : ''}`}
          onPointerEnter={() => setHot(p.id)} onPointerLeave={() => setHot(null)}
          onFocus={() => setHot(p.id)} onBlur={() => setHot(null)}
        >
          <b>{p.piece}</b>
          <span>{p.title}</span>
          <small>{p === next && s === 'pendiente' ? 'Empieza por aquí' : STATUS[s]}</small>
        </a>
      </li>
    )
  }

  return (
    <main className="home" data-device={device.id}>
      <div className="intro">
        <h1>{device.name}</h1>
        <p>Toca una pieza y arregla su circuito. Un simulador comprueba que funcione de verdad. {device.about}</p>
      </div>
      <div className="stage" ref={stage}>
        <ul className="tags left">{left.map(tag)}</ul>
        <svg ref={art} className="art" viewBox="40 0 720 575" role="img" aria-label={`Dibujo de ${device.name.toLowerCase()} por dentro`}>
          <Art />
        </svg>
        <ul className="tags right">{right.map(tag)}</ul>
        <svg className="lines" aria-hidden="true">
          {lines.map((l) => <path key={l.id} d={l.d} className={hot === l.id ? 'hot' : ''} />)}
          {lines.map((l) => {
            const [x, y] = l.d.split('L')[1].split(' ').map(Number)
            return (
              <a key={l.id} href={`#${l.id}`} tabIndex={-1} onPointerEnter={() => setHot(l.id)} onPointerLeave={() => setHot(null)}>
                <circle cx={x} cy={y} r={hot === l.id ? 13 : 9} className={`spot ${statusOf(progress[l.id])}`} />
                <circle cx={x} cy={y} r={24} fill="transparent" />
              </a>
            )
          })}
        </svg>
      </div>
      <nav className="shelf" aria-label="Aparatos">
        {DEVICES.map((d) => {
          const n = d.practices.filter((p) => progress[p.id]?.solved).length
          return (
            <a key={d.id} href={`#${d.id}`} data-device={d.id} aria-current={d === device ? 'page' : undefined}>
              <b>{d.name}</b>
              <span>{n} de {d.practices.length} reparados</span>
            </a>
          )
        })}
      </nav>
    </main>
  )
}
