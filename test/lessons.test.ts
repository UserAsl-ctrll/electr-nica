/** Las lecciones no pueden contar nada que el simulador desmienta, ni enlazar a algo que no existe. */
import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CATALOG } from '../src/circuit/catalog'
import { evaluate } from '../src/circuit/run'
import type { Circuit } from '../src/circuit/types'
import { LESSONS, STAGES } from '../src/lessons'
import { add, boot, dies, latch, step, steps, yieldOf } from '../src/lessons/logic'
import type { Lab } from '../src/lessons/types'
import { findPractice, PRACTICES, resume, solved } from '../src/practices'
import { BRIEFS, newProject, taskOf } from '../src/projects'
import { readAt, simulate } from '../src/ui/Lab'

const pick = <T,>(o: T[]) => o[Math.floor(Math.random() * o.length)]
const wired = (c: Circuit) => {
  const pins = new Set(c.parts.flatMap((x) => Object.keys(CATALOG[x.kind].pins).map((t) => `${x.id}.${t}`)))
  for (const pin of c.wires.flat()) expect(pins).toContain(pin)
  expect(new Set(c.parts.map((p) => p.id)).size).toBe(c.parts.length)
}
const labs = LESSONS.filter((l) => typeof l.play !== 'string').map((l) => [l.id, l.play as Lab] as const)
const reads = (lab: Lab, v: number[]) => {
  const run = simulate(lab, v)
  expect(run.ok).toBe(true)
  const k = lab.timing ? run.t.length - 1 : 0
  return lab.reads.map((r) => r.get(readAt(run, k), v))
}
const grid = (lab: Lab, marks: number[]) =>
  lab.sliders.reduce<number[][]>((all, s) => {
    const values = s.names ? [0, 1] : marks.map((f) => (s.log ? s.min * (s.max / s.min) ** f : Math.round((s.min + f * (s.max - s.min)) / (s.step ?? 1)) * (s.step ?? 1)))
    return all.flatMap((a) => values.map((v) => [...a, v]))
  }, [[]])

it('cada tema tiene su clave y no se repite', () => {
  expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length)
  expect(STAGES.every((s) => s.lessons.length > 0)).toBe(true)
})

describe.each(LESSONS.map((l) => [l.id, l] as const))('tema %s', (_, l) => {
  it('tiene su foto o su signo, y enlaza a prácticas que existen', () => {
    if (l.photo) expect(existsSync(new URL(`../src/assets/componentes/${l.photo}.webp`, import.meta.url)), l.photo).toBe(true)
    else expect(l.sign).toBeTruthy()
    expect(l.practices.length).toBeGreaterThan(0)
    for (const p of l.practices) expect(findPractice(p), p).toBeDefined()
    expect(new Set(l.check.options).size).toBe(l.check.options.length)
  })
  it('sus ejercicios tienen solución', () => {
    for (let i = 0; i < 60; i++) {
      const q = l.exam(pick)
      expect(q.answer).toBeGreaterThan(0)
      expect(q.text + q.why).not.toMatch(/NaN|undefined|Infinity/)
    }
  })
})

describe.each(labs)('experimento %s', (_, lab) => {
  it('está bien cableado y funciona en todo el recorrido de sus mandos', () => {
    wired(lab.circuit)
    for (const v of grid(lab, lab.timing ? [0, 0.5, 1] : [0, 0.5, 1])) {
      for (const x of reads(lab, v)) expect(Number.isNaN(x), v.join()).toBe(false)
      const w = lab.water?.(readAt(simulate(lab, v), 0), v)
      if (w) expect(Number.isFinite(w.flow + w.push + (w.open ?? 0) + (w.level ?? 0) + (w.side ?? 0))).toBe(true)
    }
  })
  if (lab.goal)
    it('el reto se puede conseguir y no viene hecho', () => {
      const start = lab.sliders.map((s) => s.start)
      expect(lab.goal!.ok(reads(lab, start), start)).toBe(false)
      const { by, ok } = lab.goal!
      expect(ok(reads(lab, by), by), reads(lab, by).join()).toBe(true)
    })
})

describe('las máquinas de los experimentos', () => {
  it('suman con NAND igual que con la calculadora', () => {
    for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) expect(add(a, b).out).toBe(a + b)
    expect(add(3, 5).gates).toBe(36)
  })
  it('el biestable recuerda', () => {
    expect(latch(0, 0, 1)).toBe(1)
    expect(latch(1, 1, 1)).toBe(1)
    expect(latch(1, 1, 0)).toBe(0)
    expect(latch(0, 1, 1)).toBe(0)
  })
  it('la CPU multiplica', () => {
    for (const [a, b] of [[6, 7], [15, 12], [1, 1]]) {
      let m = boot(a, b)
      while (!m.halted) m = step(m)
      expect(m.reg.T).toBe(a * b)
    }
  })
  it('la GPU gana si el trabajo se reparte y pierde si va en fila', () => {
    expect(steps(2160, 500, 1, false)).toBeLessThan(steps(2160, 4, 20, false))
    expect(steps(2160, 500, 1, true)).toBeGreaterThan(steps(2160, 4, 20, true))
  })
  it('en una oblea caben los chips que dice la lección', () => {
    expect(dies(10).length).toBeGreaterThan(550)
    expect(yieldOf(10, 0.1)).toBeCloseTo(0.905, 3)
  })
})

describe.each(BRIEFS.map((b) => [b.id, b] as const))('proyecto %s', (_, b) => {
  const task = taskOf('x', newProject(b))
  it('se puede hacer, y no viene hecho', () => {
    wired(solved(b))
    const r = evaluate(solved(b), task.bench)
    expect(r.passed, JSON.stringify(r.results.map((x) => [x.check.label, x.scenario, x.value])) + JSON.stringify(r.runs.map((x) => x.faults))).toBe(true)
    if (b.id !== 'libre') expect(evaluate(b.start, task.bench).passed).toBe(false)
    for (const p of b.solution.add ?? []) expect(task.tray).toContain(p.kind)
  })
  it('lo guardado vuelve igual', () => {
    const c = solved(b)
    expect(evaluate(resume(task, c), task.bench).passed).toBe(true)
    const less = { parts: c.parts.filter((p) => p.fixed || p.id !== 'V1'), wires: c.wires }
    expect(resume(task, less).parts.length).toBe(less.parts.length)
  })
})

it('todas las prácticas están explicadas en algún tema', () => {
  const told = new Set(LESSONS.flatMap((l) => l.practices))
  expect(PRACTICES.map((p) => p.practice.id).filter((id) => !told.has(id))).toEqual([])
})
