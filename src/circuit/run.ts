/** Pasa de la placa dibujada a resultados: monta la red, la resuelve y comprueba los objetivos. */
import { solve } from '../engine/solve'
import type { Device, Solution } from '../engine/types'
import { drive, type Trip } from '../robot/drive'
import type { Ride } from '../robot/types'
import { CATALOG, type Usage } from './catalog'
import type { Bench, Check, Circuit, Measure, Part, Pin, Scenario, Timing } from './types'

export interface Netlist {
  devices: Device[]
  /** Pieza a la que pertenece cada dispositivo. */
  owners: string[]
  nodes: number
  node: Record<Pin, number>
  /** Dispositivo que marca la corriente de cada pieza. */
  gauge: Record<string, number | null>
}

export function compile(circuit: Circuit): Netlist {
  const parent = new Map<Pin, Pin>()
  const find = (p: Pin): Pin => {
    let r = p
    while (parent.get(r) !== r) r = parent.get(r)!
    return r
  }
  for (const part of circuit.parts) for (const pin of Object.keys(CATALOG[part.kind].pins)) parent.set(`${part.id}.${pin}`, `${part.id}.${pin}`)
  for (const [a, b] of circuit.wires) if (parent.has(a) && parent.has(b)) parent.set(find(a), find(b))

  const byRoot = new Map<Pin, number>()
  for (const part of circuit.parts) if (part.kind === 'GND') byRoot.set(find(`${part.id}.g`), 0)
  let nodes = 1
  const node: Record<Pin, number> = {}
  for (const pin of parent.keys()) {
    const root = find(pin)
    if (!byRoot.has(root)) byRoot.set(root, nodes++)
    node[pin] = byRoot.get(root)!
  }

  const devices: Device[] = []
  const owners: string[] = []
  const gauge: Netlist['gauge'] = {}
  for (const part of circuit.parts)
    gauge[part.id] = CATALOG[part.kind].build(
      part,
      (t) => node[`${part.id}.${t}`],
      (d) => {
        owners.push(part.id)
        return devices.push(d) - 1
      },
      () => nodes++,
    )
  return { devices, owners, nodes, node, gauge }
}

export interface Run {
  scenario: Scenario
  parts: Part[]
  t: Float64Array
  ok: boolean
  /** Muestra a partir de la cual se mide. */
  from: number
  node: Netlist['node']
  signal: (m: Measure, k: number) => number
  usage: Record<string, Usage>
  faults: Record<string, string>
  /** El recorrido, si la placa va en un robot. */
  trip?: Trip
}

export function applyScenario(circuit: Circuit, s: Scenario): Circuit {
  return {
    wires: circuit.wires,
    parts: circuit.parts.map((p) => {
      const set = s.set?.[p.id]
      return set ? { ...p, ...set, p: { ...p.p, ...set.p } } : p
    }),
  }
}

export function runScenario(circuit: Circuit, scenario: Scenario, timing?: Timing, ride?: Ride): Run {
  const set = applyScenario(circuit, scenario)
  const net = compile(set)
  const robot = ride && timing && drive(net, set.parts, ride, timing, scenario.bot)
  const sol: Solution = solve(net.devices, net.nodes, timing, robot?.before)
  const trip = robot?.trip
  const from = timing ? Math.round((timing.from / timing.stop) * timing.steps) : 0

  const byId = new Map(set.parts.map((p) => [p.id, p]))
  const across = (id: string, k: number) => {
    const [a, b] = CATALOG[byId.get(id)!.kind].across
    return sol.v(net.node[`${id}.${a}`], k) - (b ? sol.v(net.node[`${id}.${b}`], k) : 0)
  }
  const amps = (id: string, k: number) => {
    const g = net.gauge[id]
    return g == null ? 0 : sol.i(g, k)
  }
  const signal = (m: Measure, k: number) => {
    if ('v' in m) {
      const [a, b] = typeof m.v === 'string' ? [m.v] : m.v
      // En un proyecto se puede quitar la pieza que se medía.
      if (net.node[a] === undefined) return NaN
      return sol.v(net.node[a], k) - (b ? sol.v(net.node[b], k) : 0)
    }
    if ('bot' in m) return trip!.signals[m.bot][k]
    return 'i' in m ? amps(m.i, k) : across(m.p, k) * amps(m.p, k)
  }

  const usage: Run['usage'] = {}
  const faults: Run['faults'] = {}
  const last = sol.t.length - 1
  for (const part of set.parts) {
    const u: Usage = { p: 0, iAvg: 0, iMax: 0, vMax: -Infinity, vMin: Infinity }
    for (let k = 0; k <= last; k++) {
      const v = across(part.id, k)
      if (v > u.vMax) u.vMax = v
      if (v < u.vMin) u.vMin = v
      if (k < from) continue
      const i = Math.abs(amps(part.id, k))
      if (i > u.iMax) u.iMax = i
      u.iAvg += i
      u.p += v * amps(part.id, k)
    }
    u.iAvg /= last - from + 1
    u.p = Math.abs(u.p / (last - from + 1))
    usage[part.id] = u
    const f = CATALOG[part.kind].limit?.(u, part)
    if (f) faults[part.id] = f
  }
  return { scenario, parts: set.parts, t: sol.t, ok: sol.ok, from, node: net.node, signal, usage, faults, trip }
}

export function stat(run: Run, m: Measure, how: Check['stat'] = 'avg', level = 0): number {
  const last = run.t.length - 1
  if (how === 'cross') {
    for (let k = 1; k <= last; k++) {
      const a = run.signal(m, k - 1)
      const b = run.signal(m, k)
      if (a < level && b >= level) return run.t[k - 1] + ((level - a) / (b - a)) * (run.t[k] - run.t[k - 1])
    }
    return NaN
  }
  if (how === 'flips') {
    let n = 0
    for (let k = run.from + 1; k <= last; k++) if (run.signal(m, k - 1) < level !== run.signal(m, k) < level) n++
    return n
  }
  let min = Infinity
  let max = -Infinity
  let sum = 0
  for (let k = run.from; k <= last; k++) {
    const s = run.signal(m, k)
    min = Math.min(min, s)
    max = Math.max(max, s)
    sum += s
  }
  return how === 'min' ? min : how === 'max' ? max : how === 'pp' ? max - min : sum / (last - run.from + 1)
}

const BOT_UNIT = { dist: 'm', dev: 'm', speed: 'm/s', resets: 'veces' }
export const unitOf = ({ stat, measure: m }: Check) =>
  stat === 'cross' ? 's' : stat === 'flips' ? 'veces' : 'v' in m ? 'V' : 'i' in m ? 'A' : 'bot' in m ? BOT_UNIT[m.bot] : 'W'

export interface CheckResult {
  check: Check
  scenario: string
  value: number
  ok: boolean
}

export interface Report {
  runs: Run[]
  results: CheckResult[]
  /** Todos los objetivos cumplidos, sin averías y con solución estable. */
  passed: boolean
}

export function evaluate(circuit: Circuit, bench: Bench): Report {
  const runs = bench.scenarios.map((s) => runScenario(circuit, s, bench.timing, bench.ride))
  const results = bench.checks.flatMap((check) =>
    runs
      .filter((r) => !check.in || check.in.includes(r.scenario.name))
      .map((r) => {
        const value = stat(r, check.measure, check.stat, check.level)
        const ok = Number.isFinite(value) && value >= (check.min ?? -Infinity) && value <= (check.max ?? Infinity)
        return { check, scenario: r.scenario.name, value, ok }
      }),
  )
  const passed = results.every((r) => r.ok) && runs.every((r) => r.ok && Object.keys(r.faults).length === 0)
  return { runs, results, passed }
}
