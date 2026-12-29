/** Traza las pistas en la rejilla esquivando piezas y sin tocar terminales ajenos (A* con giros). */
import { bodyBox, CATALOG, pinPosition } from './catalog'
import { compile } from './run'
import type { Circuit } from './types'

export const COLS = 33
export const ROWS = 20
export type Point = [number, number]

export interface Routes {
  /** Un trazado por cable, en el mismo orden que circuit.wires. */
  paths: Point[][]
  /** Puntos donde se unen tres o más tramos del mismo nudo. */
  joints: { at: Point; net: number }[]
}

const DIRS: Point[] = [[1, 0], [0, 1], [-1, 0], [0, -1]]
const W = COLS + 1
const cell = (x: number, y: number) => y * W + x

/** Si un cable se queda sin camino, se repite todo trazando ese el primero. */
export function route(circuit: Circuit): Routes {
  let order = circuit.wires.map((_, i) => i)
  for (let attempt = 0; ; attempt++) {
    const r = routeInOrder(circuit, order)
    if (r.failed.length === 0 || attempt === 6) return r
    order = [...r.failed, ...order.filter((i) => !r.failed.includes(i))]
  }
}

function routeInOrder(circuit: Circuit, order: number[]): Routes & { failed: number[] } {
  const { node } = compile(circuit)
  const blocked = new Uint8Array(W * (ROWS + 1))
  const pinAt = new Map<number, number>()
  const pos = new Map<string, Point>()
  for (const part of circuit.parts) {
    const [x0, y0, x1, y1] = bodyBox(part)
    for (let y = Math.max(0, y0); y <= Math.min(ROWS, y1); y++)
      for (let x = Math.max(0, x0); x <= Math.min(COLS, x1); x++) blocked[cell(x, y)] = 1
  }
  for (const part of circuit.parts)
    for (const pin of Object.keys(CATALOG[part.kind].pins)) {
      const p = pinPosition(part, pin)
      pos.set(`${part.id}.${pin}`, p)
      pinAt.set(cell(...p), node[`${part.id}.${pin}`])
    }

  // Ocupación: qué nudo pasa por cada casilla en horizontal y en vertical.
  const used = [new Int32Array(blocked.length).fill(-1), new Int32Array(blocked.length).fill(-1)]
  const edges = new Map<string, number>()
  const edgeKey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`)

  function find(from: Point, to: Point, net: number): Point[] | null {
    const size = blocked.length * 4
    const cost = new Float64Array(size).fill(Infinity)
    const back = new Int32Array(size).fill(-1)
    const goal = cell(...to)
    const h = (c: number) => Math.abs((c % W) - to[0]) + Math.abs(Math.floor(c / W) - to[1])
    const heap: [number, number][] = []
    const push = (f: number, s: number) => {
      heap.push([f, s])
      for (let i = heap.length - 1; i > 0; ) {
        const p = (i - 1) >> 1
        if (heap[p][0] <= heap[i][0]) break
        ;[heap[p], heap[i]] = [heap[i], heap[p]]
        i = p
      }
    }
    const pop = () => {
      const top = heap[0]
      const last = heap.pop()!
      if (heap.length) {
        heap[0] = last
        for (let i = 0; ; ) {
          let m = i
          for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c
          if (m === i) break
          ;[heap[m], heap[i]] = [heap[i], heap[m]]
          i = m
        }
      }
      return top
    }
    const start = cell(...from)
    for (let d = 0; d < 4; d++) {
      cost[start * 4 + d] = 0
      push(h(start), start * 4 + d)
    }
    while (heap.length) {
      const [f, s] = pop()
      const c = s >> 2
      const d = s & 3
      if (f > cost[s] + h(c) + 1e-9) continue
      if (c === goal) {
        const out: Point[] = []
        for (let k = s; k >= 0; k = back[k]) out.push([(k >> 2) % W, Math.floor((k >> 2) / W)])
        return out.reverse()
      }
      // Al cruzar la pista de otro nudo hay que seguir recto.
      const crossing = c !== start && used[1 - (d & 1)][c] >= 0 && used[1 - (d & 1)][c] !== net
      for (let e = 0; e < 4; e++) {
        if (e === (d + 2) % 4 || (crossing && e !== d)) continue
        const x = (c % W) + DIRS[e][0]
        const y = Math.floor(c / W) + DIRS[e][1]
        if (x < 0 || y < 0 || x > COLS || y > ROWS) continue
        const n = cell(x, y)
        const pinNet = pinAt.get(n)
        if (n !== goal && (blocked[n] || (pinNet !== undefined && pinNet !== net))) continue
        const along = used[e & 1][n]
        if (along >= 0 && along !== net) continue
        const across = used[1 - (e & 1)][n]
        const shared = edges.get(edgeKey(c, n)) === net
        const g = cost[s] + (shared ? 0.3 : 1) + (e === d ? 0 : 1.5) + (across >= 0 && across !== net ? 5 : 0)
        const t = n * 4 + e
        if (g < cost[t] - 1e-9) {
          cost[t] = g
          back[t] = s
          push(g + h(n), t)
        }
      }
    }
    return null
  }

  const failed: number[] = []
  const paths: Point[][] = circuit.wires.map(() => [])
  const draw = (index: number): Point[] => {
    const [a, b] = circuit.wires[index]
    const from = pos.get(a)
    const to = pos.get(b)
    if (!from || !to) return []
    const net = node[a]
    const path = find(from, to, net)
    if (!path) {
      failed.push(index)
      return [from, to]
    }
    for (let i = 1; i < path.length; i++) {
      const p = cell(...path[i - 1])
      const q = cell(...path[i])
      const axis = path[i][0] === path[i - 1][0] ? 1 : 0
      used[axis][p] = used[axis][q] = net
      edges.set(edgeKey(p, q), net)
    }
    // Las esquinas ocupan la casilla en las dos direcciones: nadie más puede cruzarlas.
    for (let i = 1; i < path.length - 1; i++)
      if (path[i - 1][0] !== path[i + 1][0] && path[i - 1][1] !== path[i + 1][1]) used[0][cell(...path[i])] = used[1][cell(...path[i])] = net
    return path
  }
  for (const i of order) paths[i] = draw(i)

  const degree = new Map<number, { n: number; net: number }>()
  for (const [key, net] of edges)
    for (const c of key.split('-').map(Number)) {
      const d = degree.get(c)
      if (!d) degree.set(c, { n: 1, net })
      else if (d.net === net) d.n++
    }
  const joints: Routes['joints'] = []
  for (const [c, d] of degree) if (d.n + (pinAt.has(c) ? 1 : 0) >= 3) joints.push({ at: [c % W, Math.floor(c / W)], net: d.net })
  return { paths, joints, failed }
}
