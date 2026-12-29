/** Hoja de montaje: la lista de compra, las conexiones y las medidas que deben salir en la mesa. */
import { CATALOG, isBox, LEDS, MOSFETS, PMOSFETS, SCHOTTKYS, ZENERS } from './catalog'
import { capCode, colorBands, fmt } from './format'
import { compile, unitOf, type Report } from './run'
import type { Circuit, Part } from './types'

const PIN_NAMES: Partial<Record<Part['kind'], Record<string, string>>> = {
  D: { a: 'ánodo', k: 'cátodo (raya)' },
  LED: { a: 'ánodo (pata larga)', k: 'cátodo (pata corta)' },
  PD: { a: 'ánodo', k: 'cátodo' },
  NMOS: { g: 'puerta', d: 'drenador', s: 'surtidor' },
  PMOS: { g: 'puerta', d: 'drenador', s: 'surtidor' },
  NPN: { b: 'base', c: 'colector', e: 'emisor' },
  PNP: { b: 'base', c: 'colector', e: 'emisor' },
  POT: { a: 'extremo alto', w: 'cursor', b: 'extremo bajo' },
  ZENER: { a: 'ánodo', k: 'cátodo (raya)' },
  OA: { p: 'entrada +', n: 'entrada −', o: 'salida' },
  LDO: { i: 'entrada', o: 'salida', g: 'masa' },
}

/** Nombre legible de un terminal: "R1 pata 2", "Q1 drenador", "GPIO 2". */
export function pinTitle(p: Part, pin: string): string {
  if (p.kind === 'GND') return 'masa'
  if (Object.keys(CATALOG[p.kind].pins).length === 1) return partTitle(p)
  return `${partTitle(p)} ${PIN_NAMES[p.kind]?.[pin] ?? (pin === 'a' ? 'pata 1' : 'pata 2')}`
}

export const partTitle = (p: Part) => p.label ?? p.id

export function partValue(p: Part): string {
  const spec = CATALOG[p.kind]
  if (spec.unit && p.value !== undefined) return fmt(p.value, spec.unit)
  return p.model ?? ''
}

export interface BomLine {
  part: Part
  refs: string[]
  name: string
  value: string
  /** Cómo reconocerla o qué pedir en la tienda. */
  note: string
}

function note(p: Part): string {
  switch (p.kind) {
    case 'R': {
      const w = (p.p?.pmax ?? 0.25) >= 1 ? `${p.p!.pmax} W` : '1/4 W, 5 %'
      return p.value! >= 1 ? `${w}. Bandas: ${colorBands(p.value!).join(', ')}` : `${w}, tipo shunt`
    }
    case 'C': {
      const code = capCode(p.value!)
      return code ? `Cerámico, 25 V o más. Marcado ${code}` : 'Electrolítico, 25 V o más. La raya marca el negativo'
    }
    case 'L': return `Corriente de saturación de ${p.p?.isat ?? 4} A o más`
    case 'D': return SCHOTTKYS[p.model ?? 'SS34'].note
    case 'LED': return `Cae ${fmt(LEDS[p.model ?? 'rojo'].vf, 'V')} al encenderse`
    case 'NMOS': return MOSFETS[p.model ?? 'AO3400'].note
    case 'PMOS': return PMOSFETS[p.model ?? 'AO3401'].note
    case 'NPN': return '40 V, 200 mA. Equivale al 2N3904'
    case 'PNP': return '40 V, 200 mA. Equivale al 2N3906'
    case 'ZENER': return ZENERS[p.model ?? '5V1'].note
    case 'POT': return 'Logarítmico (letra A) si es para volumen'
    case 'OA': return `Rail a rail, alimentado a ${fmt(p.p?.vdd ?? 3.3, 'V')} (por ejemplo MCP6002)`
    case 'LDO': return '3,3 V fijos, 500 mA, baja caída'
    default: return 'Ya está en el aparato'
  }
}

export function sheet(circuit: Circuit, report: Report) {
  const bom = new Map<string, BomLine>()
  for (const p of circuit.parts) {
    if (p.kind === 'GND' || p.kind === 'RAIL' || isBox(p.kind)) continue
    const line: BomLine = { part: p, refs: [p.id], name: p.label ?? CATALOG[p.kind].name, value: partValue(p), note: note(p) }
    const key = `${line.name}|${line.value}`
    const same = bom.get(key)
    if (same) same.refs.push(p.id)
    else bom.set(key, line)
  }

  const { node } = compile(circuit)
  const nets = new Map<number, string[]>()
  for (const p of circuit.parts)
    for (const pin of Object.keys(CATALOG[p.kind].pins)) {
      if (p.kind === 'GND') continue
      const n = node[`${p.id}.${pin}`]
      nets.set(n, [...(nets.get(n) ?? []), pinTitle(p, pin)])
    }
  const connections = [...nets]
    .filter(([n, pins]) => pins.length > 1 || n === 0)
    .sort(([a], [b]) => a - b)
    .map(([n, pins], i) => ({ name: n === 0 ? 'Masa' : `Nudo ${i}`, pins }))

  const measures = report.results.map((r) => ({ label: r.check.label, scenario: r.scenario, value: fmt(r.value, unitOf(r.check)) }))
  return { bom: [...bom.values()], connections, measures }
}

export function sheetText(title: string, s: ReturnType<typeof sheet>, real: string): string {
  return [
    title, '',
    'PIEZAS', ...s.bom.map((b) => `- ${b.refs.join(', ')}: ${b.name} ${b.value}. ${b.note}`), '',
    'CONEXIONES', ...s.connections.map((c) => `- ${c.name}: ${c.pins.join(' + ')}`), '',
    'MEDIDAS QUE DEBEN SALIR', ...s.measures.map((m) => `- ${m.label} (${m.scenario}): ${m.value}`), '',
    'AL MONTARLO', real,
  ].join('\n')
}
