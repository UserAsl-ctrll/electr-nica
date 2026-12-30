/** Símbolos normalizados (IEC). Se dibujan centrados, sin girar, con 20 px por casilla. */
import type { Kind, Part } from '../circuit/types'

const lead2 = 'M-40 0H-20M20 0H40'

const SHAPES: Partial<Record<Kind, (part: Part) => React.ReactNode>> = {
  R: () => (<><path d={lead2} /><rect x={-20} y={-8} width={40} height={16} /></>),
  C: () => <path d="M-40 0H-5M5 0H40M-5 -14V14M5 -14V14" />,
  L: () => <path d="M-40 0H-20a5 6 0 0 1 10 0a5 6 0 0 1 10 0a5 6 0 0 1 10 0a5 6 0 0 1 10 0H40" />,
  D: () => (<><path d="M-40 0H-11M11 0H40M11 -12V12M11 -12H16V-7M11 12H6V7" /><path d="M-11 -12L11 0L-11 12Z" className="solid" /></>),
  LED: () => (<><path d="M-40 0H-11M11 0H40M11 -12V12M0 -15l7 -9m-5 1l5 -1l0 5M9 -13l7 -9m-5 1l5 -1l0 5" /><path d="M-11 -12L11 0L-11 12Z" className="solid" /></>),
  PD: () => (<><path d="M-40 0H-11M11 0H40M11 -12V12M7 -24l-7 9m5 -1l-5 1l0 -5M17 -22l-7 9m5 -1l-5 1l0 -5" /><path d="M-11 -12L11 0L-11 12Z" className="solid" /></>),
  NMOS: () => (<><path d="M-40 0H-8M-8 -14V14M0 -18V-8M0 -5V5M0 8V18M0 -13H20V-40M0 13H20V40M0 0H20V13" /><path d="M2 0l9 -5v10z" className="solid" /></>),
  PMOS: () => (<><path d="M-40 0H-8M-8 -14V14M0 -18V-8M0 -5V5M0 8V18M0 -13H20V-40M0 13H20V40M0 0H20V-13" /><path d="M15 0l-9 -5v10z" className="solid" /></>),
  LINE: () => (<><path d="M-60 0H-40M40 0H60M-34 -9H34a6 9 0 0 1 0 18H-34a6 9 0 0 1 0 -18M34 -9a6 9 0 0 0 0 18" /></>),
  NPN: () => (<><path d="M-40 0H-4M-4 -15V15M-4 -6L20 -20V-40M-4 6L20 20V40" /><path d="M18 19l-10 -1l5 -8z" className="solid" /></>),
  PNP: () => (<><path d="M-40 0H-4M-4 -15V15M-4 -6L20 -20V-40M-4 6L20 20V40" /><path d="M1 -9l9 -1l-4 -8z" className="solid" /></>),
  ZENER: () => (<><path d="M-40 0H-11M11 0H40M6 -16L11 -11V11L16 16" /><path d="M-11 -12L11 0L-11 12Z" className="solid" /></>),
  POT: () => (<><path d="M0 -40V-20M0 20V40M8 0H40" /><rect x={-8} y={-20} width={16} height={40} /><path d="M8 0l9 -5v10z" className="solid" /></>),
  OA: () => (<><path d="M-60 -20H-38M-60 20H-38M38 0H60M-38 -40V40L38 0Z" /><path d="M-32 -20h10M-32 20h10M-27 15v10" /></>),
  LDO: () => (<><path d="M-60 0H-40M40 0H60M0 20V40" /><rect x={-40} y={-20} width={80} height={40} /></>),
  SW: (p) => (<><path d={p.on ? 'M-40 0H-16M16 0H40M-16 -4H16M0 -4V-16M-7 -16H7' : 'M-40 0H-16M16 0H40M-16 -11H16M0 -11V-22M-7 -22H7'} /><circle cx={-16} cy={0} r={3} /><circle cx={16} cy={0} r={3} /></>),
  MOTOR: () => (<><path d={lead2} /><circle r={20} /></>),
  HB: () => (<><path d="M-60 -20H-40M-60 20H-40M40 -20H60M40 20H60M0 -60V-40M0 40V60" /><rect x={-40} y={-40} width={80} height={80} /></>),
  FT: () => (<><path d="M0 -40V-20L-10 -8M-10 8L0 20V40M-10 -16V16M-34 -14l11 7m-6 1l6 -1l-3 -5M-34 0l11 7m-6 1l6 -1l-3 -5" /><path d="M0 20l-9 -2l5 -7z" className="solid" /></>),
  LOAD: () => (<><path d={lead2} /><rect x={-20} y={-14} width={40} height={28} className="solid" /></>),
  GND: () => <path d="M0 0V20M-16 20H16M-10 27H10M-4 34H4" />,
}

export const Symbol = ({ part }: { part: Part }) => SHAPES[part.kind]?.(part) ?? null

/** Letra que va dentro del símbolo; se pinta sin girar. */
export const innerText = (p: Part) => (p.kind === 'MOTOR' ? 'M' : p.kind === 'LDO' ? '3,3 V' : null)
