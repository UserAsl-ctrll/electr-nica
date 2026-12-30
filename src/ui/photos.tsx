/** Fotos generadas en `render/`: aparatos, macros de cada práctica y componentes sueltos. */
import spots from '../assets/puntos.json'
import bandBoxes from '../assets/componentes/bandas.json'
import { capCode, colorBands } from '../circuit/format'
import type { Part } from '../circuit/types'
import type { DeviceId } from '../practices/types'

const byName = (files: Record<string, string>) =>
  Object.fromEntries(Object.entries(files).map(([path, url]) => [path.split('/').pop()!.replace('.webp', ''), url]))

const DEVICE = byName(import.meta.glob<string>('../assets/aparatos/*.webp', { eager: true, import: 'default', query: '?url' }))
const MACRO = byName(import.meta.glob<string>('../assets/piezas/*.webp', { eager: true, import: 'default', query: '?url' }))
const PART = byName(import.meta.glob<string>('../assets/componentes/*.webp', { eager: true, import: 'default', query: '?url' }))

/** Dónde cae cada práctica en la foto de su aparato: fracciones de ancho y alto. */
export const SPOTS = spots as unknown as Record<DeviceId, Record<string, [number, number]>>
export const devicePhoto = (id: DeviceId) => DEVICE[id]
export const macroPhoto = (practice: string) => MACRO[practice]

const PAINT: Record<string, string> = {
  negro: '#1c1a1f', marrón: '#7a4524', rojo: '#d1302a', naranja: '#f08020', amarillo: '#f5cc2e', verde: '#2f9450',
  azul: '#2f62c0', violeta: '#7d4fb0', gris: '#8b8d94', blanco: '#ffffff', oro: '#c79a3a', plata: '#c3c6cc',
}
/** El LED se fotografió en rojo; los demás colores salen girando el tono. */
const LED_TINT: Record<string, string> = { verde: 'hue-rotate(118deg)' }

function photoName(p: Part): string {
  if (p.kind === 'RAIL' && p.label === 'Pila') return 'PILA'
  if (p.kind === 'R') return p.value! < 1 ? 'SHUNT' : 'R'
  if (p.p?.film) return 'FILM'
  if (p.model === 'TVS5') return 'D'
  if (p.model === 'LDL1117') return 'AMS1117'
  if (p.kind === 'C') return capCode(p.value!) ? 'C' : 'CE'
  return PART[p.model ?? ''] ? p.model! : p.kind
}

export const hasPhoto = (p: Part) => !!PART[photoName(p)]

/** Foto con sus bandas de color, si es una resistencia. */
export function PiecePhoto({ name, ohms = 220, alt = '', filter }: { name: string; ohms?: number; alt?: string; filter?: string }) {
  const bands = name === 'R' ? colorBands(ohms) : []
  return (
    <span className="part-photo">
      <img src={PART[name]} width={480} height={320} alt={alt} style={filter ? { filter } : undefined} />
      {bands.map((b, i) => {
        const [x, y, w, h] = bandBoxes[i]
        return <i key={i} style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%`, background: PAINT[b] }} />
      })}
    </span>
  )
}

export function PartPhoto({ part, alt }: { part: Part; alt?: string }) {
  const name = photoName(part)
  if (!PART[name]) return null
  return <PiecePhoto name={name} ohms={part.value} alt={alt} filter={part.kind === 'LED' ? LED_TINT[part.model ?? ''] : undefined} />
}
