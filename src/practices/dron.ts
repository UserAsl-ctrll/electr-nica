import { es, fmt } from '../circuit/format'
import { C, D, DOWN, GND, L, NMOS, R, ground, input, led, load, motor, opamp, pin, rail, returnCurrent } from './kit'
import type { Practice } from './types'

export const dron: Practice[] = [
  {
    id: 'motor-mosfet',
    title: 'Un pin no puede mover un motor',
    piece: 'Motor',
    skill: 'Controlar una carga grande con un MOSFET',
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
    piece: 'Transistores del variador',
    skill: 'Proteger un transistor de una carga inductiva',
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
    piece: 'Medidor de corriente',
    skill: 'Amplificar una señal pequeña con un operacional',
    brief:
      'Toda la corriente de los motores vuelve por una resistencia de 5 mΩ. A 20 A deja solo 100 mV, muy poco para medir bien. Amplifícala para aprovechar el rango del conversor.',
    start: {
      parts: [
        returnCurrent('I1', 8, 8, { label: 'Retorno motores', value: 20 }),
        { id: 'RS', kind: 'R', x: 9, y: 11, rot: 1, value: 0.005, label: 'Shunt', fixed: true, sealed: true, p: { pmax: 3 } },
        ground('G1', 9, 16),
        opamp('U1', 17, 7),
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
  {
    id: 'interruptor-alto',
    title: 'Apagar el vídeo desde el mando',
    piece: 'Interruptor del vídeo',
    skill: 'Cortar el positivo con un MOSFET de canal P',
    brief:
      'Quieres encender y apagar el vídeo con una señal de 3,3 V, y lo que hay que cortar es el cable positivo de 12 V: el equipo comparte masa con todo lo demás. Un transistor solo no basta.',
    start: {
      parts: [
        rail('V1', 20, 4, { label: 'Batería', value: 12, p: { imax: 5 } }), load('X1', 25, 13, { ...DOWN, value: 24, label: 'Vídeo' }), ground('G1', 25, 17),
        pin('P1', 9, 12, { label: 'Encender vídeo', value: 3.3, p: { rout: 25 } }), ground('G2', 14, 17),
      ],
      wires: [['X1.b', 'G1.g']],
    },
    tray: ['PMOS', 'NMOS', 'R'],
    bench: {
      scenarios: [{ name: 'Encendido' }, { name: 'Apagado', set: { P1: { value: 0 } } }],
      checks: [
        { label: 'Tensión del vídeo encendido', measure: { v: 'X1.a' }, min: 11.5, in: ['Encendido'] },
        { label: 'Tensión del vídeo apagado', measure: { v: 'X1.a' }, max: 0.1, in: ['Apagado'] },
      ],
    },
    probe: 'X1.a',
    idea: [
      'Un MOSFET de canal P funciona al revés que el de canal N: conduce cuando su puerta está varios voltios por debajo de su surtidor. Por eso sirve para cortar el positivo.',
      'Su surtidor está a 12 V. Con la puerta a 0 V conduce, pero con la puerta a 3,3 V sigue 8,7 V por debajo y también conduce: el pin nunca podría apagarlo. Hace falta un segundo transistor que mueva la puerta entre 0 y 12 V.',
    ],
    formulas: [{ f: 'V_SG = V_S − V_G', d: 'El canal P conduce cuando esta diferencia supera su umbral, 1 V en el AO3401.' }],
    hints: [
      'Canal P entre la batería y el vídeo: surtidor a la batería, drenador al vídeo.',
      'Una resistencia entre la puerta y la batería lo mantiene apagado mientras nadie haga nada.',
      'Un MOSFET de canal N pequeño, gobernado por el pin, lleva esa puerta a masa para encender.',
    ],
    real: 'La puerta del AO3401 aguanta 12 V como máximo. Con una batería de 16 V hay que añadir otra resistencia para que no la reciba entera.',
    solution: {
      add: [{ id: 'Q1', kind: 'PMOS', x: 19, y: 9, model: 'AO3401' }, NMOS('Q2', 13, 12, { model: '2N7002' }), R('R1', 14, 6, { ...DOWN, value: 10e3 })],
      wires: [['V1.o', 'Q1.s'], ['Q1.d', 'X1.a'], ['V1.o', 'R1.a'], ['R1.b', 'Q1.g'], ['Q2.d', 'Q1.g'], ['Q2.s', 'G2.g'], ['P1.o', 'Q2.g']],
    },
    exam: (pick) => {
      const v = pick([12, 16, 24])
      const r2 = pick([10, 22])
      const r1 = pick([10, 22])
      const g = (v * r1) / (r1 + r2)
      return {
        text: `En un canal P con ${v} V, la puerta va a la batería con ${r1} kΩ y a masa con ${r2} kΩ. ¿Cuánto vale la tensión entre surtidor y puerta?`,
        answer: g, unit: 'V', why: `${v} · ${r1} / (${r1} + ${r2}) = ${fmt(g, 'V')}`,
      }
    },
  },
  {
    id: 'alarma-bateria',
    title: 'Aterrizar antes de que se caiga',
    piece: 'Alarma de batería',
    skill: 'Comparar una tensión con una referencia',
    brief:
      'Una batería de cuatro celdas por debajo de 14 V se daña y puede dejar el dron sin motores en pleno vuelo. Enciende el LED rojo cuando baje de ahí y mantenlo apagado el resto del tiempo.',
    start: {
      parts: [
        rail('V1', 9, 4, { label: 'Batería', value: 14.6, p: { imax: 5 } }), rail('V2', 15, 13, { rot: 2, label: 'Referencia', value: 2.5, p: { imax: 0.01, rout: 1 } }),
        opamp('U1', 20, 9), led('LED1', 27, 13, { ...DOWN, model: 'rojo' }), ground('G1', 27, 17), ground('G2', 9, 17),
      ],
      wires: [['V2.o', 'U1.p'], ['LED1.k', 'G1.g']],
    },
    tray: ['R'],
    bench: {
      scenarios: [{ name: 'A 14,6 V' }, { name: 'A 13,6 V', set: { V1: { value: 13.6 } } }],
      checks: [
        { label: 'LED apagado con 14,6 V', measure: { i: 'LED1' }, max: 0.0001, in: ['A 14,6 V'] },
        { label: 'LED encendido con 13,6 V', measure: { i: 'LED1' }, min: 0.003, max: 0.015, in: ['A 13,6 V'] },
        { label: 'Consumo de la medida', measure: { i: 'V1' }, max: 0.001 },
      ],
    },
    probe: 'U1.n',
    idea: [
      'Sin realimentación, un operacional es un comparador: si la entrada + está por encima de la −, la salida se va arriba. Si no, abajo. No hay término medio.',
      'Se compara una fracción de la batería con una referencia que no cambia. El divisor se elige para que las dos tensiones coincidan justo en el punto de aviso.',
    ],
    formulas: [
      { f: 'V_aviso · R_2 / (R_1 + R_2) = V_ref', d: 'Condición en el umbral.' },
      { f: 'R_1 / R_2 = V_aviso / V_ref − 1', d: 'Despejada: 14 / 2,5 − 1 = 4,6.' },
    ],
    hints: [
      'La referencia ya está en la entrada +. El LED debe encenderse cuando la batería baje, así que su fracción va a la entrada −.',
      'R_1 debe ser unas 4,6 veces R_2. Con 47 kΩ y 10 kΩ el umbral queda en 14,25 V.',
      'El LED sigue siendo un LED: necesita su resistencia, por ejemplo 220 Ω.',
    ],
    real: 'La batería cae cuando aceleras y se recupera al soltar, así que la alarma parpadearía. Se arregla con histéresis, que verás en la placa base. Para este uso conviene un comparador de verdad, como el LM393.',
    solution: {
      add: [R('R1', 9, 7, { ...DOWN, value: 47e3 }), R('R2', 9, 13, { ...DOWN, value: 10e3 }), R('R3', 26, 9, { value: 220 })],
      wires: [['V1.o', 'R1.a'], ['R1.b', 'R2.a'], ['R2.b', 'G2.g'], ['R1.b', 'U1.n'], ['U1.o', 'R3.a'], ['R3.b', 'LED1.a']],
    },
    exam: (pick) => {
      const v = pick([10, 12, 14, 21])
      const ref = pick([1.25, 2.5])
      const r1 = 10 * (v / ref - 1)
      return {
        text: `Quieres avisar a ${v} V con una referencia de ${fmt(ref, 'V')} y 10 kΩ a masa. ¿Qué resistencia va hacia la batería?`,
        answer: r1 * 1000, unit: 'Ω', tol: 0.05, why: `10 kΩ · (${v} / ${String(ref).replace('.', ',')} − 1) = ${fmt(r1 * 1000, 'Ω')}`,
      }
    },
  },
  {
    id: 'chispazo',
    title: 'Un chispazo al enchufar la batería',
    piece: 'Conector de batería',
    skill: 'Limitar la corriente de arranque',
    brief:
      'Al conectar la batería, los condensadores del dron están vacíos y piden más de 200 A de golpe. Salta una chispa que se come el conector. Este conector toca en dos tiempos: primero un contacto y, al empujar, el principal. Aprovéchalo.',
    start: {
      parts: [
        rail('V1', 8, 7, { label: 'Batería', value: 16.8, p: { rout: 0.02, imax: 60 } }),
        { id: 'S1', kind: 'SW', x: 15, y: 5, label: 'Primer contacto', on: true, fixed: true, sealed: true }, { id: 'S2', kind: 'SW', x: 15, y: 11, label: 'Principal', fixed: true, sealed: true },
        { id: 'C1', kind: 'C', x: 24, y: 13, rot: 1, value: 470e-6, fixed: true, sealed: true }, ground('G1', 24, 17),
        load('X1', 29, 13, { rot: 1, value: 100e3, label: 'Motores' }), ground('G2', 29, 17),
      ],
      wires: [['V1.o', 'S1.a'], ['V1.o', 'S2.a'], ['S1.b', 'C1.a'], ['S2.b', 'C1.a'], ['C1.b', 'G1.g'], ['C1.a', 'X1.a'], ['X1.b', 'G2.g']],
    },
    tray: ['R'],
    stock: { R: { value: 1000, p: { pmax: 5 } } },
    bench: {
      scenarios: [{ name: 'Primer contacto' }, { name: 'En vuelo, 10 A', set: { S2: { on: true }, X1: { value: 1.68 } } }],
      checks: [
        { label: 'Pico de corriente', measure: { i: 'C1' }, stat: 'max', max: 5, in: ['Primer contacto'] },
        { label: 'Tiempo hasta 15 V', measure: { v: 'C1.a' }, stat: 'cross', level: 15, max: 0.015, in: ['Primer contacto'] },
        { label: 'Tensión en los motores', measure: { v: 'X1.a' }, min: 15.5, in: ['En vuelo, 10 A'] },
      ],
      timing: { stop: 0.03, steps: 6000, from: 0, init: 'zero' },
    },
    probe: 'C1.a',
    idea: [
      'Un condensador vacío se comporta como un cortocircuito durante un instante. Lo único que frena la corriente es la resistencia del camino, y aquí son unas centésimas de ohmio.',
      'Una resistencia en serie la limita, pero en vuelo calentaría y quitaría tensión a los motores. Por eso solo se pone en el primer contacto: carga los condensadores con calma y, al empujar, el contacto principal la puentea.',
    ],
    formulas: [
      { f: 'I_pico = V / R', d: 'En el primer instante.' },
      { f: 't = R · C · ln(V / (V − V_final))', d: 'Hasta 15 V con 16,8 V: 2,2 · R · C.' },
      { f: 'E = C · V² / 2', d: 'Energía que se queda en la resistencia: 66 mJ.' },
    ],
    hints: ['La resistencia va solo en el camino del primer contacto.', 'Quita el cable entre el primer contacto y los condensadores y pon ahí la resistencia.', 'Más de 3,4 Ω para no pasar de 5 A y menos de 14 Ω para cargar a tiempo. Prueba 5,6 Ω.'],
    real: 'Es lo que lleva dentro el conector XT90-S, con 5,6 Ω. Si tu conector no es de este tipo, puedes tocar primero con un cable que lleve la resistencia. En fuentes de alimentación hace este papel un termistor.',
    solution: { cut: [['S1.b', 'C1.a']], add: [R('R1', 20, 5, { value: 5.6, p: { pmax: 5 } })], wires: [['S1.b', 'R1.a'], ['R1.b', 'C1.a']] },
    exam: (pick) => {
      const v = pick([12.6, 16.8, 25.2])
      const r = pick([4.7, 5.6, 10])
      return { text: `Una batería de ${es(v)} V carga unos condensadores vacíos a través de ${es(r)} Ω. ¿Qué corriente pasa en el primer instante?`, answer: v / r, unit: 'A', why: `${es(v)} V / ${es(r)} Ω = ${fmt(v / r, 'A')}` }
    },
  },
]
