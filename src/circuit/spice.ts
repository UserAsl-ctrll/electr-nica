/** Exporta la placa como lista de conexiones SPICE, lista para abrir en LTspice o ngspice. */
import { DRY, OA_ROUT, SWITCH_WIDTH } from '../engine/solve'
import type { Device, Wave } from '../engine/types'
import { applyScenario, compile } from './run'
import type { Circuit, Scenario, Timing } from './types'

function wave(w: Wave, timing?: Timing): string {
  if (w.type === 'dc') return `DC ${w.v}`
  if (w.type === 'sine') return `SIN(${w.dc} ${w.amp} ${w.freq})`
  const T = 1 / w.freq
  const edge = w.edge ?? Math.min(T / 500, timing ? timing.stop / timing.steps : T / 500)
  const phase = w.phase ?? 0
  // PULSE arranca en reposo: se elige el nivel inicial según por dónde va el ciclo en t = 0.
  if (phase < w.duty) return `PULSE(${w.hi} ${w.lo} ${(w.duty - phase) * T - edge} ${edge} ${edge} ${(1 - w.duty) * T - edge} ${T})`
  return `PULSE(${w.lo} ${w.hi} ${(1 - phase) * T - edge} ${edge} ${edge} ${w.duty * T - edge} ${T})`
}

function line(d: Device, j: string, timing?: Timing): string[] {
  const n = d.n.join(' ')
  switch (d.k) {
    case 'R': return [`R_${j} ${n} ${d.r}`]
    case 'C': return [`C_${j} ${n} ${d.c}`]
    case 'L': return [`L_${j} ${n} ${d.l}`]
    case 'V': return [`V_${j} ${n} ${wave(d.wave, timing)}`]
    case 'I': return [`I_${j} ${n} ${wave(d.wave, timing)}`]
    case 'SINK': return [
      `VS_${j} s_${j} 0 ${wave(d.wave, timing)}`,
      `B_${j} ${n} I=V(s_${j})*min(1,V(${d.n[0]},${d.n[1]})/0.5)`,
    ]
    case 'F': return [`B_${j} ${n} I=${d.i}*min(1,max(-1,V(${d.n[0]},${d.n[1]})/${DRY}))`]
    case 'S': {
      const [p, m, h, l] = d.n
      return [`B_${j} ${p} ${m} I=V(${p},${m})*(1e-9+${1 / d.ron}/(1+exp(-min(200,max(-200,(V(${h},${l})-${d.vt})/${SWITCH_WIDTH})))))`]
    }
    case 'D': return [`D_${j} ${n} DM_${j}`, `.model DM_${j} D(IS=${d.is} N=${d.nf})`]
    case 'M': return [
      `M_${j} ${n} ${d.n[2]} MM_${j} W=1 L=1`,
      `.model MM_${j} ${d.p ? 'PMOS' : 'NMOS'}(LEVEL=1 VTO=${d.p ? -d.vth : d.vth} KP=${d.kp} IS=1e-30)`,
      `DA_${j} ${d.n[d.p ? 2 : 0]} a_${j} DAV`, `VA_${j} a_${j} b_${j} ${d.bv - 0.05}`, `RA_${j} b_${j} ${d.n[d.p ? 0 : 2]} 0.1`,
      `.model DAV D(IS=1e-12 N=0.1)`,
    ]
    case 'Q': return [`Q_${j} ${n} QM_${j}`, `.model QM_${j} ${d.p ? 'PNP' : 'NPN'}(IS=${d.is} BF=${d.bf} BR=${d.br})`]
    case 'OA': {
      const h = d.vdd / 2
      return [`BO_${j} oi_${j} 0 V=${h}+${h}*tanh(${d.gain}*V(${d.n[0]},${d.n[1]})/${h})`, `RO_${j} oi_${j} ${d.n[2]} ${OA_ROUT}`]
    }
    case 'LDO': {
      const [i, o, g] = d.n
      return [`B_${j} ${i} ${o} I=max(0,min((${d.vref}-V(${o},${g}))/${d.rout},(V(${i},${o})-${d.vdrop ?? 0})/${d.rdrop}))`]
    }
  }
}

export function toSpice(circuit: Circuit, scenario: Scenario, timing?: Timing, title = 'Circuito'): string {
  const net = compile(applyScenario(circuit, scenario))
  const out = [`* ${title} (${scenario.name})`]
  let owner = ''
  net.devices.forEach((d, j) => {
    if (net.owners[j] !== owner) {
      owner = net.owners[j]
      const part = circuit.parts.find((p) => p.id === owner)
      out.push(`* ${owner}${part?.label ? `: ${part.label}` : ''}`)
    }
    const several = net.owners.filter((o) => o === net.owners[j]).length > 1
    out.push(...line(d, several ? `${net.owners[j]}_${j}` : net.owners[j], timing))
  })
  if (timing) out.push(`.tran ${timing.stop / timing.steps} ${timing.stop} 0 ${timing.stop / timing.steps}${timing.init === 'zero' ? ' UIC' : ''}`)
  else out.push('.op')
  return [...new Set(out)].join('\n') + '\n.end\n'
}
