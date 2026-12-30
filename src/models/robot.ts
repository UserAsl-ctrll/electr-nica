import type { Model, Piece } from './types'

/** Lo que va repetido a cada lado. */
const both = (make: (side: string, word: string) => Piece): Piece[] => [make('izq', 'izquierda'), make('der', 'derecha')]
const masc = (word: string) => (word === 'izquierda' ? 'izquierdo' : 'derecho')

export const robot: Model = {
  id: 'robot',
  name: 'Robot rastreador',
  back: 'robot',
  base: 'chasis',
  pieces: [
    { id: 'chasis', name: 'Chasis', what: 'El esqueleto. Una plancha de aluminio donde se atornilla todo lo demás. Si se dobla, las ruedas dejan de ir rectas.', clue: 'Toca la pieza a la que se atornilla todo.' },
    { id: 'bola', name: 'Rueda loca', needs: ['chasis'], what: 'Una bola de acero que rueda hacia cualquier lado, como la de un bolígrafo. Aguanta el morro sin estorbar al girar.', clue: 'Con dos ruedas, el robot se caería de morro. ¿Qué lo aguanta?' },
    ...both((s, w) => ({ id: `motor-${s}`, name: `Motor ${masc(w)}`, needs: ['chasis'], same: 'motor', lesson: 'motor', what: 'El músculo. Dentro del bote gira muy deprisa y con poca fuerza; los engranajes dorados cambian vueltas por fuerza, como la marcha corta de una bici.', clue: s === 'izq' ? '¿Quién hace la fuerza para avanzar? Tiene engranajes dorados.' : undefined })),
    ...both((s, w) => ({ id: `encoder-${s}`, name: `Encoder ${masc(w)}`, needs: [`motor-${s}`], on: `motor-${s}`, same: 'encoder', practice: 'encoder', what: 'El cuentavueltas. Un imán gira con el motor y dos sensores lo ven pasar. Contando pasos, el chip sabe cuánto ha avanzado cada rueda.', clue: s === 'izq' ? '¿Qué pieza cuenta cuántas vueltas ha dado el motor?' : undefined })),
    ...both((s, w) => ({ id: `rueda-${s}`, name: `Rueda ${w}`, needs: [`motor-${s}`], same: 'rueda', what: 'Goma por fuera para agarrar y plástico por dentro para pesar poco. Si la goma patina, el motor gira y el robot no avanza.' })),
    { id: 'portapilas', name: 'Portapilas', needs: ['chasis'], what: 'Sujeta las cuatro pilas y las une en fila con muelles. Va atrás para que el peso caiga sobre las ruedas.' },
    { id: 'pilas', name: 'Cuatro pilas AA', needs: ['portapilas'], on: 'portapilas', lesson: 'voltaje', practice: 'reinicio', what: 'La comida del robot. Cada pila empuja 1,5 voltios; puestas en fila se suman y dan 6. Van alternadas para que el + de una toque el − de la siguiente.', clue: '¿De dónde sale toda la energía?' },
    { id: 'placa', name: 'Placa de control', needs: ['chasis'], what: 'El sistema nervioso. En lugar de cables lleva caminos de cobre pegados a una lámina: cada chip recibe por ellos su corriente y sus órdenes.', clue: '¿Qué pieza sustituye a cientos de cables con caminos de cobre?' },
    { id: 'chip', name: 'Chip de control', needs: ['placa'], on: 'placa', practice: 'curvas', lesson: 'cpu', what: 'El cerebro. Lee los sensores, decide y manda, miles de veces por segundo. No es listo: sigue tu programa al pie de la letra.', clue: '¿Dónde se ejecuta tu programa?' },
    { id: 'puente', name: 'Puente en H', needs: ['placa'], on: 'placa', practice: 'cuesta', lesson: 'mosfet', what: 'El capataz de los motores. El chip le susurra una orden y él deja pasar la corriente de verdad, hacia un lado o hacia el otro, para ir adelante o atrás.', clue: 'El chip no tiene fuerza para mover un motor. ¿Quién lo hace por él? Va en una plaquita de otro color.' },
    { id: 'regulador', name: 'Regulador de 3,3 V', needs: ['placa'], on: 'placa', practice: 'reinicio', lesson: 'regulador', what: 'Una mano en el grifo que nunca se despista: las pilas dan 6 voltios, el chip solo aguanta 3,3 y él entrega justo eso. Lo que sobra se va en calor.', clue: 'Las pilas dan 6 V y el chip solo aguanta 3,3 V. ¿Quién lo baja?' },
    { id: 'condensadores', name: 'Condensadores del regulador', needs: ['placa'], on: 'placa', practice: 'reinicio', lesson: 'condensador', what: 'Dos cubos de reserva. Cuando un motor arranca y da un trago grande, ellos aportan agua mientras las pilas reaccionan.' },
    { id: 'freno', name: 'Transistores del freno', needs: ['placa'], on: 'placa', practice: 'freno', lesson: 'transistor', what: 'Dos grifos eléctricos diminutos. Al cerrarse uno y abrirse el otro, el motor se queda en cortocircuito consigo mismo y se frena.' },
    { id: 'filtro', name: 'Filtro de los sensores', needs: ['placa'], on: 'placa', practice: 'zigzag', lesson: 'exponencial', what: 'Una resistencia y un condensador que suavizan la señal, como un amortiguador. Si suaviza de más, el robot se entera tarde y va haciendo eses.' },
    { id: 'led', name: 'LED de encendido', needs: ['placa'], on: 'placa', lesson: 'led', what: 'La luz que dice «tengo corriente». Es lo primero que se mira en una avería: si está apagado, el problema está antes de la placa.', clue: 'El robot no hace nada. ¿Qué miras primero para saber si le llega corriente?' },
    ...both((s, w) => ({ id: `conector-${s}`, name: `Conector del motor ${masc(w)}`, needs: ['placa'], on: 'placa', same: 'conector', practice: 'torcido', what: 'El enchufe del motor. Solo entra en una posición, para no conectar los cables al revés.' })),
    ...both((s, w) => ({ id: `cable-${s}`, name: `Cables del motor ${masc(w)}`, needs: [`conector-${s}`, `motor-${s}`, 'placa'], same: 'cable', lesson: 'corriente', what: 'Dos cables, ida y vuelta. La corriente siempre necesita volver: con uno solo, el motor no se mueve.' })),
    { id: 'cable-pilas', name: 'Cables de las pilas', needs: ['placa', 'portapilas'], lesson: 'corriente', what: 'Rojo para el + y negro para el −. Por aquí pasa toda la corriente del robot, por eso son más gordos que los demás.' },
    { id: 'sensores', name: 'Barra de sensores', needs: ['chasis'], practice: 'ventana', lesson: 'diodo', what: 'Ocho ojos mirando al suelo. Cada uno enciende una luz que no vemos y mide cuánta vuelve: lo blanco devuelve mucha y la línea negra, casi nada.', clue: '¿Con qué ve la línea del suelo?' },
    { id: 'cinta', name: 'Cinta de los sensores', needs: ['sensores', 'placa'], what: 'Los nervios que van de los ojos al cerebro: uno trae corriente, otro la devuelve y el resto lleva lo que ve cada sensor.' },
  ],
}
