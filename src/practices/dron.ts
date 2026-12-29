import { fmt } from '../circuit/format'
import { C, D, DOWN, GND, L, NMOS, R, ground, input, load, motor, opamp, pin, rail, returnCurrent } from './kit'
import type { Practice } from './types'

export const dron: Practice[] = [
  {
    id: 'motor-mosfet',
    title: 'Un pin no puede mover un motor',
    piece: 'Motor',
    skill: 'Controlar una carga grande con un MOSFET',
    spot: [172, 150],
    brief:
      'El motor necesita casi 2 A y el pin del microcontrolador da 0,04 A. Pon un interruptor electrónico entre los dos. Ojo: durante el arranque el pin aún no manda y el motor tiene que quedarse quieto.',
    start: {
      parts: [
        rail('V1', 19, 4, { label: 'Batería', value: 4.2, p: { imax: 10 } }),
        motor('M1', 19, 7, { ...DOWN, value: 2.2, label: 'Motor' }),
        pin('P1', 9, 12, { label: 'Salida motor', value: 3.3, p: { rout: 25 } }),
        ground('G1', 19, 17),
      ],
      wires: [['V1.o', 'M1.a']],
    },
    tray: ['NMOS', 'R', 'GND'],
    bench: {
      scenarios: [{ name: 'A tope' }, { name: 'Arranque', set: { P1: { p: { hiz: 1.65 } } } }],
      checks: [
        { label: 'Corriente del motor a tope', measure: { i: 'M1' }, min: 1.6, in: ['A tope'] },
        { label: 'Motor quieto en el arranque', measure: { i: 'M1' }, max: 0.01, in: ['Arranque'] },
      ],
    },
    probe: 'P1.o',
    idea: [
      'Un MOSFET es un interruptor que se gobierna con tensión. Si la puerta supera lo suficiente al surtidor, el canal conduce entre drenador y surtidor. La puerta está aislada y no consume corriente en reposo.',
      'Cada modelo necesita una tensión de puerta distinta. El dato que importa en la hoja de características es la resistencia de conducción a tu tensión de puerta, no la tensión umbral, que es donde apenas empieza a conducir.',
      'Una puerta sin conectar guarda carga y flota, igual que la entrada de un botón. Con el pin sin configurar, el motor puede arrancar solo.',
    ],
    formulas: [
      { f: 'I = V_bat / (R_motor + R_DS)', d: 'Corriente con el MOSFET conduciendo.' },
      { f: 'P = I² · R_DS', d: 'Calor en el MOSFET.' },
    ],
    hints: [
      'El MOSFET va entre el motor y masa: drenador al motor, surtidor a masa, puerta al pin.',
      'Prueba los tres modelos. Con 3,3 V en la puerta, el IRF520 ni se entera y el 2N7002 no da para tanta corriente.',
      'Para el arranque, una resistencia de 10 kΩ a 100 kΩ entre la puerta y masa la mantiene descargada.',
    ],
    real: 'Un motor es una bobina: antes de conectarlo de verdad te falta el diodo de la práctica siguiente. En los drones grandes, con motores sin escobillas, cada ESC lleva seis MOSFET como este.',
    solution: {
      add: [NMOS('Q1', 18, 12, { model: 'AO3400' }), R('R1', 13, 15, { ...DOWN, value: 10e3 }), GND('G2', 13, 18)],
      wires: [['M1.b', 'Q1.d'], ['Q1.s', 'G1.g'], ['P1.o', 'Q1.g'], ['Q1.g', 'R1.a'], ['R1.b', 'G2.g']],
    },
    exam: (pick) => {
      const i = pick([2, 3, 5, 8])
      const r = pick([10, 25, 30, 50])
      const p = (i * i * r) / 1000
      return {
        text: `Por un MOSFET con ${r} mΩ de resistencia de conducción pasan ${i} A. ¿Cuánto calor disipa?`,
        answer: p, unit: 'W', why: `${i}² · ${r} mΩ = ${fmt(p, 'W')}`,
      }
    },
  },
  {
    id: 'diodo-volante',
    title: 'El MOSFET muere al apagar el motor',
    piece: 'Variador (ESC)',
    skill: 'Proteger un transistor de una carga inductiva',
    spot: [268, 205],
    brief:
      'El motor ya gira y regulas su velocidad encendiendo y apagando el MOSFET 20 000 veces por segundo. En cada apagado aparece un pico que destruye el transistor, aunque la batería solo tenga 4,2 V. Míralo en el osciloscopio y elimínalo.',
    start: {
      parts: [
        rail('V1', 19, 4, { label: 'Batería', value: 4.2, p: { imax: 10 } }),
        motor('M1', 19, 7, { ...DOWN, value: 2.2, label: 'Motor' }),
        { id: 'Q1', kind: 'NMOS', x: 18, y: 12, model: 'AO3400', fixed: true, sealed: true },
        pin('P1', 9, 12, { label: 'PWM 20 kHz', wave: { type: 'pulse', lo: 0, hi: 3.3, freq: 20e3, duty: 0.5 }, p: { rout: 25 } }),
        ground('G1', 19, 17),
      ],
      wires: [['V1.o', 'M1.a'], ['M1.b', 'Q1.d'], ['Q1.s', 'G1.g'], ['P1.o', 'Q1.g']],
    },
    tray: ['D', 'C', 'R', 'GND'],
    bench: {
      scenarios: [{ name: 'Media velocidad' }],
      checks: [
        { label: 'Pico de tensión en el MOSFET', measure: { v: 'Q1.d' }, stat: 'max', max: 8 },
        { label: 'Corriente media del motor', measure: { i: 'M1' }, min: 0.7 },
      ],
      timing: { stop: 250e-6, steps: 5000, from: 100e-6, init: 'zero' },
    },
    probe: 'Q1.d',
    idea: [
      'La corriente de una bobina no puede cortarse de golpe. Si abres el camino, la bobina sube la tensión lo que haga falta para que siga pasando. Aquí llega hasta la tensión de ruptura del MOSFET.',
      'Un diodo en paralelo con el motor le da un camino de vuelta. En marcha normal está al revés y no conduce. Al apagar, la corriente circula por el diodo y se extingue sin peligro.',
    ],
    formulas: [
      { f: 'V = L · ΔI / Δt', d: 'Tensión que genera una bobina: con Δt minúsculo es enorme.' },
      { f: 'E = ½ · L · I²', d: 'Energía que hay que absorber en cada apagado.' },
    ],
    hints: [
      'El pico sale del lado del motor que da al MOSFET. La corriente quiere seguir en el mismo sentido.',
      'Pon un diodo en paralelo con el motor. Si lo pones al derecho harás un cortocircuito: en marcha debe quedar en inversa.',
      'Ánodo al drenador del MOSFET, cátodo a la batería.',
    ],
    real: 'Usa un Schottky o un diodo rápido y colócalo cerca del motor. El clásico 1N4007 es demasiado lento para 20 kHz: vale para un relé, no para PWM.',
    solution: { add: [D('D1', 24, 7, { rot: 3, model: 'SS34' })], wires: [['D1.a', 'Q1.d'], ['D1.k', 'V1.o']] },
    exam: (pick) => {
      const l = pick([50, 100, 220])
      const i = pick([1, 2, 3])
      const t = pick([0.5, 1, 2])
      const v = (l * i) / t
      return {
        text: `Una bobina de ${l} µH lleva ${i} A y la corriente se corta en ${String(t).replace('.', ',')} µs. ¿Qué tensión genera?`,
        answer: v, unit: 'V', why: `${l} µH · ${i} A / ${String(t).replace('.', ',')} µs = ${fmt(v, 'V')}`,
      }
    },
  },
  {
    id: 'filtro-camara',
    title: 'Rayas en el vídeo al acelerar',
    piece: 'Cámara FPV',
    skill: 'Diseñar un filtro LC de alimentación',
    spot: [400, 515],
    brief:
      'Los motores meten 1 V de rizado a 20 kHz en la línea de 5 V y la cámara lo pinta como rayas. Limpia su alimentación sin robarle tensión: la cámara consume 300 mA.',
    start: {
      parts: [
        rail('V1', 9, 5, { label: '5 V con ruido', wave: { type: 'sine', dc: 5, amp: 0.5, freq: 20e3 }, p: { imax: 3 } }),
        load('X1', 24, 10, { ...DOWN, value: 17, label: 'Cámara' }),
        ground('G1', 24, 15),
      ],
      wires: [['V1.o', 'X1.a'], ['X1.b', 'G1.g']],
    },
    tray: ['L', 'C', 'R', 'GND'],
    bench: {
      scenarios: [{ name: 'Motores a tope' }],
      checks: [
        { label: 'Rizado en la cámara', measure: { v: 'X1.a' }, stat: 'pp', max: 0.03 },
        { label: 'Tensión media en la cámara', measure: { v: 'X1.a' }, min: 4.8 },
      ],
      timing: { stop: 6e-3, steps: 12000, from: 5.7e-3, init: 'avg' },
    },
    probe: 'X1.a',
    idea: [
      'Una bobina deja pasar la corriente continua y se opone a la que cambia rápido. Un condensador hace lo contrario: bloquea la continua y deriva a masa lo que cambia rápido. Juntos forman un filtro que deja pasar la alimentación y frena el ruido.',
      'Con una resistencia en lugar de la bobina también filtras, pero la corriente de la cámara provoca una caída de tensión y pierdes voltaje. Pruébalo y mira los dos objetivos.',
    ],
    formulas: [
      { f: 'f_c = 1 / (2π · √(L · C))', d: 'Frecuencia de corte.' },
      { f: 'Atenuación ≈ (f / f_c)²', d: 'Por encima del corte, cada vez que doblas la frecuencia queda la cuarta parte de ruido.' },
    ],
    hints: [
      'El ruido debe bajar de 1 V a 0,03 V: unas 33 veces. Eso pide un corte unas 6 veces por debajo de 20 kHz.',
      'Quita el cable directo, pon una bobina en serie y un condensador en paralelo con la cámara.',
      'Con 22 µH y 100 µF el corte queda en 3,4 kHz, muy justo. Con 47 µH y 220 µF vas sobrado.',
    ],
    real: 'Los condensadores electrolíticos tienen una resistencia interna que limita el filtrado: busca los de «baja ESR» y añade un cerámico en paralelo. La bobina debe aguantar la corriente de la cámara sin saturarse.',
    solution: {
      cut: [['V1.o', 'X1.a']],
      add: [L('L1', 14, 7, { value: 47e-6 }), C('C1', 19, 10, { ...DOWN, value: 220e-6 }), GND('G2', 19, 15)],
      wires: [['V1.o', 'L1.a'], ['L1.b', 'C1.a'], ['C1.a', 'X1.a'], ['C1.b', 'G2.g']],
    },
    exam: (pick) => {
      const l = pick([10, 22, 47, 100])
      const c = pick([10, 47, 100, 220])
      const f = 1 / (2 * Math.PI * Math.sqrt(l * c * 1e-12))
      return {
        text: `¿Cuál es la frecuencia de corte de un filtro con ${l} µH y ${c} µF?`,
        answer: f, unit: 'Hz', why: `1 / (2π · √(${l} µH · ${c} µF)) = ${fmt(f, 'Hz')}`,
      }
    },
  },
  {
    id: 'corriente',
    title: 'Medir 20 A con una entrada de 3,3 V',
    piece: 'Placa de potencia',
    skill: 'Amplificar una señal pequeña con un operacional',
    spot: [400, 245],
    brief:
      'Toda la corriente de los motores vuelve por una resistencia de 5 mΩ. A 20 A deja solo 100 mV, muy poco para medir bien. Amplifícala para aprovechar el rango del conversor.',
    start: {
      parts: [
        returnCurrent('I1', 8, 8, { label: 'Retorno motores', value: 20 }),
        { id: 'RS', kind: 'R', x: 10, y: 11, rot: 1, value: 0.005, label: 'Shunt', fixed: true, sealed: true, p: { pmax: 3 } },
        ground('G1', 10, 16),
        opamp('U1', 17, 7, { label: '3,3 V' }),
        input('P1', 24, 7, { label: 'ADC' }),
      ],
      wires: [['I1.o', 'RS.a'], ['RS.b', 'G1.g'], ['RS.a', 'U1.p'], ['U1.o', 'P1.o']],
    },
    tray: ['R', 'GND'],
    bench: {
      scenarios: [{ name: '20 A' }, { name: '5 A', set: { I1: { value: 5 } } }],
      checks: [
        { label: 'Lectura a 20 A', measure: { v: 'P1.o' }, min: 2.4, max: 3.1, in: ['20 A'] },
        { label: 'Lectura a 5 A', measure: { v: 'P1.o' }, min: 0.6, max: 0.78, in: ['5 A'] },
      ],
    },
    probe: 'P1.o',
    idea: [
      'Un operacional compara sus dos entradas y mueve la salida con una ganancia enorme. Solo, se va a un extremo. Si devuelves una parte de la salida a la entrada negativa, mueve la salida hasta que las dos entradas se igualan.',
      'Con un divisor entre la salida y masa, y su punto medio en la entrada negativa, la salida tiene que ser mayor que la entrada justo en la proporción del divisor. La ganancia la fijan dos resistencias, no el operacional.',
    ],
    formulas: [
      { f: 'Ganancia = 1 + R_f / R_g', d: 'R_f va de la salida a la entrada −. R_g, de la entrada − a masa.' },
      { f: 'V_shunt = I · R_shunt', d: 'Lo que hay que amplificar.' },
    ],
    hints: [
      '100 mV deben convertirse en unos 2,8 V: ganancia cercana a 28.',
      'Una resistencia desde la salida hasta la entrada − y otra desde la entrada − hasta masa.',
      'R_f = 27 kΩ y R_g = 1 kΩ dan una ganancia de 28.',
    ],
    real: 'A esta escala importa la tensión de offset del operacional: 1 mV de error son 0,2 A. Elige uno de precisión, o uno específico para corriente como el INA180. Lleva los cables de medida justo a las patas del shunt.',
    solution: {
      add: [R('R1', 17, 3, { value: 27e3 }), R('R2', 13, 12, { ...DOWN, value: 1e3 }), GND('G2', 13, 16)],
      wires: [['U1.o', 'R1.b'], ['R1.a', 'U1.n'], ['U1.n', 'R2.a'], ['R2.b', 'G2.g']],
    },
    exam: (pick) => {
      const rf = pick([10, 22, 47, 100])
      const rg = pick([1, 2.2, 4.7])
      const mv = pick([20, 40, 50])
      const out = (mv / 1000) * (1 + rf / rg)
      return {
        text: `Un amplificador no inversor tiene R_f = ${rf} kΩ y R_g = ${String(rg).replace('.', ',')} kΩ. Entran ${mv} mV. ¿Qué tensión sale?`,
        answer: out, unit: 'V', why: `${mv} mV · (1 + ${rf} / ${String(rg).replace('.', ',')}) = ${fmt(out, 'V')}`,
      }
    },
  },
  {
    id: 'buck',
    title: 'De 16 V a 5 V sin quemar nada',
    piece: 'Conversor de 5 V (BEC)',
    skill: 'Diseñar un convertidor reductor',
    spot: [400, 395],
    brief:
      'El receptor y la cámara piden 5 V y 1 A, pero la batería da 16 V. Un regulador lineal tiraría 11 W en calor. El conmutador ya alterna entre 16 V y 0 V: ajusta su ciclo y ponle el filtro que falta.',
    start: {
      parts: [
        pin('P1', 9, 7, {
          label: 'Conmutador', wave: { type: 'pulse', lo: 0, hi: 16, freq: 100e3, duty: 0.5 }, duty: 0.5, p: { rout: 0.05, imax: 5 },
        }),
        load('X1', 24, 11, { ...DOWN, value: 5, label: 'Carga 5 V' }),
        ground('G1', 24, 16),
      ],
      wires: [['P1.o', 'X1.a'], ['X1.b', 'G1.g']],
    },
    tray: ['L', 'C', 'GND'],
    bench: {
      scenarios: [{ name: 'Carga de 1 A' }],
      checks: [
        { label: 'Tensión media de salida', measure: { v: 'X1.a' }, min: 4.85, max: 5.15 },
        { label: 'Rizado de salida', measure: { v: 'X1.a' }, stat: 'pp', max: 0.05 },
        { label: 'Pico de corriente del conmutador', measure: { i: 'P1' }, stat: 'max', max: 1.4 },
      ],
      timing: { stop: 4e-3, steps: 40000, from: 3.95e-3, init: 'avg' },
    },
    probe: 'X1.a',
    idea: [
      'En lugar de quemar lo que sobra, se conecta y desconecta la entrada muy deprisa. La media de una señal que está al máximo un 31 % del tiempo es el 31 % del máximo. Un filtro LC se queda con esa media.',
      'La bobina reparte la corriente: sube mientras el conmutador está a 16 V y baja mientras está a 0 V. Si es pequeña, la corriente oscila mucho y los picos castigan a los transistores. El condensador alisa lo que queda.',
    ],
    formulas: [
      { f: 'V_out ≈ D · V_in', d: 'D es el ciclo de trabajo.' },
      { f: 'ΔI = V_out · (1 − D) / (L · f)', d: 'Oscilación de la corriente en la bobina.' },
      { f: 'ΔV = ΔI / (8 · f · C)', d: 'Rizado de la salida.' },
    ],
    hints: [
      'Toca el conmutador y cambia su ciclo. 5 / 16 = 0,31, y un poco más para compensar las pérdidas.',
      'Bobina en serie entre el conmutador y la carga, condensador en paralelo con la carga. Quita el cable directo.',
      'Con 100 µH la corriente oscila 0,34 A. Con 47 µF el rizado se queda en unos 10 mV. Ciclo: 32 %.',
    ],
    real: 'Aquí el conmutador es ideal. En una placa real son dos MOSFET o un MOSFET y un diodo, y el controlador ajusta el ciclo él solo midiendo la salida. El lazo entre los transistores y el condensador de entrada debe ser lo más corto posible.',
    solution: {
      cut: [['P1.o', 'X1.a']],
      set: { P1: { duty: 0.32 } },
      add: [L('L1', 14, 7, { value: 100e-6 }), C('C1', 19, 11, { ...DOWN, value: 47e-6 }), GND('G2', 19, 16)],
      wires: [['P1.o', 'L1.a'], ['L1.b', 'C1.a'], ['C1.a', 'X1.a'], ['C1.b', 'G2.g']],
    },
    exam: (pick) => {
      const vin = pick([12, 16, 24])
      const vout = pick([3.3, 5])
      const d = (vout / vin) * 100
      return {
        text: `Un reductor ideal baja ${vin} V a ${fmt(vout, 'V')}. ¿Qué ciclo de trabajo necesita, en %?`,
        answer: d, unit: '%', why: `${fmt(vout, 'V')} / ${vin} V = ${String(Math.round(d * 10) / 10).replace('.', ',')} %`,
      }
    },
  },
]
