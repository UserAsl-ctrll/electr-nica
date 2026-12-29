import { fmt } from '../circuit/format'
import { C, DOWN, R, button, chip, ground, input, mic, motor, npn, opamp, photodiode, pin, rail } from './kit'
import type { Practice } from './types'

export const gafas: Practice[] = [
  {
    id: 'sensor-luz',
    title: 'Un brillo que se ajusta solo',
    piece: 'Sensor de luz',
    skill: 'Convertir la corriente de un sensor en tensión',
    spot: [400, 262],
    brief:
      'El fotodiodo deja pasar 2 µA en una habitación y 50 µA a pleno sol. El conversor mide tensión, no corriente, y se satura por encima de 1,5 V. Haz que distinga bien los dos extremos.',
    start: {
      parts: [
        rail('V1', 13, 4, { label: '1,8 V', value: 1.8, p: { imax: 0.5 } }),
        photodiode('PD1', 13, 7, { rot: 3, value: 2e-6, label: 'Fotodiodo' }),
        input('P1', 23, 10, { label: 'ADC', p: { vmax: 2 } }),
        ground('G1', 13, 17),
      ],
      wires: [['V1.o', 'PD1.k'], ['PD1.a', 'P1.o']],
    },
    tray: ['R'],
    bench: {
      scenarios: [{ name: 'Interior' }, { name: 'Pleno sol', set: { PD1: { value: 50e-6 } } }],
      checks: [
        { label: 'Interior, por encima del ruido', measure: { v: 'P1.o' }, min: 0.04, in: ['Interior'] },
        { label: 'Pleno sol, sin saturar', measure: { v: 'P1.o' }, min: 0.8, max: 1.5, in: ['Pleno sol'] },
      ],
    },
    probe: 'P1.o',
    idea: [
      'Un fotodiodo en inversa se comporta como una fuente de corriente: cuanta más luz, más corriente, y casi da igual la tensión que tenga. Al pasar por una resistencia, esa corriente se convierte en una tensión proporcional a la luz.',
      'Una resistencia grande da más señal con poca luz, pero satura antes con mucha. La eliges con el caso más extremo y compruebas que el otro sigue siendo medible.',
    ],
    formulas: [{ f: 'V = I_luz · R', d: 'Vale mientras no te acerques a la alimentación.' }],
    hints: [
      'Hace falta una resistencia desde la salida del fotodiodo hasta masa.',
      'Con 50 µA no puedes pasar de 1,5 V: R máxima = 30 kΩ.',
      'Con 2 µA quieres al menos 40 mV: R mínima = 20 kΩ. Usa 24 o 27 kΩ.',
    ],
    real: 'La luz artificial parpadea a 100 Hz. Un condensador en paralelo con la resistencia promedia el parpadeo: con 27 kΩ, 1 µF basta.',
    solution: { add: [R('R1', 13, 13, { ...DOWN, value: 27e3 })], wires: [['PD1.a', 'R1.a'], ['R1.b', 'G1.g']] },
    exam: (pick) => {
      const i = pick([5, 20, 40, 80])
      const v = pick([1, 1.5, 2.5])
      return {
        text: `Un sensor da como máximo ${i} µA y tu conversor llega a ${fmt(v, 'V')}. ¿Qué resistencia aprovecha todo el rango?`,
        answer: v / (i * 1e-6), unit: 'Ω', why: `${fmt(v, 'V')} / ${i} µA = ${fmt(v / (i * 1e-6), 'Ω')}`,
      }
    },
  },
  {
    id: 'haptico',
    title: 'Una vibración desde 1,8 V',
    piece: 'Motor de vibración',
    skill: 'Saturar un transistor bipolar',
    spot: [668, 330],
    brief:
      'El chip de las gafas trabaja a 1,8 V y sus pines dan 4 mA como mucho. El vibrador pide 80 mA. El transistor ya está en la placa: conéctalo y calcula su base para que conduzca del todo incluso con un transistor malo del lote.',
    start: {
      parts: [
        rail('V1', 19, 4, { label: 'Batería', value: 3.7, p: { imax: 1 } }),
        motor('M1', 19, 7, { ...DOWN, value: 40, label: 'Vibrador', p: { l: 500e-6 } }),
        { id: 'D1', kind: 'D', x: 25, y: 7, rot: 3, model: 'SS34', fixed: true, sealed: true },
        npn('Q1', 18, 13, { model: 'MMBT3904' }),
        pin('P1', 9, 13, { label: 'GPIO 1,8 V', value: 1.8, p: { rout: 40, imax: 0.004 } }),
        ground('G1', 19, 17),
      ],
      wires: [['V1.o', 'M1.a'], ['D1.a', 'M1.b'], ['D1.k', 'V1.o']],
    },
    tray: ['R'],
    bench: {
      scenarios: [{ name: 'Transistor típico' }, { name: 'Transistor flojo (hFE 40)', set: { Q1: { p: { bf: 40 } } } }],
      checks: [
        { label: 'Corriente del vibrador', measure: { i: 'M1' }, min: 0.08 },
        { label: 'Tensión perdida en el transistor', measure: { v: 'Q1.c' }, max: 0.3 },
      ],
    },
    probe: 'Q1.c',
    idea: [
      'En un transistor bipolar, una corriente pequeña de base permite una corriente mayor de colector. La proporción es la ganancia hFE, y varía muchísimo de una unidad a otra.',
      'Si necesitas un interruptor, no diseñes con la ganancia típica: dale base de sobra para que quede saturado con la peor. La base se comporta como un diodo y se queda en 0,7 V.',
    ],
    formulas: [
      { f: 'I_B > I_C / h_FE(mín)', d: 'Condición de saturación, con la peor ganancia.' },
      { f: 'R_B = (V_pin − 0,7) / I_B', d: 'Resistencia de base. Resta los 40 Ω del pin.' },
    ],
    hints: [
      'Colector al vibrador, emisor a masa, y una resistencia entre el pin y la base.',
      'Con hFE 40 hacen falta 90 mA / 40 = 2,3 mA. El pin no puede dar más de 4 mA.',
      '(1,8 − 0,75) / 3 mA = 350 Ω, menos 40 Ω del pin: 300 o 330 Ω.',
    ],
    real: 'Un MOSFET corriente no abriría con 1,8 V en la puerta, por eso aquí se usa un bipolar. La ganancia cae con corrientes altas y con frío: diseñar con 40 en vez de 100 no es exagerado.',
    solution: { add: [R('R1', 13, 13, { value: 300 })], wires: [['P1.o', 'R1.a'], ['R1.b', 'Q1.b'], ['Q1.c', 'M1.b'], ['Q1.e', 'G1.g']] },
    exam: (pick) => {
      const ic = pick([50, 100, 150])
      const h = pick([30, 50])
      const v = pick([3.3, 5])
      const rb = (v - 0.7) / (ic / 1000 / h)
      return {
        text: `Quieres conmutar ${ic} mA con un NPN de ganancia mínima ${h} desde un pin de ${fmt(v, 'V')}. ¿Cuál es la resistencia de base máxima? Usa 0,7 V para la base.`,
        answer: rb, unit: 'Ω', tol: 0.06, why: `(${fmt(v, 'V')} − 0,7 V) / (${ic} mA / ${h}) = ${fmt(rb, 'Ω')}`,
      }
    },
  },
  {
    id: 'consumo',
    title: 'La batería se vacía guardada en el cajón',
    piece: 'Batería de la patilla',
    skill: 'Encontrar un consumo en reposo midiendo',
    spot: [700, 250],
    brief:
      'Plegadas y dormidas, las gafas deberían durar más de dos meses. Duran un día. Todo funciona, así que no hay ninguna pieza rota: enciende, mide la corriente de cada rama y corrige las que sobran.',
    start: {
      parts: [
        rail('V1', 10, 4, { label: 'Batería 160 mAh', value: 3.7, p: { imax: 1 } }),
        chip('P1', 23, 4, { rot: 2, label: 'Chip dormido', value: 15e-6, p: { vmax: 4.3 } }),
        { id: 'R1', kind: 'R', x: 10, y: 8, rot: 1, value: 1000, fixed: true },
        button('S1', 10, 14, { ...DOWN, label: 'Patilla' }),
        input('P2', 23, 10, { label: 'Patilla', p: { vmax: 4.3, bias: 1.8 } }),
        { id: 'R2', kind: 'R', x: 17, y: 8, rot: 1, value: 1000, fixed: true },
        { id: 'R3', kind: 'R', x: 17, y: 14, rot: 1, value: 2000, fixed: true },
        input('P3', 23, 14, { label: 'ADC batería' }),
        ground('G1', 10, 17),
        ground('G2', 17, 17),
      ],
      wires: [
        ['V1.o', 'R1.a'], ['V1.o', 'P1.o'], ['R1.b', 'S1.a'], ['S1.b', 'G1.g'], ['S1.a', 'P2.o'],
        ['V1.o', 'R2.a'], ['R2.b', 'R3.a'], ['R3.b', 'G2.g'], ['R3.a', 'P3.o'],
      ],
    },
    tray: [],
    bench: {
      scenarios: [{ name: 'Plegadas', set: { S1: { on: true } } }, { name: 'Abiertas', set: { S1: { on: false } } }],
      checks: [
        { label: 'Consumo de la batería', measure: { i: 'V1' }, max: 100e-6, in: ['Plegadas'] },
        { label: 'Patilla plegada se lee como 0', measure: { v: 'P2.o' }, max: 0.4, in: ['Plegadas'] },
        { label: 'Patilla abierta se lee como 1', measure: { v: 'P2.o' }, min: 2.8, in: ['Abiertas'] },
        { label: 'Lectura de batería', measure: { v: 'P3.o' }, min: 2.3, max: 2.6 },
      ],
    },
    probe: 'P3.o',
    idea: [
      'La autonomía es la capacidad de la batería entre la corriente media. En un aparato que pasa el día dormido, manda la corriente en reposo, no la de uso.',
      'Para encontrar una fuga se mide rama a rama. Con el circuito encendido, toca cada pieza y apunta su corriente: la suma tiene que dar lo que entrega la batería. Es la ley de nudos de Kirchhoff.',
    ],
    formulas: [
      { f: 'Autonomía = Capacidad / I_media', d: '160 mAh / 5 mA = 32 horas.' },
      { f: 'I_batería = I_1 + I_2 + I_3', d: 'Lo que entra en un nudo sale de él.' },
    ],
    hints: [
      'Pasan unos 3,7 mA por R1 mientras las gafas están plegadas. ¿Hace falta tanto para leer un interruptor?',
      'El divisor R2 y R3 gasta 1,2 mA. Lo que importa es su proporción, no sus valores.',
      'Multiplica las tres por cien: R1 = 100 kΩ, R2 = 100 kΩ y R3 = 200 kΩ.',
    ],
    real: 'En la mesa, estas corrientes se miden con un multímetro en µA en serie con la batería. Si el multímetro provoca reinicios es por su caída de tensión: usa un medidor pensado para bajo consumo.',
    solution: { set: { R1: { value: 100e3 }, R2: { value: 100e3 }, R3: { value: 200e3 } } },
    exam: (pick) => {
      const cap = pick([160, 500, 1000, 2000])
      const i = pick([20, 50, 80, 200])
      const h = cap / (i / 1000)
      return {
        text: `Un aparato con batería de ${cap} mAh gasta ${i} µA dormido. ¿Cuántas horas aguanta?`,
        answer: h, unit: 'h', why: `${cap} mAh / ${String(i / 1000).replace('.', ',')} mA = ${Math.round(h).toLocaleString('es')} h, unos ${Math.round(h / 24)} días`,
      }
    },
  },
  {
    id: 'microfono',
    title: 'Dar voz a unas gafas mudas',
    piece: 'Micrófonos',
    skill: 'Diseñar un amplificador de audio con acoplo',
    spot: [150, 335],
    brief:
      'El micrófono entrega unos 20 mV montados sobre una tensión continua. El conversor quiere la voz centrada en 1,65 V y con un tamaño de entre 1 y 2,5 V de pico a pico. Faltan las piezas que acoplan y amplifican.',
    start: {
      parts: [
        rail('V1', 9, 4, { label: '3,3 V', value: 3.3, p: { imax: 0.5 } }),
        { id: 'R1', kind: 'R', x: 9, y: 7, rot: 1, value: 2200, fixed: true, sealed: true },
        mic('MK1', 8, 10, { label: 'Micrófono', wave: { type: 'sine', dc: 300e-6, amp: 5e-6, freq: 1000 } }),
        opamp('U1', 21, 11, { label: '3,3 V' }),
        { id: 'R2', kind: 'R', x: 15, y: 8, rot: 1, value: 100e3, fixed: true, sealed: true },
        { id: 'R3', kind: 'R', x: 15, y: 15, rot: 1, value: 100e3, fixed: true, sealed: true },
        ground('G1', 15, 18),
        input('P1', 25, 11, { label: 'ADC audio' }),
      ],
      wires: [['V1.o', 'R1.a'], ['R1.b', 'MK1.o'], ['V1.o', 'R2.a'], ['R2.b', 'R3.a'], ['R3.b', 'G1.g'], ['R3.a', 'U1.p'], ['U1.o', 'P1.o']],
    },
    tray: ['R', 'C'],
    bench: {
      scenarios: [{ name: 'Voz a 1 kHz' }],
      checks: [
        { label: 'Centro de la señal', measure: { v: 'P1.o' }, min: 1.5, max: 1.8 },
        { label: 'Amplitud de pico a pico', measure: { v: 'P1.o' }, stat: 'pp', min: 1, max: 2.5 },
      ],
      timing: { stop: 20e-3, steps: 8000, from: 17e-3, init: 'op' },
    },
    probe: 'P1.o',
    idea: [
      'La voz es una oscilación pequeña encima de una tensión fija que no interesa. Un condensador en serie bloquea lo fijo y deja pasar lo que se mueve: se llama acoplo.',
      'El operacional no puede dar tensiones negativas, así que se le pone el reposo en el centro de la alimentación, 1,65 V, con el divisor que ya está montado. La voz sube y baja alrededor de ese punto.',
      'Ninguna fuente es perfecta: el micrófono entrega su señal a través de R1. Esa resistencia se suma a la tuya de entrada y reduce la ganancia real.',
    ],
    formulas: [
      { f: 'Ganancia = −R_f / (R_in + R_1)', d: 'Amplificador inversor. R_1 = 2,2 kΩ es la del micrófono.' },
      { f: 'f_c = 1 / (2π · (R_in + R_1) · C)', d: 'Por debajo de esta frecuencia, el condensador corta. La voz empieza en 100 Hz.' },
    ],
    hints: [
      'Desde el micrófono: un condensador, luego una resistencia y luego la entrada − del operacional.',
      'Falta la realimentación: una resistencia desde la salida hasta la entrada −.',
      'Con 1 µF, R_in = 1 kΩ y R_f = 220 kΩ la ganancia es 220 / 3,2 = 69 y salen 1,5 V de pico a pico.',
    ],
    real: 'El ruido de la alimentación entra por R1 y por el divisor, y se amplifica igual que la voz. En una placa real se filtra con 10 µF entre el centro del divisor y masa, y con una alimentación limpia para el micrófono.',
    solution: {
      add: [C('C1', 13, 4, { value: 1e-6 }), R('R4', 18, 4, { value: 1e3 }), R('R5', 23, 7, { value: 220e3 })],
      wires: [['MK1.o', 'C1.a'], ['C1.b', 'R4.a'], ['R4.b', 'U1.n'], ['U1.n', 'R5.a'], ['R5.b', 'U1.o']],
    },
    exam: (pick) => {
      const rf = pick([47, 100, 220])
      const rin = pick([1, 2.2, 4.7])
      const rs = pick([1, 2.2])
      const g = rf / (rin + rs)
      return {
        text: `Un amplificador inversor tiene R_f = ${rf} kΩ y R_in = ${String(rin).replace('.', ',')} kΩ, y la fuente tiene ${String(rs).replace('.', ',')} kΩ de salida. ¿Cuál es la ganancia real, sin signo?`,
        answer: g, unit: '', why: `${rf} / (${rin} + ${rs}) = ${String(Math.round(g * 10) / 10)}`.replace(/\./g, ','),
      }
    },
  },
]
