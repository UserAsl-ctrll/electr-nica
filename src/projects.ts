/** Mesa libre: encargos con meta pero sin camino, y una mesa vacía. Aquí las piezas de partida también se cambian. */
import type { Check, Circuit, Kind, Part } from './circuit/types'
import type { Practice, Task } from './practices/types'
import { D, DOWN, GND, make, NMOS, NPN, R, ZENER } from './practices/kit'
import type { Project } from './progress/store'

const rail = make('RAIL')
const led = make('LED')
const pin = make('PIN')
const load = make('LOAD')
const sw = make('SW')
const pd = make('PD')
const oa = make('OA')
const motor = make('MOTOR')

export interface Brief {
  id: string
  title: string
  /** Una línea para la lista. */
  about: string
  brief: string
  start: Circuit
  bench: Task['bench']
  probe: string
  /** Una manera de hacerlo; no la única. */
  solution: Practice['solution']
  real: string
  /** Lecciones que conviene tener. */
  lessons: string[]
}

const need = { fixed: true }
const night: Check[] = [
  { label: 'De noche, luce', measure: { i: 'LED1' }, min: 0.005, max: 0.02, in: ['Noche'] },
  { label: 'De día, apagado', measure: { i: 'LED1' }, max: 0.0002, in: ['Día'] },
]

export const BRIEFS: Brief[] = [
  {
    id: 'libre', title: 'Mesa vacía', about: 'Todas las piezas y ninguna orden.',
    brief: 'Haz lo que quieras. Empieza por la pila y la masa, enciende a menudo y mide. Si quieres saber cuándo has terminado, ponte un objetivo con números.',
    start: { parts: [rail('V1', 6, 6, { value: 5, label: 'Pila' }), GND('G1', 6, 14)], wires: [] },
    bench: { scenarios: [{ name: 'Normal' }], checks: [] },
    probe: 'V1.o', solution: {}, real: 'Móntalo por trozos y mide cada uno antes de seguir.', lessons: ['disenar', 'esquema'],
  },
  {
    id: 'linterna', title: 'Linterna', about: 'Una pila, un LED y una cuenta.',
    brief: 'Que luzca con la pila nueva y también cuando esté gastada, sin quemarse nunca.',
    start: { parts: [rail('V1', 6, 6, { value: 3, label: 'Pila', ...need }), led('LED1', 20, 10, { ...DOWN, model: 'rojo', ...need }), GND('G1', 20, 15, need)], wires: [['LED1.k', 'G1.g']] },
    bench: {
      scenarios: [{ name: 'Pila nueva', set: { V1: { value: 3.2 } } }, { name: 'Pila gastada', set: { V1: { value: 2.4 } } }],
      checks: [{ label: 'Corriente del LED', measure: { i: 'LED1' }, min: 0.002, max: 0.02 }],
    },
    probe: 'LED1.a',
    solution: { add: [R('R1', 13, 6, { value: 120 })], wires: [['V1.o', 'R1.a'], ['R1.b', 'LED1.a']] },
    real: 'Con dos pilas AA y un interruptor en serie ya la tienes. Un LED blanco no sirve aquí: necesita unos 3 V para él solo.', lessons: ['led', 'ohm', 'despejar'],
  },
  {
    id: 'noche', title: 'Luz de noche', about: 'Se enciende sola cuando oscurece.',
    brief: 'El fotodiodo deja pasar 100 µA con luz de día y casi nada a oscuras. Haz que esa diferencia encienda el LED solo de noche.',
    start: {
      parts: [rail('V1', 6, 5, { value: 5, label: 'Pila', ...need }), pd('PD1', 12, 14, { ...DOWN, rot: 3, value: 100e-6, ...need }), led('LED1', 22, 7, { ...DOWN, model: 'rojo', ...need }), GND('G1', 12, 18, need)],
      wires: [['PD1.a', 'G1.g']],
    },
    bench: { scenarios: [{ name: 'Día', set: { PD1: { value: 100e-6 } } }, { name: 'Noche', set: { PD1: { value: 0.1e-6 } } }], checks: night },
    probe: 'PD1.k',
    solution: {
      add: [R('R1', 12, 8, { ...DOWN, value: 68e3 }), R('R2', 17, 4, { value: 330 }), NPN('Q1', 21, 12, { model: 'MMBT3904' }), GND('G2', 22, 16)],
      wires: [['V1.o', 'R1.a'], ['R1.b', 'PD1.k'], ['PD1.k', 'Q1.b'], ['V1.o', 'R2.a'], ['R2.b', 'LED1.a'], ['LED1.k', 'Q1.c'], ['Q1.e', 'G2.g']],
    },
    real: 'Tapa el fotodiodo con un tubito negro para que no vea su propio LED, o se encenderá y se apagará sin parar.', lessons: ['transistor', 'divisor', 'led'],
  },
  {
    id: 'alarma', title: 'Alarma de puerta', about: 'Pita al abrir y casi no gasta cerrada.',
    brief: 'El interruptor está cerrado mientras la puerta está cerrada. Al abrirla, el zumbador tiene que sonar. Y en reposo, el gasto debe ser mínimo.',
    start: {
      parts: [rail('V1', 6, 5, { value: 5, label: 'Pila', ...need }), sw('S1', 12, 14, { ...DOWN, on: true, label: 'Puerta', ...need }), load('X1', 22, 7, { ...DOWN, value: 240, label: 'Zumbador', ...need }), GND('G1', 12, 18, need)],
      wires: [['S1.b', 'G1.g']],
    },
    bench: {
      scenarios: [{ name: 'Puerta cerrada', set: { S1: { on: true } } }, { name: 'Puerta abierta', set: { S1: { on: false } } }],
      checks: [
        { label: 'Suena al abrir', measure: { i: 'X1' }, min: 0.015, in: ['Puerta abierta'] },
        { label: 'Callada en reposo', measure: { i: 'X1' }, max: 0.0001, in: ['Puerta cerrada'] },
        { label: 'Gasto en reposo', measure: { i: 'V1' }, max: 0.0006, in: ['Puerta cerrada'] },
      ],
    },
    probe: 'S1.a',
    solution: {
      add: [R('R1', 12, 8, { ...DOWN, value: 10e3 }), NPN('Q1', 21, 12, { model: 'MMBT3904' }), GND('G2', 22, 16)],
      wires: [['V1.o', 'R1.a'], ['R1.b', 'S1.a'], ['S1.a', 'Q1.b'], ['V1.o', 'X1.a'], ['X1.b', 'Q1.c'], ['Q1.e', 'G2.g']],
    },
    real: 'En la puerta se usa un imán y un interruptor magnético, que cuestan menos de un euro. Con 0,5 mA de reposo, unas pilas AA duran unos seis meses.', lessons: ['transistor', 'averia', 'corriente'],
  },
  {
    id: 'ventilador', title: 'Ventilador regulable', about: 'Un chip de 3,3 V manda sobre un motor de 6 V.',
    brief: 'El chip da pulsos de 3,3 V y 1 kHz. El motor pide mucho más de lo que un chip puede dar y, al cortarlo, suelta un pico de voltaje. Contrólalo sin quemar nada.',
    start: {
      parts: [rail('V1', 20, 4, { value: 6, label: 'Pila', ...need }), motor('M1', 20, 8, { ...DOWN, value: 10, label: 'Ventilador', p: { l: 1e-3 }, ...need }), pin('P1', 9, 13, { label: 'Chip', wave: { type: 'pulse', lo: 0, hi: 3.3, freq: 1000, duty: 0.5 }, duty: 0.5, p: { rout: 25 }, ...need }), GND('G1', 20, 17, need)],
      wires: [['V1.o', 'M1.a']],
    },
    bench: {
      timing: { stop: 10e-3, steps: 2500, from: 5e-3, init: 'zero' },
      scenarios: [{ name: 'Normal' }],
      checks: [
        { label: 'Corriente media del ventilador', measure: { i: 'M1' }, min: 0.2, max: 0.4 },
        { label: 'Pico en el corte', measure: { v: 'M1.b' }, stat: 'max', max: 7 },
      ],
    },
    probe: 'M1.b',
    solution: {
      add: [NMOS('Q1', 19, 13, { model: 'AO3400' }), D('D1', 26, 8, { rot: 3 })],
      wires: [['P1.o', 'Q1.g'], ['M1.b', 'Q1.d'], ['Q1.s', 'G1.g'], ['D1.k', 'V1.o'], ['D1.a', 'M1.b']],
    },
    real: 'Pon también 10 kΩ de la puerta a masa: así el ventilador no arranca solo mientras el chip despierta.', lessons: ['mosfet', 'bobina', 'motor'],
  },
  {
    id: 'aviso', title: 'Aviso de batería baja', about: 'Una luz antes de quedarte tirado.',
    brief: 'Una batería de 9 V está sana a 9 V y agotada a 6,5 V. El LED tiene que encenderse solo cuando esté agotada. Pista: necesitas algo que no cambie con lo que comparar.',
    start: {
      parts: [rail('V1', 6, 4, { value: 9, label: 'Batería', ...need }), oa('U1', 19, 10, { p: { vdd: 5 }, ...need }), led('LED1', 28, 12, { ...DOWN, model: 'rojo', ...need }), GND('G1', 28, 16, need)],
      wires: [['LED1.k', 'G1.g']],
    },
    bench: {
      scenarios: [{ name: 'Batería sana', set: { V1: { value: 9 } } }, { name: 'Batería agotada', set: { V1: { value: 6.5 } } }],
      checks: [
        { label: 'Avisa cuando toca', measure: { i: 'LED1' }, min: 0.004, max: 0.02, in: ['Batería agotada'] },
        { label: 'Apagado si está sana', measure: { i: 'LED1' }, max: 0.0001, in: ['Batería sana'] },
      ],
    },
    probe: 'U1.o',
    solution: {
      add: [
        R('R1', 6, 8, { ...DOWN, value: 13e3 }), R('R2', 6, 13, { ...DOWN, value: 10e3 }), GND('G2', 6, 16),
        R('R3', 12, 7, { ...DOWN, value: 1000 }), ZENER('D1', 12, 14, { rot: 3, model: '3V3' }), GND('G3', 12, 17), R('R4', 25, 10, { value: 330 }),
      ],
      wires: [['V1.o', 'R1.a'], ['R1.b', 'R2.a'], ['R2.b', 'G2.g'], ['R1.b', 'U1.n'], ['V1.o', 'R3.a'], ['R3.b', 'D1.k'], ['D1.a', 'G3.g'], ['D1.k', 'U1.p'], ['U1.o', 'R4.a'], ['R4.b', 'LED1.a']],
    },
    real: 'El operacional del simulador se alimenta a 5 V. Con una batería de 9 V de verdad, usa uno que los aguante, como el LM358, y calcula otra vez la resistencia del LED.', lessons: ['divisor', 'operacional', 'diodo'],
  },
]

/** Todas las piezas que tiene sentido usar sueltas, y con qué datos salen del cajón. */
const TRAY: Kind[] = ['RAIL', 'GND', 'R', 'C', 'L', 'D', 'ZENER', 'LED', 'NPN', 'PNP', 'NMOS', 'PMOS', 'OA', 'LDO', 'SW', 'POT', 'PD', 'MOTOR', 'LOAD', 'PIN']
const STOCK: Task['stock'] = {
  RAIL: { label: 'Pila', value: 5 },
  PIN: { label: 'Generador', wave: { type: 'pulse', lo: 0, hi: 5, freq: 1000, duty: 0.5 }, duty: 0.5, p: { rout: 50 } },
  OA: { p: { vdd: 5 } },
  POT: { value: 10e3, p: { pos: 0.5 } },
  MOTOR: { value: 10, p: { l: 1e-3 } },
  SW: { on: false },
}

export const SPANS: [number, string][] = [[0, 'Nada cambia'], [100e-6, '100 µs'], [1e-3, '1 ms'], [10e-3, '10 ms'], [100e-3, '100 ms'], [1, '1 s'], [5, '5 s']]

export const briefOf = (p: Project) => BRIEFS.find((b) => b.id === p.from) ?? BRIEFS[0]

export function taskOf(id: string, p: Project): Task {
  const b = briefOf(p)
  const timing = p.span ? (b.bench.timing?.stop === p.span ? b.bench.timing : { stop: p.span, steps: 2500, from: p.span / 2, init: 'zero' as const }) : undefined
  return { id, start: b.start, tray: TRAY, stock: STOCK, probe: b.probe, bench: { ...b.bench, timing, checks: [...b.bench.checks, ...p.goals] } }
}
export const newProject = (b: Brief, name = b.title): Project => ({ name, from: b.id, span: b.bench.timing?.stop ?? 0, goals: [] })
export const partName = (p: Part) => p.label ?? p.id
