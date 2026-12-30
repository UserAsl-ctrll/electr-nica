/** Atajos para escribir prácticas sin repetir. */
import type { Kind, Part } from '../circuit/types'

export const make = (kind: Kind) => (id: string, x: number, y: number, more: Partial<Part> = {}): Part => ({ id, kind, x, y, ...more })
const sealed = (kind: Kind) => (id: string, x: number, y: number, more: Partial<Part> = {}): Part => ({
  id, kind, x, y, fixed: true, sealed: true, ...more,
})

export const DOWN = { rot: 1 } // primer terminal arriba, segundo abajo

export const R = make('R')
export const C = make('C')
export const L = make('L')
export const D = make('D')
export const ZENER = make('ZENER')
export const NPN = make('NPN')
export const NMOS = make('NMOS')
export const PMOS = make('PMOS')
export const LDO = make('LDO')
export const GND = make('GND')

export const led = sealed('LED')
export const photodiode = sealed('PD')
export const npn = sealed('NPN')
export const pnp = sealed('PNP')
export const pot = sealed('POT')
export const opamp = sealed('OA')
export const button = sealed('SW')
export const motor = sealed('MOTOR')
/** Motorreductor que gira y empuja al robot. */
export const wheel = (id: string, x: number, y: number, more: Partial<Part> = {}) => motor(id, x, y, { ...DOWN, model: 'N20', ...more })
export const bridge = sealed('HB')
export const eye = sealed('FT')
export const load = sealed('LOAD')
export const rail = sealed('RAIL')
export const pin = sealed('PIN')
export const input = (id: string, x: number, y: number, more: Partial<Part> = {}) => sealed('IN')(id, x, y, { rot: 2, ...more })
export const chip = sealed('CHIP')
export const mic = sealed('MIC')
export const returnCurrent = sealed('ISRC')
export const trace = sealed('LINE')
export const ground = sealed('GND')
