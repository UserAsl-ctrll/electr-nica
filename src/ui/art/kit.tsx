/** Piezas de dibujo compartidas por los cuatro aparatos: tinta gruesa, color plano y canto visible. */
import type { ReactNode } from 'react'

export const INK = '#221c2b'
export const BONE = '#efe7da'
export const STEEL = '#b9bcc4'
export const SLATE = '#4a4557'
export const GOLD = '#f0bf3f'
export const TEAL = '#4f9aa0'
export const CORAL = '#ee5b39'

interface Box { x: number; y: number; w: number; h: number; fill: string; r?: number }

/** Bloque visto desde arriba con su canto hacia abajo. */
export function Slab({ x, y, w, h, fill, side = INK, depth = 10, r = 6, children }: Box & { side?: string; depth?: number; children?: ReactNode }) {
  return (
    <g>
      <rect x={x} y={y + depth} width={w} height={h} rx={r} fill={side} stroke={INK} strokeWidth={4} />
      <rect x={x} y={y} width={w} height={h} rx={r} fill={fill} stroke={INK} strokeWidth={4} />
      {children}
    </g>
  )
}

/** Integrado con patas a los lados. */
export function Chip({ x, y, w, h, pins = 4, fill = SLATE, label }: Omit<Box, 'fill'> & { pins?: number; fill?: string; label?: string }) {
  const step = h / pins
  return (
    <g>
      {Array.from({ length: pins }, (_, i) => (
        <rect key={i} x={x - 9} y={y + step * (i + 0.5) - 3.5} width={w + 18} height={7} fill={BONE} stroke={INK} strokeWidth={2.5} />
      ))}
      <rect x={x} y={y + 5} width={w} height={h} rx={4} fill={INK} />
      <rect x={x} y={y} width={w} height={h} rx={4} fill={fill} stroke={INK} strokeWidth={3.5} />
      <path d={`M${x + 7} ${y + 8}h${w * 0.4}`} stroke="#fff" strokeOpacity={0.35} strokeWidth={3} />
      <circle cx={x + 11} cy={y + h - 11} r={3.5} fill={INK} />
      {label && <Print x={x + w / 2} y={y + h / 2 + 5} fill={BONE} size={14}>{label}</Print>}
    </g>
  )
}

/** Componente diminuto de superficie: extremos metálicos y cuerpo de color. */
export function Smd({ x, y, fill = INK, v = false }: { x: number; y: number; fill?: string; v?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})${v ? ' rotate(90)' : ''}`}>
      <rect x={-13} y={-6} width={26} height={12} fill={BONE} stroke={INK} strokeWidth={2.5} />
      <rect x={-7} y={-6} width={14} height={12} fill={fill} stroke={INK} strokeWidth={2.5} />
    </g>
  )
}

export function Can({ x, y, r, fill = TEAL }: { x: number; y: number; r: number; fill?: string }) {
  return (
    <g>
      <circle cx={x} cy={y + 7} r={r} fill={INK} stroke={INK} strokeWidth={4} />
      <circle cx={x} cy={y} r={r} fill={fill} stroke={INK} strokeWidth={3.5} />
      <path d={`M${x + r * 0.35} ${y - r * 0.94}A${r} ${r} 0 0 1 ${x + r * 0.35} ${y + r * 0.94}Z`} fill={INK} />
    </g>
  )
}

export function Hole({ x, y }: { x: number; y: number }) {
  return <circle cx={x} cy={y} r={9} fill={INK} stroke={GOLD} strokeWidth={5} />
}

export function Print({ x, y, size = 13, fill = BONE, children, anchor = 'middle', turn }: { x: number; y: number; size?: number; fill?: string; children: ReactNode; anchor?: 'start' | 'middle' | 'end'; turn?: number }) {
  return (
    <text x={x} y={y} fontSize={size} fill={fill} textAnchor={anchor} className="print" transform={turn ? `rotate(${turn} ${x} ${y})` : undefined}>
      {children}
    </text>
  )
}

export function Traces({ d, color }: { d: string; color: string }) {
  return <path d={d} fill="none" stroke={color} strokeWidth={3} strokeLinejoin="round" />
}

/** Cable con funda: contorno de tinta y color. */
export function Lead({ d, color, w = 7 }: { d: string; color: string; w?: number }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={INK} strokeWidth={w + 6} />
      <path d={d} stroke={color} strokeWidth={w} />
    </g>
  )
}
