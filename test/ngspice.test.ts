/**
 * Contrasta el motor con ngspice, el simulador de referencia, en todas las prácticas.
 * Se salta solo si ngspice no está instalado (apt install ngspice).
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { compile, runScenario } from '../src/circuit/run'
import { toSpice } from '../src/circuit/spice'
import { PRACTICES, solved } from '../src/practices'

const installed = spawnSync('ngspice', ['--version']).status === 0

describe.skipIf(!installed)('igual que ngspice', () => {
  const cases = PRACTICES.flatMap(({ practice: p }) =>
    p.bench.scenarios.flatMap((s) => [
      { name: `${p.id}, solución, ${s.name}`, p, s, circuit: solved(p) },
      { name: `${p.id}, inicio, ${s.name}`, p, s, circuit: p.start },
    ]),
  )
  it.for(cases)('$name', ({ p, s, circuit }, ctx) => {
    // Los robots se comparan en el banco, arrancando desde parado: la pista no existe para ngspice.
    const timing = p.bench.ride ? { ...p.bench.timing!, init: 'zero' as const, from: 0.005 } : p.bench.timing
    const probe = compile(circuit).node[p.probe]
    const dir = mkdtempSync(join(tmpdir(), 'spice-'))
    const out = join(dir, 'out.txt')
    const deck = toSpice(circuit, s, timing).replace(
      '.end\n',
      `.options reltol=1e-4\n.control\nset wr_singlescale\nrun\nwrdata ${out} V(${probe})\nquit\n.endc\n.end\n`,
    )
    writeFileSync(join(dir, 'in.cir'), deck)
    const r = spawnSync('ngspice', ['-b', join(dir, 'in.cir')], { encoding: 'utf8' })
    const log = r.stdout + r.stderr
    // Con un operacional sin realimentar, ngspice no encuentra solución: no hay con qué comparar.
    ctx.skip(/timestep too small|aborted|singular matrix/i.test(log), 'ngspice no converge')
    if (!existsSync(out)) throw new Error(log + deck)
    const rows = readFileSync(out, 'utf8').trim().split('\n').map((l) => l.trim().split(/\s+/).map(Number))

    const mine = runScenario(circuit, s, timing)
    const stats = (t: number[], v: number[], from: number) => {
      let sum = 0
      const first = t[0] < from ? [] : [v[0]]
      let min = Math.min(...first)
      let max = Math.max(...first)
      let span = 0
      for (let k = 1; k < t.length; k++) {
        if (t[k] < from) continue
        sum += ((v[k] + v[k - 1]) / 2) * (t[k] - t[k - 1])
        span += t[k] - t[k - 1]
        min = Math.min(min, v[k])
        max = Math.max(max, v[k])
      }
      return { avg: sum / span, min, max }
    }
    if (!timing) {
      const ref = rows[0][1]
      expect(Math.abs(mine.signal({ v: p.probe }, 0) - ref)).toBeLessThan(0.002 + 0.005 * Math.abs(ref))
      return
    }
    const a = stats([...mine.t], [...mine.t].map((_, k) => mine.signal({ v: p.probe }, k)), timing.from)
    const b = stats(rows.map((r) => r[0]), rows.map((r) => r[1]), timing.from)
    const tol = 0.01 + 0.03 * (Math.abs(b.max) + Math.abs(b.max - b.min))
    for (const key of ['avg', 'min', 'max'] as const) expect(Math.abs(a[key] - b[key]), `${key}: ${a[key]} y ngspice ${b[key]}`).toBeLessThan(tol)
  })
})
