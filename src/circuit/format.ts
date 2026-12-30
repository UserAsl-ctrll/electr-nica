const PREFIX: [number, string][] = [
  [1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p'],
]

/** 0.0047 → "4,7 mA" */
export function fmt(x: number, unit: string, digits = 3): string {
  if (!Number.isFinite(x)) return '—'
  const a = Math.abs(x)
  // Por debajo de 1 µV solo queda el redondeo del simulador.
  if (a < (unit === 'V' ? 1e-6 : 1e-13)) return `0 ${unit}`
  const [m, p] = PREFIX.find(([m]) => a >= m * 0.9995) ?? PREFIX[PREFIX.length - 1]
  const n = Number((x / m).toPrecision(digits))
  return `${String(n).replace('.', ',').replace('-', '−')} ${p}${unit}`
}

const MULT: Record<string, number> = {
  p: 1e-12, n: 1e-9, u: 1e-6, µ: 1e-6, μ: 1e-6, m: 1e-3, r: 1, R: 1, k: 1e3, K: 1e3, M: 1e6, G: 1e9,
}

/** Entiende "4k7", "4,7k", "220", "100n", "10 µF", "0.5". Devuelve NaN si no hay número. */
export function parseValue(text: string): number {
  const s = text.trim().replace(',', '.').replace(/\s+/g, '').replace(/(Ω|Ohm|ohm|F|H|V|A|W|s|Hz|h|%)+$/, '')
  const m = s.match(/^(-?\d*\.?\d+)([pnuµμmrRkKMG]?)(\d*)$/)
  if (!m) return NaN
  const [, whole, suffix, rest] = m
  if (rest && (!suffix || whole.includes('.'))) return NaN
  return Number(rest ? `${whole}.${rest}` : whole) * (suffix ? MULT[suffix] : 1)
}

export const E24 = [1, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2, 2.2, 2.4, 2.7, 3, 3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1]
export const E6 = [1, 1.5, 2.2, 3.3, 4.7, 6.8]

/** Todos los valores comerciales de una serie entre dos límites. */
export function series(base: number[], min: number, max: number): number[] {
  const out: number[] = []
  for (let e = Math.floor(Math.log10(min)); e <= Math.ceil(Math.log10(max)); e++)
    for (const b of base) {
      const v = Number(`${b}e${e}`)
      if (v >= min * 0.999 && v <= max * 1.001) out.push(v)
    }
  return out
}

export function nearest(list: number[], x: number): number {
  return list.reduce((best, v) => (Math.abs(Math.log(v / x)) < Math.abs(Math.log(best / x)) ? v : best))
}

const COLORS = ['negro', 'marrón', 'rojo', 'naranja', 'amarillo', 'verde', 'azul', 'violeta', 'gris', 'blanco']

/** Colores de una resistencia de 4 bandas (5 % de tolerancia). */
export function colorBands(ohms: number): string[] {
  let e = Math.floor(Math.log10(ohms) + 1e-9) - 1
  let d = Math.round(ohms / 10 ** e)
  if (d === 100) {
    d = 10
    e++
  }
  const mult = e === -1 ? 'oro' : e === -2 ? 'plata' : COLORS[e]
  return [COLORS[Math.floor(d / 10)], COLORS[d % 10], mult, 'oro']
}

/** Marcado de tres cifras de un condensador: 100 nF → "104" */
export function capCode(farads: number): string | null {
  const pf = farads * 1e12
  if (pf < 10 || farads > 1.001e-6) return null
  const e = Math.floor(Math.log10(pf) + 1e-9) - 1
  return `${Math.round(pf / 10 ** e)}${e}`
}

/** Número con coma decimal, para los textos. */
export const es = (n: number) => String(n).replace('.', ',')
