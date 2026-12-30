import { fmt } from '../circuit/format'
import { C, DOWN, GND, NMOS, NPN, R, ground, input, load, pin, rail } from './kit'
import type { Practice } from './types'

export const vga: Practice[] = [
  {
    id: 'reset',
    title: 'La tarjeta arranca con basura en pantalla',
    piece: 'Condensador de reset',
    skill: 'Calcular un retardo RC',
    brief:
      'Al dar corriente, el chip gráfico necesita unos milisegundos para estabilizarse antes de empezar. Su entrada RESET lo mantiene parado mientras esté por debajo de 3,5 V. Haz que tarde entre 20 y 100 ms en subir.',
    start: {
      parts: [rail('V1', 13, 4, { label: 'Alimentación', value: 5, p: { imax: 2 } }), input('P1', 23, 10, { label: 'RESET', p: { vmax: 5.5 } }), ground('G1', 13, 17)],
      wires: [['V1.o', 'P1.o']],
    },
    tray: ['R', 'C'],
    bench: {
      scenarios: [{ name: 'Al dar corriente' }],
      checks: [
        { label: 'RESET llega a 3,5 V en', measure: { v: 'P1.o' }, stat: 'cross', level: 3.5, min: 0.02, max: 0.1 },
        { label: 'RESET al final', measure: { v: 'P1.o' }, min: 4.5 },
      ],
      timing: { stop: 0.6, steps: 6000, from: 0.55, init: 'zero' },
    },
    probe: 'P1.o',
    idea: [
      'Un condensador descargado se comporta al principio como un cortocircuito y se va llenando. A través de una resistencia sube deprisa al empezar y cada vez más despacio.',
      'El ritmo lo marca el producto R·C, la constante de tiempo. Tras un RC está al 63 % y tras cinco, prácticamente lleno.',
    ],
    formulas: [
      { f: 'τ = R · C', d: 'Constante de tiempo, en segundos.' },
      { f: 't = −τ · ln(1 − V / V_max)', d: 'Tiempo en llegar a una tensión V. Para 3,5 V de 5 V son 1,2 τ.' },
    ],
    hints: [
      'La tensión del condensador es la que sube despacio: la entrada RESET va donde se juntan la resistencia y el condensador.',
      'Resistencia de 5 V a RESET y condensador de RESET a masa.',
      'Para 50 ms necesitas τ ≈ 42 ms. Por ejemplo, 4,3 kΩ con 10 µF o 43 kΩ con 1 µF.',
    ],
    real: 'Si la corriente se va y vuelve enseguida, el condensador sigue cargado y no hay reset. Por eso las placas serias usan un supervisor de tensión, que cuesta céntimos.',
    solution: {
      cut: [['V1.o', 'P1.o']],
      add: [R('R1', 13, 7, { ...DOWN, value: 43e3 }), C('C1', 13, 13, { ...DOWN, value: 1e-6 })],
      wires: [['V1.o', 'R1.a'], ['R1.b', 'C1.a'], ['C1.b', 'G1.g'], ['R1.b', 'P1.o']],
    },
    exam: (pick) => {
      const r = pick([4.7, 10, 22, 47])
      const c = pick([1, 2.2, 4.7, 10])
      const tau = r * c * 1e-3
      return {
        text: `Un condensador de ${String(c).replace('.', ',')} µF se carga a través de ${String(r).replace('.', ',')} kΩ. ¿Cuánto tarda en llegar al 63 %?`,
        answer: tau, unit: 's', why: `τ = R · C = ${fmt(tau, 's')}`,
      }
    },
  },
  {
    id: 'niveles',
    title: 'Señales de 5 V para un chip de 3,3 V',
    piece: 'Chips del bus',
    skill: 'Adaptar niveles sin perder velocidad',
    brief:
      'El bus antiguo habla a 5 V y un millón de veces por segundo. El chip gráfico moderno se estropea por encima de 3,6 V. Bájale la tensión, pero que la señal siga llegando a tiempo.',
    start: {
      parts: [
        pin('P1', 9, 7, { label: 'Bus 5 V, 1 MHz', wave: { type: 'pulse', lo: 0, hi: 5, freq: 1e6, duty: 0.5 }, p: { rout: 20 } }),
        input('P2', 23, 7, { label: 'Dato', p: { vmax: 3.6, cin: 20e-12 } }),
        ground('G1', 18, 16),
      ],
      wires: [['P1.o', 'P2.o']],
    },
    tray: ['R'],
    bench: {
      scenarios: [{ name: 'Transmitiendo' }],
      checks: [
        { label: 'Nivel alto en el chip', measure: { v: 'P2.o' }, stat: 'max', min: 2.6, max: 3.5 },
        { label: 'Tiempo hasta 2 V', measure: { v: 'P2.o' }, stat: 'cross', level: 2, max: 60e-9 },
        { label: 'Corriente media del bus', measure: { i: 'P1' }, max: 0.002 },
      ],
      timing: { stop: 3e-6, steps: 3000, from: 1e-6, init: 'zero' },
    },
    probe: 'P2.o',
    idea: [
      'Un divisor sirve para bajar el nivel de una señal digital. Pero toda entrada tiene unos picofaradios de capacidad y, con las resistencias, forma un RC que redondea los flancos.',
      'Con resistencias muy altas la señal no llega a subir antes de tener que bajar. Con resistencias muy bajas gastas corriente. Hay que elegir en medio.',
    ],
    formulas: [
      { f: 'V_alto = 5 · R_2 / (R_1 + R_2)', d: 'Nivel que ve el chip.' },
      { f: 'τ = (R_1 ∥ R_2) · C_entrada', d: 'R_1 ∥ R_2 = R_1 · R_2 / (R_1 + R_2).' },
    ],
    hints: [
      'La proporción de 5 V a 3,3 V es 2/3: la resistencia que va a masa debe ser el doble que la otra.',
      'Prueba 100 kΩ y 200 kΩ y mira la forma de la señal. Luego divide las dos entre cien.',
      '1 kΩ en serie y 2 kΩ a masa.',
    ],
    real: 'El divisor solo funciona en un sentido, de 5 V a 3,3 V. Para señales de ida y vuelta, o por encima de unos 10 MHz, usa un conversor como el 74LVC245.',
    solution: {
      cut: [['P1.o', 'P2.o']],
      add: [R('R1', 13, 7, { value: 1e3 }), R('R2', 18, 11, { ...DOWN, value: 2e3 })],
      wires: [['P1.o', 'R1.a'], ['R1.b', 'P2.o'], ['R1.b', 'R2.a'], ['R2.b', 'G1.g']],
    },
    exam: (pick) => {
      const r1 = pick([1, 2.2, 4.7, 10])
      const r2 = pick([2, 4.7, 10, 20])
      const c = pick([10, 20, 50])
      const tau = ((r1 * r2) / (r1 + r2)) * c * 1e-9
      return {
        text: `Un divisor de ${String(r1).replace('.', ',')} kΩ y ${String(r2).replace('.', ',')} kΩ ataca una entrada de ${c} pF. ¿Cuál es su constante de tiempo?`,
        answer: tau, unit: 's',
        why: `(${String(r1).replace('.', ',')} ∥ ${String(r2).replace('.', ',')}) kΩ · ${c} pF = ${fmt(tau, 's')}`,
      }
    },
  },
  {
    id: 'dac',
    title: 'Cuatro verdes con dos bits',
    piece: 'Resistencias de color (DAC)',
    skill: 'Convertir bits en una tensión con resistencias',
    brief:
      'La tarjeta usa 6 bits por color completo: dos para rojo, dos para verde y dos para azul. El monitor espera de 0 a 0,7 V sobre su resistencia de 75 Ω. Convierte los dos bits del verde en cuatro niveles bien repartidos.',
    start: {
      parts: [
        pin('B1', 9, 5, { label: 'Bit alto', value: 3.3, p: { rout: 25 } }),
        pin('B0', 9, 12, { label: 'Bit bajo', value: 3.3, p: { rout: 25 } }),
        load('X1', 23, 12, { ...DOWN, value: 75, label: 'Monitor' }),
        ground('G1', 23, 17),
      ],
      wires: [['X1.b', 'G1.g']],
    },
    tray: ['R'],
    bench: {
      scenarios: [
        { name: 'Código 11' },
        { name: 'Código 10', set: { B0: { value: 0 } } },
        { name: 'Código 01', set: { B1: { value: 0 } } },
        { name: 'Código 00', set: { B1: { value: 0 }, B0: { value: 0 } } },
      ],
      checks: [
        { label: 'Verde máximo', measure: { v: 'X1.a' }, min: 0.65, max: 0.75, in: ['Código 11'] },
        { label: 'Verde alto', measure: { v: 'X1.a' }, min: 0.43, max: 0.51, in: ['Código 10'] },
        { label: 'Verde bajo', measure: { v: 'X1.a' }, min: 0.21, max: 0.26, in: ['Código 01'] },
        { label: 'Sin verde', measure: { v: 'X1.a' }, max: 0.01, in: ['Código 00'] },
      ],
    },
    probe: 'X1.a',
    idea: [
      'Cada bit empuja corriente hacia la salida a través de su resistencia y las corrientes se suman en los 75 Ω del monitor. El bit alto debe pesar el doble que el bajo, así que su resistencia es la mitad.',
      'Todo lo que está conectado a la salida forma parte del divisor: el bit que vale 0 no desaparece, tira hacia masa por su propia resistencia.',
    ],
    formulas: [
      { f: 'V = 3,3 · (b_1 · G_1 + b_0 · G_0) / (G_1 + G_0 + G_75)', d: 'G = 1 / R es la conductancia. Suma las de todas las ramas.' },
      { f: 'R_0 = 2 · R_1', d: 'Pesos binarios.' },
    ],
    hints: [
      'Una resistencia por bit, y las dos se juntan en la entrada del monitor.',
      'Con los dos bits a 1, las dos resistencias en paralelo y los 75 Ω forman un divisor de 3,3 V a 0,7 V. El paralelo debe valer unos 279 Ω.',
      'R_1 ∥ 2R_1 = 279 Ω da R_1 ≈ 418 Ω. Resta los 25 Ω del pin: 390 Ω para el bit alto y 820 Ω para el bajo.',
    ],
    real: 'Es un circuito que puedes montar tal cual: con seis resistencias y un microcontrolador rápido sacas 64 colores por un conector VGA.',
    solution: {
      add: [R('R1', 15, 5, { value: 390 }), R('R2', 15, 12, { value: 820 })],
      wires: [['B1.o', 'R1.a'], ['B0.o', 'R2.a'], ['R1.b', 'X1.a'], ['R2.b', 'X1.a']],
    },
    exam: (pick) => {
      const v = pick([3.3, 5])
      const target = pick([0.7, 1])
      const r = 75 * (v / target - 1)
      return {
        text: `Una sola salida de ${fmt(v, 'V')} debe dar ${fmt(target, 'V')} sobre los 75 Ω de un monitor. ¿Qué resistencia en serie pones?`,
        answer: r, unit: 'Ω', why: `75 · (${fmt(v, 'V')} / ${fmt(target, 'V')} − 1) = ${fmt(r, 'Ω')}`,
      }
    },
  },
  {
    id: 'scanline',
    title: 'Oscurecer las líneas impares',
    piece: 'Puente de scanlines',
    skill: 'Conmutar una resistencia con un transistor',
    brief:
      'Para imitar un televisor antiguo, las líneas impares deben verse a media luz. El chip activa una señal en esas líneas. Haz que la salida baje a la mitad cuando está activa y no cambie nada cuando no lo está.',
    start: {
      parts: [
        pin('P1', 9, 5, { label: 'Salida del DAC', value: 3.3, p: { rout: 278 } }),
        load('X1', 25, 10, { ...DOWN, value: 75, label: 'Monitor' }),
        pin('P2', 9, 13, { label: 'Línea impar', value: 0, p: { rout: 25 } }),
        ground('G1', 25, 16),
      ],
      wires: [['P1.o', 'X1.a'], ['X1.b', 'G1.g']],
    },
    tray: ['NMOS', 'R', 'GND'],
    bench: {
      scenarios: [{ name: 'Línea par' }, { name: 'Línea impar', set: { P2: { value: 3.3 } } }],
      checks: [
        { label: 'Brillo completo', measure: { v: 'X1.a' }, min: 0.66, max: 0.74, in: ['Línea par'] },
        { label: 'Media luz', measure: { v: 'X1.a' }, min: 0.32, max: 0.38, in: ['Línea impar'] },
      ],
    },
    probe: 'X1.a',
    idea: [
      'Cualquier red de fuentes y resistencias, vista desde dos puntos, equivale a una sola fuente con una sola resistencia en serie. Es el equivalente de Thévenin, y convierte problemas complicados en un divisor.',
      'Para reducir la señal a la mitad hay que colgar de la salida una resistencia igual a la equivalente. El transistor decide cuándo está conectada, y su propia resistencia también cuenta.',
    ],
    formulas: [
      { f: 'R_th = R_DAC ∥ R_monitor', d: 'Resistencia vista desde la salida: 278 ∥ 75 Ω.' },
      { f: 'V = V_0 · R_x / (R_x + R_th)', d: 'Con R_x = R_th queda la mitad. R_x incluye la del MOSFET.' },
    ],
    hints: [
      'R_th = 278 · 75 / 353 = 59 Ω.',
      'De la salida, una resistencia al drenador del MOSFET, surtidor a masa y puerta a la señal «Línea impar».',
      'El 2N7002 aporta unos 7 Ω con 3,3 V en la puerta: usa 51 Ω. Con el AO3400, que apenas aporta, 56 o 62 Ω.',
    ],
    real: 'A la velocidad del vídeo importa la capacidad del transistor: un MOSFET grande conectado a la salida emborrona la imagen aunque esté apagado. Por eso aquí gana el pequeño.',
    solution: {
      add: [R('R1', 18, 8, { ...DOWN, value: 51 }), NMOS('Q1', 17, 13, { model: '2N7002' }), GND('G2', 18, 17)],
      wires: [['P1.o', 'R1.a'], ['R1.b', 'Q1.d'], ['Q1.s', 'G2.g'], ['P2.o', 'Q1.g']],
    },
    exam: (pick) => {
      const a = pick([100, 220, 330, 470])
      const b = pick([75, 150, 220])
      const r = (a * b) / (a + b)
      return {
        text: `Una fuente llega por ${a} Ω a un punto que tiene ${b} Ω a masa. ¿Cuál es la resistencia de Thévenin vista desde ese punto?`,
        answer: r, unit: 'Ω', why: `${a} · ${b} / (${a} + ${b}) = ${fmt(r, 'Ω')}`,
      }
    },
  },
  {
    id: 'sincronismo',
    title: 'El monitor pide el pulso al revés',
    piece: 'Transistor de sincronismo',
    skill: 'Invertir una señal con un transistor',
    brief:
      'La tarjeta pone a 1 la señal de sincronismo al acabar cada línea, pero en esta resolución el monitor la espera a 0. Constrúyele un inversor: cuando entre un 1 debe salir un 0, y al contrario.',
    start: {
      parts: [
        pin('P1', 9, 12, { label: 'Sincronismo', value: 3.3, p: { rout: 25 } }), rail('V1', 17, 4, { label: 'Alimentación', value: 3.3, p: { imax: 0.5 } }),
        input('P2', 24, 9, { label: 'Monitor', p: { bias: 1.65 } }), ground('G1', 17, 17),
      ],
      wires: [],
    },
    tray: ['NMOS', 'R'],
    bench: {
      scenarios: [{ name: 'Entra un 1' }, { name: 'Entra un 0', set: { P1: { value: 0 } } }],
      checks: [
        { label: 'Sale un 0', measure: { v: 'P2.o' }, max: 0.3, in: ['Entra un 1'] },
        { label: 'Sale un 1', measure: { v: 'P2.o' }, min: 2.6, max: 3.4, in: ['Entra un 0'] },
        { label: 'Consumo', measure: { i: 'V1' }, max: 0.002 },
      ],
    },
    probe: 'P2.o',
    idea: [
      'Una resistencia tira de la salida hacia arriba y un transistor puede tirar de ella hacia abajo. Con un 1 en la puerta el transistor conduce y gana: sale 0. Con un 0 el transistor no está, y manda la resistencia: sale 1.',
      'Acabas de construir una puerta NOT, el ladrillo más pequeño de cualquier chip digital.',
    ],
    formulas: [{ f: 'I = V / R', d: 'Lo que consume mientras la salida está a 0.' }],
    hints: ['El transistor va entre la salida y masa, con la puerta en la señal de sincronismo.', 'Cuando el transistor no conduce, algo tiene que subir la salida: una resistencia a la alimentación.', 'Con 2,2 kΩ o más el consumo baja de 2 mA.'],
    real: 'Dentro de los chips, la resistencia se sustituye por un transistor de canal P que conduce justo cuando el otro no. Así no hay consumo en reposo: es la tecnología CMOS.',
    solution: {
      add: [R('R1', 17, 7, { ...DOWN, value: 4700 }), NMOS('Q1', 16, 12, { model: '2N7002' })],
      wires: [['V1.o', 'R1.a'], ['R1.b', 'Q1.d'], ['Q1.d', 'P2.o'], ['Q1.s', 'G1.g'], ['P1.o', 'Q1.g']],
    },
    exam: (pick) => {
      const r = pick([1, 2.2, 4.7, 10])
      const c = pick([20, 50, 100])
      const t = 2.2 * r * c * 1e-9
      return {
        text: `La resistencia de ${String(r).replace('.', ',')} kΩ de un inversor carga un cable de ${c} pF. ¿Cuánto tarda el flanco del 10 al 90 %? (2,2 · R · C)`,
        answer: t, unit: 's', why: `2,2 · ${String(r).replace('.', ',')} kΩ · ${c} pF = ${fmt(t, 's')}`,
      }
    },
  },
  {
    id: 'nand',
    title: 'Decidir con dos transistores',
    piece: 'Lógica de selección',
    skill: 'Construir una puerta NAND',
    brief:
      'La memoria de vídeo se activa con un 0, y solo debe hacerlo cuando coinciden dos condiciones: dirección correcta y lectura en curso. Construye con transistores el circuito que toma esa decisión.',
    start: {
      parts: [
        pin('PA', 9, 10, { label: 'Dirección', value: 3.3, p: { rout: 25 } }), pin('PB', 9, 15, { label: 'Lectura', value: 3.3, p: { rout: 25 } }),
        rail('V1', 18, 4, { label: 'Alimentación', value: 3.3, p: { imax: 0.5 } }), input('P1', 24, 8, { label: 'Activar', p: { bias: 1.65 } }), ground('G1', 18, 18),
      ],
      wires: [],
    },
    tray: ['NMOS', 'R'],
    bench: {
      scenarios: [
        { name: 'Las dos a 1' }, { name: 'Solo dirección', set: { PB: { value: 0 } } },
        { name: 'Solo lectura', set: { PA: { value: 0 } } }, { name: 'Ninguna', set: { PA: { value: 0 }, PB: { value: 0 } } },
      ],
      checks: [
        { label: 'Con las dos, memoria activa (0)', measure: { v: 'P1.o' }, max: 0.3, in: ['Las dos a 1'] },
        { label: 'En los demás casos, inactiva (1)', measure: { v: 'P1.o' }, min: 2.6, max: 3.4, in: ['Solo dirección', 'Solo lectura', 'Ninguna'] },
      ],
    },
    probe: 'P1.o',
    idea: [
      'Dos interruptores en serie solo dejan pasar corriente si los dos están cerrados: eso es un «y». Dos interruptores en paralelo la dejan pasar con cualquiera de ellos: eso es un «o».',
      'Con la resistencia arriba la salida se invierte, así que obtienes un «no y»: NAND. Con suficientes puertas NAND se puede construir cualquier circuito digital, incluido un procesador completo.',
    ],
    formulas: [{ f: 'Salida = NO (A Y B)', d: 'Solo es 0 cuando A y B son 1.' }],
    hints: ['Parte del inversor de la práctica anterior. ¿Qué pasa si pones otro transistor en su camino a masa?', 'Los dos transistores van en serie: el surtidor del de arriba con el drenador del de abajo.', 'Puerta de arriba a «Dirección», puerta de abajo a «Lectura», 4,7 kΩ a la alimentación.'],
    real: 'Un 74HC00 trae cuatro puertas NAND por unos céntimos. Merece la pena montar una con transistores una vez en la vida, y no volver a hacerlo.',
    solution: {
      add: [R('R1', 18, 6, { ...DOWN, value: 4700 }), NMOS('Q1', 17, 10, { model: '2N7002' }), NMOS('Q2', 17, 15, { model: '2N7002' })],
      wires: [['V1.o', 'R1.a'], ['R1.b', 'Q1.d'], ['Q1.d', 'P1.o'], ['Q1.s', 'Q2.d'], ['Q2.s', 'G1.g'], ['PA.o', 'Q1.g'], ['PB.o', 'Q2.g']],
    },
    exam: (pick) => {
      const n = pick([3, 4, 5, 6, 8])
      return { text: `¿Cuántas combinaciones distintas de entrada tiene una puerta de ${n} entradas?`, answer: 2 ** n, unit: '', tol: 0.001, why: `Cada entrada vale 0 o 1: 2 elevado a ${n} = ${2 ** n}` }
    },
  },
  {
    id: 'buffer-video',
    title: 'La imagen se apaga al enchufar el monitor',
    piece: 'Salida al monitor',
    skill: 'Dar corriente con un seguidor de emisor',
    brief:
      'El conversor saca una señal de 0,7 V perfecta mientras no hay nada conectado. Pero tiene 1 kΩ de resistencia interna, y el cable con el monitor suman 150 Ω: al enchufarlos, la imagen casi desaparece. Dale fuerza sin cambiar la señal.',
    start: {
      parts: [
        pin('P1', 9, 9, { label: 'Conversor', wave: { type: 'sine', dc: 2.4, amp: 0.35, freq: 1e6 }, p: { rout: 1000, imax: 0.005 } }),
        rail('V1', 18, 4, { label: 'Alimentación', value: 5 }), load('X1', 25, 13, { rot: 1, value: 150, label: 'Monitor' }), ground('G1', 25, 17),
      ],
      wires: [['P1.o', 'X1.a'], ['X1.b', 'G1.g']],
    },
    tray: ['NPN', 'R', 'C'],
    bench: {
      scenarios: [{ name: 'Con el monitor' }],
      checks: [
        { label: 'Señal en el monitor, pico a pico', measure: { v: 'X1.a' }, stat: 'pp', min: 0.6, max: 0.75 },
        { label: 'Corriente que pone el conversor', measure: { i: 'P1' }, stat: 'max', max: 0.0005 },
      ],
      timing: { stop: 4e-6, steps: 4000, from: 2e-6, init: 'op' },
    },
    probe: 'X1.a',
    idea: [
      'Un transistor con el colector en la alimentación y la carga en el emisor copia en el emisor lo que hay en la base, 0,7 V más abajo. No amplifica tensión: amplifica corriente. Se llama seguidor de emisor.',
      'Visto desde la base, el monitor parece cien veces más ligero: 150 Ω se convierten en 15 kΩ. El conversor apenas nota que está ahí.',
    ],
    formulas: [
      { f: 'V_emisor = V_base − 0,7 V', d: 'La señal pasa entera; solo baja su nivel fijo.' },
      { f: 'R_vista = hFE · R_carga', d: 'Lo que nota quien mueve la base.' },
    ],
    hints: ['Hace falta alguien que ponga la corriente en lugar del conversor.', 'Transistor NPN: colector a 5 V, base al conversor y emisor al monitor.', 'No hace falta ninguna resistencia: el propio monitor lleva el emisor a masa.'],
    real: 'El nivel fijo que queda se quita con un condensador en serie. Los 150 Ω son una resistencia de 75 Ω en la tarjeta y otra en el monitor: igualan el cable para que la imagen no rebote y salgan sombras.',
    solution: {
      cut: [['P1.o', 'X1.a']], add: [NPN('Q1', 17, 9, { model: 'MMBT3904' })],
      wires: [['P1.o', 'Q1.b'], ['V1.o', 'Q1.c'], ['Q1.e', 'X1.a']],
    },
    exam: (pick) => {
      const h = pick([50, 100, 200])
      const r = pick([75, 150, 470])
      return { text: `Un seguidor de emisor con hFE ${h} alimenta ${r} Ω. ¿Qué resistencia se ve desde la base? Usa R = hFE · R_carga.`, answer: h * r, unit: 'Ω', why: `${h} · ${r} Ω = ${fmt(h * r, 'Ω')}` }
    },
  },
]
