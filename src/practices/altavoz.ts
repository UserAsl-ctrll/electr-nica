import { es, fmt } from '../circuit/format'
import { C, DOWN, L, R, ZENER, chip, ground, input, load, npn, opamp, pin, pnp, pot, rail } from './kit'
import type { Practice } from './types'

const UP = { rot: 3 } // cátodo arriba, ánodo abajo

export const altavoz: Practice[] = [
  {
    id: 'volumen',
    title: 'El mando de volumen no baja la música',
    piece: 'Mando de volumen',
    skill: 'Usar un potenciómetro como divisor',
    brief:
      'Girar el mando no cambia nada: la música suena siempre igual de fuerte. Además cruje al moverlo, porque le llega la tensión fija de 1,65 V del chip Bluetooth. Haz que al mínimo quede en silencio y elimina esa tensión, sin perder los graves.',
    start: {
      parts: [
        pin('P1', 9, 6, { label: 'Bluetooth', wave: { type: 'sine', dc: 1.65, amp: 0.5, freq: 100 }, p: { rout: 100 } }),
        pot('RV1', 19, 9, { value: 10e3 }), ground('G1', 19, 15),
        input('P2', 26, 9, { label: 'Amplificador', p: { vmin: -1 } }),
      ],
      wires: [['P1.o', 'RV1.a'], ['RV1.w', 'P2.o']],
    },
    tray: ['C', 'R'],
    bench: {
      scenarios: [
        { name: 'Mando al máximo', set: { RV1: { p: { pos: 1 } } } },
        { name: 'Mando a la mitad', set: { RV1: { p: { pos: 0.5 } } } },
        { name: 'Mando al mínimo', set: { RV1: { p: { pos: 0 } } } },
      ],
      checks: [
        { label: 'Música, pico a pico', measure: { v: 'P2.o' }, stat: 'pp', min: 0.9, in: ['Mando al máximo'] },
        { label: 'Música, pico a pico', measure: { v: 'P2.o' }, stat: 'pp', min: 0.4, max: 0.6, in: ['Mando a la mitad'] },
        { label: 'Música, pico a pico', measure: { v: 'P2.o' }, stat: 'pp', max: 0.005, in: ['Mando al mínimo'] },
        { label: 'Tensión fija', measure: { v: 'P2.o' }, min: -0.02, max: 0.02 },
      ],
      timing: { stop: 0.1, steps: 4000, from: 0.06, init: 'op' },
    },
    probe: 'P2.o',
    idea: [
      'Un potenciómetro es una resistencia con un tercer terminal, el cursor, que se desliza por ella. Con los dos extremos conectados es un divisor de tensión que ajustas con la mano.',
      'Si dejas un extremo al aire, solo queda una resistencia en serie. El amplificador apenas consume corriente, así que en ella no cae nada y el mando no hace efecto.',
    ],
    formulas: [
      { f: 'V_cursor = V_entrada · giro', d: 'Giro de 0 a 1, si el amplificador casi no consume.' },
      { f: 'f_c = 1 / (2π · R · C)', d: 'Por debajo de esta frecuencia el condensador recorta. R es el potenciómetro entero.' },
    ],
    hints: ['Para que el mínimo sea silencio, el cursor tiene que poder llegar a masa.', 'Conecta a masa el extremo bajo del potenciómetro.', 'Contra los crujidos, un condensador en serie antes del mando. Con 10 kΩ y 1 µF corta en 16 Hz.'],
    real: 'Para volumen pide un potenciómetro logarítmico: el oído no nota el doble de tensión como el doble de fuerte. Los crujidos de una radio vieja suelen ser polvo en el cursor o este condensador estropeado.',
    solution: {
      cut: [['P1.o', 'RV1.a']], add: [C('C1', 14, 6, { value: 1e-6 })],
      wires: [['P1.o', 'C1.a'], ['C1.b', 'RV1.a'], ['RV1.b', 'G1.g']],
    },
    exam: (pick) => {
      const r = pick([10, 20, 50])
      const c = pick([100, 220, 470])
      const f = 1 / (2 * Math.PI * r * 1e3 * c * 1e-9)
      return { text: `Un condensador de ${c} nF alimenta un potenciómetro de volumen de ${r} kΩ. ¿A qué frecuencia corta los graves?`, answer: f, unit: 'Hz', why: `1 / (2π · ${r} kΩ · ${c} nF) = ${fmt(f, 'Hz')}` }
    },
  },
  {
    id: 'sobretension',
    title: 'Un cargador de 12 V en una toma de 5 V',
    piece: 'Entrada de carga',
    skill: 'Proteger una entrada con un diodo Zener',
    brief:
      'La toma de carga espera 5 V, pero el enchufe encaja también con un cargador de 12 V. El chip que detecta el cargador muere a partir de 6 V. Protégelo sin que deje de funcionar con el cargador correcto.',
    start: {
      parts: [
        rail('V1', 7, 7, { label: 'Cargador', value: 5, p: { imax: 2 } }), chip('P1', 24, 7, { rot: 2, label: 'Detector', value: 1e-3, p: { vmax: 6 } }),
        ground('G1', 18, 14),
      ],
      wires: [['V1.o', 'P1.o']],
    },
    tray: ['R', 'ZENER'],
    bench: {
      scenarios: [{ name: 'Cargador de 5 V' }, { name: 'Cargador de 12 V', set: { V1: { value: 12 } } }],
      checks: [
        { label: 'Tensión en el chip', measure: { v: 'P1.o' }, min: 4.3, in: ['Cargador de 5 V'] },
        { label: 'Tensión en el chip', measure: { v: 'P1.o' }, max: 5.6, in: ['Cargador de 12 V'] },
      ],
    },
    probe: 'P1.o',
    idea: [
      'Un diodo normal no deja pasar corriente al revés. Un Zener sí, pero solo a partir de una tensión muy precisa. Puesto al revés entre la línea y masa no hace nada con 5 V y, si la tensión sube, desvía la corriente y sujeta la línea.',
      'El Zener no funciona solo: necesita una resistencia delante que se quede con la diferencia. Sin ella, el cargador y el Zener se pelean hasta que uno se quema.',
    ],
    formulas: [
      { f: 'I = (V_entrada − V_zener) / R', d: 'Corriente que desvía el Zener.' },
      { f: 'P_R = (V_entrada − V_zener)² / R', d: 'Con 12 V, la resistencia debe aguantar este calor.' },
      { f: 'Caída = I_chip · R', d: 'Lo que pierdes con el cargador correcto.' },
    ],
    hints: ['Primero la resistencia en serie, después el Zener entre la línea y masa.', 'El Zener va al revés: el cátodo, la raya, hacia la línea.', 'Zener de 5,1 V. Por debajo de 200 Ω la resistencia se quema; por encima de 600 Ω se pierde demasiada tensión. Prueba 330 Ω.'],
    real: 'Sirve para señales y consumos pequeños. Para proteger toda la alimentación se usa un MOSFET que corta el paso, o un chip de protección que aguanta 28 V. La tensión de un Zener real varía un 5 %.',
    solution: {
      cut: [['V1.o', 'P1.o']], add: [R('R1', 13, 7, { value: 330 }), ZENER('D1', 18, 10, { ...UP, model: '5V1' })],
      wires: [['V1.o', 'R1.a'], ['R1.b', 'P1.o'], ['D1.k', 'P1.o'], ['D1.a', 'G1.g']],
    },
    exam: (pick) => {
      const v = pick([9, 12, 15])
      const z = pick([3.3, 5.1])
      const r = pick([330, 470, 1000])
      const p = (v - z) ** 2 / r
      return { text: `Con ${v} V de entrada y un Zener de ${es(z)} V, ¿qué potencia disipa la resistencia de ${r} Ω? Desprecia el consumo del chip.`, answer: p, unit: 'W', why: `(${v} − ${es(z)})² / ${r} Ω = ${fmt(p, 'W')}` }
    },
  },
  {
    id: 'separador',
    title: 'El altavoz de agudos se quema',
    piece: 'Altavoz de agudos',
    skill: 'Repartir frecuencias entre dos altavoces',
    brief:
      'Los dos altavoces reciben toda la música. El pequeño no puede moverse con los graves y se quema; el grande emborrona los agudos. Manda a cada uno su parte.',
    start: {
      parts: [
        pin('P1', 9, 9, { label: 'Amplificador', wave: { type: 'sine', dc: 0, amp: 2, freq: 100 }, p: { imax: 3 } }),
        load('X1', 25, 6, { ...DOWN, value: 4, label: 'Agudos' }), ground('G1', 25, 9),
        load('X2', 25, 15, { ...DOWN, value: 4, label: 'Graves' }), ground('G2', 25, 18),
      ],
      wires: [['P1.o', 'X1.a'], ['P1.o', 'X2.a'], ['X1.b', 'G1.g'], ['X2.b', 'G2.g']],
    },
    tray: ['C', 'L', 'R'],
    bench: {
      scenarios: [{ name: 'Un bajo, 100 Hz' }, { name: 'Un platillo, 10 kHz', set: { P1: { wave: { type: 'sine', dc: 0, amp: 2, freq: 10e3 } } } }],
      checks: [
        { label: 'Altavoz de agudos, pico a pico', measure: { v: 'X1.a' }, stat: 'pp', max: 0.3, in: ['Un bajo, 100 Hz'] },
        { label: 'Altavoz de graves, pico a pico', measure: { v: 'X2.a' }, stat: 'pp', min: 3.6, in: ['Un bajo, 100 Hz'] },
        { label: 'Altavoz de agudos, pico a pico', measure: { v: 'X1.a' }, stat: 'pp', min: 3.3, in: ['Un platillo, 10 kHz'] },
        { label: 'Altavoz de graves, pico a pico', measure: { v: 'X2.a' }, stat: 'pp', max: 1.2, in: ['Un platillo, 10 kHz'] },
      ],
      timing: { stop: 0.02, steps: 8000, from: 0.01, init: 'op' },
    },
    probe: 'X1.a',
    idea: [
      'Un condensador frena las señales lentas y deja pasar las rápidas. Una bobina hace lo contrario. Con uno en serie con cada altavoz, la música se reparte sola.',
      'Los dos filtros se eligen para cortar en una zona parecida, entre 2 y 4 kHz: por debajo trabaja el grande y por encima el pequeño.',
    ],
    formulas: [{ f: 'C = 1 / (2π · f_c · R)', d: 'Agudos. R es la del altavoz.' }, { f: 'L = R / (2π · f_c)', d: 'Graves.' }],
    hints: ['Quita los cables directos. Cada altavoz necesita su propio filtro en serie.', 'Condensador para el de agudos, bobina para el de graves.', 'Con 4 Ω y un corte de unos 3 kHz: 15 µF y 220 µH.'],
    real: 'El condensador debe ser de película o bipolar, porque la música cambia de sentido y un electrolítico normal se estropea. En los altavoces buenos hay más piezas para que el reparto sea más brusco.',
    solution: {
      cut: [['P1.o', 'X1.a'], ['P1.o', 'X2.a']], add: [C('C1', 17, 4, { value: 15e-6 }), L('L1', 17, 13, { value: 220e-6 })],
      wires: [['P1.o', 'C1.a'], ['C1.b', 'X1.a'], ['P1.o', 'L1.a'], ['L1.b', 'X2.a']],
    },
    exam: (pick) => {
      const r = pick([4, 6, 8])
      const f = pick([2, 3, 5])
      const l = r / (2 * Math.PI * f * 1e3)
      return { text: `¿Qué bobina hace falta para que un altavoz de ${r} Ω deje de recibir señal por encima de ${f} kHz?`, answer: l, unit: 'H', why: `${r} Ω / (2π · ${f} kHz) = ${fmt(l, 'H')}` }
    },
  },
  {
    id: 'realce-graves',
    title: 'Suena a lata',
    piece: 'Ecualizador',
    skill: 'Dar distinta ganancia a cada frecuencia',
    brief:
      'En una caja tan pequeña los graves casi no se oyen. Este amplificador deja todo igual. Haz que los graves salgan unas tres veces más fuertes y que los agudos se queden como están.',
    start: {
      parts: [
        pin('P1', 8, 10, { label: 'Música', wave: { type: 'sine', dc: 1.65, amp: 0.3, freq: 80 }, p: { rout: 10 } }),
        { id: 'R1', kind: 'R', x: 12, y: 10, value: 10e3, fixed: true, sealed: true }, { id: 'R2', kind: 'R', x: 18, y: 7, value: 10e3, fixed: true, sealed: true },
        opamp('U1', 20, 13), rail('V1', 13, 17, { label: 'Mitad, 1,65 V', value: 1.65, p: { rout: 10 } }), input('P2', 26, 13, { label: 'Etapa final' }),
      ],
      wires: [['P1.o', 'R1.a'], ['R1.b', 'U1.n'], ['R2.a', 'U1.n'], ['R2.b', 'U1.o'], ['V1.o', 'U1.p'], ['U1.o', 'P2.o']],
    },
    tray: ['R', 'C'],
    bench: {
      scenarios: [{ name: 'Graves, 80 Hz' }, { name: 'Agudos, 8 kHz', set: { P1: { wave: { type: 'sine', dc: 1.65, amp: 0.3, freq: 8e3 } } } }],
      checks: [
        { label: 'Salida, pico a pico', measure: { v: 'U1.o' }, stat: 'pp', min: 1.6, max: 2.2, in: ['Graves, 80 Hz'] },
        { label: 'Salida, pico a pico', measure: { v: 'U1.o' }, stat: 'pp', min: 0.54, max: 0.72, in: ['Agudos, 8 kHz'] },
      ],
      timing: { stop: 0.0375, steps: 15000, from: 0.025, init: 'op' },
    },
    probe: 'U1.o',
    idea: [
      'En este amplificador la ganancia es lo que hay en la realimentación dividido entre la resistencia de entrada. Con 10 kΩ y 10 kΩ sale 1.',
      'Si añades en serie otra resistencia con un condensador en paralelo, la realimentación cambia con la frecuencia. Para los graves el condensador no existe y cuentan las dos resistencias. Para los agudos es un cable que salta la segunda.',
    ],
    formulas: [
      { f: 'Ganancia en graves = (R_2 + R_3) / R_1', d: 'El condensador no deja pasar los graves.' },
      { f: 'Ganancia en agudos = R_2 / R_1', d: 'El condensador se salta R_3.' },
      { f: 'f = 1 / (2π · R_3 · C)', d: 'Donde empieza a bajar la ganancia.' },
    ],
    hints: ['La ganancia de 3 pide unos 30 kΩ de realimentación: 10 kΩ que ya están y otros 22 kΩ en serie.', 'Quita el cable de R2 a la salida y coloca ahí la resistencia nueva.', 'Pon un condensador de 10 nF en paralelo con la resistencia nueva.'],
    real: 'Es medio control de tonos: sustituye R3 por un potenciómetro y tendrás el mando de graves. No subas demasiado, porque el altavoz pequeño distorsiona y se queda sin recorrido.',
    solution: {
      cut: [['R2.b', 'U1.o']], add: [R('R3', 24, 7, { value: 22e3 }), C('C1', 24, 3, { value: 10e-9 })],
      wires: [['R2.b', 'R3.a'], ['R3.b', 'U1.o'], ['C1.a', 'R3.a'], ['C1.b', 'R3.b']],
    },
    exam: (pick) => {
      const r1 = pick([10, 22])
      const r2 = pick([10, 22, 33])
      const r3 = pick([47, 68, 100])
      const g = (r2 + r3) / r1
      return { text: `Con R_1 = ${r1} kΩ, R_2 = ${r2} kΩ y R_3 = ${r3} kΩ con su condensador en paralelo, ¿qué ganancia tienen los graves, sin signo?`, answer: g, unit: 'veces', why: `(${r2} + ${r3}) / ${r1} = ${es(Math.round(g * 100) / 100)}` }
    },
  },
  {
    id: 'pitido',
    title: 'El pitido de encendido no suena',
    piece: 'Generador de tono',
    skill: 'Construir un oscilador',
    brief:
      'Al encenderse, el altavoz debe dar un pitido de 1 kHz. El comparador está listo, con dos umbrales a 1,1 V y 2,2 V, pero nadie lo hace cambiar. Añade lo que falta para que oscile solo.',
    start: {
      parts: [
        rail('V1', 12, 5, { label: 'Alimentación', value: 3.3 }), opamp('U1', 20, 9), input('P2', 25, 9, { label: 'Amplificador' }),
        { id: 'R1', kind: 'R', x: 12, y: 8, rot: 1, value: 100e3, fixed: true, sealed: true }, { id: 'R2', kind: 'R', x: 12, y: 13, rot: 1, value: 100e3, fixed: true, sealed: true },
        { id: 'R3', kind: 'R', x: 20, y: 14, value: 100e3, fixed: true, sealed: true }, ground('G1', 12, 17), ground('G2', 6, 14),
      ],
      wires: [['V1.o', 'R1.a'], ['R1.b', 'R2.a'], ['R2.b', 'G1.g'], ['R2.a', 'U1.p'], ['R3.a', 'U1.p'], ['R3.b', 'U1.o'], ['U1.o', 'P2.o']],
    },
    tray: ['R', 'C'],
    bench: {
      scenarios: [{ name: 'Encendido' }],
      checks: [
        { label: 'Cambios en 20 ms (1 kHz son 40)', measure: { v: 'U1.o' }, stat: 'flips', level: 1.65, min: 36, max: 44 },
        { label: 'Salida, pico a pico', measure: { v: 'U1.o' }, stat: 'pp', min: 3 },
      ],
      timing: { stop: 0.04, steps: 16000, from: 0.02, init: 'zero' },
    },
    probe: 'U1.o',
    idea: [
      'Un condensador se carga desde la salida del comparador a través de una resistencia. Al llegar al umbral alto, la salida cae y empieza a descargarlo. Al llegar al bajo, vuelve a subir. Y así para siempre.',
      'Nada marca el ritmo desde fuera: lo ponen la resistencia y el condensador. Es el mismo principio del famoso 555.',
    ],
    formulas: [{ f: 'f = 1 / (1,39 · R · C)', d: 'Con umbrales a un tercio y dos tercios de la alimentación. 1,39 = 2 · ln 2.' }],
    hints: ['La entrada − está al aire. Ahí va el condensador, con el otro extremo a masa.', 'La resistencia va de la salida a la entrada −, para cargar y descargar el condensador.', 'Con 100 nF, R = 1 / (1,39 · 1 kHz · 100 nF) = 7,2 kΩ. El valor comercial más cercano es 7,5 kΩ.'],
    real: 'Sirve para pitidos y luces que parpadean, no para un reloj: la frecuencia baila un 10 % con las tolerancias y la temperatura. Cuando hace falta precisión se usa un cristal de cuarzo.',
    solution: {
      add: [R('R4', 20, 5, { value: 7500 }), C('C1', 6, 10, { ...DOWN, value: 100e-9 })],
      wires: [['R4.a', 'U1.n'], ['R4.b', 'U1.o'], ['C1.a', 'U1.n'], ['C1.b', 'G2.g']],
    },
    exam: (pick) => {
      const c = pick([10, 47, 100])
      const r = pick([4.7, 10, 22])
      const f = 1 / (1.386 * r * 1e3 * c * 1e-9)
      return { text: `¿A qué frecuencia oscila este circuito con ${es(r)} kΩ y ${c} nF?`, answer: f, unit: 'Hz', tol: 0.05, why: `1 / (1,39 · ${es(r)} kΩ · ${c} nF) = ${fmt(f, 'Hz')}` }
    },
  },
  {
    id: 'contrafase',
    title: 'La música suave suena rota',
    piece: 'Etapa de potencia',
    skill: 'Corregir la distorsión con realimentación',
    brief:
      'Dos transistores se turnan: uno empuja el altavoz y el otro tira de él. Pero cada uno necesita 0,7 V para empezar, y entre medias no trabaja ninguno. Cada onda sale con un escalón en el centro. Elimínalo.',
    start: {
      parts: [
        pin('P1', 7, 11, { label: 'Música', wave: { type: 'sine', dc: 2.5, amp: 1, freq: 1000 }, p: { rout: 10 } }), opamp('U1', 13, 10, { p: { vdd: 5 } }),
        rail('V1', 22, 3, { label: 'Alimentación', value: 5 }), npn('Q1', 21, 7, { model: 'MMBT3904' }), pnp('Q2', 21, 13, { model: 'MMBT3906' }), ground('G1', 22, 17),
        load('X1', 28, 12, { ...DOWN, value: 8, label: 'Altavoz' }), rail('V2', 29, 18, { label: 'Mitad', value: 2.5 }),
      ],
      wires: [
        ['P1.o', 'U1.p'], ['U1.o', 'U1.n'], ['U1.o', 'Q1.b'], ['U1.o', 'Q2.b'], ['V1.o', 'Q1.c'], ['Q1.e', 'Q2.e'], ['Q2.c', 'G1.g'], ['Q1.e', 'X1.a'], ['X1.b', 'V2.o'],
      ],
    },
    tray: ['R'],
    bench: {
      scenarios: [{ name: 'Un tono de 1 kHz' }],
      checks: [
        { label: 'Diferencia entre lo que entra y lo que sale', measure: { v: ['X1.a', 'P1.o'] }, stat: 'pp', max: 0.05 },
        { label: 'Señal en el altavoz, pico a pico', measure: { v: 'X1.a' }, stat: 'pp', min: 1.9, max: 2.1 },
      ],
      timing: { stop: 0.003, steps: 6000, from: 0.001, init: 'op' },
    },
    probe: 'X1.a',
    idea: [
      'Un operacional mueve su salida lo que haga falta para que sus dos entradas queden iguales. Lo importante es qué punto vigila: ahora mira su propia salida, y ahí todo está perfecto.',
      'Si le haces vigilar el altavoz, descubre el escalón y lo salta: su salida da un brinco de 1,4 V en cada cruce para que el altavoz no note nada. Los transistores quedan dentro del bucle y sus defectos desaparecen.',
    ],
    formulas: [
      { f: 'Error = defecto / ganancia', d: 'La realimentación divide el error entre la ganancia del operacional, de miles de veces.' },
      { f: 'I_base = I_altavoz / hFE', d: 'El operacional solo pone la corriente de base.' },
    ],
    hints: ['No hacen falta piezas: fíjate en de dónde sale el cable de la entrada −.', 'Quita el cable que une la salida del operacional con su entrada −.', 'Lleva la entrada − al punto que une los dos emisores con el altavoz.'],
    real: 'Un operacional real tarda un poco en dar ese brinco, y en los agudos queda algo de escalón. Por eso los amplificadores buenos mantienen además los dos transistores ligeramente encendidos: se llama clase AB.',
    solution: { cut: [['U1.o', 'U1.n']], wires: [['U1.n', 'X1.a']] },
    exam: (pick) => {
      const v = pick([1, 2, 4])
      const r = pick([4, 8])
      const p = v ** 2 / (2 * r)
      return { text: `Una onda senoidal de ${v} V de pico alimenta un altavoz de ${r} Ω. ¿Qué potencia media recibe?`, answer: p, unit: 'W', why: `V² / (2 · R) = ${v}² / ${2 * r} = ${fmt(p, 'W')}` }
    },
  },
  {
    id: 'clase-d',
    title: 'Se calienta hasta en silencio',
    piece: 'Amplificador clase D',
    skill: 'Recuperar el audio de una señal conmutada',
    brief:
      'Este amplificador no regula: conmuta entre 0 y 5 V 400.000 veces por segundo, y la música va en el ancho de los pulsos. Conectado directo, el altavoz gasta más de 1 W aunque no suene nada. Quita la conmutación y deja pasar la música.',
    start: {
      parts: [
        pin('P1', 9, 8, { label: 'Clase D', wave: { type: 'pulse', lo: 0, hi: 5, freq: 400e3, duty: 0.5 }, p: { rout: 0.15, imax: 3 } }),
        load('X1', 25, 11, { ...DOWN, value: 4, label: 'Altavoz' }), rail('V2', 30, 8, { label: 'Mitad', value: 2.5 }), ground('G1', 19, 15),
      ],
      wires: [['P1.o', 'X1.a'], ['X1.b', 'V2.o']],
    },
    tray: ['L', 'C', 'R'],
    bench: {
      scenarios: [{ name: 'Silencio' }, { name: 'Música, 15 kHz', set: { P1: { wave: { type: 'sine', dc: 2.5, amp: 1, freq: 15e3 } } } }],
      checks: [
        { label: 'Potencia perdida en el altavoz', measure: { p: 'X1' }, max: 0.005, in: ['Silencio'] },
        { label: 'Resto de conmutación, pico a pico', measure: { v: 'X1.a' }, stat: 'pp', max: 0.25, in: ['Silencio'] },
        { label: 'Música, pico a pico', measure: { v: 'X1.a' }, stat: 'pp', min: 1.75, max: 2.3, in: ['Música, 15 kHz'] },
      ],
      timing: { stop: 200e-6, steps: 8000, from: 133.333e-6, init: 'avg' },
    },
    probe: 'X1.a',
    idea: [
      'Un transistor que conmuta casi no se calienta: o está abierto del todo o cerrado del todo. Por eso un clase D aprovecha el 90 % de la batería y el anterior, la mitad.',
      'Para el altavoz solo cuenta el valor medio de los pulsos. Una bobina y un condensador lo extraen: frenan los 400 kHz y dejan pasar lo que oímos, hasta 20 kHz. Es el reductor de la batería del dron, pero siguiendo a la música.',
    ],
    formulas: [
      { f: 'f_0 = 1 / (2π · √(L · C))', d: 'Entre 30 y 60 kHz: por encima de la música y muy por debajo de 400 kHz.' },
      { f: 'Q = R · √(C / L)', d: 'Entre 0,6 y 1,3. Si es mayor, los agudos se disparan.' },
    ],
    hints: ['Bobina en serie y condensador a masa, después de la bobina.', 'Con 10 µH y 1 µF, f_0 = 50 kHz.', 'Si los agudos salen demasiado fuertes, sube la bobina o baja el condensador.'],
    real: 'Usa una bobina blindada que aguante el pico de corriente y pégala al chip: el cable hasta el altavoz es una antena. Algunos chips pequeños prescinden del filtro porque la bobina del propio altavoz hace ese papel.',
    solution: {
      cut: [['P1.o', 'X1.a']], add: [L('L1', 14, 8, { value: 10e-6 }), C('C1', 19, 11, { ...DOWN, value: 1e-6 })],
      wires: [['P1.o', 'L1.a'], ['L1.b', 'X1.a'], ['C1.a', 'X1.a'], ['C1.b', 'G1.g']],
    },
    exam: (pick) => {
      const l = pick([4.7, 10, 22])
      const c = pick([0.47, 1, 2.2])
      const f = 1 / (2 * Math.PI * Math.sqrt(l * c * 1e-12))
      return { text: `¿A qué frecuencia corta un filtro de ${es(l)} µH y ${es(c)} µF?`, answer: f, unit: 'Hz', why: `1 / (2π · √(${es(l)} µH · ${es(c)} µF)) = ${fmt(f, 'Hz')}` }
    },
  },
]
