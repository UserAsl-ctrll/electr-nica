import { fmt } from '../circuit/format'
import { DOWN, ground, led, R, rail } from '../practices/kit'
import type { Lesson } from './types'

/** Miliamperios hora de las dos pilas entre las que se elige: dos AA y una de 9 V, alcalinas. */
const CHARGE = [2500, 550]

export const proyectos: Lesson[] = [
  {
    id: 'esquema',
    title: 'Leer un esquema',
    question: '¿Cómo se lee un esquema?',
    sign: '─/\\/\\─',
    hook: 'Un plano de metro: importa qué está unido, no dónde está.',
    idea: [
      'El plano del metro no dice cómo son las calles. Las líneas salen rectas aunque el túnel tenga curvas. Solo te cuenta qué estación conecta con cuál.',
      'Un esquema es el plano de metro de un circuito. Cada pieza es un dibujito y cada raya es un cable. La raya puede ser larga o corta: da igual.',
      'Dos rayas que se cruzan con un punto gordo están unidas. Sin punto, una pasa por encima de la otra.',
    ],
    breaks: 'En el metro da igual si el túnel es largo. En señales muy rápidas, la longitud del cable sí importa, y el esquema no te avisa.',
    tryIt: 'Empareja cada símbolo con la pieza de verdad.',
    play: 'simbolos',
    inside: [
      'Se lee como un cómic. Arriba, los voltajes altos; abajo, la masa. Las señales entran por la izquierda y salen por la derecha.',
      'No intentes entenderlo entero de golpe. Busca primero la alimentación. Luego rodea trozos que conozcas: un divisor, un filtro, un transistor con su carga.',
      'Cada pieza lleva una letra y un número: R de resistencia, C de condensador, D de diodo, Q de transistor, U de chip.',
    ],
    formulas: [
      { f: 'R1, R2, C1, U1…', d: 'El nombre de cada pieza. Es el mismo que está impreso en la placa, para encontrarla.' },
      { f: '4k7, 100n, 10u', d: 'Los valores. La letra hace de coma.' },
    ],
    example: {
      ask: 'Ves una entrada con dos resistencias en fila hasta masa y un cable que sale del medio. ¿Qué es?',
      steps: ['Dos en fila con salida en el centro: un divisor de voltaje.', 'Mira los valores: 10k arriba y 10k abajo → la mitad.', 'Ya no lees siete rayas: lees «aquí parte el voltaje por dos».'],
    },
    why: 'Con esto puedes reparar un aparato del que nadie te ha contado nada, y copiar ideas de miles de proyectos.',
    deep: [
      'Los cables con el mismo nombre están unidos aunque no los veas tocarse. Así se evita un plato de espaguetis en los esquemas grandes.',
      'Del esquema se pasa a la placa: se eligen los tamaños, se colocan y se dibujan las pistas. Programas gratuitos como KiCad lo hacen, y una placa pequeña cuesta unos pocos euros.',
    ],
    check: {
      ask: 'Dos líneas se cruzan en un esquema y no hay un punto en el cruce. ¿Están conectadas?',
      options: ['No: una pasa por encima de la otra', 'Sí, porque se tocan', 'Solo si son del mismo color'],
      why: 'El punto gordo es la soldadura.',
    },
    exam: (pick) => {
      const [t, v] = pick([['4k7', 4700], ['2M2', 2.2e6], ['1k5', 1500], ['6R8', 6.8], ['33k', 33000]] as [string, number][])
      return { text: `En un esquema pone ${t} junto a una resistencia. ¿Cuántos ohmios son, sin apodos?`, answer: v, unit: 'Ω', why: `La letra hace de coma y de apodo a la vez: ${fmt(v, 'Ω')}, es decir, ${v.toLocaleString('es')} Ω.` }
    },
    practices: ['led-estado', 'divisor-bateria'],
  },
  {
    id: 'averia',
    title: 'Buscar una avería',
    question: '¿Cómo encuentro lo que está roto?',
    sign: '¿0 V?',
    hook: 'Adivina un número: parte siempre por la mitad.',
    idea: [
      'Pienso un número del 1 al 100. Si vas preguntando «¿es el 1?, ¿es el 2?», tardarás una vida. Si preguntas «¿es mayor que 50?», quitas la mitad de golpe.',
      'Con una avería se hace igual. No cambies piezas a lo loco. Mide en el centro del circuito: si ahí está bien, el fallo está detrás; si está mal, delante.',
      'Antes de medir, di en voz alta cuánto debería salir. Si no sabes lo que esperas, el número no te dice nada.',
    ],
    breaks: 'En el juego solo hay un número. En un aparato puede haber dos averías, o una que rompió otra. Tras arreglar algo, vuelve a medir todo.',
    tryIt: 'La linterna no enciende y hay una sola pieza mal. Encuéntrala con las medidas justas.',
    play: 'averia',
    inside: [
      'Un multímetro en voltios se pone en paralelo, tocando dos puntos, con el circuito encendido. Es seguro y no hay que desmontar nada. Empieza siempre por ahí.',
      'Para ohmios, el circuito apagado: el multímetro pone su propia pila y mediría cualquier otra cosa.',
      'Para amperios hay que abrir el circuito y meter el multímetro en medio. Es la medida que más fusibles quema. Mejor mide el voltaje en una resistencia conocida y calcula.',
    ],
    formulas: [
      { f: 'I = V_R / R', d: 'La corriente sin cortar nada: voltaje en una resistencia entre su valor.' },
      { f: 'log₂(N) medidas', d: 'Partiendo por la mitad, 100 sospechosos se resuelven con 7 medidas.' },
    ],
    example: {
      ask: 'Un LED no enciende. Mides 5 V a un lado de la resistencia y 5 V al otro. ¿Qué pasa?',
      steps: ['Sin diferencia en la resistencia, no pasa corriente.', 'Pero los 5 V llegan: el camino está bien hasta ahí.', 'El corte está después: LED roto, LED al revés o masa suelta. Mide el siguiente punto.'],
    },
    why: 'Reparar es razonar, no soldar. Esta forma de buscar sirve para un circuito, un programa o un coche.',
    deep: [
      'Las averías más frecuentes son las tontas: un conector flojo, una soldadura fría, una pila gastada, un condensador hinchado. Mira y huele antes de medir.',
      'Las que van y vienen suelen ser mecánicas o de calor. Enfriar una pieza con un espray, o apretar con un palo de plástico, las delata.',
    ],
    check: {
      ask: 'Quieres comprobar si una resistencia de una placa está bien con el multímetro en ohmios. ¿Qué haces primero?',
      options: ['Apagar el aparato', 'Encenderlo para que pase corriente', 'Poner el multímetro en amperios'],
      why: 'Con el aparato encendido la medida es falsa y puedes estropear el multímetro. Y si aun así sale rara, suelta una pata: puede haber otra pieza en paralelo.',
    },
    exam: (pick) => {
      const r = pick([100, 220, 470, 1000])
      const v = pick([0.5, 1.1, 2.2, 3.3])
      return { text: `Mides ${fmt(v, 'V')} entre las patas de una resistencia de ${fmt(r, 'Ω')}. ¿Cuánta corriente está pasando?`, answer: v / r, unit: 'A', why: `I = V / R = ${fmt(v / r, 'A')}. Sin cortar ningún cable.` }
    },
    practices: ['bicolor', 'interruptor-alto', 'boton', 'polaridad'],
  },
  {
    id: 'disenar',
    title: 'Diseñar lo tuyo',
    question: '¿Cómo paso de una idea a un circuito?',
    sign: 'V, I, R',
    hook: 'Como preparar una cena: primero cuántos sois, luego la compra.',
    idea: [
      'Nadie empieza una cena encendiendo el horno. Primero preguntas cuántos vienen y quién no come carne. Después eliges plato, haces la lista y pruebas la salsa antes de servir.',
      'Un circuito igual. Primero escribe qué tiene que hacer con números: cuánto luce, cuánto dura, con qué pila. Después, y solo después, eliges piezas.',
      'Y prueba en pequeño. Un trozo cada vez, midiendo. Si montas todo de golpe y no va, no sabrás por dónde empezar.',
    ],
    breaks: 'Una cena mala se olvida. Una batería de litio mal conectada arde. Hay cosas que se calculan antes sí o sí.',
    tryIt: 'Diseña una linterna de emergencia: que dé al menos 5 mA y dure más de 400 horas.',
    play: {
      circuit: {
        parts: [
          rail('V', 6, 6, { value: 9, label: 'Pilas' }),
          R('R1', 12, 6, { value: 1500, fixed: true }),
          led('LED1', 18, 9, { ...DOWN, model: 'rojo' }),
          ground('G', 18, 13),
        ],
        wires: [['V.o', 'R1.a'], ['R1.b', 'LED1.a'], ['LED1.k', 'G.g']],
      },
      sliders: [
        { label: 'Pilas', unit: '', min: 0, max: 1, start: 1, names: ['Dos AA (3 V)', 'Una de 9 V'], set: (v) => ({ V: { value: v ? 9 : 3 } }) },
        { label: 'Resistencia', unit: 'Ω', min: 47, max: 4700, log: true, start: 1500, set: (v) => ({ R1: { value: v } }) },
      ],
      reads: [
        { label: 'Corriente del LED', unit: 'A', get: (at) => at({ i: 'LED1' }) },
        { label: 'Dura', unit: 'h', get: (at, [p]) => CHARGE[p] / (at({ i: 'LED1' }) * 1000) },
        { label: 'Se aprovecha en luz', unit: '%', get: (at) => (at({ v: 'LED1.a' }) / at({ v: 'V.o' })) * 100 },
      ],
      goal: { text: 'Al menos 5 mA y más de 400 horas', by: [0, 200], ok: ([i, h]) => i >= 0.005 && h > 400 },
    },
    inside: [
      'Los cinco pasos que usan los profesionales: 1) qué tiene que cumplir, con números; 2) dibujo de bloques: energía, sensor, decisión, acción; 3) cuentas de cada bloque; 4) simular; 5) montar por trozos y medir.',
      'El orden de las cuentas va del final al principio. Primero lo que quieres mover o encender, que dice cuánta corriente hace falta. Luego quién lo controla. Al final, quién alimenta a todos.',
      'Deja margen. Si una pieza aguanta 1 A, no la uses a más de 0,6 A. El calor, la edad y los fabricantes no perdonan.',
    ],
    formulas: [
      { f: 'horas = mAh / mA', d: 'Lo que dura la batería. Quítale un 20 % por prudencia.' },
      { f: 'pieza ≥ 1,5 × lo calculado', d: 'Margen mínimo en voltaje, corriente y potencia.' },
    ],
    example: {
      ask: 'Quieres una luz que se encienda sola de noche. ¿Por dónde empiezas?',
      steps: ['Qué: LED a 10 mA con menos de cierta luz. Pila de 5 V.', 'Bloques: sensor de luz → decisión → LED.', 'Del final al principio: LED, (5 − 1,9) / 0,01 = 310 Ω. Un NPN lo controla con 1 mA de base.', 'Sensor: un fotodiodo y una resistencia que, con luz, le quiten la corriente a la base.', 'Móntalo en «Proyectos» y mídelo. Está preparado para ti.'],
    },
    why: 'Aquí dejas de seguir instrucciones. Con las mismas veinte piezas puedes hacer cosas que no existen todavía.',
    deep: [
      'Presupuesto de consumo: haz una tabla con cada parte, su corriente y qué parte del tiempo está encendida. Un chip que despierta 1 ms cada segundo gasta mil veces menos que despierto.',
      'Diseño para el peor caso: repite las cuentas con la pila gastada, la resistencia un 5 % más alta y 40 °C de calor. Si aún cumple, es un buen diseño. Las prácticas del taller lo comprueban con sus condiciones.',
    ],
    check: {
      ask: '¿Qué escribes lo primero al empezar un proyecto?',
      options: ['Qué tiene que cumplir, con números', 'La lista de piezas', 'El programa'],
      why: 'Sin una meta medible no puedes saber si has terminado.',
    },
    exam: (pick) => {
      const cap = pick([600, 1000, 2500])
      const on = pick([20, 50, 100])
      const d = pick([1, 5, 10])
      const avg = (on * d) / 100
      return { text: `Un aparato gasta ${on} mA, pero solo está encendido el ${d} % del tiempo. ¿Cuántas horas dura con ${cap} mAh?`, answer: cap / avg, unit: 'h', why: `De media gasta ${fmt(avg * 1e-3, 'A')}. ${cap} / ${String(avg).replace('.', ',')} = ${fmt(cap / avg, '').trim()} h.` }
    },
    practices: ['consumo', 'alarma-bateria', 'reinicio'],
  },
]
