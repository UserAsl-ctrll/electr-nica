/** Las pistas: rectas y arcos encadenados. Saber dónde está la línea es una cuenta exacta, sin mirar píxeles. */

/** Un tramo: metros en recta, o radio y grados (positivos a la izquierda). */
type Bit = number | { r: number; deg: number }

export interface Course {
  bits: Bit[]
  /** Cuesta: metros en los que empieza y acaba, y grados. */
  hill?: { from: number; to: number; deg: number }
  /** Borde de la mesa. */
  edge?: number
}

/** Ancho de la cinta negra: cinta aislante normal. */
export const TAPE = 0.019

const s = (r: number, deg: number): Bit => ({ r, deg })
export const COURSES = {
  recta: { bits: [2] },
  rampa: { bits: [2], hill: { from: 0.35, to: 1.35, deg: 20 } },
  mesa: { bits: [0.7], edge: 0.7 },
  curvas: { bits: [0.25, s(0.18, 75), 0.1, s(0.15, -120), 0.12, s(0.15, 110), 0.08, s(0.2, -65), 0.9] },
} satisfies Record<string, Course>
export type CourseId = keyof typeof COURSES

export interface Leg {
  x: number
  y: number
  th: number
  /** Metros recorridos al empezar y longitud. */
  s: number
  len: number
  /** Curvatura con signo; 0 en recta. */
  k: number
}

export function legs(c: Course): Leg[] {
  let [x, y, th, at] = [0, 0, 0, 0]
  return c.bits.map((b) => {
    const len = typeof b === 'number' ? b : (b.r * Math.abs(b.deg) * Math.PI) / 180
    const k = typeof b === 'number' ? 0 : Math.sign(b.deg) / b.r
    const leg = { x, y, th, s: at, len, k }
    ;[x, y] = along(leg, len)
    th += k * len
    at += len
    return leg
  })
}

/** Punto de un tramo a `d` metros de su inicio. */
export function along(l: Leg, d: number): [number, number] {
  if (!l.k) return [l.x + d * Math.cos(l.th), l.y + d * Math.sin(l.th)]
  const a = l.th + l.k * d
  return [l.x + (Math.sin(a) - Math.sin(l.th)) / l.k, l.y - (Math.cos(a) - Math.cos(l.th)) / l.k]
}

/** Punto de la línea más cercano: metros recorridos y cuánto queda el robot a su izquierda (negativo, a la derecha). */
export function locate(ls: Leg[], x: number, y: number): { s: number; off: number } {
  let best = { s: 0, off: Infinity }
  ls.forEach((l, i) => {
    const dx = x - l.x
    const dy = y - l.y
    let d: number
    let off: number
    if (!l.k) {
      d = dx * Math.cos(l.th) + dy * Math.sin(l.th)
      off = -dx * Math.sin(l.th) + dy * Math.cos(l.th)
    } else {
      const r = 1 / l.k // con signo: el centro queda a la izquierda si es positivo
      const cx = -r * Math.sin(l.th)
      const cy = r * Math.cos(l.th)
      const turn = Math.atan2((dy - cy) * Math.sign(r), (dx - cx) * Math.sign(r)) - (l.th - Math.PI / 2)
      d = (turn - 2 * Math.PI * Math.round(turn / (2 * Math.PI))) * r
      off = r - Math.sign(r) * Math.hypot(dx - cx, dy - cy)
    }
    // Más allá de los extremos solo cuentan el primer tramo hacia atrás y el último hacia delante.
    if (d < 0 && i > 0) return
    if (d > l.len && i < ls.length - 1) return
    if (Math.abs(off) < Math.abs(best.off)) best = { s: l.s + d, off }
  })
  return best
}

/** Parte de la mancha de luz del sensor que cae sobre la cinta, de 0 (blanco) a 1 (negro). Mancha de 5 mm (estimada). */
export function black(off: number, spot = 0.0025): number {
  const cover = Math.min(off + spot, TAPE / 2) - Math.max(off - spot, -TAPE / 2)
  return Math.max(0, Math.min(1, cover / (2 * spot)))
}
