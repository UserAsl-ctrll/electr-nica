import { MOTORS } from '../circuit/catalog'
import { fmt } from '../circuit/format'
import { D, DOWN, ground, led, load, motor, npn, opamp, pin, R, rail } from '../practices/kit'
import type { Part } from '../circuit/types'
import type { Lesson } from './types'

const fixed = { fixed: true, p: { pmax: 100 } }
const cap = (id: string, x: number, y: number, value: number): Part => ({ id, kind: 'C', x, y, ...DOWN, value, fixed: true })

export const piezas: Lesson[] = [
  {
    id: 'condensador',
    title: 'Condensador',
    question: '¿Qué es un condensador?',
    photo: 'CE',
    hook: 'Un cubo con un agujero: guarda agua para cuando el grifo falla.',
    idea: [
      'El agua de tu casa a veces llega a tirones. Si pones un cubo debajo del grifo y sacas el agua del cubo, a ti te llega siempre igual. Cuando el grifo se corta, el cubo da; cuando vuelve, el cubo se llena.',
      'Un condensador es ese cubo para la electricidad. Guarda un poquito y lo devuelve en cuanto falta.',
      'Se llena y se vacía rapidísimo, miles de veces por segundo si hace falta. Pero guarda muy poco: no es una batería.',
    ],
    breaks: 'El cubo se llena de agua nueva. En un condensador entra tanta por un lado como sale por el otro: lo que guarda no son electrones, sino el desequilibrio entre sus dos placas.',
    tryIt: 'El grifo da cincuenta tirones por segundo. Agranda el cubo hasta que a la salida casi no se note.',
    play: {
      circuit: {
        parts: [
          pin('P', 8, 5, { label: 'Tirones', wave: { type: 'pulse', lo: 0, hi: 5, freq: 50, duty: 0.5 }, p: { rout: 10, imax: 5 } }),
          D('D1', 13, 5, { fixed: true }),
          cap('C1', 18, 8, 10e-6),
          R('R1', 23, 8, { ...DOWN, value: 470, ...fixed, label: 'Aparato' }),
          ground('G', 18, 12),
        ],
        wires: [['P.o', 'D1.a'], ['D1.k', 'C1.a'], ['C1.a', 'R1.a'], ['C1.b', 'G.g'], ['R1.b', 'G.g']],
      },
      timing: { stop: 0.08, steps: 1600, from: 0.04, init: 'zero' },
      sliders: [{ label: 'Condensador', unit: 'F', min: 1e-6, max: 470e-6, log: true, start: 10e-6, set: (v) => ({ C1: { value: v } }) }],
      reads: [
        { label: 'Le llega al aparato', unit: 'V', get: (at) => at({ v: 'C1.a' }) },
        { label: 'Da el grifo', unit: 'V', get: (at) => at({ v: 'P.o' }) },
      ],
      curve: { read: 0, title: 'Voltaje que recibe el aparato' },
      water: (at) => ({ kind: 'deposito', flow: at({ i: 'D1' }) / 0.1, push: at({ v: 'P.o' }) / 5, level: at({ v: 'C1.a' }) / 5, side: at({ i: 'R1' }) / 0.02, note: at({ v: 'P.o' }) > 1 ? 'El grifo da: el cubo se llena y el aparato bebe.' : 'El grifo no da: el aparato bebe del cubo.' }),
    },
    inside: [
      'Son dos láminas de metal muy juntas que no se tocan. Al empujar electrones a una, repelen a los de la otra y los echan fuera. Queda una con de más y otra con de menos, atraídas y separadas por un hilo de aislante.',
      'Cuanto más grandes las láminas y más juntas, más guarda. Por eso van enrolladas como un brazo de gitano.',
      'La capacidad se mide en faradios (F). Un faradio es muchísimo: usarás micro, nano y picofaradios.',
    ],
    formulas: [
      { f: 'Q = C · V', d: 'La carga que guarda: tamaño del cubo por la altura del agua.' },
      { f: 'C = ε · A / d', d: 'Más área y menos separación, más capacidad.' },
      { f: 'E = ½ · C · V²', d: 'La energía guardada. El doble de voltaje, cuatro veces más.' },
    ],
    example: {
      ask: 'Un chip pide 100 mA de golpe durante 10 µs y no quieres que el voltaje baje más de 0,1 V. ¿Qué condensador pones a su lado?',
      steps: ['Lo que baja: ΔV = I · t / C. Despeja C = I · t / ΔV.', 'C = 0,1 × 0,00001 / 0,1 = 0,00001 F.', 'Son 10 µF. Y cerca del chip: un cable largo también estorba.'],
    },
    made: [
      'El cilíndrico (electrolítico) lleva una lámina de aluminio con la superficie comida por ácido para que tenga cien veces más área. El aislante es óxido de aluminio de millonésimas de milímetro, que se hace crecer con electricidad. Si lo conectas al revés, ese óxido se deshace y revienta.',
      'El marrón diminuto de las placas es cerámico: cientos de capas de metal y cerámica apiladas y cocidas juntas.',
    ],
    why: 'Al lado de cada chip hay al menos uno. Sin ellos, cualquier procesador se reiniciaría al primer esfuerzo.',
    deep: [
      'Un condensador real tiene también algo de resistencia (ESR) y de bobina (ESL). Por encima de cierta frecuencia deja de comportarse como un condensador, y por eso se ponen varios de distinto tamaño en paralelo.',
      'Los cerámicos pierden capacidad con el voltaje: uno de 10 µF y 6,3 V puede quedarse en 4 µF al ponerle 5 V. Míralo siempre en su hoja de datos.',
    ],
    check: {
      ask: 'Desenchufas un aparato y su luz tarda dos segundos en apagarse. ¿Por qué?',
      options: ['Sus condensadores siguen dando lo que guardaban', 'El cable tarda en vaciarse', 'El LED guarda luz'],
      why: 'Por eso también conviene esperar antes de tocar por dentro una fuente recién desenchufada.',
    },
    exam: (pick) => {
      const i = pick([50, 100, 200, 500])
      const t = pick([5, 10, 20])
      const dv = pick([0.05, 0.1, 0.2])
      const c = (i * 1e-3 * t * 1e-6) / dv
      return { text: `Un chip pide ${i} mA durante ${t} µs y el voltaje no debe bajar más de ${fmt(dv, 'V')}. ¿Qué capacidad hace falta?`, answer: c, unit: 'F', why: `C = I · t / ΔV = ${fmt(c, 'F')}.` }
    },
    practices: ['desacoplo', 'reset', 'auriculares', 'filtro-camara', 'ventana'],
  },
  {
    id: 'bobina',
    title: 'Bobina',
    question: '¿Qué es una bobina?',
    photo: 'L',
    hook: 'Un carrusel pesado: cuesta arrancarlo y cuesta pararlo.',
    idea: [
      'Un carrusel del parque pesa mucho. Empujas y al principio casi no se mueve; poco a poco coge velocidad. Si sueltas, sigue girando solo un buen rato. Y si intentas pararlo de golpe con la mano, te haces daño.',
      'Una bobina le hace eso a la corriente. No le importa cuánta pase; lo que odia son los cambios bruscos.',
      'Si la cortas de golpe, empuja con todas sus fuerzas para seguir: puede soltar un chispazo de cientos de voltios.',
    ],
    breaks: 'El carrusel guarda la energía en el peso que gira. La bobina la guarda en un campo magnético, y no se mueve nada.',
    tryIt: 'El voltaje cambia de golpe, pero mira la corriente: sube en rampa. Agranda la bobina y le costará aún más.',
    play: {
      circuit: {
        parts: [
          pin('P', 8, 5, { label: 'Pulsos', wave: { type: 'pulse', lo: 0, hi: 5, freq: 5000, duty: 0.5 }, p: { rout: 0.05, imax: 5 } }),
          { id: 'L1', kind: 'L', x: 13, y: 5, value: 1e-3, fixed: true },
          R('R1', 18, 8, { ...DOWN, value: 100, ...fixed }),
          ground('G', 18, 12),
        ],
        wires: [['P.o', 'L1.a'], ['L1.b', 'R1.a'], ['R1.b', 'G.g']],
      },
      timing: { stop: 400e-6, steps: 1600, from: 0, init: 'zero' },
      sliders: [{ label: 'Bobina', unit: 'H', min: 100e-6, max: 10e-3, log: true, start: 1e-3, set: (v) => ({ L1: { value: v } }) }],
      reads: [
        { label: 'Corriente', unit: 'A', get: (at) => at({ i: 'R1' }) },
        { label: 'Voltaje en la bobina', unit: 'V', get: (at) => at({ v: ['L1.a', 'L1.b'] }) },
      ],
      curve: { read: 0, title: 'Corriente por la bobina' },
      water: (at) => {
        const v = at({ v: ['L1.a', 'L1.b'] })
        return { kind: 'rueda', flow: at({ i: 'R1' }) / 0.05, push: at({ v: 'P.o' }) / 5, note: v > 0.3 ? 'La bomba empuja y la rueda va cogiendo velocidad.' : v < -0.3 ? 'La bomba paró, pero la rueda sigue arrastrando el agua.' : 'Velocidad estable: la rueda ya no estorba.' }
      },
    },
    inside: [
      'Una corriente por un cable crea magnetismo a su alrededor. Si enrollas el cable, el magnetismo de cada vuelta se suma y tienes un imán que se enciende y se apaga.',
      'Lo sorprendente es que al revés también funciona: si el magnetismo cambia, empuja a los electrones, y siempre en contra del cambio. De ahí viene la pereza de la bobina.',
      'El núcleo de ferrita, esa pieza gris, multiplica el efecto cientos de veces.',
    ],
    formulas: [
      { f: 'V = L · ΔI / Δt', d: 'Cuanto más rápido quieras cambiar la corriente, más voltaje aparece.' },
      { f: 'τ = L / R', d: 'Lo que tarda en coger el 63 % de la corriente final.' },
      { f: 'E = ½ · L · I²', d: 'La energía que guarda mientras pasa corriente.' },
    ],
    example: {
      ask: 'Por un relé de 100 mH pasan 50 mA y lo cortas en 10 µs. ¿Qué voltaje aparece?',
      steps: ['V = L · ΔI / Δt.', '0,1 × 0,05 / 0,00001 = 500 V.', 'De un relé de 5 V salen 500 V. Por eso siempre lleva un diodo al lado que le da salida.'],
    },
    made: [
      'Una máquina enrolla hilo de cobre esmaltado: una capa de barniz de milésimas de milímetro impide que las vueltas se toquen entre sí.',
      'En las bobinas de potencia modernas, el hilo se mete en un molde y se prensa polvo de hierro alrededor. Sale un cubito macizo como el de la foto.',
    ],
    why: 'Con una bobina y un interruptor rápido se transforma un voltaje en otro sin tirar casi nada en calor. Todos los cargadores hacen eso.',
    deep: [
      'Un convertidor reductor (buck) enciende y apaga la entrada cientos de miles de veces por segundo; la bobina alisa los tirones y sale la media. Con un ciclo del 42 %, 12 V se convierten en 5 V.',
      'Si pasa demasiada corriente, el núcleo se satura: ya no puede ser más magnético y la bobina se convierte de golpe en un simple cable. La corriente se dispara. Vigila siempre la corriente de saturación.',
    ],
    check: {
      ask: '¿Cuándo aparece un pico enorme de voltaje en una bobina?',
      options: ['Al cortar la corriente de golpe', 'Cuando pasa mucha corriente constante', 'Al conectarla a una pila'],
      why: 'Es el cambio lo que cuenta. Mucho ΔI en muy poco Δt.',
    },
    exam: (pick) => {
      const l = pick([10, 47, 100])
      const i = pick([1, 2, 5])
      const t = pick([1, 5, 10])
      const v = (l * 1e-6 * i) / (t * 1e-6)
      return { text: `En una bobina de ${l} µH la corriente cambia ${i} A en ${t} µs. ¿Qué voltaje hay entre sus patas?`, answer: v, unit: 'V', why: `V = L · ΔI / Δt = ${l} × ${i} / ${t} = ${fmt(v, 'V')}. Los micros se van.` }
    },
    practices: ['buck', 'elevador', 'diodo-volante', 'vrm', 'separador', 'clase-d'],
  },
  {
    id: 'diodo',
    title: 'Diodo',
    question: '¿Qué es un diodo?',
    photo: 'D',
    hook: 'Una puerta que solo se abre hacia un lado.',
    idea: [
      'Piensa en la gatera de una puerta que solo abre hacia fuera. El gato empuja y sale. Si intenta entrar, la trampilla choca con el marco y no se mueve, por mucho que empuje.',
      'Un diodo es esa trampilla para la electricidad. En un sentido deja pasar; en el otro, no.',
      'La trampilla pesa un poco: el gato tiene que empujar con algo de fuerza para abrirla. El diodo también cobra ese peaje, unas décimas de voltio.',
    ],
    breaks: 'Una gatera bien hecha no deja pasar nada. Un diodo siempre deja escapar un hilito al revés y, si empujas con demasiada fuerza, se rompe la puerta.',
    tryIt: 'Empuja en un sentido y en el otro. Busca con cuántos voltios empieza a abrirse.',
    play: {
      circuit: {
        parts: [
          rail('V', 6, 6, { value: 5, label: 'Empuje' }),
          R('R1', 12, 6, { value: 330, ...fixed }),
          D('D1', 18, 9, { ...DOWN, fixed: true }),
          ground('G', 18, 13),
        ],
        wires: [['V.o', 'R1.a'], ['R1.b', 'D1.a'], ['D1.k', 'G.g']],
      },
      sliders: [{ label: 'Empuje', unit: 'V', min: -9, max: 9, step: 0.1, start: 5, set: (v) => ({ V: { value: v } }) }],
      reads: [
        { label: 'Corriente', unit: 'A', get: (at) => at({ i: 'D1' }) },
        { label: 'Se queda el diodo', unit: 'V', get: (at) => at({ v: 'D1.a' }) },
      ],
      curve: { read: 0, title: 'Corriente según el empuje' },
      water: (at, [v]) => {
        const i = at({ i: 'D1' })
        return { kind: 'valvula', flow: i > 5e-5 ? i / 0.027 : 0, push: Math.abs(v) / 9, open: i > 5e-5 ? Math.min(1, 0.35 + i / 0.02) : 0, note: i > 5e-5 ? 'Empujas en el sentido bueno: la trampilla se abre.' : v < -0.05 ? 'Empujas al revés: la trampilla se aprieta contra el marco.' : 'Poco empuje: no llega a abrirla.' }
      },
      goal: { text: 'Encuentra el empuje con el que empieza a pasar 0,1 mA', by: [0.2], ok: ([i]) => i > 5e-5 && i < 4e-4 },
    },
    inside: [
      'Está hecho de silicio, que ni conduce como el cobre ni aísla como el plástico. A una mitad se le añade una pizca de fósforo y le sobran electrones (tipo N). A la otra, una pizca de boro y le faltan (tipo P).',
      'Donde se tocan, los que sobran saltan a los huecos y se quedan ahí. Se forma una frontera vacía, sin nadie que pueda moverse: la trampilla cerrada.',
      'Si empujas desde el lado P, la frontera se estrecha y desaparece: pasa la corriente. Si empujas al revés, la ensanchas: cada vez más cerrada.',
    ],
    formulas: [
      { f: 'V_D ≈ 0,7 V', d: 'El peaje de un diodo de silicio normal. En uno Schottky, como el de la foto, unos 0,3 V.' },
      { f: 'I = (V − V_D) / R', d: 'La corriente que pasa: primero restas el peaje y luego, ley de Ohm.' },
      { f: 'P = V_D · I', d: 'Lo que calienta el diodo.' },
    ],
    example: {
      ask: 'Proteges un circuito de 5 V y 1 A con un diodo en serie, por si alguien pone la pila al revés. ¿Uno de 0,7 V o uno Schottky de 0,3 V?',
      steps: ['Normal: el circuito recibe 4,3 V y el diodo disipa 0,7 × 1 = 0,7 W. Quema al tocarlo.', 'Schottky: el circuito recibe 4,7 V y el diodo disipa 0,3 W.', 'Gana el Schottky. Su pega: al revés deja escapar algo más de corriente.'],
    },
    made: [
      'Se parte de una oblea de silicio casi perfecta de tipo N y se le meten átomos de boro por una cara, en un horno a unos 1000 °C. Donde llegan los átomos, el silicio pasa a ser de tipo P. Esa frontera, de menos de una milésima de milímetro, es el diodo.',
      'De una oblea salen decenas de miles. Se cortan con una sierra de diamante, se sueldan entre dos láminas de metal y se encapsulan en plástico negro. La raya pintada marca la salida.',
    ],
    why: 'Convierte la corriente alterna del enchufe en continua, protege de conexiones al revés, da salida a los picos de las bobinas y, puesto de cierta manera, emite luz.',
    deep: [
      'La curva sigue la ecuación de Shockley: I = I_s · (e^(V / (n · V_T)) − 1), con V_T = 26 mV a temperatura ambiente. Es otra exponencial: unos 60 mV más multiplican la corriente por diez.',
      'El peaje baja 2 mV por cada grado que se calienta. Por eso un diodo sirve de termómetro, y por eso dos diodos en paralelo no se reparten bien el trabajo: el más caliente se lleva cada vez más.',
      'Un diodo Zener está hecho para romperse sin daño a un voltaje exacto cuando va al revés. Es una válvula de seguridad.',
    ],
    check: {
      ask: 'Pones un diodo normal en serie con una pila de 5 V y un aparato. ¿Qué voltaje le llega al aparato?',
      options: ['Unos 4,3 V', '5 V: el diodo no gasta', '0,7 V'],
      why: 'El diodo cobra su peaje de 0,7 V y deja el resto.',
    },
    exam: (pick) => {
      const v = pick([3.3, 5, 9, 12])
      const vd = pick([0.7, 0.3])
      const r = pick([100, 330, 1000])
      return { text: `Pila de ${fmt(v, 'V')}, diodo que se queda ${fmt(vd, 'V')} y resistencia de ${fmt(r, 'Ω')}, en serie y en el sentido bueno. ¿Cuánta corriente pasa?`, answer: (v - vd) / r, unit: 'A', why: `(${fmt(v, 'V')} − ${fmt(vd, 'V')}) / ${fmt(r, 'Ω')} = ${fmt((v - vd) / r, 'A')}.` }
    },
    practices: ['polaridad', 'diodo-volante', 'sobretension', 'pila-reloj', 'chispa-usb'],
  },
  {
    id: 'led',
    title: 'LED',
    question: '¿Cómo da luz un LED?',
    photo: 'LED',
    hook: 'Un escalón donde cada canica, al caer, suelta un destello.',
    idea: [
      'Imagina canicas que caen por un escalón, y cada vez que una llega abajo hace «clic» y suelta un destello. Más canicas por segundo, más luz.',
      'Un LED es un diodo con ese escalón. La altura del escalón decide el color: uno bajito da rojo; uno alto, azul.',
      'Y cuidado: es glotón. Si le das un poco más de voltaje del que pide, deja pasar muchísima más corriente y se quema. Por eso siempre va con una resistencia que lo frena.',
    ],
    breaks: 'Las canicas chocan y hacen ruido. En el LED no hay choque ni calor de por medio: el electrón baja un escalón de energía y la diferencia sale directamente en forma de luz.',
    tryIt: 'Baja la resistencia poco a poco y observa el brillo. Si te pasas, se quema.',
    play: {
      circuit: {
        parts: [
          rail('V', 6, 6, { value: 5, label: 'Pila' }),
          R('R1', 12, 6, { value: 1000, ...fixed }),
          led('LED1', 18, 9, { ...DOWN, model: 'rojo' }),
          ground('G', 18, 13),
        ],
        wires: [['V.o', 'R1.a'], ['R1.b', 'LED1.a'], ['LED1.k', 'G.g']],
      },
      sliders: [
        { label: 'Resistencia', unit: 'Ω', min: 47, max: 10000, log: true, start: 1000, set: (v) => ({ R1: { value: v } }) },
        { label: 'Color', unit: '', min: 0, max: 1, start: 0, names: ['Rojo', 'Verde'], set: (v) => ({ LED1: { model: v ? 'verde' : 'rojo' } }) },
      ],
      reads: [
        { label: 'Corriente', unit: 'A', get: (at) => at({ i: 'LED1' }) },
        { label: 'Se queda el LED', unit: 'V', get: (at) => at({ v: 'LED1.a' }) },
        { label: 'Se queda la resistencia', unit: 'V', get: (at) => at({ v: ['R1.a', 'R1.b'] }) },
      ],
      curve: { read: 0, title: 'Corriente según la resistencia' },
      goal: { text: 'Enciende el rojo con 10 mA', by: [310, 0], ok: ([i], [, c]) => c === 0 && Math.abs(i - 0.01) < 0.0004 },
    },
    inside: [
      'Es la misma frontera P-N de un diodo, pero con otro material: arseniuro, fosfuro o nitruro de galio en vez de silicio. Cuando un electrón cae en un hueco, la energía que le sobra sale como un fotón.',
      'En el silicio esa energía se pierde en calor, y por eso los diodos normales no brillan.',
      'Un LED blanco no existe como tal: es uno azul con un polvo amarillo encima. Tu ojo mezcla los dos y ve blanco.',
    ],
    formulas: [
      { f: 'R = (V − V_LED) / I', d: 'La cuenta que harás cien veces. Rojo ≈ 1,9 V; verde, azul y blanco ≈ 3 V.' },
      { f: 'E = h · f', d: 'La energía de cada fotón. Más energía, más frecuencia: del rojo hacia el azul.' },
    ],
    example: {
      ask: 'LED rojo de 1,9 V con 5 V y 10 mA. ¿Qué resistencia? ¿Y si fuera azul de 3 V?',
      steps: ['Rojo: (5 − 1,9) / 0,01 = 310 Ω → 330 Ω comercial.', 'Azul: (5 − 3) / 0,01 = 200 Ω.', 'Con 3,3 V el azul se queda sin margen: solo 0,3 V para la resistencia, y el brillo variará mucho.'],
    },
    made: [
      'Sobre un disco de zafiro se hacen crecer capas de cristal de pocos átomos de grosor, en un horno con gases. La mezcla exacta de galio e indio decide el color.',
      'El LED azul se resistió treinta años. Quienes lo consiguieron, Akasaki, Amano y Nakamura, ganaron el Nobel de Física en 2014: sin él no habría luz blanca ni pantallas de móvil.',
    ],
    why: 'Gasta unas ocho veces menos que una bombilla de filamento y dura veinte veces más. La luz era una quinta parte de la electricidad del mundo.',
    deep: [
      'Para regular el brillo no se baja la corriente: se enciende y se apaga muy deprisa. A más de 100 veces por segundo, tu ojo ve la media. Se llama PWM.',
      'Al revés también funciona. Si le das luz, un LED produce una pequeña corriente. Un fotodiodo y una placa solar son eso mismo, hecho a propósito.',
    ],
    check: {
      ask: '¿Por qué no se conecta un LED rojo directamente a 5 V?',
      options: ['Pasaría demasiada corriente y se quemaría', 'No encendería: necesita más', 'Luciría en azul'],
      why: 'No sigue la ley de Ohm: por encima de su voltaje, la corriente se dispara. La resistencia pone el freno.',
    },
    exam: (pick) => {
      const v = pick([3.3, 5, 9, 12])
      const [c, vf] = pick([['rojo', 1.9], ['amarillo', 2.1], ['azul', 3]] as [string, number][])
      const i = pick([2, 5, 10])
      const r = (v - vf) / (i / 1000)
      return { text: `LED ${c} de ${fmt(vf, 'V')} con ${fmt(v, 'V')}. ¿Qué resistencia hace falta para ${i} mA?`, answer: r, unit: 'Ω', why: `(${fmt(v, 'V')} − ${fmt(vf, 'V')}) / ${fmt(i / 1000, 'A')} = ${fmt(r, 'Ω')}.` }
    },
    practices: ['led-estado', 'bicolor', 'pulso', 'elevador'],
  },
  {
    id: 'transistor',
    title: 'Transistor',
    question: '¿Qué es un transistor?',
    photo: 'NPN',
    hook: 'Un grifo que se abre con un hilito de agua.',
    idea: [
      'Imagina la compuerta de una presa enorme. Tú solo no puedes moverla, pero hay un truco: un chorrito de agua empuja una palanca y la palanca abre la compuerta. Con un hilito controlas un río.',
      'Un transistor es eso: una entrada pequeña (la base) manda sobre un camino grande (del colector al emisor).',
      'Si le das un poco más de hilito, la compuerta se abre un poco más. Si lo cortas, se cierra. Sirve para dos cosas: de interruptor y de amplificador.',
    ],
    breaks: 'El hilito no se convierte en el río. El río lo pone la pila; el transistor solo decide cuánto deja pasar.',
    tryIt: 'Sube despacio el mando de la base. Verás tres zonas: cerrado, a medias y abierto del todo.',
    play: {
      circuit: {
        parts: [
          rail('V', 12, 4, { value: 5, label: 'Pila' }),
          R('R1', 16, 4, { value: 220, ...fixed }),
          led('LED1', 21, 7, { ...DOWN, model: 'rojo' }),
          rail('B', 6, 12, { value: 0.5, label: 'Mando' }),
          R('R2', 12, 12, { value: 10000, ...fixed }),
          npn('Q1', 20, 12, { model: 'MMBT3904' }),
          ground('G', 21, 16),
        ],
        wires: [['V.o', 'R1.a'], ['R1.b', 'LED1.a'], ['LED1.k', 'Q1.c'], ['B.o', 'R2.a'], ['R2.b', 'Q1.b'], ['Q1.e', 'G.g']],
      },
      sliders: [{ label: 'Mando', unit: 'V', min: 0, max: 3.3, step: 0.02, start: 0.5, set: (v) => ({ B: { value: v } }) }],
      reads: [
        { label: 'Hilito (base)', unit: 'A', get: (at) => at({ i: 'R2' }) },
        { label: 'Río (colector)', unit: 'A', get: (at) => at({ i: 'Q1' }) },
        { label: 'Veces más grande', unit: '×', get: (at) => (at({ i: 'R2' }) > 1e-7 ? at({ i: 'Q1' }) / at({ i: 'R2' }) : 0) },
      ],
      curve: { read: 1, title: 'Corriente del LED según el mando' },
      water: (at) => {
        const ib = at({ i: 'R2' })
        const ic = at({ i: 'Q1' })
        const full = ic > 1e-4 && ic / ib < 90
        return { kind: 'grifo', flow: ic / 0.014, push: 0.6, open: Math.min(1, ic / 0.0138), side: Math.min(1, ib / 2.6e-4), note: ic < 1e-5 ? 'Sin hilito, la compuerta está cerrada.' : full ? 'Abierta del todo. Más hilito ya no abre más: está saturado.' : 'A medias: por cada gota del hilito pasan unas cien por el río.' }
      },
      goal: { text: 'Déjalo a medias: 5 mA por el LED', by: [1.2], ok: ([, i]) => Math.abs(i - 0.005) < 0.0002 },
    },
    inside: [
      'Es un sándwich de tres capas de silicio: N, P, N. La de en medio, la base, es finísima. Por sí sola es una barrera, como un diodo cerrado.',
      'Al meter unos pocos electrones por la base, la barrera baja. Los del emisor entran en tromba y, como la base es tan fina, casi todos la cruzan sin parar y caen al colector. Solo uno de cada cien se queda.',
      'Ese «cien» es la ganancia. Se llama β o h_FE y cambia mucho de una pieza a otra.',
    ],
    formulas: [
      { f: 'I_C = β · I_B', d: 'A medias: el río es β veces el hilito. En un 2N3904, β ronda los 100.' },
      { f: 'V_BE ≈ 0,7 V', d: 'La base cobra el mismo peaje que un diodo.' },
      { f: 'I_B = I_C / 10', d: 'Para usarlo de interruptor, dale diez veces más de lo justo y no dependas de β.' },
    ],
    example: {
      ask: 'Un chip de 3,3 V tiene que encender una tira de 100 mA con un transistor. ¿Qué resistencia pones en la base?',
      steps: ['Hilito holgado: 100 mA / 10 = 10 mA. Muchos chips no llegan a tanto; con 5 mA (β forzada de 20) también basta.', 'Quedan 3,3 − 0,7 = 2,6 V para la resistencia.', 'R = 2,6 / 0,005 = 520 Ω → 510 Ω.'],
    },
    made: [
      'Se hace por capas sobre una oblea: se tapa con una plantilla, se bombardean átomos de fósforo o boro por los huecos, se cuece y se repite. Cada baño cambia el tipo de silicio a una profundidad distinta.',
      'El primero, de 1947, era un trozo de germanio con dos contactos de oro sujetos por un muelle y medía como un pulgar. Lo hicieron Bardeen, Brattain y Shockley en los laboratorios Bell.',
    ],
    why: 'Es el invento sobre el que se apoya todo lo demás. Un interruptor que se mueve con electricidad puede mover a otro interruptor, y ese a otro. Así se construye un ordenador.',
    deep: [
      'Su control no es lineal: I_C = I_s · e^(V_BE / V_T). Alrededor de un punto fijo, la inclinación vale g_m = I_C / 26 mV. A 1 mA son 38 mA por voltio, y de ahí sale cuánto amplifica.',
      'La ganancia de tensión de un amplificador sencillo es −g_m · R_C. Como depende de la temperatura, se sacrifica parte con una resistencia en el emisor y se gana estabilidad. Es la primera realimentación que diseñarás.',
    ],
    check: {
      ask: 'Con β = 100, metes 0,1 mA por la base y la resistencia solo dejaría pasar 5 mA. ¿Cuánto pasa?',
      options: ['5 mA: está saturado', '10 mA', '0,1 mA'],
      why: 'El transistor permitiría 10 mA, pero no puede crear corriente: manda lo más estrecho del camino.',
    },
    exam: (pick) => {
      const ic = pick([20, 50, 100])
      const v = pick([3.3, 5])
      const f = pick([10, 20])
      const ib = ic / 1000 / f
      const r = (v - 0.7) / ib
      return { text: `Un pin de ${fmt(v, 'V')} controla ${ic} mA con un NPN. Quieres una base ${f} veces menor que el colector. ¿Qué resistencia de base?`, answer: r, unit: 'Ω', why: `I_B = ${fmt(ib, 'A')}. R = (${fmt(v, 'V')} − 0,7 V) / ${fmt(ib, 'A')} = ${fmt(r, 'Ω')}.`.replace('I_B', 'Base') }
    },
    practices: ['haptico', 'freno', 'contrafase', 'microfono', 'buffer-video'],
  },
  {
    id: 'mosfet',
    title: 'MOSFET',
    question: '¿Qué es un MOSFET?',
    photo: 'NMOS',
    hook: 'Pisar una manguera por fuera: no te mojas y controlas el agua.',
    idea: [
      'Pisa una manguera y el agua se corta. Levanta el pie y vuelve. Tu pie nunca toca el agua: solo aprieta desde fuera.',
      'Un MOSFET es un transistor que se controla así. La puerta está separada del camino por un cristal finísimo. No pasa corriente por ella: basta con acercarle voltaje.',
      'Mantenerlo abierto sale gratis. Por eso un chip puede llevar miles de millones de ellos sin fundirse.',
    ],
    breaks: 'En la manguera pisar cierra. En un MOSFET normal es al contrario: sin voltaje en la puerta está cerrado y al apretar se abre.',
    tryIt: 'Sube el voltaje de la puerta. No pasa nada, no pasa nada… y de repente se abre.',
    play: {
      circuit: {
        parts: [
          rail('V', 13, 4, { value: 5, label: 'Pila' }),
          load('X', 20, 7, { ...DOWN, value: 10, label: 'Tira de luz' }),
          rail('B', 9, 12, { value: 0, label: 'Puerta' }),
          { id: 'Q1', kind: 'NMOS', x: 19, y: 12, model: 'AO3400', fixed: true, sealed: true },
          ground('G', 20, 16),
        ],
        wires: [['V.o', 'X.a'], ['X.b', 'Q1.d'], ['B.o', 'Q1.g'], ['Q1.s', 'G.g']],
      },
      sliders: [
        { label: 'Voltaje de la puerta', unit: 'V', min: 0, max: 5, step: 0.02, start: 0, set: (v) => ({ B: { value: v } }) },
        { label: 'Modelo', unit: '', min: 0, max: 1, start: 0, names: ['AO3400', 'IRF520'], set: (v) => ({ Q1: { model: v ? 'IRF520' : 'AO3400' } }) },
      ],
      reads: [
        { label: 'Corriente de la tira', unit: 'A', get: (at) => at({ i: 'X' }) },
        { label: 'Corriente de la puerta', unit: 'A', get: (at) => at({ i: 'B' }) },
        { label: 'Calor en el MOSFET', unit: 'W', get: (at) => at({ p: 'Q1' }) },
      ],
      curve: { read: 0, title: 'Corriente según la puerta' },
      water: (at) => {
        const i = at({ i: 'X' })
        return { kind: 'grifo', flow: i / 0.5, push: 0.6, open: Math.min(1, i / 0.49), side: 0, note: i < 1e-3 ? 'Todavía no llega al umbral: cerrado.' : i > 0.47 ? 'Abierto del todo. Casi no calienta.' : 'A medias: aquí es donde más se calienta. Crúzalo deprisa.' }
      },
      goal: { text: 'Con el AO3400, ábrelo del todo: más de 490 mA y menos de 10 mW de calor', by: [5, 0], ok: ([i, , p], [, m]) => m === 0 && i > 0.49 && p < 0.01 },
    },
    inside: [
      'Dos islas de silicio tipo N separadas por tipo P: no hay camino. Encima, un cristal de óxido y, sobre él, la puerta de metal.',
      'Al poner voltaje positivo en la puerta, atrae electrones a través del cristal, sin tocarlos. Se amontonan debajo y forman un puente entre las dos islas. Ese puente es el canal.',
      'El voltaje al que aparece el puente es el umbral. Un poco por encima, el puente es estrecho; muy por encima, ancho y casi sin resistencia.',
    ],
    formulas: [
      { f: 'V_GS > V_th', d: 'La condición para que conduzca. Para abrirlo bien hacen falta 2 o 3 V más que el umbral.' },
      { f: 'P = I² · R_on', d: 'Abierto se comporta como una resistencia pequeñísima, de milésimas de ohmio.' },
    ],
    example: {
      ask: 'Controlas 5 A con un MOSFET de 20 mΩ. ¿Cuánto calienta? ¿Y si se queda a medias con 5 V encima?',
      steps: ['Abierto: 5² × 0,02 = 0,5 W. Aguanta sin disipador.', 'A medias: 5 V × 5 A = 25 W. Humea en segundos.', 'Moraleja: o abierto o cerrado, y el cambio, rápido.'],
    },
    made: [
      'La clave es el óxido de la puerta. En uno suelto mide unas 50 millonésimas de milímetro; en un chip moderno, el equivalente a unos pocos átomos.',
      'Tan fino es que la electricidad estática de tus dedos lo perfora. Por eso vienen en bolsas antiestáticas.',
    ],
    why: 'Es el objeto que más veces ha fabricado la humanidad: se calculan más de diez mil trillones. Tu móvil lleva decenas de miles de millones.',
    deep: [
      'La puerta es un condensador. No gasta corriente parada, pero cada vez que cambia hay que llenarla y vaciarla. El consumo de un chip es P = C · V² · f, y por eso subir los GHz calienta.',
      'Hay dos sexos: el de canal N conduce con la puerta alta y el de canal P, con la puerta baja. Juntos, uno siempre cerrado, forman CMOS: la lógica que no gasta en reposo.',
      'El IRF520 de tantos kits necesita 10 V en la puerta. Con los 5 V de un Arduino se queda a medias. Compruébalo arriba.',
    ],
    check: {
      ask: '¿Cuánta corriente gasta la puerta de un MOSFET que lleva un minuto encendido?',
      options: ['Prácticamente ninguna', 'La décima parte de la que controla', 'La misma que controla'],
      why: 'Está detrás de un cristal. Solo se gasta al cambiar.',
    },
    exam: (pick) => {
      const i = pick([1, 2, 5, 10])
      const r = pick([5, 20, 50])
      return { text: `Un MOSFET abierto tiene ${r} mΩ y pasan ${i} A. ¿Cuánto calor disipa?`, answer: i * i * r * 1e-3, unit: 'W', why: `P = I² · R = ${i * i} × ${fmt(r * 1e-3, 'Ω')} = ${fmt(i * i * r * 1e-3, 'W')}.` }
    },
    practices: ['motor-mosfet', 'interruptor-alto', 'niveles', 'sincronismo', 'polaridad'],
  },
  {
    id: 'regulador',
    title: 'Regulador',
    question: '¿Qué hace un regulador?',
    photo: 'AMS1117',
    hook: 'Una mano en el grifo de la ducha que nunca se despista.',
    idea: [
      'Te duchas y alguien abre otro grifo en la cocina. El agua sale floja, así que abres un poco más. Cuando lo cierran, te llega de golpe y cierras tú. Todo el rato corriges para que el agua salga igual.',
      'Un regulador es esa mano, pero hace la corrección miles de veces por segundo. Entren 5 V o 9 V, él deja salir 3,3 V exactos.',
      'Lo que sobra lo tira en forma de calor. Cuanto más le sobra, más se calienta.',
    ],
    breaks: 'Si en la calle cortan el agua, la mano no puede inventarla. Un regulador solo baja voltaje, nunca lo sube.',
    tryIt: 'Baja la entrada poco a poco. Busca el punto en que ya no puede sostener los 3,3 V.',
    play: {
      circuit: {
        parts: [
          rail('V', 6, 6, { value: 5, label: 'Entrada' }),
          { id: 'U1', kind: 'LDO', x: 13, y: 6, model: 'AMS1117', fixed: true, sealed: true },
          load('X', 20, 9, { ...DOWN, value: 33, label: 'Chip' }),
          ground('G', 13, 13),
        ],
        wires: [['V.o', 'U1.i'], ['U1.o', 'X.a'], ['U1.g', 'G.g'], ['X.b', 'G.g']],
      },
      sliders: [
        { label: 'Entrada', unit: 'V', min: 2, max: 15, step: 0.1, start: 5, set: (v) => ({ V: { value: v } }) },
        { label: 'Modelo', unit: '', min: 0, max: 1, start: 0, names: ['AMS1117', 'LDL1117'], set: (v) => ({ U1: { model: v ? 'LDL1117' : 'AMS1117' } }) },
      ],
      reads: [
        { label: 'Salida', unit: 'V', get: (at) => at({ v: 'X.a' }) },
        { label: 'Corriente del chip', unit: 'A', get: (at) => at({ i: 'X' }) },
        { label: 'Calor en el regulador', unit: 'W', get: (at) => (at({ v: 'U1.i' }) - at({ v: 'X.a' })) * at({ i: 'X' }) },
      ],
      curve: { read: 0, title: 'Salida según la entrada' },
      goal: { text: 'Con el AMS1117, la entrada más baja que todavía da 3,3 V', by: [4.4, 0], ok: ([v], [vin, m]) => m === 0 && v > 3.27 && vin <= 4.5 },
    },
    inside: [
      'Lleva dentro tres cosas: una referencia que da siempre el mismo voltaje, un comparador que mira la salida y un transistor gordo que hace de grifo.',
      'Si la salida baja una pizca, el comparador lo nota y abre más el transistor. Si sube, lo cierra. Eso se llama realimentación.',
    ],
    formulas: [
      { f: 'P = (V_ent − V_sal) · I', d: 'El calor que tira. Es lo que decide si sirve o no.' },
      { f: 'V_ent > V_sal + caída', d: 'Lo mínimo que necesita de sobra. En un AMS1117, algo más de 1 V.' },
      { f: 'Rendimiento = V_sal / V_ent', d: 'De 9 V a 3,3 V aprovecha solo un 37 %.' },
    ],
    example: {
      ask: 'De 9 V a 3,3 V con 300 mA. ¿Sirve un regulador pequeño que aguanta 1 W?',
      steps: ['P = (9 − 3,3) × 0,3 = 1,71 W.', 'Se pasa: se apagará solo por temperatura.', 'Dos salidas: bajar antes a 5 V o usar un convertidor con bobina, que casi no tira calor.'],
    },
    made: [
      'Es un chip de pocos milímetros con unas decenas de transistores. La lengüeta metálica está unida al silicio: es su radiador, y se suelda a una buena mancha de cobre de la placa.',
    ],
    why: 'Los chips son delicados: un 10 % de voltaje de más puede matarlos. Casi todas las placas llevan un regulador en la entrada.',
    deep: [
      'La referencia interna se llama bandgap. Suma un voltaje que baja con la temperatura, el de un diodo, con otro que sube, y los dos errores se anulan. Sale 1,2 V, el salto de energía del silicio.',
      'Corregir demasiado deprisa es peligroso: si la mano exagera, el agua oscila. Por eso la hoja de datos exige un condensador concreto a la salida, para que el lazo sea estable.',
    ],
    check: {
      ask: 'Entra 12 V y salen 5 V con 1 A. ¿Cuánta potencia se pierde?',
      options: ['7 W', '5 W', '12 W'],
      why: 'Sobran 7 V y por ellos pasa 1 A. Más de la mitad de la energía se va en calor.',
    },
    exam: (pick) => {
      const vi = pick([5, 7.4, 9, 12])
      const vo = pick([3.3, 1.8])
      const i = pick([50, 100, 250, 400])
      const p = (vi - vo) * i * 1e-3
      return { text: `Un regulador lineal baja de ${fmt(vi, 'V')} a ${fmt(vo, 'V')} con ${i} mA. ¿Cuánto calor tira?`, answer: p, unit: 'W', why: `(${fmt(vi, 'V')} − ${fmt(vo, 'V')}) × ${i} mA = ${fmt(p, 'W')}.` }
    },
    practices: ['regulador', 'dos-voltajes', 'reinicio', 'cuesta'],
  },
  {
    id: 'operacional',
    title: 'Operacional',
    question: '¿Qué es un amplificador operacional?',
    photo: 'OA',
    hook: 'Alguien muy pesado que no para hasta que dos cosas sean iguales.',
    idea: [
      'Imagina a alguien con dos vasos delante y una manía: tienen que estar igual de llenos. Si uno tiene una gota más, corre a abrir o a cerrar el grifo hasta igualarlos. No descansa nunca.',
      'Un operacional mira sus dos entradas, + y −, y mueve su salida lo que haga falta para que sean iguales.',
      'El truco está en hacerle trampas. Si le enseñas solo la mitad de su salida, tendrá que ponerla al doble para quedarse tranquilo. Acabas de fabricar un amplificador ×2.',
    ],
    breaks: 'Solo funciona si su salida puede influir en la entrada −. Sin ese camino de vuelta, se va de golpe a un extremo: entonces es un comparador.',
    tryIt: 'Cambia las resistencias y mira cómo la ganancia sale de su proporción.',
    play: {
      circuit: {
        parts: [
          ground('G', 4, 5),
          R('R2', 9, 5, { value: 10000, ...fixed }),
          R('R1', 17, 5, { value: 10000, ...fixed }),
          rail('E', 6, 11, { value: 0.5, label: 'Señal' }),
          opamp('U1', 17, 10, { p: { vdd: 5 } }),
        ],
        wires: [['G.g', 'R2.a'], ['R2.b', 'R1.a'], ['R2.b', 'U1.n'], ['E.o', 'U1.p'], ['U1.o', 'R1.b']],
      },
      sliders: [
        { label: 'Señal', unit: 'V', min: 0, max: 2, step: 0.01, start: 0.5, set: (v) => ({ E: { value: v } }) },
        { label: 'R1, de la salida a la entrada −', unit: 'Ω', min: 1000, max: 100000, log: true, start: 10000, set: (v) => ({ R1: { value: v } }) },
      ],
      reads: [
        { label: 'Entrada +', unit: 'V', get: (at) => at({ v: 'U1.p' }) },
        { label: 'Entrada −', unit: 'V', get: (at) => at({ v: 'U1.n' }) },
        { label: 'Salida', unit: 'V', get: (at) => at({ v: 'U1.o' }) },
        { label: 'Ganancia', unit: '×', get: (at) => (at({ v: 'U1.p' }) > 0.001 ? at({ v: 'U1.o' }) / at({ v: 'U1.p' }) : 0) },
      ],
      curve: { read: 2, title: 'Salida según la señal' },
      goal: { text: 'Con 0,3 V de señal, saca 3,3 V', by: [0.3, 100000], ok: ([e, , o]) => Math.abs(e - 0.3) < 0.001 && Math.abs(o - 3.3) < 0.05 },
    },
    inside: [
      'Dentro hay unas decenas de transistores que amplifican la diferencia entre las entradas unas cien mil veces. Tan exagerado que, para que la salida quede en un valor normal, la diferencia tiene que ser casi cero.',
      'Las entradas no gastan corriente: miran sin tocar. Con esas dos ideas se resuelve cualquier circuito con operacionales.',
    ],
    formulas: [
      { f: 'V_+ = V_−', d: 'Regla 1: hará lo que sea para igualarlas, si hay camino de vuelta.' },
      { f: 'I_entrada = 0', d: 'Regla 2: por las entradas no pasa nada.' },
      { f: 'V_sal = V_ent · (1 + R_1 / R_2)', d: 'El amplificador del experimento, el no inversor.' },
    ],
    example: {
      ask: 'Un sensor da 20 mV y tu chip necesita leer 2 V. ¿Qué resistencias pones?',
      steps: ['Ganancia: 2 / 0,02 = 100.', '1 + R1 / R2 = 100 → R1 / R2 = 99.', 'R2 = 1 kΩ y R1 = 100 kΩ: ganancia 101. Suficientemente cerca.'],
    },
    made: [
      'Todo cabe en un cuadrado de silicio de un milímetro. Los transistores de entrada se dibujan entrelazados, como dos peines, para que los dos vean la misma temperatura y sean idénticos.',
    ],
    why: 'Los sensores hablan muy bajito: un micrófono, un pulso o una báscula dan milésimas de voltio. El operacional los hace audibles sin deformarlos.',
    deep: [
      'La ganancia y la velocidad se pagan con la misma moneda. Un operacional de 1 MHz amplifica ×1 hasta 1 MHz, pero ×100 solo hasta 10 kHz.',
      'Si en vez de una resistencia pones un condensador en el camino de vuelta, la salida es la integral de la entrada. Los ordenadores analógicos con los que se fue a la Luna resolvían ecuaciones así.',
    ],
    check: {
      ask: 'Un operacional a 5 V con ganancia 10 recibe 1 V. ¿Qué sale?',
      options: ['Unos 5 V: no puede pasar de su alimentación', '10 V', '1 V'],
      why: 'Querría dar 10 V, pero no puede dar más de lo que recibe. La señal se recorta.',
    },
    exam: (pick) => {
      const r2 = pick([1, 2.2, 10])
      const r1 = pick([22, 47, 100])
      const v = pick([10, 20, 50])
      const out = v * 1e-3 * (1 + r1 / r2)
      return { text: `Amplificador no inversor con R1 = ${r1} kΩ y R2 = ${fmt(r2 * 1e3, 'Ω')}. Entran ${v} mV. ¿Cuánto sale?`, answer: out, unit: 'V', why: `Ganancia 1 + ${r1} / ${String(r2).replace('.', ',')} = ${fmt(1 + r1 / r2, '').trim()}. Salida: ${fmt(out, 'V')}.` }
    },
    practices: ['sensor-luz', 'microfono', 'corriente', 'alarma-bateria', 'realce-graves', 'histeresis'],
  },
  {
    id: 'motor',
    title: 'Motor',
    question: '¿Cómo gira un motor?',
    photo: 'N20',
    hook: 'Un burro que persigue una zanahoria que nunca alcanza.',
    idea: [
      'El burro camina hacia la zanahoria, pero la zanahoria va atada a un palo que lleva él. Cuanto más anda, más se aleja.',
      'Dentro de un motor hay un imán fijo y otro que gira, hecho con cable. El de cable quiere alinearse con el fijo y, justo cuando va a conseguirlo, un contacto le cambia el sentido y tiene que seguir.',
      'Cuanto más deprisa gira, menos corriente pide. Y si lo sujetas para que no gire, pide muchísima: por eso se quema un motor atascado.',
    ],
    breaks: 'El burro se cansa. El motor hace algo más curioso: al girar fabrica electricidad en contra de la pila, y eso es lo que lo frena.',
    tryIt: 'Con el motor girando, sujeta la rueda y mira la corriente.',
    play: {
      circuit: {
        parts: [
          rail('V', 6, 6, { value: 6, label: 'Batería' }),
          motor('M1', 14, 9, { ...DOWN, model: 'N20', value: MOTORS.N20.r, label: 'Motor N20' }),
          ground('G', 14, 13),
        ],
        wires: [['V.o', 'M1.a'], ['M1.b', 'G.g']],
      },
      sliders: [
        { label: 'Batería', unit: 'V', min: 0, max: 7.5, step: 0.1, start: 6, set: (v) => ({ V: { value: v } }) },
        { label: 'Rueda', unit: '', min: 0, max: 1, start: 0, names: ['Libre', 'Sujeta'], set: (v) => ({ M1: { model: v ? undefined : 'N20' } }) },
      ],
      reads: [
        { label: 'Corriente', unit: 'A', get: (at) => at({ i: 'M1' }) },
        { label: 'Vueltas por minuto', unit: 'rpm', get: (at) => (Math.max(0, at({ v: 'M1.a' }) - at({ i: 'M1' }) * MOTORS.N20.r) / MOTORS.N20.kv) * 9.549 },
        { label: 'Calor dentro del motor', unit: 'W', get: (at) => at({ i: 'M1' }) ** 2 * MOTORS.N20.r },
      ],
      water: (at, [v, held]) => ({ kind: 'rueda', flow: held ? 0 : (at({ v: 'M1.a' }) - at({ i: 'M1' }) * MOTORS.N20.r) / 7.5, push: v / 7.5, note: held ? 'La rueda no puede girar: toda la energía se convierte en calor.' : v < 0.5 ? 'No tiene fuerza ni para vencer su propio rozamiento.' : 'Al girar, él mismo empuja en contra y la corriente baja.' }),
    },
    inside: [
      'Un cable con corriente dentro de un imán siente una fuerza hacia un lado. Si enrollas el cable en un eje, esa fuerza lo hace girar.',
      'Las escobillas son dos contactos que rozan un anillo partido. Cada media vuelta, el anillo cambia el sentido de la corriente. Los motores sin escobillas de los drones hacen ese cambio con seis transistores.',
      'Al girar, el mismo cable se mueve dentro del imán y genera un voltaje en contra. Un motor también es un generador, siempre, a la vez.',
    ],
    formulas: [
      { f: 'I = (V − E) / R', d: 'E es el voltaje que genera al girar. Parado, E = 0 y la corriente es máxima.' },
      { f: 'E = k · ω', d: 'Cuanto más rápido gira, más genera.' },
      { f: 'Par = k_t · I', d: 'La fuerza de giro depende solo de la corriente.' },
    ],
    example: {
      ask: 'Un motor de 3,75 Ω a 6 V gira libre con 0,1 A. ¿Cuánto pide al arrancar?',
      steps: ['Parado no genera nada: E = 0.', 'I = 6 / 3,75 = 1,6 A. Dieciséis veces más que girando.', 'La batería y el transistor se eligen para el arranque, no para cuando ya va rodando.'],
    },
    made: [
      'El de la foto lleva pegada una caja de engranajes. El motor da unas 30 000 vueltas por minuto con muy poca fuerza; cien veces más lento, tiene casi cien veces más fuerza.',
      'El rotor son láminas de acero apiladas con hilo de cobre a su alrededor. Van en láminas y no en un bloque para que no se formen corrientes inútiles que lo calienten.',
    ],
    why: 'Es la frontera donde un circuito empieza a mover cosas: robots, ventiladores, discos, coches.',
    deep: [
      'Visto desde el circuito, un motor es una resistencia, una bobina y un condensador enorme en serie. La inercia de la rueda hace de condensador: guarda energía al acelerar y la devuelve al frenar. Así lo calcula esta app.',
      'Para frenar un motor basta con unir sus dos cables. El voltaje que genera se cortocircuita y se frena solo. Los coches eléctricos hacen lo mismo, pero guardan esa energía en la batería.',
    ],
    check: {
      ask: 'Un ventilador se atasca con un cable. ¿Qué le pasa a su motor?',
      options: ['Pide mucha más corriente y se calienta', 'Pide menos: no está trabajando', 'Nada, hasta que lo sueltes'],
      why: 'Sin girar no genera nada en contra: solo queda la resistencia del cobre.',
    },
    exam: (pick) => {
      const v = pick([3, 6, 7.4, 12])
      const r = pick([1.5, 3, 4])
      return { text: `Un motor con ${fmt(r, 'Ω')} de bobinado se conecta a ${fmt(v, 'V')}. ¿Cuánta corriente pide en el instante de arrancar?`, answer: v / r, unit: 'A', why: `Parado no genera nada en contra: I = V / R = ${fmt(v / r, 'A')}.` }
    },
    practices: ['motor-mosfet', 'reinicio', 'cuesta', 'torcido', 'freno'],
  },
]
