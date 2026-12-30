import { fmt } from '../circuit/format'
import { DOWN, ground, load, R, rail } from '../practices/kit'
import type { Circuit, Part } from '../circuit/types'
import type { Lesson } from './types'

const LAMP = { ...DOWN, value: 30, label: 'Bombilla' }

/** Pila, algo en serie y masa: el circuito más pequeño posible. */
const loop = (volts: number, ...parts: Part[]): Circuit => ({
  parts: [rail('V', 6, 6, { value: volts, label: 'Pila' }), ...parts, ground('G', 16, 14)],
  wires: [
    ['V.o', `${parts[0].id}.a`],
    ...parts.slice(1).map((p, i): [string, string] => [`${parts[i].id}.b`, `${p.id}.a`]),
    [`${parts[parts.length - 1].id}.b`, 'G.g'],
  ],
})
const sw = (id: string, x: number, y: number, more: Partial<Part> = {}): Part => ({ id, kind: 'SW', x, y, fixed: true, sealed: true, on: true, ...more })

export const electricidad: Lesson[] = [
  {
    id: 'corriente',
    title: 'Corriente',
    question: '¿Qué es la electricidad?',
    photo: 'CABLE',
    hook: 'Un tubo lleno de canicas: empujas una y sale otra por el fondo.',
    idea: [
      'Imagina un tubo lleno de canicas, sin un solo hueco. Metes una canica por un lado y, al instante, cae otra por el otro lado. No ha cruzado el tubo la tuya: se han empujado todas a la vez.',
      'Un cable es ese tubo. Las canicas son los electrones, y ya estaban dentro del cobre antes de que llegaras. La pila no los fabrica: solo los empuja.',
      'La corriente es cuántas canicas pasan por un punto cada segundo. Muchas canicas, mucha corriente. Y si cortas el tubo, se paran todas.',
    ],
    breaks: 'Las canicas se caerían por un tubo roto. Los electrones no salen al aire: por eso un enchufe vacío no gotea.',
    tryIt: 'Sube el empuje de la pila y mira cómo corre el agua. Luego corta el circuito.',
    play: {
      circuit: loop(3, sw('S', 11, 6, { label: 'Corte' }), load('B', 16, 10, LAMP)),
      sliders: [
        { label: 'Pila', unit: 'V', min: 0, max: 9, step: 0.5, start: 3, set: (v) => ({ V: { value: v } }) },
        { label: 'Circuito', unit: '', min: 0, max: 1, start: 1, names: ['Cortado', 'Unido'], set: (v) => ({ S: { on: v === 1 } }) },
      ],
      reads: [
        { label: 'Corriente', unit: 'A', get: (at) => at({ i: 'B' }) },
        { label: 'Trillones de electrones por segundo', unit: '', get: (at) => (at({ i: 'B' }) * 6.24) },
      ],
      water: (at, [v, on]) => ({
        kind: 'tubo', flow: at({ i: 'B' }) / 0.3, push: v / 9, open: on ? 0.8 : 0,
        note: !on ? 'Un solo corte y se para todo el circuito, no solo ese trozo.' : v === 0 ? 'Sin empuje, las gotas están ahí pero no se mueven.' : 'La misma agua da vueltas: nada se gasta por el camino.',
      }),
      goal: { text: 'Consigue 200 mA', by: [6, 1], ok: ([i]) => Math.abs(i - 0.2) < 0.005 },
    },
    inside: [
      'En el cobre, cada átomo suelta un electrón que queda libre para moverse por todo el metal. En el plástico no hay electrones sueltos: por eso la funda no conduce.',
      'Los electrones van lentísimos. Con 1 A en un cable de 1 mm² avanzan unos 0,07 mm por segundo. Lo que viaja casi a la velocidad de la luz es el empujón, igual que en el tubo de canicas.',
      'La corriente se mide en amperios (A). Un LED usa 0,01 A; un móvil cargando, 2 A; un horno, 10 A.',
    ],
    formulas: [
      { f: 'I = Q / t', d: 'Corriente: la carga que pasa, en culombios, dividida entre los segundos que tarda.' },
      { f: '1 A = 1 C/s', d: 'Un culombio son 6,24 trillones de electrones. Se cuentan por paquetes, como los huevos por docenas.' },
    ],
    example: {
      ask: 'Una batería marca 2000 mAh. ¿Cuánto dura si el aparato pide 100 mA?',
      steps: ['mAh son miliamperios por hora: ya es corriente × tiempo.', '2000 mAh ÷ 100 mA = 20 h.', 'En la práctica algo menos, porque la batería no se deja vaciar del todo.'],
    },
    made: [
      'El cobre se saca de la mina con menos de un 1 % de metal. Se funde y luego se purifica con electricidad hasta el 99,99 %, porque cada impureza estorba a los electrones.',
      'Después se estira a través de agujeros cada vez más pequeños hasta que es un hilo. Los cables flexibles llevan muchos hilos finos en vez de uno gordo: se doblan sin partirse.',
    ],
    why: 'Todo lo que verás después, desde un LED hasta una GPU, consiste en decidir por dónde pasa esta corriente, cuánta y cuándo.',
    deep: [
      'Por costumbre, la corriente se dibuja del más al menos. Los electrones van al revés: el signo se eligió unos 150 años antes de descubrirlos. Para calcular da igual, mientras uses siempre el mismo sentido.',
      'La velocidad de los electrones sale de v = I / (n · q · A), con n = 8,5 × 10²⁸ electrones por m³ en el cobre. Pon 1 A y 1 mm² y te saldrán esos 0,07 mm/s.',
    ],
    check: {
      ask: 'Cortas el cable de vuelta, el que va de la bombilla al negativo. ¿Qué pasa?',
      options: ['Se apaga: hace falta un camino cerrado', 'Sigue encendida: la corriente ya llegó a la bombilla', 'Luce la mitad'],
      why: 'Si la canica del final no puede salir, ninguna puede avanzar.',
    },
    exam: (pick) => {
      const cap = pick([500, 1000, 2000, 3000])
      const i = pick([20, 50, 100, 250])
      return { text: `Una batería de ${cap} mAh alimenta un aparato que pide ${i} mA. ¿Cuántas horas dura?`, answer: cap / i, unit: 'h', why: `${cap} mAh ÷ ${i} mA = ${cap / i} h.` }
    },
    practices: ['corriente', 'consumo'],
  },
  {
    id: 'voltaje',
    title: 'Voltaje',
    question: '¿Qué es el voltaje?',
    photo: 'PILA',
    hook: 'La altura del tobogán: cuanto más alto, con más ganas bajas.',
    idea: [
      'Piensa en un tobogán. Lo que te hace bajar no es estar alto, sino que un extremo esté más alto que el otro. Un tobogán tumbado en el suelo no te lleva a ninguna parte.',
      'El voltaje es esa diferencia de altura, pero para la electricidad. La pila es el ascensor que sube las canicas arriba; ellas bajan solas por el circuito y vuelven.',
      'Por eso una pila tiene dos puntas y el voltaje siempre se mide entre dos sitios. Preguntar «¿cuántos voltios hay en este cable?» es como preguntar «¿cuánto más alto es Juan?». ¿Más alto que quién?',
    ],
    breaks: 'En un tobogán llegas abajo con velocidad. Los electrones no: toda la energía de la bajada se la van dejando al circuito en forma de luz, calor o movimiento.',
    tryIt: 'Abre el circuito y fíjate: no pasa corriente, pero el voltaje sigue ahí, esperando en el corte.',
    play: {
      circuit: loop(9, sw('S', 11, 6, { label: 'Interruptor' }), load('B', 16, 10, { ...LAMP, value: 100 })),
      sliders: [
        { label: 'Interruptor', unit: '', min: 0, max: 1, start: 1, names: ['Abierto', 'Cerrado'], set: (v) => ({ S: { on: v === 1 } }) },
        { label: 'Pila', unit: 'V', min: 1.5, max: 9, step: 1.5, start: 9, set: (v) => ({ V: { value: v } }) },
      ],
      reads: [
        { label: 'Corriente', unit: 'A', get: (at) => at({ i: 'B' }) },
        { label: 'Voltaje en el interruptor', unit: 'V', get: (at) => at({ v: ['S.a', 'S.b'] }) },
        { label: 'Voltaje en la bombilla', unit: 'V', get: (at) => at({ v: 'B.a' }) },
      ],
      water: (at, [on, v]) => ({
        kind: 'tubo', flow: at({ i: 'B' }) / 0.09, push: v / 9, open: on ? 0.8 : 0,
        note: on ? 'Cerrado: toda la altura se gasta en la bombilla.' : 'Abierto: la bomba empuja igual, pero el agua choca con el tapón. Toda la altura está en el corte.',
      }),
      goal: { text: 'Pon la bombilla a 6 V', by: [1, 6], ok: ([, , v]) => Math.abs(v - 6) < 0.05 },
    },
    inside: [
      'Dentro de una pila hay una reacción química que arranca electrones de una punta y los amontona en la otra. Los electrones se repelen, así que los amontonados están deseando volver.',
      'Una pila alcalina da 1,5 V porque esa es la fuerza de su química: zinc con dióxido de manganeso. Una de litio da unos 3 V. Para tener más, se ponen en fila y los voltios se suman: dentro de una pila de 9 V hay seis de 1,5 V.',
      'El punto que tomamos como suelo se llama masa y vale 0 V. Es un acuerdo, como el nivel del mar.',
    ],
    formulas: [
      { f: 'V = E / Q', d: 'Un voltio es la energía que lleva cada culombio: 1 V = 1 julio por culombio.' },
      { f: 'V_total = V_1 + V_2 + …', d: 'Las pilas en fila, + con −, suman sus voltios.' },
    ],
    example: {
      ask: 'Un mando lleva dos pilas AA en fila. ¿Qué voltaje recibe? ¿Y si pones una al revés?',
      steps: ['En fila: 1,5 V + 1,5 V = 3 V.', 'Una al revés empuja en contra: 1,5 V − 1,5 V = 0 V.', 'Por eso el mando no hace nada cuando colocas mal una sola pila.'],
    },
    made: [
      'Una pila alcalina es una lata de acero. Dentro va un anillo negro de dióxido de manganeso, un papel que separa y una pasta de zinc en el centro, todo mojado con un líquido alcalino. El clavo del medio recoge los electrones.',
      'El papel es lo más delicado: deja pasar iones, pero no electrones. Si se rompe, la pila se descarga sola por dentro.',
    ],
    why: 'El voltaje decide si algo funciona, no funciona o se rompe. Un chip de 3,3 V no enciende con 1,5 V y se muere con 9 V.',
    deep: [
      'La pila no es perfecta: por dentro tiene una pequeña resistencia. Al pedirle mucha corriente, parte de sus voltios se quedan dentro. Por eso una pila gastada marca 1,4 V en vacío y se hunde al conectar el motor.',
      'Ese hundimiento es la causa de muchos reinicios misteriosos. En el taller lo verás en el robot: al arrancar los motores, el voltaje cae y el chip se apaga.',
    ],
    check: {
      ask: 'Un pájaro se posa en un cable de 20 000 V y no le pasa nada. ¿Por qué?',
      options: ['Sus dos patas están al mismo voltaje', 'Sus patas son aislantes', 'El cable lleva funda gruesa'],
      why: 'Está muy alto, pero no hay diferencia entre una pata y la otra: su tobogán está plano.',
    },
    exam: (pick) => {
      const n = pick([2, 3, 4, 6, 8])
      const v = pick([1.5, 1.2, 3.7])
      return { text: `Pones ${n} pilas de ${fmt(v, 'V')} en fila, todas en el mismo sentido. ¿Qué voltaje tienes?`, answer: n * v, unit: 'V', why: `En fila se suman: ${n} × ${fmt(v, 'V')} = ${fmt(n * v, 'V')}.` }
    },
    practices: ['pila-reloj', 'reinicio', 'usb-c'],
  },
  {
    id: 'resistencia',
    title: 'Resistencia',
    question: '¿Qué hace una resistencia?',
    photo: 'R',
    hook: 'Un pasillo estrecho: cuanto más estrecho, menos gente pasa.',
    idea: [
      'Es la hora del recreo y toda la clase quiere salir. Por una puerta ancha salen todos de golpe. Por un pasillo estrecho van en fila, despacio y rozándose.',
      'Una resistencia es ese pasillo estrecho para la electricidad. No la bloquea: la frena. Y como los electrones se rozan con todo, el pasillo se calienta.',
      'La ponemos a propósito. Sin ella, un LED recibiría una avalancha y se quemaría en un segundo.',
    ],
    breaks: 'Un pasillo estrecho te hace llegar tarde. En un circuito, la resistencia frena a la vez toda la corriente, la de antes y la de después.',
    tryIt: 'Haz el pasillo más estrecho y más ancho. La pila empuja siempre igual.',
    play: {
      circuit: loop(5, R('R1', 16, 10, { ...DOWN, value: 220, fixed: true, p: { pmax: 100 } })),
      sliders: [{ label: 'Resistencia', unit: 'Ω', min: 100, max: 10000, log: true, start: 220, set: (v) => ({ R1: { value: v } }) }],
      reads: [{ label: 'Corriente', unit: 'A', get: (at) => at({ i: 'R1' }) }],
      curve: { read: 0, title: 'Corriente según la resistencia' },
      water: (at, [r]) => ({
        kind: 'tubo', flow: at({ i: 'R1' }) / 0.05, push: 0.55, open: 1 - Math.log10(r / 100) / 2.3,
        note: r > 3000 ? 'Casi cerrado: pasa un hilito.' : r < 200 ? 'Muy ancho: pasa mucho.' : 'El doble de resistencia deja pasar la mitad.',
      }),
      goal: { text: 'Deja pasar 5 mA', by: [1000], ok: ([i]) => Math.abs(i - 0.005) < 0.0002 },
    },
    inside: [
      'Dentro del metal, los electrones chocan con los átomos que vibran. En cada choque dejan algo de energía, y eso es el calor.',
      'Un material largo y fino resiste más que uno corto y gordo, igual que una pajita larga cuesta más de sorber que una corta y ancha.',
      'Se mide en ohmios (Ω). Un cable corto tiene centésimas; una resistencia de las que usarás, entre 100 Ω y 1 MΩ; tu cuerpo seco, decenas de miles.',
    ],
    formulas: [
      { f: 'R = ρ · L / A', d: 'ρ (ro) depende del material; L es lo larga que es y A, el grosor.' },
      { f: 'I = V / R', d: 'Con el mismo empuje, el doble de resistencia deja pasar la mitad.' },
    ],
    example: {
      ask: 'Lees las bandas rojo, rojo, marrón y oro. ¿Cuánto vale?',
      steps: ['Las dos primeras son cifras: rojo = 2, rojo = 2 → 22.', 'La tercera dice cuántos ceros se añaden: marrón = 1 → 220 Ω.', 'Oro: puede desviarse un 5 %, así que medirá entre 209 y 231 Ω.'],
    },
    made: [
      'Sobre un cilindro de cerámica se deposita una película de carbón o de metal finísima. Luego un láser le talla una espiral: el camino se hace más largo y más fino hasta que da el valor exacto.',
      'Se le ponen dos tapas, dos patas y pintura. Las diminutas que verás en una placa son lo mismo en plano: una pasta resistiva impresa y recortada con láser.',
    ],
    why: 'Es la pieza más usada para proteger, repartir voltaje y dar tiempo a otras. Un teléfono lleva cientos.',
    deep: [
      'La resistencia cambia con la temperatura: el metal caliente estorba más. Una bombilla de filamento apagada tiene unas diez veces menos resistencia que encendida, y por eso suelen fundirse justo al encenderlas.',
      'Hay piezas que lo aprovechan: un termistor cambia mucho de valor con el calor y sirve de termómetro.',
    ],
    check: {
      ask: 'Cambias una resistencia de 1 kΩ por una de 2 kΩ con la misma pila. ¿Qué le pasa a la corriente?',
      options: ['Baja a la mitad', 'Sube al doble', 'No cambia: la pila es la misma'],
      why: 'Mismo empuje, pasillo el doble de difícil: pasa la mitad.',
    },
    exam: (pick) => {
      const [name, a] = pick([['marrón', 1], ['rojo', 2], ['amarillo', 4]] as [string, number][])
      const [name2, b] = pick([['negro', 0], ['rojo', 2], ['violeta', 7]] as [string, number][])
      const [mult, m] = pick([['marrón', 10], ['rojo', 100], ['naranja', 1000]] as [string, number][])
      const v = (a * 10 + b) * m
      return { text: `Bandas: ${name}, ${name2}, ${mult}. ¿Cuántos ohmios son? (negro 0, marrón 1, rojo 2, naranja 3, amarillo 4, violeta 7)`, answer: v, unit: 'Ω', why: `Cifras ${a} y ${b} → ${a * 10 + b}. La tercera añade ${Math.log10(m)} ${m === 10 ? 'cero' : 'ceros'}: ${fmt(v, 'Ω')}.` }
    },
    practices: ['led-estado', 'boton', 'dac'],
  },
  {
    id: 'ohm',
    title: 'Ley de Ohm',
    question: '¿Cómo calculo cuánta corriente pasa?',
    sign: 'V = I · R',
    hook: 'La única fórmula que usarás todos los días.',
    idea: [
      'Una manguera, un grifo y tu dedo. Si abres más el grifo, sale más agua. Si aprietas el dedo en la punta, sale menos. No hay nada más que entender: la ley de Ohm dice eso mismo con números.',
      'El grifo es el voltaje (V), tu dedo es la resistencia (R) y el agua que sale es la corriente (I).',
      'Lo útil es que, si sabes dos de las tres cosas, siempre puedes calcular la que falta.',
    ],
    breaks: 'Vale para resistencias y cables. Un LED o un transistor no la siguen: con un poco más de voltaje dejan pasar muchísima más corriente.',
    tryIt: 'Consigue 20 mA. Después cambia el voltaje y consigue los mismos 20 mA con otra resistencia.',
    play: {
      circuit: loop(5, R('R1', 16, 10, { ...DOWN, value: 470, fixed: true, p: { pmax: 100 } })),
      sliders: [
        { label: 'Voltaje', unit: 'V', min: 0, max: 12, step: 0.5, start: 5, set: (v) => ({ V: { value: v } }) },
        { label: 'Resistencia', unit: 'Ω', min: 100, max: 2000, step: 10, start: 470, set: (v) => ({ R1: { value: v } }) },
      ],
      reads: [{ label: 'Corriente', unit: 'A', get: (at) => at({ i: 'R1' }) }],
      curve: { read: 0, title: 'Corriente según el voltaje' },
      water: (at, [v, r]) => ({ kind: 'tubo', flow: at({ i: 'R1' }) / 0.05, push: v / 12, open: 1 - Math.log10(r / 100) / 1.7, note: `${fmt(v, 'V')} ÷ ${fmt(r, 'Ω')} = ${fmt(v / r, 'A')}` }),
      goal: { text: 'Consigue 20 mA', by: [5, 250], ok: ([i]) => Math.abs(i - 0.02) < 0.0004 },
    },
    inside: [
      'Mira la gráfica al mover la resistencia: siempre es una recta que sale del cero. Con el doble de voltaje, el doble de corriente. Eso es ser proporcional.',
      'La resistencia es lo tumbada que está esa recta. Con poca resistencia, la recta es empinada: un poco de voltaje ya mueve mucha corriente.',
    ],
    formulas: [
      { f: 'V = I · R', d: 'Voltios = amperios × ohmios.' },
      { f: 'I = V / R', d: 'Para saber cuánta corriente va a pasar.' },
      { f: 'R = V / I', d: 'Para elegir la resistencia que pones.' },
    ],
    example: {
      ask: 'Tienes 5 V y quieres que pasen 10 mA por una resistencia. ¿Cuál pones?',
      steps: ['Pasa los miliamperios a amperios: 10 mA = 0,01 A.', 'R = V / I = 5 / 0,01 = 500 Ω.', 'De 500 Ω no venden. Coge la más cercana por arriba, 510 Ω: pasarán 9,8 mA.'],
    },
    why: 'Con esta cuenta eliges resistencias, detectas cortocircuitos y sabes si algo se va a quemar antes de encenderlo.',
    deep: [
      'Truco para no convertir unidades: voltios entre kiloohmios da miliamperios. 5 V / 2,2 kΩ = 2,27 mA, sin escribir ceros.',
      'Para las piezas que no siguen una recta se usa la resistencia dinámica: la inclinación de la curva en el punto donde estás trabajando. Es la misma idea, mirada con lupa.',
    ],
    check: {
      ask: 'Tocas los dos polos de una pila de 9 V con un cable de 0,1 Ω. ¿Qué dice la ley de Ohm?',
      options: ['Pasarían 90 A, si la pila pudiera darlos', 'Pasan 0,9 A', 'No pasa nada: el cable no resiste'],
      why: '9 / 0,1 = 90 A. La pila no llega a tanto por su resistencia interna, pero se calienta mucho. Eso es un cortocircuito.',
    },
    exam: (pick) => {
      const v = pick([3.3, 5, 9, 12])
      const r = pick([220, 330, 1000, 2200, 4700])
      return pick([
        { text: `Pones ${fmt(v, 'V')} en una resistencia de ${fmt(r, 'Ω')}. ¿Cuánta corriente pasa?`, answer: v / r, unit: 'A', why: `I = V / R = ${fmt(v, 'V')} / ${fmt(r, 'Ω')} = ${fmt(v / r, 'A')}.` },
        { text: `Por una resistencia de ${fmt(r, 'Ω')} pasan 2 mA. ¿Qué voltaje hay entre sus patas?`, answer: 0.002 * r, unit: 'V', why: `V = I · R = 0,002 × ${r} = ${fmt(0.002 * r, 'V')}.` },
      ])
    },
    practices: ['led-estado', 'usb-c', 'corriente'],
  },
  {
    id: 'potencia',
    title: 'Potencia y calor',
    question: '¿Por qué se queman las cosas?',
    sign: 'P = V · I',
    hook: 'Una piedrita desde un tejado o un ladrillo desde un palmo.',
    idea: [
      'Que te caiga encima una piedrita desde muy alto duele. Que te caiga un ladrillo desde un palmo, también. Cuenta la altura y cuenta el peso: importan las dos cosas juntas.',
      'La potencia es eso: el voltaje (altura) por la corriente (cantidad). Dice cuánta energía suelta una pieza cada segundo.',
      'Esa energía tiene que ir a algún sitio. En un LED, a luz; en un motor, a movimiento; en una resistencia, toda a calor. Si entra más calor del que la pieza puede echar al aire, se quema.',
    ],
    breaks: 'El golpe es un instante. La potencia es continua: una pieza puede aguantar mucho un milisegundo y morir si dura un minuto.',
    tryIt: 'Baja la resistencia hasta que se queme. Es la única manera gratis de aprenderlo.',
    play: {
      circuit: loop(5, R('R1', 16, 10, { ...DOWN, value: 1000, fixed: true })),
      sliders: [
        { label: 'Resistencia', unit: 'Ω', min: 20, max: 1000, step: 1, start: 1000, set: (v) => ({ R1: { value: v } }) },
        { label: 'Voltaje', unit: 'V', min: 1, max: 12, step: 0.5, start: 5, set: (v) => ({ V: { value: v } }) },
      ],
      reads: [
        { label: 'Potencia', unit: 'W', get: (at) => at({ p: 'R1' }) },
        { label: 'Corriente', unit: 'A', get: (at) => at({ i: 'R1' }) },
      ],
      curve: { read: 0, title: 'Potencia según la resistencia' },
      goal: { text: 'Con 5 V, baja la resistencia todo lo posible sin pasar de 0,25 W', by: [100, 5], ok: ([p], [, v]) => v === 5 && p <= 0.2501 && p > 0.24 },
    },
    inside: [
      'Se mide en vatios (W). 1 W es 1 julio cada segundo. Una resistencia normal de patas aguanta 0,25 W; una plana diminuta de las placas, 0,1 W o menos.',
      'Las piezas grandes aguantan más por una razón sencilla: tienen más piel para echar calor al aire. Un disipador es solo eso, piel de más.',
    ],
    formulas: [
      { f: 'P = V · I', d: 'La potencia de cualquier pieza, sea la que sea.' },
      { f: 'P = I² · R', d: 'En una resistencia, si conoces la corriente. El doble de corriente calienta cuatro veces más.' },
      { f: 'P = V² / R', d: 'En una resistencia, si conoces el voltaje.' },
    ],
    example: {
      ask: '¿Aguanta una resistencia de 100 Ω y 0,25 W conectada a 5 V? ¿Y a 12 V?',
      steps: ['A 5 V: P = 5² / 100 = 0,25 W. Está justo en el límite.', 'A 12 V: P = 12² / 100 = 1,44 W. Casi seis veces lo que aguanta: se quema.', 'Costumbre sana: quédate en la mitad de lo que aguanta.'],
    },
    why: 'El calor es el límite de casi todo. Un procesador no va más rápido porque no se le puede sacar más calor.',
    deep: [
      'La temperatura se calcula como si fuera un circuito: T = T_aire + P · R_th. La resistencia térmica R_th se mide en °C por vatio. Un transistor con 60 °C/W que disipa 1 W se pone 60 °C por encima del aire.',
      'La red eléctrica usa cientos de miles de voltios por esta misma cuenta: para llevar la misma potencia con más voltaje hace falta menos corriente, y el calor de los cables va con el cuadrado de la corriente.',
    ],
    check: {
      ask: 'Doblas la corriente que pasa por una resistencia. ¿Cuánto más calienta?',
      options: ['Cuatro veces más', 'El doble', 'Lo mismo'],
      why: 'P = I² · R: al doblar la corriente también se dobla el voltaje, y se multiplican los dos.',
    },
    exam: (pick) => {
      const v = pick([5, 9, 12])
      const r = pick([47, 100, 220, 470])
      return { text: `Conectas ${fmt(r, 'Ω')} a ${v} V. ¿Cuánta potencia disipa?`, answer: (v * v) / r, unit: 'W', why: `P = V² / R = ${v * v} / ${r} = ${fmt((v * v) / r, 'W')}. ${(v * v) / r > 0.25 ? 'Una resistencia de 0,25 W se quema.' : 'Una de 0,25 W aguanta.'}` }
    },
    practices: ['regulador', 'corriente', 'contrafase'],
  },
  {
    id: 'paralelo',
    title: 'Serie y paralelo',
    question: '¿Cómo se conectan las piezas?',
    sign: 'R₁ ∥ R₂',
    hook: 'Una caja en el súper o varias cajas abiertas.',
    idea: [
      'En serie es una sola fila que pasa por dos cajas del súper, una detrás de otra. Todos pasan por las dos y se tarda la suma.',
      'En paralelo es abrir una segunda caja al lado. La gente se reparte y, en total, sale más gente por minuto. Aunque la caja nueva sea lentísima, siempre ayuda.',
      'Los enchufes de tu casa están en paralelo: cada aparato tiene su propio camino. Las luces de Navidad antiguas estaban en serie: se fundía una y se apagaban todas.',
    ],
    breaks: 'La gente elige la fila más corta. La corriente no elige: se reparte por todas a la vez, más por donde es más fácil.',
    tryIt: 'Abre el segundo camino. El primero no se entera, pero la pila trabaja más.',
    play: {
      circuit: {
        parts: [
          rail('V', 6, 6, { value: 9, label: 'Pila' }),
          R('R1', 13, 10, { ...DOWN, value: 1000, fixed: true, p: { pmax: 100 } }),
          sw('S', 17, 6, { label: 'Caja 2' }),
          R('R2', 21, 10, { ...DOWN, value: 1000, fixed: true, p: { pmax: 100 } }),
          ground('G', 13, 14),
        ],
        wires: [['V.o', 'R1.a'], ['R1.a', 'S.a'], ['S.b', 'R2.a'], ['R1.b', 'G.g'], ['R2.b', 'G.g']],
      },
      sliders: [
        { label: 'Segundo camino', unit: '', min: 0, max: 1, start: 0, names: ['Cerrado', 'Abierto'], set: (v) => ({ S: { on: v === 1 } }) },
        { label: 'Resistencia R2', unit: 'Ω', min: 200, max: 10000, log: true, start: 1000, set: (v) => ({ R2: { value: v } }) },
      ],
      reads: [
        { label: 'Por R1', unit: 'A', get: (at) => at({ i: 'R1' }) },
        { label: 'Por R2', unit: 'A', get: (at) => at({ i: 'R2' }) },
        { label: 'Da la pila', unit: 'A', get: (at) => at({ i: 'R1' }) + at({ i: 'R2' }) },
        { label: 'Las dos equivalen a', unit: 'Ω', get: (at) => 9 / (at({ i: 'R1' }) + at({ i: 'R2' })) },
      ],
      water: (at, [on, r]) => ({
        kind: 'ramas', flow: at({ i: 'R1' }) / 0.03, side: at({ i: 'R2' }) / 0.03, push: 0.7, open: on ? 1 - Math.log10(r / 200) / 2 : 0,
        note: on ? 'Dos caminos a la vez: en total pasa más agua que por uno solo.' : 'Un solo camino.',
      }),
      goal: { text: 'Haz que las dos juntas valgan 500 Ω', by: [1, 1000], ok: ([, , , r], [on]) => on === 1 && Math.abs(r - 500) < 12 },
    },
    inside: [
      'En serie pasa la misma corriente por todas las piezas y el voltaje se reparte. En paralelo todas reciben el mismo voltaje y lo que se reparte es la corriente.',
      'Para saber cómo están dos piezas, sigue el camino con el dedo. Si para ir de una a otra no hay ningún cruce, están en serie. Si comparten los dos extremos, en paralelo.',
    ],
    formulas: [
      { f: 'R_serie = R_1 + R_2', d: 'En serie se suman: siempre da más que la mayor.' },
      { f: 'R_par = R_1 · R_2 / (R_1 + R_2)', d: 'En paralelo, producto entre suma: siempre da menos que la menor.' },
    ],
    example: {
      ask: 'Necesitas 500 Ω y solo tienes resistencias de 1 kΩ. ¿Qué haces?',
      steps: ['En serie: 1000 + 1000 = 2000 Ω. No sirve.', 'En paralelo: 1000 × 1000 / 2000 = 500 Ω.', 'Dos iguales en paralelo siempre dan la mitad.'],
    },
    why: 'Cualquier circuito, por complicado que parezca, se simplifica juntando trozos en serie y en paralelo hasta que queda una sola resistencia.',
    deep: [
      'En paralelo es más cómodo pensar en lo contrario de la resistencia: lo fácil que es pasar. Se llama conductancia, G = 1 / R, y en paralelo las conductancias simplemente se suman.',
      'Con condensadores pasa al revés: en paralelo se suman y en serie dan menos. Lo verás cuando llegues a ellos.',
    ],
    check: {
      ask: 'Enchufas otro aparato en la misma regleta. ¿Qué pasa con la corriente que sale de la pared?',
      options: ['Sube: hay un camino más', 'Baja: hay más resistencia', 'Se reparte la misma entre los dos'],
      why: 'Cada camino nuevo se suma. Por eso una regleta con demasiados aparatos se calienta.',
    },
    exam: (pick) => {
      const a = pick([1000, 2200, 4700])
      const b = pick([1000, 3300, 10000])
      const r = (a * b) / (a + b)
      return { text: `¿Cuánto valen ${fmt(a, 'Ω')} y ${fmt(b, 'Ω')} en paralelo?`, answer: r, unit: 'Ω', why: `Producto entre suma: ${fmt(r, 'Ω')}. Sale menos que la menor, como tiene que ser.` }
    },
    practices: ['dac', 'scanline', 'bicolor'],
  },
]
