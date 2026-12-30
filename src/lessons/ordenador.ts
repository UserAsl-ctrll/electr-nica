import { ground, input, R, rail } from '../practices/kit'
import type { Part } from '../circuit/types'
import { dies, yieldOf } from './logic'
import type { Lesson } from './types'

const nmos = (id: string, x: number, y: number): Part => ({ id, kind: 'NMOS', x, y, model: '2N7002', fixed: true, sealed: true })
const es = (n: number) => n.toLocaleString('es', { maximumFractionDigits: 1 })

export const ordenador: Lesson[] = [
  {
    id: 'puerta',
    title: 'Puerta lógica',
    question: '¿Cómo decide algo un transistor?',
    photo: 'NAND',
    hook: 'Una caja fuerte con dos llaves.',
    idea: [
      'Una caja fuerte de banco tiene dos cerraduras. Si solo gira su llave el director, no pasa nada. Si solo la gira el cajero, tampoco. Hacen falta los dos a la vez.',
      'Dos transistores en fila son esas dos cerraduras: la corriente solo pasa si los dos están abiertos. Acabas de hacer que un cable «decida» algo.',
      'Eso es una puerta lógica: entran síes y noes, y sale un sí o un no según una regla. No piensa. Pero con suficientes reglas pequeñas se hace cualquier regla grande.',
    ],
    breaks: 'Las llaves las giran personas. En un chip, la salida de una puerta es la llave de la siguiente, y así millones de veces.',
    tryIt: 'Prueba las cuatro combinaciones. La salida solo baja a 0 cuando las dos entradas son 1. Se llama NAND.',
    play: {
      circuit: {
        parts: [
          rail('V', 13, 4, { value: 5, label: '5 V' }),
          R('R1', 17, 4, { value: 10000, fixed: true }),
          nmos('Q1', 20, 8),
          nmos('Q2', 20, 13),
          rail('A', 9, 8, { value: 0, label: 'Entrada A' }),
          rail('B', 9, 13, { value: 0, label: 'Entrada B' }),
          input('Y', 25, 6, { label: 'Salida', p: { vmax: 6 } }),
          ground('G', 21, 17),
        ],
        wires: [['V.o', 'R1.a'], ['R1.b', 'Q1.d'], ['Q1.d', 'Y.o'], ['Q1.s', 'Q2.d'], ['Q2.s', 'G.g'], ['A.o', 'Q1.g'], ['B.o', 'Q2.g']],
      },
      sliders: [
        { label: 'Entrada A', unit: '', min: 0, max: 1, start: 0, names: ['0', '1'], set: (v) => ({ A: { value: v * 5 } }) },
        { label: 'Entrada B', unit: '', min: 0, max: 1, start: 0, names: ['0', '1'], set: (v) => ({ B: { value: v * 5 } }) },
      ],
      reads: [
        { label: 'Salida', unit: 'V', get: (at) => at({ v: 'Y.o' }) },
        { label: 'Significa', unit: '', get: (at) => (at({ v: 'Y.o' }) > 2.5 ? 1 : 0) },
        { label: 'Corriente que gasta', unit: 'A', get: (at) => at({ i: 'R1' }) },
      ],
      goal: { text: 'Consigue un 0 a la salida', by: [1, 1], ok: ([v]) => v < 0.5 },
    },
    inside: [
      'Con las entradas a 0, no hay camino a masa y la resistencia tira de la salida hacia arriba: 1. Solo cuando los dos transistores conducen, la salida cae al suelo: 0.',
      'La NAND es especial: con ella sola se construye cualquier otra. Une sus dos entradas y tienes un NO. Pon un NO detrás y tienes un Y. Un ordenador entero se puede hacer solo con NAND.',
      'Esta versión gasta corriente cuando la salida es 0. En los chips, la resistencia se cambia por transistores P que hacen lo contrario: siempre hay alguno cerrado y en reposo no gasta casi nada.',
    ],
    formulas: [
      { f: 'Y = NO (A y B)', d: 'NAND. Da 1 siempre, menos con 1 y 1.' },
      { f: '2ⁿ filas', d: 'Una tabla de verdad con n entradas tiene 2ⁿ filas. Con dos, cuatro.' },
    ],
    example: {
      ask: 'Una alarma debe sonar si está armada (A) y se abre la puerta (P). ¿Cómo la haces con dos NAND?',
      steps: ['Necesitas A y P: que dé 1 solo con 1 y 1.', 'Una NAND da justo lo contrario: 0 solo con 1 y 1.', 'Une las dos entradas de la segunda NAND y pásale el resultado: le da la vuelta. Alarma lista.'],
    },
    made: [
      'El chip de la foto lleva cuatro puertas NAND: 16 transistores. Su familia, la 74, nació en los años sesenta y todavía se vende por unos céntimos.',
      'En un procesador actual, una NAND de cuatro transistores es más pequeña que un virus.',
    ],
    why: 'Es la frontera exacta entre la electricidad y la lógica. Por debajo hay voltios; por encima, decisiones.',
    deep: [
      'Las reglas se pueden simplificar con álgebra de Boole. Por ejemplo, la ley de De Morgan: NO (A y B) = (NO A) o (NO B). Menos puertas, menos chip y menos consumo.',
      'Cada puerta tarda un poco en responder, unas billonésimas de segundo. La cadena más larga de puertas entre dos tics de reloj decide a cuántos GHz puede ir el chip.',
    ],
    check: {
      ask: 'Las dos entradas de una NAND están unidas entre sí y valen 1. ¿Qué sale?',
      options: ['0', '1', 'Depende del chip'],
      why: 'Son 1 y 1, el único caso que da 0. Con las entradas unidas, la NAND da siempre lo contrario.',
    },
    exam: (pick) => {
      const n = pick([2, 3, 4, 5, 6])
      return { text: `¿Cuántas filas tiene la tabla de verdad de una puerta con ${n} entradas?`, answer: 2 ** n, unit: '', tol: 0.001, why: `Cada entrada dobla los casos: 2 multiplicado ${n} veces = ${2 ** n}.` }
    },
    practices: ['nand', 'bus-i2c', 'niveles'],
  },
  {
    id: 'suma',
    title: 'Sumar con puertas',
    question: '¿Cómo suma una máquina que no piensa?',
    sign: '1+1=10',
    hook: 'Como tú en papel: columna a columna y «me llevo una».',
    idea: [
      'Cuando sumas 27 + 15 en papel no piensas en 42. Miras 7 + 5, escribes 2 y te llevas una. Luego 2 + 1 y la que te llevabas. Son pasos tontos, siempre los mismos.',
      'Con ceros y unos es todavía más fácil, porque solo hay cuatro casos. 0 + 0 da 0. 0 + 1 da 1. 1 + 0 da 1. Y 1 + 1 da 0 y me llevo una.',
      'Una puerta puede hacer cada casilla de esa tabla. Pon una fila de ellas y tienes una máquina de sumar que no sabe lo que hace.',
    ],
    breaks: 'Tú sumas una columna después de otra. Las puertas trabajan todas a la vez, pero la última no acierta hasta que le llega el «me llevo una» de las demás.',
    tryIt: 'Elige dos números y sigue el «me llevo una» de derecha a izquierda.',
    play: 'suma',
    inside: [
      'El dígito que escribes es un 1 cuando hay un número impar de unos: eso es una puerta XOR. El que te llevas es un 1 cuando hay dos o más.',
      'Cada columna completa se hace con 9 puertas NAND, unos 36 transistores. Un procesador de 64 bits tiene 64 columnas, y varios sumadores.',
      'Restar es sumar el número con los bits cambiados y uno más. Multiplicar es sumar muchas veces. Dividir, restar muchas veces.',
    ],
    formulas: [
      { f: 'S = A ⊕ B ⊕ C', d: 'El dígito: impar de unos. ⊕ es XOR, «uno o el otro, pero no los dos».' },
      { f: 'C_sal = al menos dos unos', d: 'El «me llevo una» que pasa a la columna siguiente.' },
    ],
    example: {
      ask: 'Suma 6 + 7 en binario.',
      steps: ['6 = 0110 y 7 = 0111.', 'Derecha: 0 + 1 = 1. Siguiente: 1 + 1 = 0 y me llevo una.', 'Siguiente: 1 + 1 + 1 = 1 y me llevo una. Última: 0 + 0 + 1 = 1.', '1101 = 8 + 4 + 1 = 13.'],
    },
    why: 'Mover un personaje, abrir una foto o contestarte un mensaje acaba siendo una montaña de sumas como esta.',
    deep: [
      'Esperar a que el acarreo recorra 64 columnas es lento. Los procesadores calculan antes qué columnas van a pasar un acarreo sí o sí (acarreo anticipado) y bajan de 64 pasos a unos 6.',
      'Si el resultado no cabe, se pierde el bit de más: en 8 bits, 200 + 100 da 44. Se llama desbordamiento, y un error de este tipo destruyó el cohete Ariane 5 en 1996.',
    ],
    check: {
      ask: '¿Cuánto es 1 + 1 en binario?',
      options: ['10', '2', '11'],
      why: 'Un cero y me llevo una. «10» en binario es el número dos.',
    },
    exam: (pick) => {
      const a = pick([5, 6, 9, 11, 13])
      const b = pick([3, 7, 10, 14])
      return { text: `Suma en binario ${a.toString(2)} + ${b.toString(2)}. ¿Qué número es, en decimal?`, answer: a + b, unit: '', tol: 0.001, why: `${a.toString(2)} es ${a} y ${b.toString(2)} es ${b}. En binario, ${(a + b).toString(2)}: ${a + b}.` }
    },
    practices: ['nand', 'dac'],
  },
  {
    id: 'memoria',
    title: 'Memoria',
    question: '¿Cómo recuerda algo un circuito?',
    photo: 'RAM',
    hook: 'Dos amigos que se repiten la respuesta el uno al otro.',
    idea: [
      'Dos amigos se sientan cara a cara. Uno dice «sí» y el otro le contesta «pues sí», y entonces el primero vuelve a decir «sí». Aunque tú te vayas, ellos siguen. Han guardado tu respuesta.',
      'Si les gritas «¡no!», se ponen a repetir «no». Así cambias lo que recuerdan.',
      'Dos puertas lógicas mirándose la una a la otra hacen exactamente eso. Y si se van los dos a casa, es decir, si quitas la corriente, se olvida.',
    ],
    breaks: 'Los amigos pueden equivocarse o aburrirse. Las puertas no, mientras tengan corriente.',
    tryIt: 'Pulsa «Guardar 1» y suelta. El botón ya no está pulsado, pero la salida se acuerda. Después quita la corriente.',
    play: 'memoria',
    inside: [
      'La salida de cada NAND es la entrada de la otra. Hay dos situaciones estables, y se queda en la última que le diste. Se llama biestable y es la memoria más rápida que existe: la que vive dentro de la CPU.',
      'En un procesador, esa pareja gasta seis transistores por bit, demasiado para guardar mucho. La memoria RAM de la foto usa otro truco: un transistor y un condensador diminuto. Lleno es 1, vacío es 0.',
      'Como ese condensador se vacía solo, hay que volver a leer y escribir toda la memoria unas 16 veces por segundo. Es un cubo con un agujero que alguien rellena sin parar.',
    ],
    formulas: [
      { f: '1 byte = 8 bits', d: 'Lo que ocupa una letra sencilla.' },
      { f: '16 GB ≈ 137 000 millones de bits', d: 'Otros tantos transistores y condensadores, en una placa como la de la foto.' },
    ],
    example: {
      ask: 'Una foto de 4000 × 3000 puntos, con 3 bytes de color por punto. ¿Cuánto ocupa en memoria?',
      steps: ['4000 × 3000 = 12 millones de puntos.', '× 3 bytes = 36 MB.', 'El archivo ocupa menos porque se guarda comprimido; al abrirla se despliega entera.'],
    },
    made: [
      'Los condensadores de una RAM son cilindros verticales, unas cincuenta veces más altos que anchos: es la única manera de que quepan. Se excavan todos a la vez con gases.',
      'Cada módulo lleva varios chips iguales. Todos contestan a la vez, cada uno con un trozo del número.',
    ],
    why: 'Sin memoria, un circuito solo puede reaccionar a lo que pasa ahora. Con ella puede contar, seguir una receta y aprender.',
    deep: [
      'Hay una escalera de memorias: registros (1 tic), caché (4 a 40 tics), RAM (unos 300 tics), disco (cientos de miles). Buena parte del diseño de una CPU consiste en adivinar qué vas a pedir y tenerlo ya arriba.',
      'La memoria flash de un USB guarda electrones encerrados en una isla rodeada de aislante. Aguantan años sin corriente, pero cada escritura desgasta un poco el aislante.',
    ],
    check: {
      ask: '¿Por qué pierdes un documento sin guardar cuando se va la luz?',
      options: ['Estaba en la RAM, que necesita corriente para recordar', 'El disco se borra sin corriente', 'La CPU lo elimina al apagarse'],
      why: 'Guardar es copiarlo de la RAM al disco, que recuerda sin corriente.',
    },
    exam: (pick) => {
      const w = pick([320, 640, 800])
      const h = pick([240, 480])
      const b = pick([2, 3])
      return { text: `Una pantalla de ${w} × ${h} puntos usa ${b} bytes por punto. ¿Cuántos bytes hacen falta para guardar una imagen? Puedes escribir 150k.`, answer: w * h * b, unit: '', why: `${w} × ${h} × ${b} = ${es(w * h * b)} bytes.` }
    },
    practices: ['bus-i2c', 'pila-reloj', 'reset'],
  },
  {
    id: 'cpu',
    title: 'CPU',
    question: '¿Qué es una CPU?',
    photo: 'CPU',
    hook: 'Un cocinero que solo sabe cuatro cosas, pero hace miles de millones por segundo.',
    idea: [
      'Imagina a un cocinero que no sabe cocinar. Solo sabe seguir una receta con pasos muy tontos: «coge», «suma», «compara», «vuelve al paso 3». Lee una línea, la hace, lee la siguiente.',
      'Con pasos tan pequeños, freír un huevo le llevaría mil líneas. Pero hace cuatro mil millones de líneas por segundo. Para cuando parpadeas, ha hecho mil millones.',
      'Una CPU es ese cocinero. No es lista: es obediente y rapidísima. Lo listo es la receta, que se llama programa.',
    ],
    breaks: 'Un cocinero hace una cosa y luego otra. Una CPU moderna empieza varias líneas a la vez y hasta adivina cuál vendrá después.',
    tryIt: 'Esta CPU no sabe multiplicar. Mira cómo lo consigue solo con sumar, restar y saltar.',
    play: 'cpu',
    inside: [
      'Tiene tres partes que ya conoces. Unos cajones para lo que está usando: registros, hechos con biestables. Una calculadora: el sumador y sus amigos. Y un director que lee cada línea y abre las compuertas que tocan.',
      'Un reloj marca el paso. En cada tic, los datos salen de los cajones, cruzan la calculadora y vuelven a entrar. A 4 GHz, entre tic y tic la luz solo avanza unos 7 centímetros.',
      'Las líneas de la receta también son números guardados en la memoria. Por eso un mismo ordenador puede ser hoy una calculadora y mañana un juego: basta con cambiar los números.',
    ],
    formulas: [
      { f: 'tiempo = instrucciones · tics por instrucción / f', d: 'Lo que tarda un programa. Se mejora por cualquiera de los tres lados.' },
      { f: 'P = C · V² · f', d: 'Lo que calienta. Por eso no suben más los GHz.' },
    ],
    example: {
      ask: 'Un programa hace 2000 millones de instrucciones, a una por tic y a 4 GHz. ¿Cuánto tarda?',
      steps: ['Cada tic dura 1 / 4 GHz = 0,25 ns.', '2 000 000 000 × 0,25 ns = 0,5 s.', 'Si el programa pide sin parar datos a la RAM, cada espera son unos 300 tics: puede tardar decenas de veces más.'],
    },
    made: [
      'Lo que ves en la foto es una tapa de metal para sacar el calor. El silicio, debajo, es más pequeño que un sello y lleva miles de millones de transistores.',
      'La primera CPU en un solo chip fue el Intel 4004, de 1971: 2300 transistores, para una calculadora. Una actual tiene unos diez millones de veces más.',
    ],
    why: 'Antes había que construir una máquina distinta para cada tarea. La CPU separó la máquina de la tarea: por primera vez, cambiar lo que hace algo es escribir, no soldar.',
    deep: [
      'El truco principal es la cadena de montaje (pipeline). Mientras una línea se ejecuta, la siguiente se descifra y la otra se lee. Con cinco puestos se trabaja en cinco líneas a la vez.',
      'Cuando la receta dice «si pasa esto, salta», la cadena no sabe por dónde seguir. La CPU apuesta según lo que ocurrió otras veces y acierta más del 95 %. Si falla, tira el trabajo adelantado.',
      'Un núcleo rápido gasta mucho en adivinar y esperar menos. Eso es justo lo que una GPU decide no hacer.',
    ],
    check: {
      ask: '¿Qué hace una CPU cuando «no hace nada»?',
      options: ['Ejecuta instrucciones que la mandan esperar o dormir', 'Piensa en lo siguiente', 'Borra la memoria'],
      why: 'Siempre obedece la siguiente línea. No hay nadie dentro decidiendo.',
    },
    exam: (pick) => {
      const n = pick([1, 3, 6])
      const c = pick([1, 2, 4])
      const f = pick([2, 3, 4])
      const t = (n * c) / f
      return { text: `Un programa ejecuta ${n * 1000} millones de instrucciones, a ${c} ${c === 1 ? 'tic' : 'tics'} cada una, en una CPU de ${f} GHz. ¿Cuántos segundos tarda?`, answer: t, unit: 's', why: `${n * 1000} millones × ${c} / ${f * 1000} millones por segundo = ${es(t)} s.` }
    },
    practices: ['vrm', 'desacoplo', 'dos-voltajes', 'histeresis'],
  },
  {
    id: 'gpu',
    title: 'GPU',
    question: '¿Qué es una GPU?',
    photo: 'GPU',
    hook: 'Una clase entera pintando un mural, un cuadradito cada uno.',
    idea: [
      'Hay que pintar un mural de mil cuadraditos. Puedes llamar a un pintor buenísimo, que irá uno por uno. O a mil niños de cole: cada uno pinta el suyo, despacio, y terminan todos a la vez.',
      'La CPU es el pintor buenísimo. La GPU son los mil niños. Ninguno es listo, pero son muchos.',
      'Solo funciona si nadie tiene que esperar a nadie. Si cada niño necesita copiar el color del de al lado, da igual que sean mil: irán en fila.',
    ],
    breaks: 'Los niños pueden pintar cada uno a su manera. En una GPU, un grupo entero hace a la vez el mismo gesto, cada uno en su cuadradito.',
    tryIt: 'Lanza la carrera. Después activa «cada punto necesita al anterior» y repítela.',
    play: 'gpu',
    inside: [
      'Una pantalla 4K tiene 8,3 millones de puntos y hay que calcularlos 60 veces por segundo: 500 millones de cuentas parecidas cada segundo, casi todas independientes. Para eso nació la GPU.',
      'Una CPU gasta buena parte de su silicio en adivinar y en memoria rápida. Una GPU lo quita casi todo y llena el hueco con miles de sumadores y multiplicadores.',
      'Resulta que una inteligencia artificial también es eso: millones de multiplicaciones iguales e independientes. Por eso los modelos de lenguaje se entrenan con tarjetas gráficas.',
    ],
    formulas: [
      { f: 'tiempo = trabajo / (núcleos · velocidad)', d: 'Si todo se puede repartir.' },
      { f: 'mejora = 1 / ((1 − p) + p / n)', d: 'Ley de Amdahl: p es la parte que se puede repartir y n, los trabajadores.' },
    ],
    example: {
      ask: 'El 90 % de una tarea se puede repartir. ¿Cuánto mejora con 1000 núcleos?',
      steps: ['1 / (0,1 + 0,9 / 1000) = 1 / 0,1009.', 'Mejora 9,9 veces. No 1000.', 'El 10 % que va en fila pone el límite: ni con infinitos núcleos pasarías de 10 veces.'],
    },
    made: [
      'En la foto, el rectángulo oscuro y brillante es el silicio al aire. Puede medir hasta unos 800 mm², cerca de lo máximo que una máquina puede dibujar de una vez, y llevar más de 70 000 millones de transistores.',
      'Los chips de alrededor son su memoria. Van tan pegados porque miles de núcleos con hambre necesitan que los datos lleguen en tromba.',
    ],
    why: 'Los videojuegos pagaron su desarrollo. Hoy hace diagnósticos médicos, predice el tiempo y mueve la inteligencia artificial.',
    deep: [
      'Los núcleos van en pelotones de 32 o 64 que ejecutan la misma instrucción. Si dentro del pelotón unos van por el «si» y otros por el «si no», se hacen los dos caminos y cada uno ignora el que no le toca.',
      'El límite real casi nunca son las cuentas, sino traer los datos: mover un número desde la memoria gasta cientos de veces más energía que sumarlo. Por eso las GPU de inteligencia artificial llevan la memoria apilada al lado del chip.',
    ],
    check: {
      ask: '¿Para cuál de estas tareas NO ayuda una GPU?',
      options: ['Un cálculo en el que cada paso necesita el resultado del anterior', 'Aclarar todos los puntos de una foto', 'Multiplicar dos tablas enormes de números'],
      why: 'Si hay que ir en fila, sobran todos los trabajadores menos uno. Ahí gana el más rápido: la CPU.',
    },
    exam: (pick) => {
      const p = pick([50, 80, 90, 95])
      const n = pick([4, 10, 100])
      const g = 1 / (1 - p / 100 + p / 100 / n)
      return { text: `El ${p} % de un trabajo se puede repartir entre ${n} núcleos. ¿Cuántas veces más rápido va?`, answer: g, unit: '', why: `1 / (${es(1 - p / 100)} + ${es(p / 100)} / ${n}) = ${es(g)} veces.`.replace(/0,1 \+/, `${String(+(1 - p / 100).toFixed(2)).replace('.', ',')} +`) }
    },
    practices: ['buffer-video', 'dac', 'terminacion', 'vrm'],
  },
  {
    id: 'fabrica',
    title: 'Fabricar un chip',
    question: '¿Cómo se fabrica un chip?',
    photo: 'OBLEA',
    hook: 'Una pizza enorme cortada en cuadraditos, pintada con luz.',
    idea: [
      'Quieres hacer camisetas con un dibujo. Haces una plantilla, la pones encima y das color por los huecos. Luego otra plantilla con otro color, y otra. Con pocas plantillas haces miles de camisetas iguales.',
      'Un chip se hace igual, pero la plantilla se ilumina y su sombra se encoge con lentes hasta que el dibujo es miles de veces más fino que un pelo. Se repite capa sobre capa, como un edificio de cien pisos.',
      'Y no se hacen de uno en uno: se dibujan cientos en un mismo disco de silicio, la oblea, y al final se corta como una pizza cuadriculada.',
    ],
    breaks: 'Una mota de polvo en una camiseta no se nota. En un chip es una montaña que lo rompe. Por eso la fábrica es mil veces más limpia que un quirófano.',
    tryIt: 'Haz los chips más grandes y mira cuántos se salvan. Cada punto rojo es una mota.',
    play: 'oblea',
    inside: [
      '1. Arena. Se saca el silicio y se purifica hasta que solo queda un átomo extraño entre mil millones.',
      '2. Lingote. Se funde y se tira despacio de una semilla girando: sale un solo cristal perfecto de dos metros. Se corta en obleas de menos de un milímetro.',
      '3. Dibujo. Se extiende un barniz sensible a la luz, se ilumina con la plantilla y se lava. Donde quedan huecos, se come el silicio, se añade metal o se disparan átomos.',
      '4. Repetir. Más de mil pasos durante unos tres meses. Primero los transistores, abajo; después, más de diez pisos de cables de cobre.',
      '5. Probar, cortar y encapsular. Se mide cada chip en la oblea, se tiran los malos y a los buenos se les ponen patas.',
    ],
    formulas: [
      { f: 'Y = e^(−A · D)', d: 'Los que salen bien: A es el área del chip y D, los defectos por cm². Otra vez la exponencial.' },
      { f: 'coste = oblea / (chips · Y)', d: 'Por qué un chip el doble de grande cuesta bastante más del doble.' },
    ],
    example: {
      ask: 'Con 0,1 defectos por cm², ¿cuántos salen bien si el chip mide 1 cm²? ¿Y si mide 8 cm²?',
      steps: ['1 cm²: e^(−0,1) = 90 %.', '8 cm²: e^(−0,8) = 45 %.', 'Más de la mitad a la basura. Por eso los chips gigantes se venden con partes apagadas o se hacen con varios trozos pequeños.'],
    },
    made: [
      'La máquina que dibuja los más finos dispara un láser a 50 000 gotitas de estaño por segundo para obtener luz ultravioleta extrema. Solo la fabrica una empresa del mundo, ASML, y cuesta más que un avión de pasajeros.',
    ],
    why: 'Dibujar un transistor o mil millones cuesta casi lo mismo, porque se imprimen todos a la vez. Por eso un chip vale céntimos y la fábrica, miles de millones.',
    deep: [
      'La luz no puede dibujar detalles mucho menores que su onda: CD = k₁ · λ / NA. Se pasó de luz de 193 nm a 13,5 nm, que ni el aire ni el vidrio dejan pasar: hay que hacerlo al vacío y con espejos.',
      'El «3 nm» de la publicidad ya no es la medida de nada concreto. La puerta de un transistor actual mide más de 10 nm. Lo que sigue subiendo es cuántos caben por milímetro cuadrado: más de cien millones.',
    ],
    check: {
      ask: '¿Por qué un chip grande sale mucho más caro que uno pequeño?',
      options: ['Caben menos por oblea y es más fácil que a cada uno le toque un defecto', 'Lleva silicio más puro', 'Tarda más en dibujarse'],
      why: 'Los dos efectos se multiplican.',
    },
    exam: (pick) => {
      const side = pick([10, 15, 20])
      const d = pick([0.1, 0.2])
      const n = dies(side).length
      const good = n * yieldOf(side, d)
      return { text: `En una oblea caben ${n} chips de ${es((side * side) / 100)} cm². Hay ${es(d)} defectos por cm². ¿Cuántos salen bien, más o menos? Usa Y = e^(−A · D).`, answer: good, unit: '', why: `Y = e^(−${es((side * side) / 100 * d)}) = ${es(yieldOf(side, d) * 100)} %. De ${n}, unos ${Math.round(good)}.`, tol: 0.04 }
    },
    practices: ['vrm', 'nand'],
  },
]
