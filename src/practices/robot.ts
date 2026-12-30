import { es, fmt } from '../circuit/format'
import type { Part, Timing } from '../circuit/types'
import { bridge, C, chip, DOWN, eye, ground, input, load, NMOS, opamp, pin, R, rail, wheel } from './kit'
import type { Practice } from './types'

const ride = (stop: number): Timing => ({ stop, steps: stop * 2000, from: 0, init: 'op' })
/** Cuatro pilas AA: nuevas dan más tensión y tienen menos resistencia interna. */
const FRESH = { value: 6.2, p: { rout: 0.6 } }
const WORN = { value: 5.6, p: { rout: 1.3 } }
const pack = (x: number, y: number, more: Partial<Part> = {}) => rail('V1', x, y, { label: '4 pilas AA', ...FRESH, ...more })

export const robot: Practice[] = [
  {
    id: 'reinicio',
    title: 'Se reinicia cada vez que intenta arrancar',
    piece: 'Regulador',
    skill: 'Encontrar una caída de tensión y elegir un regulador',
    brief:
      'Con pilas nuevas el robot sale disparado. Con pilas algo gastadas da un tirón, se para y vuelve a empezar, sin avanzar apenas. El programa está bien. Míralo en la pista, para la imagen en el reinicio y mide qué le pasa a la alimentación del chip.',
    start: {
      parts: [
        pack(4, 4), { id: 'U1', kind: 'LDO', x: 11, y: 4, model: 'AMS1117', fixed: true }, ground('G1', 11, 7),
        C('C1', 17, 6, { ...DOWN, value: 10e-6, fixed: true, sealed: true }),
        chip('P1', 23, 4, { rot: 2, label: 'Chip', value: 0.05, p: { vmax: 3.6 } }),
        pin('P2', 8, 14, { label: 'Adelante', value: 3.3 }),
        bridge('U2', 13, 15, { model: 'DRV8833' }), wheel('M1', 18, 15, { label: 'Izq.' }), ground('G3', 13, 19),
        bridge('U3', 25, 15, { model: 'DRV8833' }), wheel('M2', 30, 15, { label: 'Der.' }), ground('G4', 25, 19),
      ],
      wires: [
        ['V1.o', 'U1.i'], ['U1.g', 'G1.g'], ['U1.o', 'C1.a'], ['C1.b', 'G1.g'], ['C1.a', 'P1.o'], ['P2.o', 'U2.a'], ['P2.o', 'U3.a'],
        ['V1.o', 'U2.v'], ['V1.o', 'U3.v'], ['U2.b', 'G3.g'], ['U2.g', 'G3.g'], ['U3.b', 'G4.g'], ['U3.g', 'G4.g'],
        ['U2.p', 'M1.a'], ['U2.q', 'M1.b'], ['U3.p', 'M2.a'], ['U3.q', 'M2.b'],
      ],
    },
    tray: ['C'],
    bench: {
      scenarios: [{ name: 'Pilas nuevas' }, { name: 'Pilas gastadas', set: { V1: WORN } }],
      checks: [
        { label: 'Reinicios', measure: { bot: 'resets' }, stat: 'max', max: 0 },
        { label: 'Tensión mínima del chip', measure: { v: 'P1.o' }, stat: 'min', min: 3 },
        { label: 'Avance en 3 segundos', measure: { bot: 'dist' }, stat: 'max', min: 1 },
      ],
      timing: ride(3),
      ride: { course: 'recta', wheels: ['M1', 'M2'], brain: { program: 'avanza', supply: 'P1.o', out: ['P2'] } },
    },
    probe: 'P1.o',
    idea: [
      'Un motor parado es casi un cable: solo lo frena la resistencia de su bobina, 3,75 Ω. Al arrancar pide 1,6 A; los dos juntos, más de 3 A. Según coge velocidad genera su propia tensión, que se opone a la de las pilas, y la corriente baja.',
      'Esa corriente pasa también por la resistencia interna de las pilas y les roba tensión justo al arrancar. El regulador necesita un margen por encima de sus 3,3 V. Si no lo tiene, su salida cae y el chip se protege reiniciándose.',
    ],
    formulas: [
      { f: 'V_pilas = V_vacío − I · r_interna', d: 'Con carga, las pilas dan menos de lo que marcan sin conectar.' },
      { f: 'V_entrada mínima = 3,3 V + V_caída', d: 'Por debajo, el regulador ya no regula.' },
    ],
    hints: [
      'Pon la punta roja en la entrada del regulador, con las pilas gastadas, y mira el instante del arranque.',
      'El AMS1117 necesita más de 1 V de sobra. ¿Cuánto le dan las pilas en ese momento?',
      'No hace falta otra batería. Hay reguladores con las mismas patas que se conforman con mucho menos margen: toca el regulador y cambia el modelo.',
    ],
    real:
      'El LDL1117 se suelda en el sitio del AMS1117. El ME6211 también tiene poca caída, pero solo admite 6 V y cuatro pilas nuevas los superan. Un condensador grande salva un bache de milisegundos, no un robot atascado contra una pared, que sigue pidiendo toda la corriente.',
    solution: { set: { U1: { model: 'LDL1117' } } },
    exam: (pick) => {
      const v = pick([5.6, 6, 6.4])
      const r = pick([0.8, 1, 1.2])
      const i = pick([1.5, 1.8, 2])
      const out = Number((v - i * r).toFixed(2))
      return { text: `Unas pilas marcan ${es(v)} V sin carga y tienen ${es(r)} Ω de resistencia interna. ¿Cuánto marcan cuando los motores piden ${es(i)} A?`, answer: out, unit: 'V', tol: 0.03, why: `${es(v)} V − ${es(i)} A · ${es(r)} Ω = ${es(out)} V` }
    },
  },
  {
    id: 'torcido',
    title: 'Se tuerce siempre hacia la izquierda',
    piece: 'Conector del motor',
    skill: 'Localizar un mal contacto midiendo su caída',
    brief:
      'Los dos motores reciben la misma orden, pero el robot describe una curva. Cambiar los motores de lado no arregla nada, así que los motores están bien. Encuentra dónde se pierde la fuerza del izquierdo y consigue que vaya recto.',
    start: {
      parts: [
        pack(4, 5), pin('P2', 8, 13, { label: 'Adelante', value: 3.3 }),
        bridge('U2', 13, 14, { model: 'DRV8833' }), ground('G3', 13, 18),
        load('K1', 18, 10, { value: 2.7, label: 'Conector', p: { hidden: 1 } }), wheel('M1', 18, 14, { label: 'Izq.' }),
        bridge('U3', 25, 14, { model: 'DRV8833' }), wheel('M2', 30, 14, { label: 'Der.' }), ground('G4', 25, 18),
      ],
      wires: [
        ['P2.o', 'U2.a'], ['P2.o', 'U3.a'], ['V1.o', 'U2.v'], ['V1.o', 'U3.v'], ['U2.b', 'G3.g'], ['U2.g', 'G3.g'], ['U3.b', 'G4.g'], ['U3.g', 'G4.g'],
        ['U2.p', 'K1.a'], ['K1.b', 'M1.a'], ['U2.q', 'M1.b'], ['U3.p', 'M2.a'], ['U3.q', 'M2.b'],
      ],
    },
    tray: [],
    bench: {
      scenarios: [{ name: 'Suelo liso' }, { name: 'Con 300 g encima', bot: { m: 0.6 } }],
      checks: [
        { label: 'Desvío en la recta', measure: { bot: 'dev' }, stat: 'max', max: 0.01 },
        { label: 'Avance en 3 segundos', measure: { bot: 'dist' }, stat: 'max', min: 1.2 },
        { label: 'Tensión perdida en el conector', measure: { v: ['K1.a', 'M1.a'] }, stat: 'max', max: 0.1 },
      ],
      timing: ride(3),
      ride: { course: 'recta', wheels: ['M1', 'M2'], brain: { program: 'avanza', out: ['P2'] } },
    },
    probe: 'M1.a',
    idea: [
      'Un contacto sucio o flojo es una resistencia pequeña en serie. Sin corriente no se nota: el multímetro marca toda la tensión. Con el motor en marcha se queda una parte, y ese motor gira más despacio.',
      'Para encontrarlo no hace falta desmontar nada. Se mide la tensión entre los dos extremos de cada tramo con el circuito funcionando. Un buen cable marca milivoltios. El tramo que marca voltios es el culpable.',
    ],
    formulas: [
      { f: 'V_perdida = I · R_contacto', d: 'Cuanta más corriente, más se nota el mal contacto.' },
      { f: 'velocidad ≈ (V_motor − I · R_motor) / K', d: 'K es la tensión que genera el motor por cada unidad de velocidad: 0,17 V por rad/s en esta rueda.' },
    ],
    hints: [
      'Compara la tensión de los dos motores en marcha.',
      'Pon la punta negra a la salida del puente y la roja en el motor izquierdo. Entre las dos no debería haber casi nada.',
      'El conector se queda con la tensión. Haz un puente: une la salida del puente en H directamente con el motor.',
    ],
    real:
      'En la mesa, el puente es solo la prueba. Después se limpia o se cambia el conector y se crimpa bien. Aun con todo perfecto, dos motores iguales nunca giran exactamente igual: para ir recto de verdad hacen falta encoders.',
    solution: { wires: [['U2.p', 'M1.a']] },
    exam: (pick) => {
      const i = pick([0.4, 0.6, 0.8])
      const r = pick([0.5, 1.5, 2])
      const v = Number((i * r).toFixed(2))
      return { text: `Con el motor en marcha pasan ${es(i)} A y en un conector mides ${es(v)} V entre sus dos lados. ¿Qué resistencia tiene ese contacto?`, answer: r, unit: 'Ω', why: `${es(v)} V / ${es(i)} A = ${es(r)} Ω` }
    },
  },
  {
    id: 'cuesta',
    title: 'Cuesta arriba va a paso de tortuga',
    piece: 'Puente en H',
    skill: 'Elegir un puente en H por lo que pierde',
    brief:
      'En llano parece que anda bien. En una cuesta del 36 % tarda una eternidad, y con carga no llega. Las pilas están nuevas y los motores son de 6 V. Averigua cuántos voltios les llegan y haz que suba en menos de 3,5 segundos.',
    start: {
      parts: [
        pack(4, 5), pin('P2', 8, 12, { label: 'Adelante', value: 3.3 }),
        bridge('U2', 13, 13, { model: 'L298N', sealed: false }), wheel('M1', 18, 13, { label: 'Izq.' }), ground('G3', 13, 18),
        bridge('U3', 25, 13, { model: 'L298N', sealed: false }), wheel('M2', 30, 13, { label: 'Der.' }), ground('G4', 25, 18),
      ],
      wires: [
        ['P2.o', 'U2.a'], ['P2.o', 'U3.a'], ['V1.o', 'U2.v'], ['V1.o', 'U3.v'], ['U2.b', 'G3.g'], ['U2.g', 'G3.g'], ['U3.b', 'G4.g'], ['U3.g', 'G4.g'],
        ['U2.p', 'M1.a'], ['U2.q', 'M1.b'], ['U3.p', 'M2.a'], ['U3.q', 'M2.b'],
      ],
    },
    tray: [],
    bench: {
      scenarios: [{ name: 'Vacío' }, { name: 'Con 300 g encima', bot: { m: 0.6 } }],
      checks: [
        { label: 'Tensión media en el motor', measure: { v: ['M1.a', 'M1.b'] }, min: 5 },
        { label: 'Llega arriba, a 1,35 m', measure: { bot: 'dist' }, stat: 'cross', level: 1.35, max: 3.5 },
      ],
      timing: { ...ride(4), from: 0.2 },
      ride: { course: 'rampa', wheels: ['M1', 'M2'], brain: { program: 'avanza', out: ['P2'] } },
    },
    probe: 'M1.a',
    idea: [
      'Un puente en H son cuatro interruptores que eligen por dónde entra la corriente al motor, y con eso el sentido de giro. La corriente siempre atraviesa dos de ellos, y cada uno se queda con algo.',
      'El L298N usa transistores bipolares: cada uno pierde alrededor de 1 V aunque la corriente sea pequeña. El DRV8833 usa MOSFET, que se comportan como una resistencia de 0,18 Ω. Lo que no llega al motor se convierte en calor en el puente.',
    ],
    formulas: [
      { f: 'V_motor = V_pilas − V_puente', d: 'La velocidad cae en la misma proporción.' },
      { f: 'P_calor = V_puente · I', d: 'Por eso los módulos L298N llevan un radiador.' },
    ],
    hints: [
      'Mide la tensión entre las dos patas de un motor y compárala con la de las pilas.',
      'La diferencia se queda en el puente en H. Toca uno y mira qué modelo es.',
      'Cambia los dos puentes por el DRV8833.',
    ],
    real:
      'En los módulos DRV8833, la pata SLEEP (o EEP) tiene que estar a nivel alto o los motores no se mueven. Aguanta hasta 10,8 V y 1,5 A por canal. Si vas a usar 12 V o motores mayores, busca otro puente de MOSFET, no el L298N.',
    solution: { set: { U2: { model: 'DRV8833' }, U3: { model: 'DRV8833' } } },
    exam: (pick) => {
      const drop = pick([2, 2.4, 2.8])
      const i = pick([0.8, 1, 1.5])
      const w = Number((drop * i).toFixed(2))
      return { text: `Un puente en H se queda con ${es(drop)} V mientras el motor consume ${es(i)} A. ¿Cuántos vatios de calor produce?`, answer: w, unit: 'W', why: `${es(drop)} V · ${es(i)} A = ${es(w)} W` }
    },
  },
  {
    id: 'freno',
    title: 'Ve el borde de la mesa, pero frena tarde',
    piece: 'Freno',
    skill: 'Frenar un motor cortocircuitándolo',
    brief:
      'El sensor delantero ve el borde y el chip corta la corriente al instante. Aun así, el robot sigue rodando por inercia y se cae. El eje debe quedar antes de los 66 cm. No puedes tocar el programa: consigue que frene con una sola pieza.',
    start: {
      parts: [
        rail('V1', 17, 4, { label: '4 pilas NiMH', value: 5, p: { rout: 0.2 } }),
        pin('P2', 9, 7, { label: 'Parar', value: 0 }),
        { id: 'Q1', kind: 'PMOS', x: 16, y: 7, model: 'AO3401', fixed: true, sealed: true },
        wheel('M1', 23, 13, { label: 'Izq.' }), wheel('M2', 28, 13, { label: 'Der.' }), ground('G1', 23, 17),
        { id: 'D1', kind: 'D', x: 19, y: 13, rot: 3, model: 'SS34', fixed: true, sealed: true },
      ],
      wires: [
        ['V1.o', 'Q1.s'], ['P2.o', 'Q1.g'], ['Q1.d', 'M1.a'], ['M1.a', 'M2.a'], ['M1.b', 'G1.g'], ['M2.b', 'G1.g'], ['D1.a', 'G1.g'], ['D1.k', 'Q1.d'],
      ],
    },
    tray: ['NMOS', 'R'],
    bench: {
      scenarios: [{ name: 'Vacío' }, { name: 'Con 300 g encima', bot: { m: 0.6 } }],
      checks: [
        { label: 'Hasta dónde llega el eje', measure: { bot: 'dist' }, stat: 'max', min: 0.6, max: 0.66 },
      ],
      timing: ride(3),
      ride: { course: 'mesa', wheels: ['M1', 'M2'], brain: { program: 'borde', out: ['P2'], logic: 5 }, bot: { ahead: 0.06 } },
    },
    probe: 'M1.a',
    idea: [
      'Un motor que gira es también un generador. Si sus dos cables quedan sueltos, esa tensión no mueve corriente y el robot rueda hasta que lo para el rozamiento.',
      'Si unes los dos cables, la tensión que genera empuja una corriente grande por la bobina. Esa corriente hace fuerza en contra del giro. Es un freno sin piezas que se gasten, y es lo que hace un puente en H cuando se le pide frenar.',
    ],
    formulas: [
      { f: 'I_freno = V_generada / R_motor', d: 'Máxima al empezar a frenar; cae a la vez que la velocidad.' },
      { f: 'distancia mínima = v² / (2 · µ · g)', d: 'El límite lo pone el agarre de las gomas. Más freno solo hace patinar las ruedas.' },
    ],
    hints: [
      'Mira en la pista la corriente de los motores después de la orden de parar. Es casi cero: nadie los frena.',
      'Falta un interruptor que una los dos cables del motor cuando la orden de parar está a 1.',
      'Pon un MOSFET de canal N: drenador en el motor, surtidor en masa y puerta en la misma orden de parar.',
    ],
    real:
      'Al conmutar, los dos transistores pueden conducir a la vez un instante y crear un cortocircuito de microsegundos. Los puentes integrados meten una pausa entre uno y otro. El agarre de las ruedas de este robot es una estimación: mide el tuyo antes de fiarte del último centímetro.',
    solution: { add: [NMOS('Q2', 16, 13, { model: 'AO3400' })], wires: [['Q2.g', 'P2.o'], ['Q2.d', 'M1.a'], ['Q2.s', 'G1.g']] },
    exam: (pick) => {
      const v = pick([2.5, 3.5, 4.5])
      const r = pick([2.5, 5, 10])
      const i = Number((v / r).toFixed(3))
      return { text: `Un motor lanzado genera ${es(v)} V y su bobina tiene ${es(r)} Ω. ¿Qué corriente lo frena en el momento de unir sus cables?`, answer: i, unit: 'A', why: `${es(v)} V / ${es(r)} Ω = ${fmt(i, 'A')}` }
    },
  },
  {
    id: 'encoder',
    title: 'Pierde la cuenta de las vueltas al acelerar',
    piece: 'Encoder',
    skill: 'Filtrar el ruido sin borrar la señal',
    brief:
      'El encoder da un pulso por cada tercio de vuelta del motor. Despacio, la cuenta es perfecta. A toda velocidad el chip deja de contar. Alguien puso un filtro contra el ruido y se pasó. Haz que los pulsos lleguen enteros a cualquier velocidad, sin quitar el filtro.',
    start: {
      parts: [
        rail('V1', 14, 5, { label: '3,3 V', value: 3.3 }), R('R1', 14, 8, { ...DOWN, value: 10e3, fixed: true, sealed: true }),
        pin('P1', 10, 11, { label: 'Encoder', wave: { type: 'pulse', lo: 0, hi: 3.3, freq: 1560, duty: 0.5 }, p: { od: 1 } }),
        R('R2', 21, 11, { value: 10e3, fixed: true }), C('C1', 24, 14, { ...DOWN, value: 100e-9, fixed: true }), ground('G1', 24, 17),
        input('P2', 26, 11, { label: 'Contador' }),
      ],
      wires: [['V1.o', 'R1.a'], ['R1.b', 'P1.o'], ['P1.o', 'R2.a'], ['R2.b', 'C1.a'], ['C1.b', 'G1.g'], ['C1.a', 'P2.o']],
    },
    tray: [],
    bench: {
      scenarios: [
        { name: 'Despacio', set: { P1: { wave: { type: 'pulse', lo: 0, hi: 3.3, freq: 200, duty: 0.5 } } } },
        { name: 'A toda velocidad' },
      ],
      checks: [
        { label: 'Nivel alto', measure: { v: 'P2.o' }, stat: 'max', min: 2.31 },
        { label: 'Nivel bajo', measure: { v: 'P2.o' }, stat: 'min', max: 0.99 },
      ],
      timing: { stop: 0.02, steps: 10000, from: 0.01, init: 'avg' },
    },
    probe: 'P2.o',
    idea: [
      'Un sensor Hall de drenador abierto solo sabe tirar de la línea hacia masa. La resistencia de 10 kΩ la vuelve a subir. Detrás, otra resistencia y un condensador filtran los picos que mete el motor.',
      'El condensador necesita tiempo para cargarse. Si el siguiente pulso llega antes, la tensión se queda a medio camino y nunca cruza el nivel que el chip entiende como un 1.',
    ],
    formulas: [
      { f: 'f = vueltas por segundo · pulsos por vuelta', d: 'A 31 000 rpm y 3 pulsos por vuelta, 1,56 kHz.' },
      { f: 't_70 % = 1,2 · R · C', d: 'Tiempo hasta el 70 % de la alimentación. R es la suma de las dos resistencias al subir.' },
    ],
    hints: [
      'Compara la señal en las dos condiciones. ¿Llega arriba antes de volver a bajar?',
      'A 1,56 kHz, medio ciclo dura 320 µs. Con 20 kΩ y 100 nF hacen falta 2,4 ms para subir.',
      'Baja el condensador hasta que 1,2 · R · C quede muy por debajo de 320 µs. Con 1 nF son 24 µs.',
    ],
    real:
      'El encoder de imán y sensor Hall va en el eje trasero del motor, antes de la reductora. Lleva sus cables separados de los del motor. El chip debe contar con interrupciones o con un contador propio: a 1,5 kHz, un programa que mira la pata de vez en cuando se salta pulsos.',
    solution: { set: { C1: { value: 1e-9 } } },
    exam: (pick) => {
      const rpm = pick([12000, 18000, 24000, 30000])
      const n = pick([3, 6, 12])
      const f = (rpm / 60) * n
      return { text: `Un motor gira a ${rpm / 1000} 000 rpm y su encoder da ${n} pulsos por vuelta. ¿Qué frecuencia le llega al chip?`, answer: f, unit: 'Hz', why: `${rpm / 1000} 000 / 60 · ${n} = ${fmt(f, 'Hz')}` }
    },
  },
  {
    id: 'ventana',
    title: 'Junto a la ventana pierde la línea',
    piece: 'Sensores de línea',
    skill: 'Polarizar un fototransistor para que no se sature',
    brief:
      'Este robot no lleva programa: dos sensores y dos comparadores deciden qué rueda empuja. De noche sigue la cinta negra sin fallos. Con sol en la ventana sale recto y la pierde. Haz que funcione con las dos luces.',
    start: {
      parts: [
        rail('V1', 6, 4, { label: '3,3 V', value: 3.3 }),
        R('R1', 6, 7, { ...DOWN, value: 47e3, fixed: true }), eye('S1', 6, 12, { label: 'Sensor izq.', value: 2e-6, p: { white: 250e-6 } }), ground('G1', 6, 16),
        R('R2', 13, 7, { ...DOWN, value: 47e3, fixed: true }), eye('S2', 13, 12, { label: 'Sensor der.', value: 2e-6, p: { white: 250e-6 } }), ground('G2', 13, 16),
        rail('V2', 18, 4, { label: 'Referencia', value: 1.65 }),
        opamp('U1', 22, 8), opamp('U2', 22, 14),
        input('P1', 26, 8, { label: 'Rueda izq.' }), input('P2', 26, 14, { label: 'Rueda der.' }),
      ],
      wires: [
        ['V1.o', 'R1.a'], ['V1.o', 'R2.a'], ['R1.b', 'S1.c'], ['R2.b', 'S2.c'], ['S1.e', 'G1.g'], ['S2.e', 'G2.g'],
        ['V2.o', 'U1.p'], ['V2.o', 'U2.p'], ['S1.c', 'U1.n'], ['S2.c', 'U2.n'], ['U1.o', 'P1.o'], ['U2.o', 'P2.o'],
      ],
    },
    tray: [],
    bench: {
      scenarios: [{ name: 'De noche' }, { name: 'Junto a la ventana', set: { S1: { value: 100e-6 }, S2: { value: 100e-6 } } }],
      checks: [
        { label: 'Desvío máximo', measure: { bot: 'dev' }, stat: 'max', max: 0.02 },
        { label: 'Avance en 6 segundos', measure: { bot: 'dist' }, stat: 'max', min: 1.3 },
        { label: 'Sensor sobre la cinta negra', measure: { v: 'S1.c' }, stat: 'max', min: 2 },
      ],
      timing: { ...ride(6), steps: 9000 },
      ride: { course: 'curvas', wheels: ['P1', 'P2'], volts: 3.5, eyes: ['S1', 'S2'] },
    },
    probe: 'S1.c',
    idea: [
      'Cada sensor ilumina el suelo y mide lo que vuelve. El blanco devuelve mucha luz: el fototransistor conduce y tira de la tensión hacia abajo. El negro no devuelve casi nada y la tensión sube.',
      'La luz del sol también hace conducir al fototransistor, haya cinta o no. Con una resistencia grande, esa poca corriente ya basta para hundir la tensión y el negro parece blanco. Una resistencia menor deja sitio para distinguirlos.',
    ],
    formulas: [
      { f: 'V_sensor = 3,3 V − I_luz · R', d: 'I_luz suma la luz propia que vuelve y la del ambiente.' },
      { f: 'V_negro > 1,65 V > V_blanco', d: 'La referencia del comparador tiene que quedar entre las dos.' },
    ],
    hints: [
      'Junto a la ventana, mide el sensor cuando pasa por la cinta negra. ¿Supera la referencia de 1,65 V?',
      'El sol añade unos 100 µA. Por 47 kΩ serían 4,7 V, más de lo que hay.',
      'Baja las dos resistencias. Con 10 kΩ, el sol solo quita 1 V y el blanco sigue hundiendo la tensión.',
    ],
    real:
      'Una visera de cartulina negra a los lados del sensor ayuda tanto como la resistencia. Mejor aún es apagar y encender el LED infrarrojo y restar las dos lecturas: lo que no cambia es sol. Los 100 µA son una estimación: mide los tuyos con la hoja de montaje en la mano.',
    solution: { set: { R1: { value: 10e3 }, R2: { value: 10e3 } } },
    exam: (pick) => {
      const i = pick([40, 60, 80])
      const r = pick([10, 15, 22])
      const v = Number((3.3 - i * r * 1e-3).toFixed(2))
      return { text: `Un fototransistor sobre negro recibe ${i} µA solo por la luz de la sala. Con ${r} kΩ a 3,3 V, ¿qué tensión da?`, answer: v, unit: 'V', why: `3,3 V − ${i} µA · ${r} kΩ = ${es(v)} V` }
    },
  },
  {
    id: 'zigzag',
    title: 'Sigue la línea haciendo eses',
    piece: 'Filtro de la señal',
    skill: 'Ver cómo un retraso desestabiliza un control',
    brief:
      'El programa es correcto y en otro robot igual va fino. En este, el robot corrige tarde, se pasa y vuelve a corregir. La señal de los sensores entra al chip a través de un filtro. Consigue que no se separe más de 1 cm de la línea sin tocar el programa.',
    start: {
      parts: [
        pin('P1', 9, 8, { label: 'Sensores', value: 1.65 }), R('R1', 15, 8, { value: 10e3, fixed: true }),
        C('C1', 19, 11, { ...DOWN, value: 10e-6, fixed: true }), ground('G1', 19, 15), input('P2', 23, 8, { label: 'Entrada A0' }),
        chip('P3', 15, 18, { rot: 2, label: 'Programa', value: 0.02, knobs: { kp: 150, kd: 0, base: 4 }, sealed: true }), rail('V1', 12, 15, { label: '3,3 V', value: 3.3 }),
      ],
      wires: [['P1.o', 'R1.a'], ['R1.b', 'C1.a'], ['C1.b', 'G1.g'], ['C1.a', 'P2.o'], ['V1.o', 'P3.o']],
    },
    tray: [],
    bench: {
      scenarios: [{ name: 'Suelo seco' }, { name: 'Con 300 g encima', bot: { m: 0.6, inertia: 1e-3 } }],
      checks: [
        { label: 'Desvío máximo', measure: { bot: 'dev' }, stat: 'max', max: 0.01 },
        { label: 'Avance en 6 segundos', measure: { bot: 'dist' }, stat: 'max', min: 1.8 },
      ],
      timing: { ...ride(6), steps: 6000 },
      ride: { course: 'curvas', brain: { program: 'linea', knobs: 'P3', line: 'P1', reads: 'P2.o' } },
    },
    probe: 'P2.o',
    idea: [
      'El robot mide su desvío y gira para corregirlo, cientos de veces por segundo. Funciona si la medida es reciente. Si llega con retraso, corrige un error que ya no existe y crea el contrario.',
      'Un filtro RC quita ruido, pero también retrasa. A 35 cm por segundo, 100 ms son 3,5 cm de camino a ciegas: casi toda la ventaja de llevar los sensores 4 cm por delante del eje.',
    ],
    formulas: [
      { f: 'retraso ≈ R · C', d: 'El tiempo que tarda el filtro en enterarse de un cambio.' },
      { f: 'camino a ciegas = velocidad · retraso', d: 'Tiene que ser mucho menor que la distancia de los sensores al eje.' },
    ],
    hints: [
      'Mide a los dos lados de la resistencia y compara: una señal va por detrás de la otra.',
      'Con 10 kΩ y 10 µF, el filtro tarda 100 ms.',
      'Baja el condensador. Con 100 nF el retraso es de 1 ms y el ruido que queda no molesta.',
    ],
    real:
      'Pasa igual con los filtros por programa: promediar 20 lecturas también retrasa. Antes de culpar a las ganancias, mira cuánto tarda la medida en llegar. Si el ruido viene de los motores, se arregla mejor en los motores, con un condensador cerámico entre sus patas.',
    solution: { set: { C1: { value: 100e-9 } } },
    exam: (pick) => {
      const c = pick([1, 2.2, 4.7])
      const v = pick([0.3, 0.4, 0.5])
      const mm = Number((c * 10 * v).toFixed(2))
      return { text: `Un filtro de 10 kΩ y ${es(c)} µF retrasa la lectura de la línea. A ${es(v)} m/s, ¿cuántos milímetros recorre el robot en ese retraso?`, answer: mm, unit: 'mm', why: `10 kΩ · ${es(c)} µF = ${es(Number((c * 10).toFixed(1)))} ms; por ${es(v)} m/s, ${es(mm)} mm` }
    },
  },
  {
    id: 'curvas',
    title: 'Se sale en las curvas',
    piece: 'Placa de control',
    skill: 'Ajustar un control proporcional y derivativo',
    brief:
      'Ahora la electrónica está sana y manda el programa. Este robot pesa 600 g y lleva los sensores casi encima del eje, así que se entera tarde de las curvas. Ajusta las ganancias para que no se aparte más de 8 mm, también con el suelo polvoriento, sin ir más despacio.',
    start: {
      parts: [
        pin('P1', 9, 7, { label: 'Sensores', value: 1.65 }), R('R1', 15, 7, { value: 10e3, fixed: true, sealed: true }),
        C('C1', 19, 10, { ...DOWN, value: 100e-9, fixed: true, sealed: true }), ground('G1', 19, 14), input('P2', 23, 7, { label: 'Entrada A0' }),
        rail('V1', 12, 14, { label: '3,3 V', value: 3.3 }), chip('P3', 15, 17, { rot: 2, label: 'Programa', value: 0.02, knobs: { kp: 200, kd: 0, base: 5 }, sealed: false }),
      ],
      wires: [['P1.o', 'R1.a'], ['R1.b', 'C1.a'], ['C1.b', 'G1.g'], ['C1.a', 'P2.o'], ['V1.o', 'P3.o']],
    },
    tray: [],
    bench: {
      scenarios: [{ name: 'Suelo limpio' }, { name: 'Suelo con polvo', bot: { mu: 0.35 } }],
      checks: [
        { label: 'Desvío máximo', measure: { bot: 'dev' }, stat: 'max', max: 0.008 },
        { label: 'Avance en 6 segundos', measure: { bot: 'dist' }, stat: 'max', min: 2.2 },
      ],
      timing: { ...ride(6), steps: 6000 },
      ride: { course: 'curvas', brain: { program: 'linea', knobs: 'P3', line: 'P1', reads: 'P2.o' }, bot: { m: 0.6, inertia: 1.5e-3, ahead: 0.01 } },
    },
    probe: 'P2.o',
    idea: [
      'El término proporcional gira más cuanto más lejos está la línea. Solo mira dónde está el robot ahora, así que cuando por fin queda centrado todavía está girando y se pasa. Si subes la ganancia para clavar la curva, empieza a bailar.',
      'El término derivativo mira cómo de rápido cambia el desvío. Si el robot ya vuelve hacia la línea, afloja antes de llegar. Hace de amortiguador, y permite subir la ganancia proporcional sin eses.',
    ],
    formulas: [
      { f: 'giro = Kp · desvío + Kd · cambio del desvío / tiempo', d: 'En voltios. Se resta a una rueda y se suma a la otra.' },
      { f: 'Kd / Kp ≈ 0,03 a 0,05 s', d: 'Punto de partida para este robot. Más peso o sensores más cerca del eje piden más.' },
    ],
    hints: [
      'Toca la pieza Programa: ahí están los ajustes. Prueba primero con Kd a 0 y sube Kp poco a poco. ¿En qué momento empieza a bailar?',
      'Ningún Kp cumple por sí solo a esta velocidad. Deja Kp en 200 y sube Kd hasta que desaparezcan las eses.',
      'Con las eses quietas, ya puedes subir Kp para apurar las curvas. Prueba con Kp 300 y Kd 15.',
    ],
    real:
      'La hoja de montaje incluye el programa de Arduino con tus ganancias. Úsalas para empezar, no como dato final: el agarre, la inercia y el ruido de tu robot son otros. Repite el mismo orden: primero Kp, luego Kd, y la velocidad al final.',
    solution: { set: { P3: { knobs: { kp: 300, kd: 15, base: 5 } } } },
    exam: (pick) => {
      const kp = pick([200, 250, 300])
      const mm = pick([4, 6, 8])
      const v = Number(((kp * mm) / 1000).toFixed(2))
      return { text: `Con Kp = ${kp} V/m y el robot a ${mm} mm de la línea, ¿cuántos voltios de giro ordena el término proporcional?`, answer: v, unit: 'V', why: `${kp} V/m · ${es(mm / 1000)} m = ${es(v)} V` }
    },
  },
]
