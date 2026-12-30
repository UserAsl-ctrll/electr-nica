import { describe, expect, it } from 'vitest'
import { CATALOG } from '../src/circuit/catalog'
import { fmt } from '../src/circuit/format'
import { evaluate, unitOf } from '../src/circuit/run'
import { PRACTICES, solved } from '../src/practices'

const show = (p: ReturnType<typeof evaluate>) =>
  p.results.map((r) => `${r.ok ? 'ok ' : 'NO '} ${r.check.label} [${r.scenario}] = ${fmt(r.value, unitOf(r.check))}`).join('\n') +
  p.runs.map((r) => (r.ok ? '' : `\nsin converger: ${r.scenario.name}`) + Object.entries(r.faults).map(([k, v]) => `\navería ${k}: ${v}`).join('')).join('')

it('no hay prácticas con la misma clave', () => {
  const ids = PRACTICES.map((p) => p.practice.id)
  expect(new Set(ids).size).toBe(ids.length)
})

describe.each(PRACTICES.map((p) => [p.practice.id, p.practice] as const))('%s', (_, p) => {
  it('sus cables apuntan a terminales que existen', () => {
    const c = solved(p)
    const pins = new Set(c.parts.flatMap((x) => Object.keys(CATALOG[x.kind].pins).map((t) => `${x.id}.${t}`)))
    for (const pin of [...c.wires.flat(), p.probe]) expect(pins).toContain(pin)
    expect(new Set(c.parts.map((x) => x.id)).size).toBe(c.parts.length)
  })

  it('el punto de partida no cumple', () => {
    const r = evaluate(p.start, p.bench)
    if (process.env.VER) console.log(`${p.id} · inicio\n${show(r)}`)
    expect(r.passed).toBe(false)
  })

  it('la solución cumple', () => {
    const r = evaluate(solved(p), p.bench)
    if (process.env.VER) console.log(`${p.id} · solución\n${show(r)}`)
    expect(r.passed, show(r)).toBe(true)
  })

  it('la solución solo usa piezas del cajón', () => {
    for (const part of p.solution.add ?? []) expect(p.tray.includes(part.kind) || part.kind === 'GND').toBe(true)
  })

  it('la solución solo cambia piezas que se pueden tocar', () => {
    // El cursor de un potenciómetro se mueve siempre; valor, modelo y programa, solo si no están bloqueados.
    for (const [id, patch] of Object.entries(p.solution.set ?? {}))
      if (patch.value !== undefined || patch.model || patch.knobs) expect(p.start.parts.find((x) => x.id === id)?.sealed, id).toBeFalsy()
  })

  it('el examen siempre da un resultado positivo', () => {
    for (let i = 0; i < 50; i++) {
      const q = p.exam((o) => o[Math.floor(Math.random() * o.length)])
      expect(q.answer).toBeGreaterThan(0)
      expect(q.text + q.why).not.toMatch(/NaN|undefined/)
    }
  })
})
