/** Las máquinas de los experimentos de lógica. Todo está hecho solo con NAND, como en un chip. */
export type Bit = 0 | 1

let used = 0
export const nand = (a: Bit, b: Bit): Bit => {
  used++
  return a && b ? 0 : 1
}
export interface Column {
  a: Bit
  b: Bit
  /** Lo que me llevo de la columna anterior. */
  carry: Bit
  sum: Bit
}
/** Suma en binario, columna a columna, y cuenta las puertas usadas. */
export function add(a: number, b: number, bits = 4): { columns: Column[]; out: number; gates: number } {
  used = 0
  let carry: Bit = 0
  let out = 0
  const columns: Column[] = []
  for (let i = 0; i < bits; i++) {
    const x = ((a >> i) & 1) as Bit
    const y = ((b >> i) & 1) as Bit
    // Cada par de números pasa por cuatro NAND, y la primera sirve además para el acarreo: 9 por columna.
    const both = nand(x, y)
    const half = nand(nand(x, both), nand(y, both))
    const again = nand(half, carry)
    const sum = nand(nand(half, again), nand(carry, again))
    columns.push({ a: x, b: y, carry, sum })
    carry = nand(both, again)
    out |= sum << i
  }
  return { columns, out: out | (carry << bits), gates: used }
}

/** Dos NAND que se muerden la cola: recuerdan el último botón. Las entradas mandan cuando valen 0. */
export function latch(q: Bit, set: Bit, reset: Bit): Bit {
  let nq: Bit = nand(q, reset)
  for (let i = 0; i < 3; i++) {
    q = nand(set, nq)
    nq = nand(q, reset)
  }
  return q
}

export interface Machine {
  /** Línea que toca. */
  pc: number
  /** Los tres cajones: A, B y total. */
  reg: Record<'A' | 'B' | 'T', number>
  ticks: number
  halted: boolean
}
/** Multiplica sumando: la receta que sigue la CPU de la lección. */
export const PROGRAM = [
  { code: 'T ← 0', say: 'Vacía el cajón T.' },
  { code: 'SI B = 0, SALTA A 5', say: '¿Queda algo por sumar? Si no, ve a la línea 5.' },
  { code: 'T ← T + A', say: 'Añade A a lo que hay en T.' },
  { code: 'B ← B − 1', say: 'Una vez menos.' },
  { code: 'SALTA A 1', say: 'Vuelve a la pregunta de la línea 1.' },
  { code: 'PARA', say: 'El resultado está en T.' },
] as const
export const boot = (a: number, b: number): Machine => ({ pc: 0, reg: { A: a, B: b, T: 0 }, ticks: 0, halted: false })
export function step(m: Machine): Machine {
  if (m.halted) return m
  const reg = { ...m.reg }
  let pc = m.pc + 1
  if (m.pc === 0) reg.T = 0
  else if (m.pc === 1) pc = reg.B === 0 ? 5 : 2
  else if (m.pc === 2) reg.T = add(reg.T, reg.A, 8).out
  else if (m.pc === 3) reg.B--
  else if (m.pc === 4) pc = 1
  else return { ...m, halted: true, ticks: m.ticks + 1 }
  return { pc, reg, ticks: m.ticks + 1, halted: false }
}

/** Pasos que tarda en pintar `n` puntos. Si cada uno necesita al anterior, sobran trabajadores. */
export const steps = (n: number, workers: number, speed: number, chained: boolean) => n / ((chained ? 1 : workers) * speed)

/** Chips enteros que caben en una oblea redonda de radio `radius` (mm). Devuelve sus esquinas. */
export function dies(side: number, radius = 147): [number, number][] {
  const out: [number, number][] = []
  const n = Math.ceil(radius / side)
  for (let i = -n; i < n; i++)
    for (let j = -n; j < n; j++) {
      const x = i * side
      const y = j * side
      if (Math.hypot(Math.max(Math.abs(x), Math.abs(x + side)), Math.max(Math.abs(y), Math.abs(y + side))) <= radius) out.push([x, y])
    }
  return out
}
/** Probabilidad de que un chip salga sin defectos (modelo de Poisson). `side` en mm, `density` en defectos por cm². */
export const yieldOf = (side: number, density: number) => Math.exp((-side * side * density) / 100)
