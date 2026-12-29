import { describe, expect, it } from 'vitest'
import { CATALOG } from '../src/circuit/catalog'
import { route } from '../src/circuit/route'
import { evaluate } from '../src/circuit/run'
import type { Circuit, Part, Wire } from '../src/circuit/types'
import { PRACTICES, resume, solved } from '../src/practices'

/** Azar repetible: si falla, vuelve a fallar igual. */
function random(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 2 ** 32
  }
}

describe.each(PRACTICES.map((p) => [p.practice.id, p.practice] as const))('%s', (_, p) => {
  it('aguanta cualquier cableado', () => {
    const rnd = random(p.id.length * 7919)
    let unstable = 0
    const N = 25
    for (let n = 0; n < N; n++) {
      const base = solved(p)
      const parts: Part[] = base.parts.map((q) => {
        const vs = CATALOG[q.kind].values
        return vs && !q.sealed ? { ...q, value: vs[Math.floor(rnd() * vs.length)] } : q
      })
      const pins = parts.flatMap((q) => Object.keys(CATALOG[q.kind].pins).map((t) => `${q.id}.${t}`))
      const pick = () => pins[Math.floor(rnd() * pins.length)]
      const wires: Wire[] = [...base.wires.filter(() => rnd() > 0.3), ...Array.from({ length: 3 }, (): Wire => [pick(), pick()])]
      const circuit: Circuit = { parts, wires }
      route(circuit)
      const r = evaluate(circuit, { ...p.bench, timing: p.bench.timing && { ...p.bench.timing, stop: p.bench.timing.stop / 10, steps: p.bench.timing.steps / 10, from: 0 } })
      if (r.runs.some((x) => !x.ok)) unstable++
      for (const x of r.runs) for (const u of Object.values(x.usage)) expect(Number.isFinite(u.p + u.iMax)).toBe(true)
    }
    if (process.env.VER) console.log(`INESTABLES ${p.id}: ${unstable}/${N}`)
    expect(unstable).toBeLessThanOrEqual(2)
  }, 60000)

  it('un circuito guardado se recupera igual', () => {
    const saved = JSON.parse(JSON.stringify(solved(p)))
    expect(evaluate(resume(p, saved), p.bench).passed).toBe(true)
  })
})
