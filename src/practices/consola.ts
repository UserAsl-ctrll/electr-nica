import { fmt } from '../circuit/format'
import { C, D, DOWN, GND, LDO, R, button, chip, ground, input, led, load, pin, rail } from './kit'
import type { Practice } from './types'

export const consola: Practice[] = [
  {
    id: 'led-estado',
    title: 'El LED que se quema al encender',
    piece: 'LED de encendido',
    skill: 'Calcular la resistencia de un LED',
    brief:
      'Alguien ha conectado el LED directo a la salida del ESP32. Enciende la placa y mira qué pasa. Después arréglalo para que luzca bien sin forzar el LED ni el pin.',
    start: {
      parts: [pin('P1', 9, 5, { label: 'GPIO 2', value: 3.3, p: { rout: 25, imax: 0.02 } }), led('LED1', 19, 10, { ...DOWN, model: 'rojo' }), ground('G1', 19, 15)],
      wires: [['P1.o', 'LED1.a'], ['LED1.k', 'G1.g']],
    },
    tray: ['R'],
    bench: {
      scenarios: [{ name: 'Encendido' }],
      checks: [{ label: 'Corriente por el LED', measure: { i: 'LED1' }, min: 0.004, max: 0.01 }],
    },
    probe: 'P1.o',
    idea: [
      'Un LED no reparte la tensión como una resistencia. Por debajo de unos 1,8 V casi no conduce y, a partir de ahí, un poco más de tensión dispara la corriente. Por eso no se alimenta «a 3,3 V»: se le limita la corriente.',
      'La resistencia en serie se queda con la tensión que sobra. Como la corriente es la misma en toda la serie, la ley de Ohm sobre la resistencia te dice cuánto vale.',
    ],
    formulas: [{ f: 'R = (V_pin − V_LED) / I', d: 'V_LED ronda 1,9 V en rojo y 3,0 V en verde, azul o blanco.' }],
    hints: [
      'Toca el cable que une el pin con el LED y quítalo. La resistencia va justo en ese hueco.',
      'Sobran 3,3 − 1,9 = 1,4 V. Divide esa tensión entre la corriente que buscas.',
      'Para 6 mA: 1,4 / 0,006 ≈ 233 Ω. El valor comercial más cercano es 240 Ω, y 220 Ω también sirve.',
    ],
    real: 'El pin tiene su propia resistencia interna, de unos 25 Ω, así que medirás algo menos de lo calculado. El cátodo del LED es la pata corta, la del lado plano.',
    solution: { cut: [['P1.o', 'LED1.a']], add: [R('R1', 15, 5, { value: 220 })], wires: [['P1.o', 'R1.a'], ['R1.b', 'LED1.a']] },
    exam: (pick) => {
      const v = pick([5, 9, 12])
      const vf = pick([1.9, 2.1, 3])
      const i = pick([5, 8, 10, 15])
      return {
        text: `Quieres encender un LED de ${fmt(vf, 'V')} con ${i} mA desde ${v} V. ¿Qué resistencia pones en serie?`,
        answer: (v - vf) / (i / 1000), unit: 'Ω', tol: 0.06,
        why: `(${v} − ${String(vf).replace('.', ',')}) V / ${i} mA = ${fmt((v - vf) / (i / 1000), 'Ω')}`,
      }
    },
  },
  {
    id: 'boton',
    title: 'El botón que se pulsa solo',
    piece: 'Botones',
    skill: 'Fijar el nivel de una entrada con un pull-up',
    brief:
      'Al pulsar, la entrada baja a 0 V y el ESP32 lo ve. Al soltar, la entrada no está conectada a nada: queda flotando y el chip lee pulsaciones que nadie ha hecho. Dale un nivel fijo.',
    start: {
      parts: [rail('V1', 15, 4, { label: 'Alimentación', value: 3.3, p: { imax: 0.5 } }), button('S1', 15, 13, DOWN), input('P1', 23, 9, { label: 'GPIO 0', p: { bias: 1.65 } }), ground('G1', 15, 17)],
      wires: [['S1.a', 'P1.o'], ['S1.b', 'G1.g']],
    },
    tray: ['R'],
    bench: {
      scenarios: [{ name: 'Suelto', set: { S1: { on: false } } }, { name: 'Pulsado', set: { S1: { on: true } } }],
      checks: [
        { label: 'Suelto se lee como 1', measure: { v: 'P1.o' }, min: 2.5, max: 3.4, in: ['Suelto'] },
        { label: 'Pulsado se lee como 0', measure: { v: 'P1.o' }, max: 0.6, in: ['Pulsado'] },
        { label: 'Gasto al pulsar', measure: { i: 'V1' }, max: 0.0005, in: ['Pulsado'] },
      ],
    },
    probe: 'P1.o',
    idea: [
      'Una entrada digital apenas consume corriente. Si nada la sujeta, cualquier interferencia la mueve. Se dice que está «flotando».',
      'Una resistencia a 3,3 V la mantiene en alto cuando el botón está suelto. Al pulsar, el botón gana porque su resistencia es casi cero. El valor es un compromiso: si es muy baja malgasta batería y si es muy alta vuelve a colarse el ruido.',
    ],
    formulas: [{ f: 'I_pulsado = V / R', d: 'Corriente que se pierde mientras el botón está pulsado.' }],
    hints: [
      'La entrada necesita un camino permanente hacia 3,3 V, pero no un cable directo: al pulsar harías un cortocircuito.',
      'Conecta una resistencia entre 3,3 V y la entrada.',
      'Para gastar menos de 0,5 mA hacen falta más de 3,3 / 0,0005 = 6,6 kΩ. Lo habitual es 10 kΩ.',
    ],
    real: 'El ESP32 tiene pull-ups internos de unos 45 kΩ que se activan por programa. Un botón real rebota durante unos milisegundos: hay que filtrarlo con código o con un condensador.',
    solution: { add: [R('R1', 15, 7, { ...DOWN, value: 10e3 })], wires: [['V1.o', 'R1.a'], ['R1.b', 'P1.o']] },
    exam: (pick) => {
      const v = pick([1.8, 3.3, 5])
      const i = pick([50, 100, 150, 200])
      return {
        text: `Un botón con pull-up a ${fmt(v, 'V')} no debe gastar más de ${i} µA al pulsarlo. ¿Cuál es la resistencia mínima?`,
        answer: v / (i * 1e-6), unit: 'Ω', why: `${fmt(v, 'V')} / ${i} µA = ${fmt(v / (i * 1e-6), 'Ω')}`,
      }
    },
  },
  {
    id: 'divisor-bateria',
    title: 'Medir la batería sin gastarla',
    piece: 'Medidor de batería',
    skill: 'Diseñar un divisor de tensión',
    brief:
      'La consola debe mostrar cuánta batería queda. La batería llega a 4,2 V y el conversor del ESP32 solo mide hasta 3,1 V. Además, este circuito está siempre conectado, así que no puede gastar casi nada.',
    start: {
      parts: [rail('V1', 13, 4, { label: 'Batería', value: 4.2, p: { imax: 2 } }), input('P1', 23, 10, { label: 'ADC', p: { vmax: 3.6 } }), ground('G1', 13, 17)],
      wires: [],
    },
    tray: ['R'],
    bench: {
      scenarios: [{ name: 'Llena, 4,2 V' }, { name: 'Vacía, 3,2 V', set: { V1: { value: 3.2 } } }],
      checks: [
        { label: 'Tensión en el ADC con la batería llena', measure: { v: 'P1.o' }, min: 2.5, max: 3.1, in: ['Llena, 4,2 V'] },
        { label: 'Consumo permanente', measure: { i: 'V1' }, max: 25e-6 },
      ],
    },
    probe: 'P1.o',
    idea: [
      'Dos resistencias en serie llevan la misma corriente, así que cada una se queda con una parte de la tensión proporcional a su valor. El punto medio da una fracción fija de la entrada.',
      'Esa fracción solo depende de la proporción entre ambas. Los valores absolutos deciden el consumo: con la misma proporción, resistencias cien veces mayores gastan cien veces menos.',
    ],
    formulas: [
      { f: 'V_ADC = V_bat · R_2 / (R_1 + R_2)', d: 'R_2 es la que va a masa.' },
      { f: 'I = V_bat / (R_1 + R_2)', d: 'Consumo permanente del divisor.' },
    ],
    hints: [
      'Necesitas dos resistencias en serie entre la batería y masa, con el ADC en el punto medio.',
      'Primero la suma: 4,2 V / 25 µA = 168 kΩ como mínimo.',
      'Con 100 kΩ arriba y 200 kΩ abajo salen 2,8 V y 14 µA.',
    ],
    real: 'El ADC del ESP32 toma muestras cargando un condensador interno. Con resistencias tan altas conviene poner 100 nF entre la entrada y masa para que la lectura sea estable.',
    solution: {
      add: [R('R1', 13, 7, { ...DOWN, value: 100e3 }), R('R2', 13, 13, { ...DOWN, value: 200e3 })],
      wires: [['V1.o', 'R1.a'], ['R1.b', 'R2.a'], ['R2.b', 'G1.g'], ['R1.b', 'P1.o']],
    },
    exam: (pick) => {
      const v = pick([5, 9, 12, 16.8])
      const r1 = pick([10, 22, 33, 47])
      const r2 = pick([4.7, 10, 15])
      const out = (v * r2) / (r1 + r2)
      return {
        text: `Un divisor tiene ${r1} kΩ arriba y ${String(r2).replace('.', ',')} kΩ abajo, con ${String(v).replace('.', ',')} V de entrada. ¿Qué tensión hay en el punto medio?`,
        answer: out, unit: 'V', why: `${v} · ${r2} / (${r1} + ${r2}) = ${fmt(out, 'V')}`.replace(/\./g, ','),
      }
    },
  },
  {
    id: 'regulador',
    title: '4,2 V directos matan el ESP32',
    piece: 'Regulador',
    skill: 'Elegir entre divisor y regulador para alimentar',
    brief:
      'Muchos esquemas que circulan por redes llevan la batería directa al ESP32. El chip admite entre 3,0 y 3,6 V, y su consumo salta de 1 a 300 mA cuando transmite. Dale una alimentación que aguante los dos casos.',
    start: {
      parts: [rail('V1', 9, 5, { label: 'Batería', value: 4.2, p: { imax: 2, rout: 0.1 } }), chip('P1', 24, 9, { rot: 2, label: 'ESP32 3V3', value: 0.001 })],
      wires: [['V1.o', 'P1.o']],
    },
    tray: ['LDO', 'R', 'GND'],
    bench: {
      scenarios: [
        { name: 'Dormido, batería llena' },
        { name: 'Transmitiendo, batería a media carga', set: { V1: { value: 3.7 }, P1: { value: 0.3 } } },
      ],
      checks: [{ label: 'Alimentación del ESP32', measure: { v: 'P1.o' }, min: 3, max: 3.6 }],
    },
    probe: 'P1.o',
    idea: [
      'Un divisor de tensión solo da la tensión calculada si nadie le pide corriente. En cuanto el chip consume, la resistencia de arriba se queda con más tensión y la salida se hunde. Pruébalo: compruébalo con las dos condiciones.',
      'Un regulador mide su propia salida y ajusta lo que deja pasar para mantenerla fija, consuma lo que consuma el chip. Solo pide que la entrada esté un poco por encima de la salida: es la «caída mínima» o dropout.',
    ],
    formulas: [
      { f: 'P = (V_in − V_out) · I', d: 'Calor que disipa un regulador lineal.' },
      { f: 'V_in > V_out + V_dropout', d: 'Condición para que regule.' },
    ],
    hints: [
      'Quita el cable directo entre la batería y el chip.',
      'Pon el regulador en medio: entrada a la batería y salida al chip.',
      'El regulador también necesita masa. Sin ella no tiene referencia y deja pasar toda la tensión.',
    ],
    real: 'Los reguladores piden un condensador a la entrada y otro a la salida, normalmente de 1 a 10 µF, pegados a sus patas. Sin ellos muchos oscilan. Usa uno de baja caída (ME6211, AP2112): el clásico AMS1117 necesita 1,1 V de margen y no sirve con una batería de litio.',
    solution: {
      cut: [['V1.o', 'P1.o']],
      add: [LDO('U1', 15, 9, { model: 'ME6211' }), GND('G1', 15, 14)],
      wires: [['V1.o', 'U1.i'], ['U1.o', 'P1.o'], ['U1.g', 'G1.g']],
    },
    exam: (pick) => {
      const vin = pick([5, 9, 12])
      const i = pick([100, 150, 200, 300])
      const p = ((vin - 3.3) * i) / 1000
      return {
        text: `Un regulador lineal baja ${vin} V a 3,3 V y entrega ${i} mA. ¿Cuánta potencia disipa en calor?`,
        answer: p, unit: 'W', why: `(${vin} − 3,3) V · ${i} mA = ${fmt(p, 'W')}`,
      }
    },
  },
  {
    id: 'desacoplo',
    title: 'Se reinicia al encender el WiFi',
    piece: 'Condensador del ESP32',
    skill: 'Dimensionar un condensador de desacoplo',
    brief:
      'La tensión media es perfecta, pero cada vez que la radio arranca el consumo salta 300 mA en un microsegundo. El regulador y sus pistas tardan en reaccionar, la tensión cae por debajo de 3 V y el chip se reinicia.',
    start: {
      parts: [
        rail('V1', 9, 5, { label: 'Regulador', value: 3.3, p: { imax: 1, rout: 0.3, ls: 5e-6 } }),
        chip('P1', 24, 9, { rot: 2, label: 'ESP32 3V3', wave: { type: 'pulse', lo: 0.35, hi: 0.05, freq: 5000, duty: 0.3, edge: 1e-6 }, p: { cin: 100e-9 } }),
        ground('G1', 16, 16),
      ],
      wires: [['V1.o', 'P1.o']],
    },
    tray: ['C', 'R'],
    bench: {
      scenarios: [{ name: 'Ráfagas de WiFi' }],
      checks: [
        { label: 'Tensión mínima en el chip', measure: { v: 'P1.o' }, stat: 'min', min: 3 },
        { label: 'Tensión máxima en el chip', measure: { v: 'P1.o' }, stat: 'max', max: 3.6 },
      ],
      timing: { stop: 400e-6, steps: 4000, from: 20e-6, init: 'op' },
    },
    probe: 'P1.o',
    idea: [
      'Los cables y las pistas tienen inductancia: se oponen a los cambios bruscos de corriente. Aquí el regulador se comporta como una bobina de 5 µH con 0,3 Ω.',
      'Un condensador junto al chip es una reserva de carga. Entrega la corriente al instante y le da tiempo al regulador a reaccionar. Cuanto mayor es, menos baja la tensión mientras espera.',
    ],
    formulas: [
      { f: 'ΔV = I · Δt / C', d: 'Lo que baja un condensador al entregar una corriente durante un tiempo.' },
      { f: 'ΔV ≈ I · √(L / C)', d: 'Hundimiento cuando la alimentación tiene inductancia.' },
    ],
    hints: [
      'Mira la gráfica: el problema dura unos microsegundos. Hay que tener la energía ya guardada junto al chip.',
      'Conecta un condensador entre la alimentación del chip y masa, en paralelo con el chip.',
      'Con 10 µF vas justo. 47 µF deja margen.',
    ],
    real: 'Se ponen dos en paralelo: uno grande (10 a 100 µF) para las ráfagas y otro cerámico de 100 nF pegado a la pata para los flancos rápidos. Un cerámico de 10 µF pierde buena parte de su capacidad al aplicarle tensión.',
    solution: { add: [C('C1', 16, 12, { ...DOWN, value: 47e-6 })], wires: [['V1.o', 'C1.a'], ['C1.b', 'G1.g']] },
    exam: (pick) => {
      const i = pick([100, 200, 300, 500])
      const t = pick([10, 20, 50])
      const dv = pick([0.1, 0.2, 0.25])
      const c = ((i / 1000) * t * 1e-6) / dv
      return {
        text: `Un chip pide ${i} mA durante ${t} µs antes de que el regulador reaccione. ¿Qué condensador hace falta para que la tensión baje solo ${fmt(dv, 'V')}?`,
        answer: c, unit: 'F', why: `${i} mA · ${t} µs / ${fmt(dv, 'V')} = ${fmt(c, 'F')}`,
      }
    },
  },
  {
    id: 'bicolor',
    title: 'De dos colores solo luce uno',
    piece: 'Indicador de carga',
    skill: 'Alimentar varios LED en paralelo',
    brief:
      'El indicador de carga lleva un LED rojo y otro verde que deben lucir a la vez. Para ahorrar una pieza, alguien los puso en paralelo con una sola resistencia. El verde no se enciende. Consigue que los dos luzcan parecido.',
    start: {
      parts: [
        rail('V1', 9, 4, { label: 'USB', value: 5, p: { imax: 0.5 } }),
        led('LED1', 17, 12, { ...DOWN, model: 'rojo' }), led('LED2', 25, 12, { ...DOWN, model: 'verde' }),
        { id: 'R1', kind: 'R', x: 13, y: 6, value: 330, fixed: true }, ground('G1', 17, 16), ground('G2', 25, 16),
      ],
      wires: [['V1.o', 'R1.a'], ['R1.b', 'LED1.a'], ['LED1.a', 'LED2.a'], ['LED1.k', 'G1.g'], ['LED2.k', 'G2.g']],
    },
    tray: ['R'],
    bench: {
      scenarios: [{ name: 'Cargando' }],
      checks: [
        { label: 'Corriente del LED rojo', measure: { i: 'LED1' }, min: 0.003, max: 0.008 },
        { label: 'Corriente del LED verde', measure: { i: 'LED2' }, min: 0.003, max: 0.008 },
      ],
    },
    probe: 'LED1.a',
    idea: [
      'Dos piezas en paralelo comparten la misma tensión. El LED rojo la fija en 1,9 V, y con esa tensión el verde, que necesita 3 V, no llega a conducir.',
      'Ocurre lo mismo, en menor medida, con dos LED iguales: siempre hay uno que se enciende un poco antes, se lleva más corriente, se calienta y todavía se lleva más. Cada rama necesita su propia resistencia.',
    ],
    formulas: [{ f: 'R_n = (V − V_LED) / I', d: 'Una cuenta para cada LED, con su propia caída.' }],
    hints: [
      'Mide la tensión en el ánodo de los dos LED: es la misma. ¿Puede encenderse el verde con ella?',
      'Quita el cable que une los dos ánodos y pon una resistencia nueva desde el USB hasta el verde.',
      'Rojo: (5 − 1,9) / 5,5 mA ≈ 560 Ω. Verde: (5 − 3) / 5 mA = 390 Ω.',
    ],
    real: 'El ojo no ve todos los colores igual: a la misma corriente, un LED verde moderno parece mucho más brillante que uno rojo. Lo normal es ajustar cada resistencia a ojo después de calcularla.',
    solution: {
      cut: [['LED1.a', 'LED2.a']], set: { R1: { value: 560 } }, add: [R('R2', 20, 6, { value: 390 })],
      wires: [['V1.o', 'R2.a'], ['R2.b', 'LED2.a']],
    },
    exam: (pick) => {
      const n = pick([2, 3])
      const i = pick([5, 10, 15])
      const r = (12 - n * 3) / (i / 1000)
      return {
        text: `Pones ${n} LED blancos de 3 V en serie, con ${i} mA, desde 12 V. ¿Qué resistencia hace falta?`,
        answer: r, unit: 'Ω', tol: 0.06, why: `(12 − ${n} · 3) V / ${i} mA = ${fmt(r, 'Ω')}`,
      }
    },
  },
  {
    id: 'polaridad',
    title: 'Alguien puso la batería al revés',
    piece: 'Conector de batería',
    skill: 'Proteger contra la inversión de polaridad',
    brief:
      'Los cables de las baterías baratas vienen a veces con los colores cambiados. Con la batería invertida, la consola recibe −4,2 V y muere al instante. Protégela sin perder demasiada tensión en el uso normal.',
    start: {
      parts: [rail('V1', 9, 5, { label: 'Batería', value: 3.7, p: { imax: 2 } }), load('X1', 23, 10, { ...DOWN, value: 12, label: 'Consola' }), ground('G1', 23, 15)],
      wires: [['V1.o', 'X1.a'], ['X1.b', 'G1.g']],
    },
    tray: ['D', 'R'],
    bench: {
      scenarios: [{ name: 'Bien puesta' }, { name: 'Al revés', set: { V1: { value: -4.2 } } }],
      checks: [
        { label: 'Tensión en uso normal', measure: { v: 'X1.a' }, min: 3.2, in: ['Bien puesta'] },
        { label: 'Tensión con la batería al revés', measure: { v: 'X1.a' }, min: -0.1, max: 0.1, in: ['Al revés'] },
      ],
    },
    probe: 'X1.a',
    idea: [
      'Un diodo deja pasar la corriente en un solo sentido, como una válvula. En serie con la batería, si la polaridad es correcta conduce, y si está invertida corta.',
      'El precio es su caída de tensión: unos 0,7 V en un diodo normal y unos 0,35 V en un Schottky. Con una batería de 3,7 V esa diferencia decide si el aparato funciona.',
    ],
    formulas: [
      { f: 'V_consola = V_bat − V_diodo', d: 'V_diodo ≈ 0,35 V en un Schottky a 300 mA.' },
      { f: 'P = V_diodo · I', d: 'Energía que se pierde siempre en la protección.' },
    ],
    hints: ['El diodo va en serie, en el camino de la corriente.', 'La punta del triángulo señala hacia donde puede ir la corriente: de la batería a la consola.', 'Prueba los dos modelos. Uno de ellos no está hecho para 300 mA.'],
    real: 'Los aparatos buenos usan un MOSFET de canal P en vez del diodo: hace lo mismo y pierde 20 mV en lugar de 350.',
    solution: { cut: [['V1.o', 'X1.a']], add: [D('D1', 16, 5, { model: 'SS34' })], wires: [['V1.o', 'D1.a'], ['D1.k', 'X1.a']] },
    exam: (pick) => {
      const i = pick([0.5, 1, 2])
      const v = pick([0.35, 0.4, 0.7])
      return {
        text: `Un diodo de protección cae ${fmt(v, 'V')} y pasan ${fmt(i, 'A')}. ¿Cuánta potencia se pierde en él?`,
        answer: v * i, unit: 'W', why: `${fmt(v, 'V')} · ${fmt(i, 'A')} = ${fmt(v * i, 'W')}`,
      }
    },
  },
  {
    id: 'usb-c',
    title: 'Con algunos cables no carga',
    piece: 'Conector USB-C',
    skill: 'Pedir corriente a un cargador USB-C',
    brief:
      'Un cargador USB-C no da tensión hasta detectar una resistencia en uno de sus dos hilos CC. Aquí los dos comparten la misma, para ahorrar. Con cables sencillos funciona, pero los buenos llevan un chip en el hilo que sobra y el cargador se confunde.',
    start: {
      parts: [
        pin('P1', 9, 6, { label: 'Hilo CC1', value: 5, p: { rout: 22e3 } }), pin('P2', 9, 13, { label: 'Hilo CC2', value: 5, p: { rout: 22e3 } }),
        { id: 'R1', kind: 'R', x: 17, y: 10, rot: 1, value: 5100, fixed: true }, ground('G1', 17, 16), ground('G2', 24, 16),
      ],
      wires: [['P1.o', 'R1.a'], ['P2.o', 'R1.a'], ['R1.b', 'G1.g']],
    },
    tray: ['R', 'D'],
    bench: {
      // El hilo que no usa el cable queda al aire; en los cables con chip lleva 1 kΩ a masa.
      scenarios: [
        { name: 'Cable sencillo', set: { P2: { p: { rout: 1e9 } } } },
        { name: 'Enchufado del revés', set: { P1: { p: { rout: 1e9 } } } },
        { name: 'Cable con chip', set: { P2: { value: 0, p: { rout: 1000 } } } },
      ],
      checks: [
        { label: 'Tensión en CC1', measure: { v: 'P1.o' }, min: 0.7, max: 1.16, in: ['Cable sencillo', 'Cable con chip'] },
        { label: 'Tensión en CC2', measure: { v: 'P2.o' }, min: 0.7, max: 1.16, in: ['Enchufado del revés'] },
      ],
    },
    probe: 'P1.o',
    idea: [
      'El cargador sube cada hilo CC con una resistencia y mide qué tensión queda. Si el aparato pone 5,1 kΩ a masa, sale un divisor con una tensión conocida, y eso significa «hay alguien, dale corriente». Hay dos hilos para que el conector funcione en las dos posiciones.',
      'Con una sola resistencia para los dos, el chip del cable queda en paralelo con ella y hunde la tensión. El cargador cree que hay unos auriculares y no da corriente.',
    ],
    formulas: [
      { f: 'V_CC = 5 V · R / (R + 22 kΩ)', d: '22 kΩ es la resistencia de un cargador de 1,5 A.' },
      { f: 'R_total = 1 / (1/R_1 + 1/R_2)', d: 'Dos resistencias en paralelo.' },
    ],
    hints: ['Mide CC1 con el cable con chip: ¿por qué es tan baja?', 'Cada hilo necesita su propia resistencia a masa.', 'Quita el cable de CC2 a R1 y pon otra de 5,1 kΩ solo para CC2.'],
    real: 'Este mismo fallo lo tuvo la primera Raspberry Pi 4, que no arrancaba con cargadores buenos. Si compras módulos USB-C baratos, comprueba que lleven dos resistencias marcadas «512».',
    solution: { cut: [['P2.o', 'R1.a']], add: [R('R2', 24, 12, { rot: 1, value: 5100 })], wires: [['P2.o', 'R2.a'], ['R2.b', 'G2.g']] },
    exam: (pick) => {
      const pull = pick([10, 22, 56])
      const v = (5 * 5.1) / (5.1 + pull)
      return { text: `Un cargador sube el hilo CC a 5 V con ${pull} kΩ y el aparato pone 5,1 kΩ a masa. ¿Qué tensión queda?`, answer: v, unit: 'V', why: `5 V · 5,1 / (5,1 + ${pull}) = ${fmt(v, 'V')}` }
    },
  },
]
