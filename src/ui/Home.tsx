/** Portada: un aparato abierto. Cada pieza lleva a su práctica. */
import { useLayoutEffect, useRef, useState } from 'react'
import { MODELS, modelKey } from '../models'
import { DEVICES, type DeviceInfo } from '../practices'
import type { Practice } from '../practices/types'
import { statusOf, useProgress } from '../progress/store'
import { devicePhoto, SPOTS } from './photos'

const STATUS = { pendiente: 'Por reparar', reparado: 'Reparado', dominado: 'Dominado' }

type Point = [number, number]
const side = (a: Point, b: Point, c: Point) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]))
const cross = (a: Point, b: Point, c: Point, d: Point) => side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b)

/** Reparte las etiquetas a los lados, cerca de su pieza, y las ordena para que las líneas no se crucen. */
function sides(ps: Practice[], spot: (p: Practice) => Point) {
  const byX = [...ps].sort((a, b) => spot(a)[0] - spot(b)[0])
  const half = Math.ceil(ps.length / 2)
  const order = (list: Practice[], x: number) => {
    const out = [...list].sort((a, b) => spot(a)[1] - spot(b)[1])
    const tag = (i: number): Point => [x, (i + 0.5) / out.length]
    for (let n = 0; n < out.length; n++)
      for (let i = 0; i + 1 < out.length; i++)
        if (cross(tag(i), spot(out[i]), tag(i + 1), spot(out[i + 1]))) [out[i], out[i + 1]] = [out[i + 1], out[i]]
    return out
  }
  return { left: order(byX.slice(0, half), -0.1), right: order(byX.slice(half), 1.1) }
}

export function Home({ device }: { device: DeviceInfo }) {
  const progress = useProgress()
  const stage = useRef<HTMLDivElement>(null)
  const art = useRef<HTMLImageElement>(null)
  const tags = useRef(new Map<string, HTMLAnchorElement>())
  const [lines, setLines] = useState<{ id: string; d: string }[]>([])
  const [hot, setHot] = useState<string | null>(null)
  const { left, right } = sides(device.practices, (p) => SPOTS[device.id][p.id])
  const next = device.practices.find((p) => !progress[p.id]?.solved)

  useLayoutEffect(() => {
    const draw = () => {
      if (!stage.current || !art.current) return
      const s = stage.current.getBoundingClientRect()
      const photo = art.current.getBoundingClientRect()
      setLines(
        device.practices.map((p) => {
          const [u, v] = SPOTS[device.id][p.id]
          const spot = { x: photo.left + u * photo.width, y: photo.top + v * photo.height }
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
        <div>
          <p>Toca una pieza y arregla su circuito. Un simulador comprueba que funcione de verdad. {device.about}</p>
          {MODELS[device.id] && <a className="btn strong" href={`#${modelKey(device.id)}`}>Desmóntalo en 3D</a>}
        </div>
      </div>
      <div className="stage" ref={stage}>
        <ul className="tags left">{left.map(tag)}</ul>
        <img ref={art} className="art" src={devicePhoto(device.id)} width={1600} height={1240} alt={`${device.name} por dentro`} />
        <ul className="tags right">{right.map(tag)}</ul>
        <svg className="lines" aria-hidden="true">
          {lines.map((l) => <g key={l.id} className={hot === l.id ? 'hot' : ''}><path d={l.d} className="halo" /><path d={l.d} /></g>)}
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
              <img src={devicePhoto(d.id)} alt="" width={1600} height={1240} />
              <b>{d.name}</b>
              <span>{n} de {d.practices.length} reparados</span>
            </a>
          )
        })}
      </nav>
    </main>
  )
}
