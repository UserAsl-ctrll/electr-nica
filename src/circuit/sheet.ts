/** Hoja de montaje: la lista de compra, las conexiones y las medidas que deben salir en la mesa. */
import { BRIDGES, CATALOG, isBox, LDOS, LEDS, MOSFETS, MOTORS, PMOSFETS, SCHOTTKYS, ZENERS } from './catalog'
import { capCode, colorBands, fmt } from './format'
import { compile, unitOf, type Report } from './run'
import type { Circuit, Kind, Part } from './types'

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
  HB: { a: 'entrada 1', b: 'entrada 2', v: 'alimentación', g: 'masa', p: 'salida 1', q: 'salida 2' },
  FT: { c: 'colector', e: 'emisor' },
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
  if (p.p?.hidden || (p.kind === 'PD' && p.sealed)) return ''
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

/** Con el circuito en marcha se sabe si un condensador grande puede ser electrolítico y dónde va su negativo. */
function bigCap(p: Part, runs: Report['runs']): Pick<BomLine, 'part' | 'note'> {
  const max = Math.max(...runs.map((r) => r.usage[p.id].vMax))
  const min = Math.min(...runs.map((r) => r.usage[p.id].vMin))
  if (min < -0.5 && max > 0.5)
    return { part: { ...p, p: { ...p.p, film: 1 } }, note: 'De película o bipolar: aquí la tensión cambia de sentido y un electrolítico normal se estropearía' }
  return { part: p, note: `Electrolítico, 25 V o más. La raya, el negativo, en la pata ${max > -min ? 2 : 1}` }
}

function note(p: Part): string {
  if (p.sealed && LOOSE[p.kind] && !MOTORS[p.model ?? '']) return 'Ya está en el aparato'
  switch (p.kind) {
    case 'R': {
      const w = (p.p?.pmax ?? 0.25) >= 1 ? `${p.p!.pmax} W` : '1/4 W, 5 %'
      return p.value! >= 1 ? `${w}. Bandas: ${colorBands(p.value!).join(', ')}` : `${w}, tipo shunt`
    }
    case 'C': return `Cerámico, 25 V o más. Marcado ${capCode(p.value!)}`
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
    case 'LDO': return LDOS[p.model ?? 'ME6211'].note
    case 'HB': return BRIDGES[p.model ?? 'DRV8833'].note
    case 'FT': return 'Fototransistor infrarrojo con su LED, como el CNY70'
    case 'MOTOR': return MOTORS[p.model ?? '']?.note ?? LOOSE.MOTOR!
    default: return LOOSE[p.kind] ?? ''
  }
}

/** Piezas que en una práctica ya trae el aparato y en un proyecto hay que comprar. */
const LOOSE: Partial<Record<Kind, string>> = {
  RAIL: 'Pilas o fuente de ese voltaje',
  SW: 'Pulsador o interruptor de cualquier tamaño',
  PD: 'De silicio, como el BPW34. El valor es lo que da con esa luz',
  MOTOR: 'De escobillas y de ese voltaje, como los de juguete',
  LOAD: 'El aparato que quieras alimentar, con esa resistencia',
}

export function sheet(circuit: Circuit, report: Report) {
  const bom = new Map<string, BomLine>()
  for (const p of circuit.parts) {
    if (p.kind === 'GND' || (p.kind === 'RAIL' && p.sealed) || isBox(p.kind)) continue
    const about = p.kind === 'C' && !capCode(p.value!) ? bigCap(p, report.runs) : { part: p, note: note(p) }
    const line: BomLine = { ...about, refs: [p.id], name: p.kind === 'MOTOR' && p.label ? `Motor (${p.label.toLowerCase()})` : p.label ?? CATALOG[p.kind].name, value: partValue(p) }
    const key = `${line.name}|${line.value}|${line.note}`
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
    .map(([n, pins], i, all) => ({ name: n === 0 ? 'Masa' : `Nudo ${all[0][0] === 0 ? i : i + 1}`, pins }))

  const measures = report.results.map((r) => {
    const unit = unitOf(r.check)
    return { label: r.check.label, scenario: r.scenario, value: unit === 'V' && Math.abs(r.value) < 1e-3 ? 'Menos de 1 mV' : fmt(r.value, unit) }
  })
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
