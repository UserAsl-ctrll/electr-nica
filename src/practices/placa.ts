import { es, fmt } from '../circuit/format'
import { C, D, DOWN, L, R, ZENER, chip, ground, input, load, opamp, pin, rail, trace } from './kit'
import type { Practice } from './types'

export const placa: Practice[] = [
  {
    id: 'pila-reloj',
    title: 'La hora se pierde al desenchufar',
    piece: 'Pila del reloj',
    skill: 'Combinar dos alimentaciones con diodos',
    brief:
      'El reloj del ordenador debe seguir en marcha sin corriente, gracias a una pila de botón. Con el equipo enchufado debe alimentarse de la red, sin gastar la pila y sin cargarla: una pila de litio que se carga puede reventar.',
    start: {
      parts: [
        rail('V1', 9, 5, { label: 'Red, 3,3 V', value: 3.3, p: { imax: 1 } }), rail('V2', 9, 12, { label: 'Pila', value: 3, p: { imax: 0.01, rout: 15 } }),
        chip('P1', 24, 8, { rot: 2, label: 'Reloj', value: 5e-6 }),
      ],
      wires: [['V2.o', 'P1.o'], ['V1.o', 'P1.o']],
    },
    tray: ['D', 'R'],
    bench: {
      scenarios: [{ name: 'Enchufado' }, { name: 'Desenchufado', set: { V1: { value: 0 } } }],
      checks: [
        { label: 'Alimentación del reloj', measure: { v: 'P1.o' }, min: 2.6, max: 3.4 },
        { label: 'Corriente de la pila, enchufado', measure: { i: 'V2' }, min: -0.5e-6, max: 0.5e-6, in: ['Enchufado'] },
        { label: 'Corriente de la pila, desenchufado', measure: { i: 'V2' }, max: 10e-6, in: ['Desenchufado'] },
      ],
    },
    probe: 'P1.o',
    idea: [
      'Si unes dos fuentes con cables, la de más tensión empuja corriente hacia la otra. Con un diodo en cada una, solo conduce el de la fuente que está más alta: el otro queda en inversa y se desconecta solo.',
      'Es un «o» hecho con diodos: el reloj se alimenta de la red o de la pila, sin que nadie tenga que decidirlo.',
    ],
    formulas: [{ f: 'V_reloj = máx(V_1, V_2) − V_diodo', d: 'Gana la fuente más alta.' }, { f: 'Años = Capacidad / I / 8760', d: 'Una CR2032 tiene unos 220 mAh.' }],
    hints: ['Cada fuente necesita su propia válvula hacia el reloj.', 'Un diodo por fuente, con los cátodos juntos en el reloj.', 'La fuga en inversa también cuenta: el SS34 deja escapar 1 µA. Usa el BAT54.'],
    real: 'En las placas base se usa un BAT54C, que trae los dos diodos en un encapsulado de tres patas. Con 5 µA, una CR2032 dura unos cinco años.',
    solution: {
      cut: [['V2.o', 'P1.o'], ['V1.o', 'P1.o']], add: [D('D1', 16, 5, { model: 'BAT54' }), D('D2', 16, 12, { model: 'BAT54' })],
      wires: [['V1.o', 'D1.a'], ['V2.o', 'D2.a'], ['D1.k', 'P1.o'], ['D2.k', 'P1.o']],
    },
    exam: (pick) => {
      const cap = pick([40, 90, 220])
      const i = pick([2, 3, 5, 10])
      const y = cap / (i / 1000) / 8760
      return { text: `Una pila de ${cap} mAh alimenta un reloj que gasta ${i} µA. ¿Cuántos años dura?`, answer: y, unit: 'años', tol: 0.05, why: `${cap} mAh / ${i} µA = ${Math.round(cap / (i / 1000)).toLocaleString('es')} h, entre 8760 = ${es(Math.round(y * 10) / 10)} años` }
    },
  },
  {
    id: 'auriculares',
    title: 'Un chasquido y nada de graves',
    piece: 'Condensadores de audio',
    skill: 'Acoplar audio a una carga de baja impedancia',
    brief:
      'El chip de sonido trabaja centrado en 1,65 V. Conectado directo, esa tensión fija empuja la membrana del auricular hacia fuera y la calienta. Quítala, pero que un bajo de 100 Hz siga llegando entero.',
    start: {
      parts: [
        pin('P1', 9, 7, { label: 'Chip de sonido', wave: { type: 'sine', dc: 1.65, amp: 0.5, freq: 100 }, p: { rout: 2, imax: 0.08 } }),
        load('X1', 23, 11, { ...DOWN, value: 32, label: 'Auricular' }), ground('G1', 23, 16),
      ],
      wires: [['P1.o', 'X1.a'], ['X1.b', 'G1.g']],
    },
    tray: ['C', 'R'],
    bench: {
      scenarios: [{ name: 'Un bajo de 100 Hz' }],
      checks: [
        { label: 'Tensión fija en el auricular', measure: { v: 'X1.a' }, min: -0.01, max: 0.01 },
        { label: 'Señal que llega, pico a pico', measure: { v: 'X1.a' }, stat: 'pp', min: 0.85 },
      ],
      timing: { stop: 0.4, steps: 16000, from: 0.36, init: 'op' },
    },
    probe: 'X1.a',
    idea: [
      'Un condensador en serie bloquea la tensión fija. Con el auricular forma un filtro que deja pasar los agudos y frena los graves.',
      'El auricular tiene solo 32 Ω, y eso obliga a un condensador enorme. Los que usaste en el micrófono, de 1 µF, aquí dejarían un sonido de lata.',
    ],
    formulas: [{ f: 'f_c = 1 / (2π · R · C)', d: 'R es la del auricular más la del chip.' }, { f: 'X_C = 1 / (2π · f · C)', d: 'Lo que estorba el condensador a cada frecuencia.' }],
    hints: ['Condensador en serie, entre el chip y el auricular.', 'Prueba con 1 µF y mira cuánta señal queda.', 'Para que el corte quede por debajo de 40 Hz con 34 Ω hacen falta más de 117 µF: usa 150 µF o más.'],
    real: 'Es un electrolítico: el positivo va al chip, que está a 1,65 V. El chasquido al enchufar es este condensador cargándose. Los chips modernos generan una tensión negativa y se ahorran el condensador.',
    solution: { cut: [['P1.o', 'X1.a']], add: [C('C1', 16, 7, { value: 220e-6 })], wires: [['P1.o', 'C1.a'], ['C1.b', 'X1.a']] },
    exam: (pick) => {
      const r = pick([16, 32, 600])
      const c = pick([10, 47, 100, 220])
      const f = 1 / (2 * Math.PI * r * c * 1e-6)
      return { text: `¿A qué frecuencia corta un condensador de ${c} µF en serie con ${r} Ω?`, answer: f, unit: 'Hz', why: `1 / (2π · ${r} Ω · ${c} µF) = ${fmt(f, 'Hz')}` }
    },
  },
  {
    id: 'bus-i2c',
    title: 'La placa no reconoce la memoria',
    piece: 'Bus de la memoria',
    skill: 'Elegir los pull-up de un bus I²C',
    brief:
      'Cada módulo de memoria cuenta sus características por un bus de dos hilos. Los chips solo saben poner la línea a 0 o soltarla, y ahora nadie la sube. El bus tiene 100 pF de cable y va a 400 kHz: tiene que subir a tiempo.',
    start: {
      parts: [
        rail('V1', 16, 4, { label: 'Alimentación', value: 3.3, p: { imax: 0.5 } }),
        pin('P1', 9, 11, { label: 'Chip que habla', wave: { type: 'pulse', lo: 0, hi: 3.3, freq: 400e3, duty: 0.5, phase: 0.499 }, p: { od: 1, imax: 0.02 } }),
        input('P2', 24, 11, { label: 'Memoria', p: { cin: 100e-12 } }),
      ],
      wires: [['P1.o', 'P2.o']],
    },
    tray: ['R'],
    bench: {
      scenarios: [{ name: 'Bus a 400 kHz' }],
      checks: [
        { label: 'Tiempo de subida hasta 2,3 V', measure: { v: 'P2.o' }, stat: 'cross', level: 2.3, max: 300e-9 },
        { label: 'Nivel bajo', measure: { v: 'P2.o' }, stat: 'min', max: 0.4 },
        { label: 'Corriente que debe tragar el chip', measure: { i: 'V1' }, stat: 'max', max: 0.003 },
      ],
      timing: { stop: 5e-6, steps: 5000, from: 1.25e-6, init: 'op' },
    },
    probe: 'P2.o',
    idea: [
      'En I²C varios chips comparten el mismo cable. Si uno lo pusiera a 1 y otro a 0 habría un cortocircuito, así que ninguno puede ponerlo a 1: solo tiran a masa o sueltan. El 1 lo pone una resistencia. Se llama drenador abierto.',
      'Al soltar, la resistencia tiene que cargar la capacidad de todo el cable. Con un valor alto la subida es lenta y se pierden bits. Con uno bajo, los chips no pueden con la corriente al tirar a 0.',
    ],
    formulas: [
      { f: 'R_mín = V / I_máx', d: '3,3 V entre 3 mA: 1,1 kΩ.' },
      { f: 'R_máx = t_subida / (1,2 · C)', d: '1,2 = −ln(1 − 0,7), hasta el 70 % de la alimentación.' },
    ],
    hints: ['Falta algo que suba la línea cuando el chip la suelta.', 'Una resistencia a 3,3 V. Prueba con los 10 kΩ de un botón y mira la forma de la señal.', 'El valor tiene que estar entre 1,1 kΩ y 2,4 kΩ.'],
    real: 'A 100 kHz valen los 4,7 kΩ de siempre. Muchos módulos ya traen sus propias resistencias: si conectas cinco, quedan en paralelo y la corriente se dispara.',
    solution: { add: [R('R1', 16, 7, { ...DOWN, value: 1800 })], wires: [['V1.o', 'R1.a'], ['R1.b', 'P2.o']] },
    exam: (pick) => {
      const c = pick([50, 100, 200, 400])
      const t = pick([300, 1000])
      const r = (t * 1e-9) / (1.2 * c * 1e-12)
      return { text: `Un bus I²C tiene ${c} pF y debe subir en ${t} ns como mucho. ¿Cuál es el pull-up máximo? Usa t = 1,2 · R · C.`, answer: r, unit: 'Ω', why: `${t} ns / (1,2 · ${c} pF) = ${fmt(r, 'Ω')}` }
    },
  },
  {
    id: 'histeresis',
    title: 'El ventilador arranca y para sin decidirse',
    piece: 'Conector del ventilador',
    skill: 'Añadir histéresis a un comparador',
    brief:
      'Un comparador enciende el ventilador cuando el sensor de temperatura pasa de 1,65 V. Pero la señal trae ruido y, cerca del umbral, el ventilador se enciende y se apaga decenas de veces. Debe hacerlo una sola vez al subir y otra al bajar.',
    start: {
      parts: [
        pin('P1', 9, 12, { label: 'Temperatura', wave: { type: 'sine', dc: 1.6, amp: 0.8, freq: 10 }, p: { rout: 10, noise: 0.05, noiseHz: 700 } }),
        opamp('U1', 20, 11), { id: 'V2', kind: 'RAIL', x: 14, y: 5, label: 'Umbral', value: 1.65, fixed: true, sealed: true, p: { imax: 0.01, rout: 100 } },
        input('P2', 26, 11, { label: 'Ventilador' }),
      ],
      wires: [['P1.o', 'U1.p'], ['V2.o', 'U1.n'], ['U1.o', 'P2.o']],
    },
    tray: ['R', 'C'],
    bench: {
      scenarios: [{ name: 'Se calienta y se enfría' }],
      checks: [
        { label: 'Cambios en un ciclo', measure: { v: 'P2.o' }, stat: 'flips', level: 1.65, min: 2, max: 2 },
        { label: 'Enciende antes de', measure: { v: 'P2.o' }, stat: 'cross', level: 1.65, max: 0.012 },
      ],
      timing: { stop: 0.2, steps: 16000, from: 0.1, init: 'op' },
    },
    probe: 'P2.o',
    idea: [
      'Un comparador sin memoria repite cada titubeo de la entrada. La solución es que el umbral se aparte en cuanto la salida cambia: para volver atrás, la entrada tiene que retroceder bastante más. Es la histéresis.',
      'Se consigue devolviendo un poco de la salida a la entrada positiva. Es realimentación positiva: en vez de corregir el cambio, lo refuerza.',
    ],
    formulas: [
      { f: 'Histéresis = V_salida · R_1 / R_2', d: 'R_1 va de la señal a la entrada +. R_2, de la salida a la entrada +.' },
      { f: 'Histéresis > ruido de pico a pico', d: 'Aquí el ruido es de 0,1 V.' },
    ],
    hints: [
      'Quita el cable de la temperatura a la entrada + y pon una resistencia en su lugar.',
      'Añade otra, mucho mayor, desde la salida hasta la entrada +.',
      'Con 10 kΩ y 150 kΩ la histéresis es 3,3 · 10 / 150 = 0,22 V, el doble del ruido.',
    ],
    real: 'Los termostatos, los botones y casi todas las entradas digitales llevan histéresis dentro. En los chips lo verás como «entrada Schmitt», con un símbolo parecido a una S.',
    solution: {
      cut: [['P1.o', 'U1.p']], add: [R('R1', 13, 12, { value: 10e3 }), R('R2', 20, 15, { value: 150e3 })],
      wires: [['P1.o', 'R1.a'], ['R1.b', 'U1.p'], ['R2.a', 'U1.p'], ['R2.b', 'U1.o']],
    },
    exam: (pick) => {
      const v = pick([3.3, 5, 12])
      const r1 = pick([1, 2.2, 10])
      const r2 = pick([47, 100, 220])
      const h = (v * r1) / r2
      return { text: `La salida de un comparador va de 0 a ${es(v)} V. Con R_1 = ${es(r1)} kΩ y R_2 = ${r2} kΩ, ¿cuánta histéresis tiene?`, answer: h, unit: 'V', why: `${es(v)} · ${es(r1)} / ${r2} = ${fmt(h, 'V')}` }
    },
  },
  {
    id: 'vrm',
    title: '20 amperios para el procesador',
    piece: 'Bobinas del procesador',
    skill: 'Repartir corriente entre dos fases',
    brief:
      'El procesador pide 1,2 V y 20 A. Con una sola fase, la bobina se satura a 18 A y todo se calienta. La placa ya tiene un segundo conmutador que trabaja a contratiempo, pero está sin conectar. Haz que las dos fases se repartan el trabajo.',
    start: {
      parts: [
        pin('P1', 9, 5, { label: 'Fase 1', wave: { type: 'pulse', lo: 0, hi: 12, freq: 500e3, duty: 0.105 }, p: { rout: 0.003, imax: 25 } }),
        pin('P2', 9, 12, { label: 'Fase 2', wave: { type: 'pulse', lo: 0, hi: 12, freq: 500e3, duty: 0.105, phase: 0.5 }, p: { rout: 0.003, imax: 25 } }),
        { id: 'L1', kind: 'L', x: 14, y: 5, value: 470e-9, fixed: true, p: { dcr: 0.001, isat: 18 } },
        { id: 'C1', kind: 'C', x: 21, y: 10, rot: 1, value: 220e-6, fixed: true, sealed: true }, ground('G1', 21, 15),
        load('X1', 26, 10, { ...DOWN, value: 0.06, label: 'Procesador' }), ground('G2', 26, 15),
      ],
      wires: [['P1.o', 'L1.a'], ['L1.b', 'C1.a'], ['C1.a', 'X1.a'], ['C1.b', 'G1.g'], ['X1.b', 'G2.g']],
    },
    tray: ['L'],
    stock: { L: { value: 1e-6, p: { dcr: 0.001, isat: 18 } } },
    bench: {
      scenarios: [{ name: 'A plena carga' }],
      checks: [
        { label: 'Tensión del procesador', measure: { v: 'X1.a' }, min: 1.15, max: 1.25 },
        { label: 'Corriente media de la fase 1', measure: { i: 'P1' }, min: 8, max: 12 },
        { label: 'Corriente media de la fase 2', measure: { i: 'P2' }, min: 8, max: 12 },
        { label: 'Rizado', measure: { v: 'X1.a' }, stat: 'pp', max: 0.004 },
      ],
      timing: { stop: 300e-6, steps: 30000, from: 290e-6, init: 'avg' },
    },
    probe: 'X1.a',
    idea: [
      'Es el mismo reductor que alimenta el dron, con mucha más corriente. Dos convertidores en paralelo se reparten la carga, y el calor, que crece con el cuadrado de la corriente, baja a la mitad.',
      'Hay un segundo premio: al trabajar a contratiempo, cuando la corriente de una bobina sube la de la otra baja, y los rizados se compensan en parte. Por eso las placas presumen de «16 fases».',
    ],
    formulas: [
      { f: 'I_fase = I_total / n', d: 'Con n fases iguales.' },
      { f: 'P = I² · R', d: 'Una fase: 20² · R = 400 · R. Dos fases: 2 · 10² · R = 200 · R.' },
      { f: 'ΔI = V_out · (1 − D) / (L · f)', d: 'Oscilación en cada bobina.' },
    ],
    hints: ['La fase 2 necesita su propia bobina hasta la misma salida.', 'Si las bobinas son distintas, el reparto medio no cambia, pero sí los picos y el rizado.', 'Pon 470 nH en la fase 2, igual que en la fase 1.'],
    real: 'Un controlador real mide la corriente de cada fase y corrige el reparto, porque las resistencias nunca son idénticas. Cada bloque gris junto al procesador de tu placa es una de estas bobinas.',
    solution: { add: [L('L2', 14, 12, { value: 470e-9, p: { dcr: 0.001, isat: 18 } })], wires: [['P2.o', 'L2.a'], ['L2.b', 'C1.a']] },
    exam: (pick) => {
      const i = pick([60, 90, 120])
      const n = pick([4, 6, 8])
      const r = pick([1, 2])
      const p = n * (i / n) ** 2 * r * 1e-3
      return { text: `${i} A se reparten entre ${n} fases, cada una con ${r} mΩ. ¿Cuánto calor se pierde en total?`, answer: p, unit: 'W', why: `${n} · (${i} / ${n})² · ${r} mΩ = ${fmt(p, 'W')}` }
    },
  },
  {
    id: 'terminacion',
    title: 'La señal rebota en la pista',
    piece: 'Resistencias del bus PCIe',
    skill: 'Adaptar la impedancia de una pista rápida',
    brief:
      'A 50 MHz una pista de 15 cm ya no es un simple cable: la señal tarda 1 ns en llegar, rebota en el extremo y vuelve. El receptor ve picos de más de 5 V que lo dañan. Elimina el rebote sin retrasar la señal.',
    start: {
      parts: [
        pin('P1', 8, 9, { label: 'Reloj 50 MHz', wave: { type: 'pulse', lo: 0, hi: 3.3, freq: 50e6, duty: 0.5, edge: 0.6e-9, phase: 0.96 }, p: { rout: 12, imax: 0.06 } }),
        trace('T1', 18, 9, { value: 50, label: 'Pista de 50 Ω', p: { td: 1e-9 } }), input('P2', 24, 9, { label: 'Receptor', p: { vmax: 3.9, vmin: -0.6, cin: 2e-12 } }), ground('G1', 22, 15),
      ],
      wires: [['P1.o', 'T1.a'], ['T1.b', 'P2.o']],
    },
    tray: ['R', 'C'],
    bench: {
      scenarios: [{ name: 'Reloj en marcha' }],
      checks: [
        { label: 'Pico en el receptor', measure: { v: 'P2.o' }, stat: 'max', min: 2.8, max: 3.7 },
        { label: 'Rebote por debajo de masa', measure: { v: 'P2.o' }, stat: 'min', min: -0.4 },
        { label: 'Tiempo hasta 2 V', measure: { v: 'P2.o' }, stat: 'cross', level: 2, max: 3e-9 },
      ],
      timing: { stop: 60e-9, steps: 6000, from: 20e-9, init: 'op' },
    },
    probe: 'P2.o',
    idea: [
      'Una señal rápida viaja por la pista como una ola. Mientras viaja solo «ve» la impedancia de la pista, 50 Ω, que depende de su ancho y de su distancia al plano de masa, no de su longitud.',
      'Al llegar a un extremo abierto, la ola rebota entera y la tensión se dobla. Al volver al origen rebota otra vez si la salida del chip no vale también 50 Ω. Si completas la resistencia del chip hasta 50 Ω, la ola que vuelve se absorbe y no hay un segundo rebote.',
    ],
    formulas: [{ f: 'R_serie = Z_0 − R_chip', d: 'Terminación en origen.' }, { f: 'Rebote = (Z_L − Z_0) / (Z_L + Z_0)', d: 'Parte de la señal que vuelve. 1 = rebota toda, 0 = nada.' }],
    hints: ['La resistencia va en serie y pegada al chip que emite.', 'El chip ya pone 12 Ω. ¿Cuánto falta hasta 50?', '39 Ω o 36 Ω.'],
    real: 'Busca en cualquier placa los grupos de resistencias diminutas junto a los chips rápidos: son esto. Y la forma de culebra de algunas pistas sirve para que todas las señales de un grupo lleguen a la vez.',
    solution: { cut: [['P1.o', 'T1.a']], add: [R('R1', 12, 9, { value: 39 })], wires: [['P1.o', 'R1.a'], ['R1.b', 'T1.a']] },
    exam: (pick) => {
      const z = pick([50, 75, 100])
      const zl = pick([150, 300, 25])
      const g = Math.abs((zl - z) / (zl + z)) * 100
      return { text: `Una pista de ${z} Ω termina en una carga de ${zl} Ω. ¿Qué porcentaje de la señal rebota, sin signo?`, answer: g, unit: '%', why: `|${zl} − ${z}| / (${zl} + ${z}) = ${es(Math.round(g * 10) / 10)} %` }
    },
  },
  {
    id: 'chispa-usb',
    title: 'Una chispa de tu dedo mata el USB',
    piece: 'Puertos USB',
    skill: 'Proteger un puerto contra descargas',
    brief:
      'Al tocar el conector después de andar por una alfombra, salta una descarga de 4000 V que dura 60 ns. El chip del USB aguanta 15 V durante un instante. Desvía la descarga sin estropear los datos.',
    start: {
      parts: [
        pin('P1', 9, 8, { label: 'Conector USB', wave: { type: 'pulse', lo: 0, hi: 3.3, freq: 12e6, duty: 0.5 }, p: { rout: 45, imax: 2 } }),
        input('P2', 25, 8, { label: 'Chip USB', p: { vmax: 15 } }), ground('G1', 16, 15),
      ],
      wires: [['P1.o', 'P2.o']],
    },
    tray: ['ZENER', 'R', 'C'],
    bench: {
      scenarios: [
        { name: 'Datos a 12 MHz' },
        { name: 'Descarga de 4 kV', set: { P1: { wave: { type: 'pulse', lo: 0, hi: 4000, freq: 1e6, duty: 0.06, phase: 0.9, edge: 1e-9 }, p: { rout: 330 } } } },
      ],
      checks: [
        { label: 'Nivel alto de los datos', measure: { v: 'P2.o' }, stat: 'max', min: 3, in: ['Datos a 12 MHz'] },
        { label: 'Nivel bajo de los datos', measure: { v: 'P2.o' }, stat: 'min', max: 0.3, in: ['Datos a 12 MHz'] },
        { label: 'Pico que llega al chip', measure: { v: 'P2.o' }, stat: 'max', max: 15, in: ['Descarga de 4 kV'] },
      ],
      timing: { stop: 1e-6, steps: 8000, from: 0, init: 'op' },
    },
    probe: 'P2.o',
    idea: [
      'Tu cuerpo es un condensador pequeño cargado a miles de voltios. La energía es poca, pero llega en nanosegundos y con más de 10 A de pico: suficiente para perforar un chip.',
      'La defensa es un Zener hecho para esto, un supresor o TVS. Con los datos no se nota que está. Cuando llega la descarga la lleva a masa, y lo importante es que tenga muy poca resistencia: a 12 A, cada ohmio añade 12 V.',
    ],
    formulas: [
      { f: 'I = V_descarga / 330 Ω', d: 'Modelo normalizado de una persona con algo metálico en la mano.' },
      { f: 'V_chip = V_ruptura + I · r_d', d: 'r_d es la resistencia del protector ya conduciendo.' },
    ],
    hints: ['Un diodo Zener entre la línea y masa, con el cátodo hacia la línea.', 'Prueba el de 5,1 V: sus 7 Ω, por 12 A, dejan pasar más de 80 V.', 'Elige el modelo TVS5, que tiene 0,4 Ω.'],
    real: 'No provoques descargas para probarlo: compruébalo solo con los datos. Colócalo pegado al conector y con el camino a masa muy corto: 1 cm de pista añade decenas de voltios. En USB 3 su capacidad debe ser menor de 0,5 pF para no estropear los datos.',
    solution: { add: [ZENER('D1', 16, 11, { rot: 3, model: 'TVS5' })], wires: [['D1.k', 'P2.o'], ['D1.a', 'G1.g']] },
    exam: (pick) => {
      const kv = pick([2, 4, 8])
      const r = pick([0.4, 1, 2])
      const v = 6 + (kv * 1000 * r) / 330
      return { text: `Un protector sujeta a 6 V y tiene ${es(r)} Ω. ¿Qué tensión llega al chip con una descarga de ${kv} kV a través de 330 Ω?`, answer: v, unit: 'V', tol: 0.05, why: `${kv} kV / 330 Ω = ${fmt((kv * 1000) / 330, 'A')}; 6 V + ${fmt((kv * 1000) / 330, 'A')} · ${es(r)} Ω = ${fmt(v, 'V')}` }
    },
  },
]
