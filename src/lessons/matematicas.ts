import { fmt } from '../circuit/format'
import { DOWN, ground, pin, R, rail } from '../practices/kit'
import type { Lesson } from './types'

const fixed = { fixed: true, p: { pmax: 100 } }

export const matematicas: Lesson[] = [
  {
    id: 'prefijos',
    title: 'Kilo, mili, micro',
    question: '¿Qué son k, m, µ y n?',
    sign: '10⁻⁶',
    hook: 'Apodos para no escribir ceros.',
    idea: [
      'Nadie dice «vivo a 5 000 000 milímetros del cole». Dices «a 5 kilómetros» y se entiende. Kilo es un apodo que significa mil.',
      'En electrónica hay cosas enormes y cosas diminutas a la vez, así que usamos apodos en las dos direcciones: kilo y mega para lo grande; mili, micro, nano y pico para lo pequeño.',
      'Cada apodo es un escalón de mil. Subir un escalón es correr la coma tres sitios. No hay más.',
    ],
    breaks: 'En informática, a veces kilo son 1024 en vez de 1000. En electrónica siempre son 1000.',
    tryIt: 'Recorre la escalera de punta a punta y fíjate en qué cosas viven en cada escalón.',
    play: 'escala',
    inside: [
      'Escribir 10³ es una forma corta de decir «un 1 con tres ceros». El número pequeño de arriba, el exponente, cuenta los ceros. Si es negativo, cuenta cuántos sitios se corre la coma hacia la izquierda: 10⁻³ = 0,001.',
      'La gracia está en multiplicar: solo hay que sumar los exponentes. Y al dividir, restarlos. 10³ × 10⁻⁶ = 10⁻³. Traducido: kilo por micro da mili.',
    ],
    formulas: [
      { f: '10ᵃ · 10ᵇ = 10ᵃ⁺ᵇ', d: 'Multiplicar es sumar ceros.' },
      { f: 'k · µ = m', d: 'kΩ × µF da milisegundos. Lo usarás con cada condensador.' },
      { f: 'V / kΩ = mA', d: 'Voltios entre kiloohmios da miliamperios, sin tocar un cero.' },
    ],
    example: {
      ask: '¿Cuánto es 4,7 kΩ × 100 nF?',
      steps: ['Separa los números de los apodos: 4,7 × 100 = 470.', 'Los apodos: kilo (10³) × nano (10⁻⁹) = 10⁻⁶, micro.', 'Resultado: 470 µs. Casi medio milisegundo.'],
    },
    why: 'Confundir micro con nano es equivocarse por mil. Es el error más común al montar un circuito y se evita con esta escalera.',
    deep: [
      'Los apodos solo van de mil en mil para que el número de delante quede siempre entre 1 y 999. Por eso se escribe 47 kΩ y no 0,047 MΩ. Se llama notación de ingeniería.',
      'En los esquemas verás 4k7 en vez de 4,7k. La letra hace de coma, porque una coma impresa se borra o se confunde con una mota de polvo.',
      'Los condensadores llevan un código de tres cifras en picofaradios: 104 es 10 seguido de 4 ceros = 100 000 pF = 100 nF.',
    ],
    check: {
      ask: '¿Cuál es más grande?',
      options: ['0,1 µF', '47 nF', '4700 pF'],
      why: 'En nanofaradios: 100, 47 y 4,7. Pasa siempre todo al mismo apodo antes de comparar.',
    },
    exam: (pick) => {
      const r = pick([1, 2.2, 4.7, 10, 47])
      const c = pick([10, 100, 470])
      const t = r * 1e3 * c * 1e-9
      return { text: `¿Cuánto es ${fmt(r * 1e3, 'Ω')} × ${fmt(c * 1e-9, 'F')}, en segundos? Puedes escribirlo con apodo: 47u, 1m…`, answer: t, unit: 's', why: `${String(r).replace('.', ',')} × ${c} = ${String(Number((r * c).toPrecision(4))).replace('.', ',')}, y kilo × nano = micro: ${fmt(t, 's')}.` }
    },
    practices: ['reset', 'boton', 'pitido'],
  },
  {
    id: 'despejar',
    title: 'Despejar',
    question: '¿Cómo le doy la vuelta a una fórmula?',
    sign: 'x = ?',
    hook: 'Una balanza: lo que haces en un lado, lo haces en el otro.',
    idea: [
      'Una fórmula es una balanza en equilibrio. Lo que hay a la izquierda pesa lo mismo que lo de la derecha.',
      'Si quitas media manzana de un plato, tienes que quitar media del otro o se cae. Mientras hagas lo mismo a los dos lados, sigue en equilibrio.',
      'Despejar es ir quitando cosas de alrededor de lo que buscas hasta que se quede solo en su plato.',
    ],
    breaks: 'Hay una cosa prohibida: dividir entre cero. Ahí la balanza deja de tener sentido.',
    tryIt: 'Tapa con el dedo lo que buscas. Lo que queda a la vista es la cuenta que tienes que hacer.',
    play: 'tapa',
    inside: [
      'Cada operación tiene su contraria. Si algo está sumando, se va restando. Si está multiplicando, se va dividiendo. Si está al cuadrado, se va con una raíz.',
      'El orden importa: primero quita lo que está más lejos de la incógnita, como si te quitaras los zapatos antes que los calcetines.',
    ],
    formulas: [
      { f: 'V = I · R  →  R = V / I', d: 'La I multiplica a R: pasa dividiendo.' },
      { f: 'V_pila = V_LED + I · R  →  R = (V_pila − V_LED) / I', d: 'Primero se quita lo que suma, luego lo que multiplica. Es la cuenta de todos los LED.' },
      { f: 'P = V² / R  →  V = √(P · R)', d: 'El cuadrado se quita con una raíz, y al final.' },
    ],
    example: {
      ask: 'Un LED rojo pide 2 V y quieres 10 mA con una pila de 5 V. ¿Qué resistencia va en serie?',
      steps: ['Escribe la balanza: 5 = 2 + 0,01 · R.', 'Quita 2 de cada lado: 3 = 0,01 · R.', 'Divide los dos lados entre 0,01: R = 300 Ω.', 'Comprueba siempre poniendo el resultado en la fórmula: 2 + 0,01 × 300 = 5. Correcto.'],
    },
    why: 'Las fórmulas vienen escritas de una manera, pero tú casi nunca buscas la letra de la izquierda. Con esto te sobran la mitad de las fórmulas.',
    deep: [
      'Las unidades también se despejan y te avisan de los fallos. Si buscas ohmios y al hacer la cuenta con las unidades te salen vatios, la fórmula está mal girada.',
      'Cuando hay dos incógnitas hacen falta dos balanzas. Se despeja una en la primera y se mete en la segunda. El simulador de esta app hace eso con decenas de balanzas a la vez, miles de veces por segundo.',
    ],
    check: {
      ask: 'Sabes que τ = R · C. ¿Cuánto vale C?',
      options: ['τ / R', 'R / τ', 'τ · R'],
      why: 'R está multiplicando a C, así que pasa dividiendo.',
    },
    exam: (pick) => {
      const v = pick([5, 9, 12])
      const led = pick([1.8, 2, 3])
      const i = pick([5, 10, 20])
      const r = (v - led) / (i / 1000)
      return { text: `Pila de ${v} V, LED que pide ${fmt(led, 'V')} y ${i} mA. ¿Qué resistencia en serie?`, answer: r, unit: 'Ω', why: `R = (${v} − ${String(led).replace('.', ',')}) / ${fmt(i / 1000, 'A')} = ${fmt(r, 'Ω')}.` }
    },
    practices: ['led-estado', 'pulso', 'corriente'],
  },
  {
    id: 'divisor',
    title: 'Proporciones y divisor',
    question: '¿Cómo reparto un voltaje?',
    sign: '⅔',
    hook: 'Una pizza para dos con hambres distintas.',
    idea: [
      'Dos amigos comparten una pizza según el hambre que tienen. Si uno tiene el doble de hambre, se lleva el doble: dos trozos de cada tres.',
      'Dos resistencias en fila hacen lo mismo con el voltaje de la pila. La que más resiste se lleva el trozo más grande.',
      'Con dos resistencias baratas puedes sacar el voltaje que quieras de uno mayor. Se llama divisor y está en todas partes.',
    ],
    breaks: 'Si un tercer amigo se sienta a comer del plato de uno, el reparto cambia. Con el divisor pasa igual cuando le conectas algo que pide corriente.',
    tryIt: 'Saca 3,3 V de una pila de 9 V. Luego fíjate: solo importa la proporción, no los ohmios.',
    play: {
      circuit: {
        parts: [
          rail('V', 6, 5, { value: 9, label: 'Pila' }),
          R('R1', 14, 7, { ...DOWN, value: 10000, ...fixed }),
          R('R2', 14, 12, { ...DOWN, value: 10000, ...fixed }),
          ground('G', 14, 16),
        ],
        wires: [['V.o', 'R1.a'], ['R1.b', 'R2.a'], ['R2.b', 'G.g']],
      },
      sliders: [
        { label: 'R1, la de arriba', unit: 'Ω', min: 1000, max: 30000, step: 100, start: 10000, set: (v) => ({ R1: { value: v } }) },
        { label: 'R2, la de abajo', unit: 'Ω', min: 1000, max: 30000, step: 100, start: 10000, set: (v) => ({ R2: { value: v } }) },
      ],
      reads: [
        { label: 'Se queda R1', unit: 'V', get: (at) => at({ v: ['R1.a', 'R1.b'] }) },
        { label: 'Se queda R2 (salida)', unit: 'V', get: (at) => at({ v: 'R2.a' }) },
        { label: 'Parte de R2', unit: '%', get: (at) => (at({ v: 'R2.a' }) / 9) * 100 },
      ],
      curve: { read: 1, title: 'Salida según R1' },
      goal: { text: 'Saca 3,3 V', by: [17300, 10000], ok: ([, v]) => Math.abs(v - 3.3) < 0.04 },
    },
    inside: [
      'Por las dos resistencias pasa la misma corriente, porque van en fila. Y como V = I · R, la que tiene más R se queda más voltios. No hay magia: es la ley de Ohm dos veces.',
      'Una proporción es una división: R2 entre el total. Si R2 es un tercio de todo, se queda un tercio del voltaje.',
    ],
    formulas: [
      { f: 'V_sal = V · R_2 / (R_1 + R_2)', d: 'Su trozo entre la pizza entera.' },
      { f: 'R_1 / R_2 = (V − V_sal) / V_sal', d: 'La misma, girada: lo que sobra entre lo que quieres.' },
    ],
    example: {
      ask: 'Una batería de 8,4 V tiene que llegar a un chip que soporta 3,3 V. Pones R2 = 10 kΩ. ¿Y R1?',
      steps: ['Sobran 8,4 − 3,3 = 5,1 V.', 'R1 / R2 = 5,1 / 3,3 = 1,55.', 'R1 = 15,5 kΩ. Coge 16 kΩ, la de arriba: saldrán 3,23 V y vas seguro.'],
    },
    why: 'Así mide un aparato su propia batería, así lee un mando de volumen y así sabe un sensor de luz si es de noche.',
    deep: [
      'Visto desde la salida, el divisor se comporta como una pila de V_sal con una resistencia en serie de valor R1 en paralelo con R2. Eso se llama equivalente de Thévenin y te dice cuánto se hunde al conectarle algo.',
      'Regla práctica: por el divisor debe pasar al menos diez veces la corriente que pide lo que cuelga de él. Si no, no te fíes del número.',
    ],
    check: {
      ask: 'Tienes R1 = R2 = 1 kΩ y las cambias las dos por 100 kΩ. ¿Qué pasa con la salida, sin nada conectado?',
      options: ['No cambia: la proporción es la misma', 'Baja cien veces', 'Sube cien veces'],
      why: 'La mitad de la pizza es la mitad, sea grande o pequeña. Eso sí, ahora gasta cien veces menos corriente.',
    },
    exam: (pick) => {
      const v = pick([5, 9, 12])
      const a = pick([10, 22, 47])
      const b = pick([4.7, 10, 15])
      const out = (v * b) / (a + b)
      return { text: `Pila de ${v} V, R1 = ${fmt(a * 1e3, 'Ω')} arriba y R2 = ${fmt(b * 1e3, 'Ω')} abajo. ¿Cuánto hay en R2?`, answer: out, unit: 'V', why: `${v} × ${String(b).replace('.', ',')} / (${a} + ${String(b).replace('.', ',')}) = ${fmt(out, 'V')}.` }
    },
    practices: ['divisor-bateria', 'volumen', 'niveles', 'alarma-bateria'],
  },
  {
    id: 'kirchhoff',
    title: 'Las cuentas cuadran',
    question: '¿Cómo compruebo un circuito entero?',
    sign: 'Σ = 0',
    hook: 'Lo que entra en un cruce, sale. Lo que subes, lo bajas.',
    idea: [
      'Un cruce de calles: si entran diez coches por minuto y no se aparca nadie, salen diez por minuto. Da igual por qué calle.',
      'Una excursión: si sales de casa y vuelves a casa, todo lo que subiste lo has bajado. No puedes terminar más alto de lo que empezaste.',
      'Los circuitos cumplen esas dos reglas siempre. Con ellas y la ley de Ohm se puede calcular cualquier circuito del mundo.',
    ],
    breaks: 'A frecuencias altísimas, como en una antena, la electricidad sí se escapa por el aire y estas cuentas necesitan ayuda.',
    tryIt: 'Mueve las tres resistencias e intenta que dejen de cuadrar las cuentas.',
    play: {
      circuit: {
        parts: [
          rail('V', 6, 6, { value: 12, label: 'Pila' }),
          R('R1', 11, 6, { value: 1000, ...fixed }),
          R('R2', 16, 10, { ...DOWN, value: 2000, ...fixed }),
          R('R3', 21, 10, { ...DOWN, value: 1000, ...fixed }),
          ground('G', 16, 14),
        ],
        wires: [['V.o', 'R1.a'], ['R1.b', 'R2.a'], ['R2.a', 'R3.a'], ['R2.b', 'G.g'], ['R3.b', 'G.g']],
      },
      sliders: [
        { label: 'R1', unit: 'Ω', min: 100, max: 5000, step: 100, start: 1000, set: (v) => ({ R1: { value: v } }) },
        { label: 'R2', unit: 'Ω', min: 100, max: 5000, step: 100, start: 2000, set: (v) => ({ R2: { value: v } }) },
        { label: 'R3', unit: 'Ω', min: 100, max: 5000, step: 100, start: 1000, set: (v) => ({ R3: { value: v } }) },
      ],
      reads: [
        { label: 'Entra por R1', unit: 'A', get: (at) => at({ i: 'R1' }) },
        { label: 'Sale por R2 y R3', unit: 'A', get: (at) => at({ i: 'R2' }) + at({ i: 'R3' }) },
        { label: 'Baja en R1', unit: 'V', get: (at) => at({ v: ['R1.a', 'R1.b'] }) },
        { label: 'Baja en R2', unit: 'V', get: (at) => at({ v: 'R2.a' }) },
        { label: 'Las dos bajadas', unit: 'V', get: (at) => at({ v: ['R1.a', 'R1.b'] }) + at({ v: 'R2.a' }) },
      ],
      goal: { text: 'Haz que por R2 y por R3 pase lo mismo y que en R1 se quede la mitad de la pila', by: [1000, 2000, 2000], ok: ([, , a], [, r2, r3]) => r2 === r3 && Math.abs(a - 6) < 0.05 },
    },
    inside: [
      'La primera regla sale de que los electrones ni se crean ni desaparecen. La segunda, de que la energía tampoco. Las escribió Gustav Kirchhoff en 1845, cuando todavía era estudiante.',
      'Para resolver un circuito se escribe una cuenta por cada cruce. Salen tantas ecuaciones como incógnitas y se despejan.',
    ],
    formulas: [
      { f: 'I_entra = I_sale', d: 'En cada cruce, la suma de corrientes es cero.' },
      { f: 'V_pila = V_1 + V_2 + …', d: 'En cada vuelta completa, lo que sube la pila es lo que bajan las demás piezas.' },
    ],
    example: {
      ask: 'Con 12 V, R1 = 1 kΩ y detrás R2 = 2 kΩ en paralelo con R3 = 1 kΩ, ¿qué voltaje hay en el cruce?',
      steps: ['R2 y R3 en paralelo: 2 × 1 / 3 = 0,667 kΩ.', 'Ahora es un divisor: 12 × 0,667 / (1 + 0,667) = 4,8 V.', 'Comprueba el cruce: entran (12 − 4,8) / 1 k = 7,2 mA; salen 2,4 + 4,8 = 7,2 mA. Cuadra.'],
    },
    why: 'Es tu detector de mentiras. Si mides un circuito averiado y las cuentas no cuadran, donde no cuadran está la avería.',
    deep: [
      'Escrito en forma de tabla, un circuito es un sistema de ecuaciones lineales: conductancias por voltajes igual a corrientes. El simulador de esta app monta esa tabla y la resuelve. Se llama análisis nodal.',
      'Cuando hay diodos o transistores, las cuentas dejan de ser rectas. Se parte de una suposición, se resuelve como si fueran rectas, se corrige y se repite hasta que casi no cambia. Es el método de Newton.',
    ],
    check: {
      ask: 'A un cruce llegan 5 mA por un cable y salen 2 mA por otro. Hay un tercer cable. ¿Qué lleva?',
      options: ['3 mA de salida', '3 mA de entrada', '7 mA de salida'],
      why: 'Entran 5 y tienen que salir 5: faltan 3 por salir.',
    },
    exam: (pick) => {
      const v = pick([9, 12])
      const a = pick([1, 2])
      const b = pick([2, 3, 4])
      const c = pick([4, 6, 12])
      const p = (b * c) / (b + c)
      const out = (v * p) / (a + p)
      return { text: `Pila de ${v} V, R1 = ${a} kΩ en serie, y después R2 = ${b} kΩ en paralelo con R3 = ${c} kΩ hasta masa. ¿Qué voltaje hay en el cruce?`, answer: out, unit: 'V', why: `En paralelo: ${b} × ${c} / ${b + c} = ${fmt(p * 1e3, 'Ω')}. Divisor: ${v} × ${fmt(p, '').trim()} / ${fmt(a + p, '').trim()} = ${fmt(out, 'V')}.` }
    },
    practices: ['dac', 'consumo', 'usb-c'],
  },
  {
    id: 'pendiente',
    title: 'Pendiente y área',
    question: '¿Qué son la derivada y la integral?',
    sign: 'dv/dt',
    hook: 'El velocímetro y el cuentakilómetros de un coche.',
    idea: [
      'Un coche tiene dos relojes. El velocímetro dice lo deprisa que vas ahora mismo. El cuentakilómetros dice todo lo que llevas recorrido.',
      'Si solo te dejan ver el cuentakilómetros, puedes adivinar la velocidad mirando lo rápido que cambian los números. Eso es una derivada.',
      'Si solo te dejan ver el velocímetro, puedes saber cuánto has recorrido sumando un poquito cada segundo. Eso es una integral. Ya sabes hacer las dos cosas: solo te faltaba el nombre.',
    ],
    breaks: 'Los relojes del coche son dos aparatos distintos. La derivada y la integral son la misma relación mirada en un sentido o en el otro.',
    tryIt: 'Arrastra el punto. Arriba, el agua que hay en el cubo; abajo, el caudal del grifo. Lo empinado de arriba es la altura de abajo.',
    play: 'pendiente',
    inside: [
      'La pendiente de una cuesta es lo que subes entre lo que avanzas. En una curva, la pendiente cambia a cada paso, así que se mide en un trocito tan pequeño que parece recto.',
      'El área bajo una curva es una suma de muchas columnas finísimas: altura × un poquito de tiempo, una y otra vez.',
      'El simulador lo hace así de verdad: corta el tiempo en miles de trocitos y en cada uno suma y resta. No necesita trucos de cálculo.',
    ],
    formulas: [
      { f: 'I = C · ΔV / Δt', d: 'Condensador: la corriente es lo deprisa que cambia su voltaje. Δ se lee «lo que ha cambiado».' },
      { f: 'V = L · ΔI / Δt', d: 'Bobina: lo mismo con los papeles cambiados.' },
      { f: 'Q = I · t', d: 'Si la corriente es constante, el área es un rectángulo: base por altura.' },
    ],
    example: {
      ask: 'Metes 1 mA constante en un condensador de 100 µF. ¿Cuánto sube su voltaje en 2 segundos?',
      steps: ['Despeja: ΔV = I · Δt / C.', 'ΔV = 0,001 × 2 / 0,0001 = 20 V.', 'Sube en línea recta, 10 V cada segundo: caudal constante, cuesta constante.'],
    },
    why: 'Los condensadores, las bobinas y los motores no entienden de «cuánto», sino de «cómo de rápido cambia». Con esta idea dejan de ser misteriosos.',
    deep: [
      'Cuando el trocito de tiempo se hace infinitamente pequeño, Δ se escribe d: dV/dt. Es la misma división, llevada al límite.',
      'El robot rastreador se guía con esto. El mando PD corrige según lo lejos que está de la línea (P) y según lo deprisa que se aleja (D, la derivada). Sin la D, zigzaguea.',
    ],
    check: {
      ask: 'El voltaje de un condensador lleva un rato clavado en 5 V. ¿Qué corriente le entra?',
      options: ['Ninguna: no cambia nada', 'La máxima: está lleno', 'Depende de la capacidad'],
      why: 'Pendiente cero, corriente cero. Da igual que sean 5 V o 500 V.',
    },
    exam: (pick) => {
      const i = pick([1, 2, 5])
      const c = pick([100, 220, 470])
      const t = pick([10, 50, 100])
      const v = (i * 1e-3 * t * 1e-3) / (c * 1e-6)
      return { text: `Entran ${i} mA constantes en ${c} µF durante ${t} ms. ¿Cuántos voltios sube?`, answer: v, unit: 'V', why: `ΔV = I · Δt / C = ${fmt(v, 'V')}.` }
    },
    practices: ['zigzag', 'curvas', 'haptico', 'desacoplo'],
  },
  {
    id: 'exponencial',
    title: 'La curva exponencial',
    question: '¿Cuánto tarda en cargarse algo?',
    sign: 'e⁻ᵗ',
    hook: 'El chocolate caliente: primero se enfría deprisa y luego nunca acaba.',
    idea: [
      'Dejas un chocolate caliente en la mesa. Al principio se enfría rápido porque está mucho más caliente que la habitación. Cuando ya está templado, tarda una eternidad en enfriarse del todo.',
      'Cuanta menos diferencia queda, más despacio va. Eso dibuja siempre la misma curva: empinada al principio y tumbada al final.',
      'Un condensador se carga exactamente así. También se descargan así las baterías de un reloj, se enfrían los transistores y frenan los motores.',
    ],
    breaks: 'El chocolate puede enfriarse más despacio si lo tapas a mitad. Aquí el ritmo lo fijan R y C y no cambia por el camino.',
    tryIt: 'Haz que cargue en el tiempo justo para llegar arriba antes de que le quiten la corriente.',
    play: {
      circuit: {
        parts: [
          pin('P', 9, 6, { label: 'Pulsos', wave: { type: 'pulse', lo: 0, hi: 5, freq: 1, duty: 0.5 } }),
          R('R1', 14, 6, { value: 4700, ...fixed }),
          { id: 'C1', kind: 'C', x: 20, y: 9, ...DOWN, value: 10e-6, fixed: true },
          ground('G', 20, 13),
        ],
        wires: [['P.o', 'R1.a'], ['R1.b', 'C1.a'], ['C1.b', 'G.g']],
      },
      timing: { stop: 1, steps: 800, from: 0, init: 'zero' },
      sliders: [{ label: 'Resistencia', unit: 'Ω', min: 1000, max: 47000, log: true, start: 4700, set: (v) => ({ R1: { value: v } }) }],
      reads: [
        { label: 'Voltaje del condensador', unit: 'V', get: (at) => at({ v: 'C1.a' }) },
        { label: 'Corriente que entra', unit: 'A', get: (at) => at({ i: 'R1' }) },
        { label: 'Constante de tiempo τ', unit: 's', get: (_, [r]) => r * 10e-6 },
      ],
      curve: { read: 0, title: 'Voltaje del condensador' },
      water: (at) => {
        const i = at({ i: 'R1' })
        return { kind: 'deposito', flow: i / 0.0012, push: at({ v: 'P.o' }) / 5, level: at({ v: 'C1.a' }) / 5, note: i > 2e-5 ? 'Se llena. Cuanto más lleno, menos agua entra.' : i < -2e-5 ? 'Se vacía. Cuanto más vacío, más despacio.' : 'Casi no se mueve.' }
      },
      goal: { text: 'Que τ sea de 100 ms: cargará casi del todo en medio segundo', by: [10000], ok: ([, , tau]) => Math.abs(tau - 0.1) < 0.003 },
    },
    inside: [
      'La corriente que entra es (V − v) / R: depende de lo que falta por llenar. Al llenarse falta menos, entra menos y se llena más despacio. Ese círculo es toda la explicación.',
      'El número e (2,718…) sale solo de ahí. Es lo que aparece siempre que el ritmo de cambio depende de cuánto queda: en el banco, en las bacterias y en los condensadores.',
    ],
    formulas: [
      { f: 'τ = R · C', d: 'La constante de tiempo (tau). A una τ ha hecho el 63 % del camino.' },
      { f: 'v = V · (1 − e^(−t/τ))', d: 'La carga. Para la descarga: v = V · e^(−t/τ).' },
      { f: '5 · τ ≈ lleno', d: 'A 5 τ está al 99,3 %. En la práctica, terminado.' },
    ],
    example: {
      ask: 'Un botón de reset usa 10 kΩ y 10 µF con 5 V. ¿Cuánto tarda en llegar a 2,5 V?',
      steps: ['τ = 10 000 × 0,00001 = 0,1 s.', 'La mitad del camino siempre son 0,69 τ (0,69 es el logaritmo de 2).', '0,69 × 0,1 = 69 ms.'],
    },
    why: 'Con una resistencia y un condensador fabricas un reloj, un retardo o un filtro por unos céntimos.',
    deep: [
      'Para sacar el tiempo hay que deshacer la exponencial, y su contraria es el logaritmo: t = −τ · ln(1 − v / V). El botón «ln» de la calculadora hace justo eso.',
      'El mismo circuito es un filtro: las señales lentas pasan y las más rápidas que 1 / (2π · R · C) se quedan por el camino. Tiempo y frecuencia son dos maneras de mirar lo mismo.',
    ],
    check: {
      ask: 'Un condensador ha llegado al 63 % en 1 segundo. ¿Dónde estará a los 2 segundos?',
      options: ['Al 86 %', 'Al 126 %', 'Al 100 %'],
      why: 'En cada τ recorre el 63 % de lo que falta: faltaba un 37 %, y el 63 % de eso son 23. Total, 86 %.',
    },
    exam: (pick) => {
      const r = pick([1, 4.7, 10, 47])
      const c = pick([1, 10, 100])
      const n = pick([1, 5])
      const t = r * 1e3 * c * 1e-6 * n
      return { text: `R = ${fmt(r * 1e3, 'Ω')} y C = ${c} µF. ¿Cuánto tarda en ${n === 1 ? 'llegar al 63 %' : 'cargarse casi del todo (5 τ)'}?`, answer: t, unit: 's', why: `τ = R · C = ${fmt(r * c * 1e-3, 's')}${n === 5 ? `, y cinco veces eso son ${fmt(t, 's')}` : ''}.` }
    },
    practices: ['reset', 'boton', 'chispazo', 'pitido'],
  },
  {
    id: 'ondas',
    title: 'Ondas y frecuencia',
    question: '¿Qué es una frecuencia?',
    sign: 'sen(ωt)',
    hook: 'La sombra de un niño en una noria.',
    idea: [
      'Mira a un niño subido en una noria desde lejos y de lado. Solo ves que sube y baja, deprisa por el medio y despacio en las puntas. Si dibujas su altura en un papel que se va moviendo, te sale una onda.',
      'La frecuencia es cuántas vueltas da por segundo. La amplitud es lo grande que es la noria.',
      'El sonido, la radio, el wifi y la corriente del enchufe son norias que giran a distinta velocidad.',
    ],
    breaks: 'En la noria siempre hay un niño. En un cable no gira nada: es el voltaje el que sube y baja como si girase.',
    tryIt: 'Cambia la velocidad y el tamaño. Busca el La de un diapasón: 440 vueltas por segundo.',
    play: 'noria',
    inside: [
      'El seno es la altura del niño según el ángulo que ha girado. Cero al salir, 1 arriba del todo, −1 abajo. Nada más que eso: no hace falta temer a la palabra trigonometría.',
      'El periodo es lo que tarda una vuelta, y la frecuencia, cuántas caben en un segundo. Uno es el contrario del otro.',
      'Cualquier señal, por rara que sea, se puede construir sumando norias de distinto tamaño y velocidad. Tu voz también.',
    ],
    formulas: [
      { f: 'f = 1 / T', d: 'Vueltas por segundo, en hercios (Hz). T es lo que dura una.' },
      { f: 'v(t) = A · sen(2π · f · t)', d: 'A es la amplitud. 2π es una vuelta entera, medida en radianes.' },
      { f: 'V_ef = A / √2', d: 'El valor eficaz: la continua que calentaría lo mismo. Los 230 V del enchufe llegan a picos de 325 V.' },
    ],
    example: {
      ask: 'Un chip lleva un reloj de 16 MHz. ¿Cuánto dura cada tic?',
      steps: ['T = 1 / f = 1 / 16 000 000.', '1 / 16 = 0,0625 y mega pasa a micro: 0,0625 µs.', 'Son 62,5 ns. En ese tiempo la luz recorre unos 19 metros.'],
    },
    why: 'Filtrar, sintonizar, amplificar y comunicar es elegir qué velocidades pasan y cuáles no.',
    deep: [
      'Para un condensador, la frecuencia lo cambia todo: se comporta como una resistencia de 1 / (2π · f · C). A una nota grave le parece un muro; a una aguda, un cable.',
      'Descomponer una señal en sus norias se llama transformada de Fourier. Es la barra de colores que baila en un reproductor de música, y la base del MP3, el wifi y las resonancias médicas.',
    ],
    check: {
      ask: 'Una señal tiene un periodo de 2 ms. ¿Qué frecuencia es?',
      options: ['500 Hz', '2 kHz', '200 Hz'],
      why: '1 / 0,002 = 500 veces por segundo.',
    },
    exam: (pick) => {
      const [t, u] = pick([[20, 'ms'], [5, 'ms'], [250, 'µs'], [40, 'µs'], [125, 'ns']] as [number, string][])
      const s = t * { ms: 1e-3, µs: 1e-6, ns: 1e-9 }[u]!
      return { text: `En el osciloscopio, cada repetición dura ${t} ${u}. ¿Qué frecuencia tiene?`, answer: 1 / s, unit: 'Hz', why: `f = 1 / T = ${fmt(1 / s, 'Hz')}.` }
    },
    practices: ['pitido', 'separador', 'realce-graves', 'filtro-camara'],
  },
  {
    id: 'binario',
    title: 'Contar con dos dedos',
    question: '¿Por qué los ordenadores usan ceros y unos?',
    sign: '1011₂',
    hook: 'Ocho interruptores de la luz bastan para escribir una letra.',
    idea: [
      'Nosotros contamos de diez en diez porque tenemos diez dedos. Un interruptor solo tiene dos posiciones: apagado y encendido. Si contaras con interruptores, contarías de dos en dos.',
      'Ponle a cada interruptor un precio: 1, 2, 4, 8, 16… el doble cada vez. Enciende los que quieras y suma sus precios. Con cinco interruptores puedes decir cualquier número hasta 31.',
      'Un ordenador es eso: miles de millones de interruptores que solo saben estar encendidos o apagados.',
    ],
    breaks: 'Los interruptores de casa los mueve una persona. Dentro de un chip, unos interruptores mueven a otros, y ahí empieza lo bueno.',
    tryIt: 'Escribe tu edad. Luego busca el 65: es la letra A.',
    play: 'bits',
    inside: [
      'Usar solo dos valores es una defensa contra el ruido. Si por un cable llegan 2,9 V en vez de 3,3 V, sigue siendo claramente un 1. Si tuviera que distinguir diez niveles, cualquier interferencia cambiaría el número.',
      'Cada interruptor es un bit. Ocho juntos son un byte y dan 256 combinaciones, del 0 al 255.',
      'Las letras, los colores y los sonidos son números con un diccionario detrás. La A es el 65. El rojo puro es 255, 0, 0.',
    ],
    formulas: [
      { f: '2ⁿ', d: 'Las combinaciones que caben en n bits. 8 bits → 256. 10 bits → 1024.' },
      { f: '1011₂ = 8 + 0 + 2 + 1 = 11', d: 'Suma los precios de los que están encendidos.' },
    ],
    example: {
      ask: '¿Cómo se escribe 45 en binario?',
      steps: ['Busca el precio más grande que cabe: 32. Quedan 13.', '16 no cabe. 8 sí: quedan 5. 4 sí: queda 1. 2 no. 1 sí.', '32, 16, 8, 4, 2, 1 → 1 0 1 1 0 1.'],
    },
    why: 'Es el puente entre la electricidad y los ordenadores. A partir de aquí, un voltaje alto o bajo significa algo.',
    deep: [
      'Los números negativos se escriben en complemento a dos: el bit de más peso cuenta en negativo. En 8 bits, 11111111 es −128 + 127 = −1. Así restar es sumar, con la misma máquina.',
      'Para convertir un voltaje en número se usa un conversor analógico-digital. Uno de 12 bits parte el rango en 4096 escalones: sobre 3,3 V, cada uno es de 0,8 mV.',
    ],
    check: {
      ask: '¿Cuántos números distintos caben en 3 bits?',
      options: ['8', '6', '3'],
      why: '2 × 2 × 2 = 8: del 0 al 7. Cada bit nuevo dobla lo que cabe.',
    },
    exam: (pick) => {
      const n = pick([19, 26, 37, 45, 58, 77, 90])
      return { text: `¿Qué número es ${n.toString(2)} en binario?`, answer: n, unit: '', tol: 0.001, why: `${[...n.toString(2)].map((b, i, a) => (b === '1' ? 2 ** (a.length - 1 - i) : 0)).filter(Boolean).join(' + ')} = ${n}.` }
    },
    practices: ['dac', 'nand', 'encoder'],
  },
]
