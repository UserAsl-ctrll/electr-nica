/** Los montajes de la mesa. Solo datos: piezas, cables con su porqué, programa, qué hay que conseguir y cómo romperlo. */
import type { PartSpec } from './kit'
import type { Build, Table, Term } from './table'

export interface Goal {
  label: string
  /** Se mira varias veces por segundo; en cuanto se cumple una vez, queda conseguido. `m` recuerda cosas entre miradas. */
  test: (t: Table, m: Record<string, number>) => boolean
}
export interface Mission {
  /** No cambiar nunca: es la clave del progreso guardado. */
  id: string
  title: string
  /** Qué se aprende, en pocas palabras. */
  skill: string
  brief: string
  idea: string[]
  parts: PartSpec[]
  wires: [a: Term, b: Term, why: string][]
  code: string | null
  goals: Goal[]
  /** Cambia el programa o una pieza para conseguir algo más. */
  dare: { text: string; goals: Goal[]; code?: string; parts?: Partial<Record<string, Partial<PartSpec>>> }
  /** Una avería a propósito: qué hacer y qué va a pasar. */
  wreck: { name: string; text: string; change: (b: Build) => Build }
  /** Qué tocar para comprobarlo todo: segundo, pieza y valor del mando. */
  play?: [t: number, part: string, knob: number][]
  lesson?: string
}

const without = (b: Build, ...terms: Term[]): Build => ({ ...b, wires: b.wires.filter((w) => !terms.some((t) => w.includes(t))) })
const plus = (b: Build, ...wires: [Term, Term][]): Build => ({ ...b, wires: [...b.wires, ...wires] })
const lit = (t: Table, id: string, mA = 2) => t.look[id].i * 1000 > mA
const number = (t: Table) => {
  const line = t.serial.at(-2) ?? ''
  return Number(/-?\d+(\.\d+)?/.exec(line)?.[0] ?? NaN)
}

export const MISSIONS: Mission[] = [
  {
    id: 'mesa-luz', title: 'Una luz sin programa', skill: 'El circuito cerrado y la resistencia', lesson: 'ohm',
    brief: 'Antes de programar nada: enciende un LED usando la placa solo como si fuera una pila de 5 voltios.',
    idea: [
      'La corriente es como el agua de una fuente: sale de la bomba, da la vuelta y vuelve. Si el camino se corta en cualquier punto, se para entera. Por eso hacen falta dos cables y no uno.',
      'El LED no sabe frenar la corriente: si le das 5 voltios a pelo, traga hasta quemarse. La resistencia es el tubo estrecho que solo deja pasar lo justo.',
      'La cuenta: el LED rojo se queda con unos 2 V. Sobran 5 − 2 = 3 V para la resistencia. 3 V ÷ 220 Ω = 13,6 mA. El LED aguanta 20: va cómodo.',
    ],
    parts: [{ id: 'R1', kind: 'R', value: 220, x: -4, y: -52 }, { id: 'D1', kind: 'LED', color: 'rojo', x: 34, y: -52 }],
    wires: [
      ['uno.5V', 'R1.a', 'De aquí sale la corriente: es el lado que empuja.'],
      ['R1.b', 'D1.a', 'Entra al LED por la pata larga. Al revés no pasa nada.'],
      ['D1.k', 'uno.GND', 'La vuelta a casa. Sin este cable no hay circuito.'],
    ],
    code: null,
    goals: [{ label: 'El LED luce con una corriente que aguanta: entre 5 y 20 mA', test: (t) => lit(t, 'D1', 5) && !lit(t, 'D1', 20) }],
    dare: {
      text: 'Haz que dure más con pilas: cambia la resistencia para que gaste menos de 2 mA y siga encendido.',
      goals: [{ label: 'Sigue encendido con menos de 2 mA', test: (t) => lit(t, 'D1', 0.5) && !lit(t, 'D1', 2) && t.t > 0.3 }],
      parts: { R1: { value: 2200 } },
    },
    wreck: { name: 'Quitar la resistencia', text: 'Une el LED directo a 5 V, como sale en muchos dibujos.', change: (b) => plus(without(b, 'R1.a', 'R1.b'), ['uno.5V', 'D1.a']) },
  },
  {
    id: 'mesa-parpadeo', title: 'El primer parpadeo', skill: 'Tu primer programa: encender, esperar y apagar', lesson: 'led',
    brief: 'Ahora el LED lo manda tu programa. Una patilla de la placa hace de interruptor que se abre y se cierra solo.',
    idea: [
      'Un programa de Arduino tiene dos partes. setup() se hace una vez, al encender: como ponerse los zapatos. loop() se repite para siempre: como andar.',
      'digitalWrite(8, HIGH) pone 5 voltios en la patilla 8. LOW la pone a 0. delay(1000) espera mil milésimas, un segundo.',
      'Cada patilla da como mucho 20 mA a gusto y se quema por encima de 40. Un LED con su resistencia, bien. Un motor, jamás.',
    ],
    parts: [{ id: 'R1', kind: 'R', value: 220, x: 6, y: 50 }, { id: 'D1', kind: 'LED', color: 'verde', x: 46, y: 50 }],
    wires: [
      ['uno.D8', 'R1.a', 'La patilla 8 es la que enciende y apaga el programa.'],
      ['R1.b', 'D1.a', 'La resistencia limita la corriente, da igual antes o después del LED.'],
      ['D1.k', 'uno.GND3', 'La vuelta. Hay una GND justo en este lado de la placa.'],
    ],
    code: `// La patilla donde está el LED
const int LED = 8;

void setup() {
  pinMode(LED, OUTPUT);     // esta patilla va a mandar
}

void loop() {
  digitalWrite(LED, HIGH);  // 5 voltios: encendido
  delay(1000);              // espera un segundo
  digitalWrite(LED, LOW);   // 0 voltios: apagado
  delay(1000);
}
`,
    goals: [{ label: 'Parpadea una vez cada 2 segundos', test: (t) => Math.abs(t.look.D1.hz - 0.5) < 0.05 }],
    dare: {
      text: 'Hazlo parpadear 3 veces por segundo, como una avería en el coche.',
      goals: [{ label: 'Parpadea 3 veces por segundo', test: (t) => Math.abs(t.look.D1.hz - 3) < 0.2 }],
      code: `const int LED = 8;

void setup() {
  pinMode(LED, OUTPUT);
}

void loop() {
  // 3 veces por segundo: cada vuelta dura 1000 / 3 = 333 ms
  digitalWrite(LED, HIGH);
  delay(166);
  digitalWrite(LED, LOW);
  delay(167);
}
`,
    },
    wreck: { name: 'Unir la patilla 8 con GND', text: 'Pon un cable directo de la patilla 8 a masa. Cuando el programa la encienda, será un cortocircuito.', change: (b) => plus(b, ['uno.D8', 'uno.GND3']) },
  },
  {
    id: 'mesa-pulsador', title: 'La placa escucha', skill: 'Leer un pulsador sin que se vuelva loco', lesson: 'corriente',
    brief: 'El LED se enciende solo mientras aprietas el pulsador. La placa pregunta miles de veces por segundo: ¿estás pulsado?',
    idea: [
      'Una patilla que escucha y no está conectada a nada es como una antena: recoge ruido del aire y lee cualquier cosa. Hay que darle siempre un valor claro.',
      'INPUT_PULLUP enciende una resistencia de 35 kΩ dentro del chip que tira suavemente hacia 5 V. Suelto se lee HIGH. Al pulsar, el pulsador tira fuerte hacia GND y se lee LOW.',
      'Parece al revés (pulsado es LOW), y es lo normal en casi todos los aparatos: por eso el programa pregunta si es igual a LOW.',
    ],
    parts: [{ id: 'S1', kind: 'SW', x: 60, y: 10 }, { id: 'R1', kind: 'R', value: 330, x: -14, y: 50 }, { id: 'D1', kind: 'LED', color: 'amarillo', x: 26, y: 50 }],
    wires: [
      ['uno.D2', 'S1.a', 'La patilla 2 escucha este lado del pulsador.'],
      ['S1.b', 'uno.GND2', 'Al apretar, la patilla 2 queda unida a 0 voltios.'],
      ['uno.D8', 'R1.a', 'La patilla 8 enciende el LED.'],
      ['R1.b', 'D1.a', 'Resistencia y LED en fila.'],
      ['D1.k', 'uno.GND3', 'La vuelta.'],
    ],
    code: `const int BOTON = 2;
const int LED = 8;

void setup() {
  pinMode(BOTON, INPUT_PULLUP);  // suelto lee HIGH
  pinMode(LED, OUTPUT);
}

void loop() {
  if (digitalRead(BOTON) == LOW) {  // pulsado
    digitalWrite(LED, HIGH);
  } else {
    digitalWrite(LED, LOW);
  }
}
`,
    goals: [
      { label: 'Al pulsar, el LED se enciende', test: (t) => t.knob('S1') > 0.5 && lit(t, 'D1') },
      { label: 'Al soltar, se apaga', test: (t, m) => { if (t.knob('S1') > 0.5 && lit(t, 'D1')) m.on = 1; return !!m.on && t.knob('S1') < 0.5 && !lit(t, 'D1', 0.1) } },
    ],
    dare: {
      text: 'Conviértelo en el interruptor de una lámpara: una pulsación enciende y se queda, la siguiente apaga.',
      goals: [
        { label: 'Se queda encendido al soltar', test: (t, m) => { if (t.knob('S1') > 0.5) m.at = t.t; return !!m.at && t.knob('S1') < 0.5 && t.t - m.at > 0.3 && lit(t, 'D1') } },
        { label: 'Con otra pulsación se queda apagado', test: (t, m) => { if (lit(t, 'D1') && t.knob('S1') < 0.5) m.was = 1; if (t.knob('S1') > 0.5) m.at = t.t; return !!m.was && !!m.at && t.knob('S1') < 0.5 && t.t - m.at > 0.3 && !lit(t, 'D1', 0.1) } },
      ],
      code: `const int BOTON = 2;
const int LED = 8;
bool encendido = false;
int antes = HIGH;

void setup() {
  pinMode(BOTON, INPUT_PULLUP);
  pinMode(LED, OUTPUT);
}

void loop() {
  int ahora = digitalRead(BOTON);
  if (antes == HIGH && ahora == LOW) {  // justo al apretar
    encendido = !encendido;
    digitalWrite(LED, encendido);
    delay(30);                          // espera a que deje de rebotar
  }
  antes = ahora;
}
`,
    },
    wreck: { name: 'Dejar la patilla al aire', text: 'Quita el cable de la patilla 2 y cambia INPUT_PULLUP por INPUT en el programa. El LED se vuelve loco sin que toques nada.', change: (b) => without(b, 'uno.D2') },
    play: [[0.3, 'S1', 1], [0.7, 'S1', 0], [1.5, 'S1', 1], [1.8, 'S1', 0]],
  },
  {
    id: 'mesa-semaforo', title: 'Semáforo', skill: 'Varias salidas y un orden', lesson: 'cpu',
    brief: 'Tres luces, tres patillas y un orden que no se puede saltar: verde, amarillo, rojo y vuelta a empezar.',
    idea: [
      'El programa se lee de arriba abajo, una línea cada vez, como una receta. El orden de las líneas es el orden de las luces.',
      'Cada LED lleva su propia resistencia. Si compartieran una, el LED que necesita menos tensión se quedaría con casi toda la corriente.',
      'La función luz() que hay al final es una orden inventada por ti: apaga todas y enciende una. Escribirla una vez evita repetir tres líneas en cada paso.',
    ],
    parts: [
      { id: 'R1', kind: 'R', value: 220, x: -30, y: 48 }, { id: 'D1', kind: 'LED', color: 'rojo', x: 60, y: 60 },
      { id: 'R2', kind: 'R', value: 220, x: -4, y: 58 }, { id: 'D2', kind: 'LED', color: 'amarillo', x: 74, y: 40 },
      { id: 'R3', kind: 'R', value: 220, x: 24, y: 48 }, { id: 'D3', kind: 'LED', color: 'verde', x: 60, y: 18 },
    ],
    wires: [
      ['uno.D12', 'R1.a', 'La 12 manda en el rojo.'], ['R1.b', 'D1.a', 'Su resistencia y su LED.'], ['D1.k', 'uno.GND3', 'La vuelta del rojo.'],
      ['uno.D8', 'R2.a', 'La 8, en el amarillo.'], ['R2.b', 'D2.a', 'Su resistencia y su LED.'], ['D2.k', 'uno.GND3', 'La vuelta del amarillo, a la misma masa.'],
      ['uno.D4', 'R3.a', 'La 4, en el verde.'], ['R3.b', 'D3.a', 'Su resistencia y su LED.'], ['D3.k', 'uno.GND3', 'La vuelta del verde.'],
    ],
    code: `const int ROJO = 12;
const int AMARILLO = 8;
const int VERDE = 4;

void setup() {
  pinMode(ROJO, OUTPUT);
  pinMode(AMARILLO, OUTPUT);
  pinMode(VERDE, OUTPUT);
}

void loop() {
  luz(VERDE);
  delay(1000);
  luz(AMARILLO);
  delay(1000);
  luz(ROJO);
  delay(1000);
}

// Apaga las tres y enciende la que le digas
void luz(int cual) {
  digitalWrite(ROJO, LOW);
  digitalWrite(AMARILLO, LOW);
  digitalWrite(VERDE, LOW);
  digitalWrite(cual, HIGH);
}
`,
    goals: [{ label: 'Las luces siguen el orden verde, amarillo, rojo y verde, y nunca hay dos a la vez', test: (t, m) => {
      const on = ['D3', 'D2', 'D1'].filter((d) => lit(t, d))
      if (on.length !== 1) return false
      const k = ['D3', 'D2', 'D1'].indexOf(on[0])
      if (m.last === k) return m.run >= 3
      m.run = m.last !== undefined && k === (m.last + 1) % 3 ? (m.run ?? 0) + 1 : 0
      m.last = k
      return m.run >= 3
    } }],
    dare: {
      text: 'Ponlo como en la calle: el verde más de 2 segundos y el amarillo menos de 1.',
      goals: [
        { label: 'El verde dura más de 2 segundos', test: (t, m) => { if (!lit(t, 'D3')) m.from = t.t; return t.t - (m.from ?? 0) > 2.1 } },
        { label: 'El amarillo dura menos de 1 segundo', test: (t, m) => { if (lit(t, 'D2')) { m.from ??= t.t; return false } const d = m.from === undefined ? 9 : t.t - m.from; m.from = undefined as never; return d < 0.95 } },
      ],
      code: `const int ROJO = 12;
const int AMARILLO = 8;
const int VERDE = 4;

void setup() {
  pinMode(ROJO, OUTPUT);
  pinMode(AMARILLO, OUTPUT);
  pinMode(VERDE, OUTPUT);
}

void loop() {
  luz(VERDE, 2500);
  luz(AMARILLO, 700);
  luz(ROJO, 2000);
}

// Enciende una sola, y espera
void luz(int cual, int ms) {
  digitalWrite(ROJO, cual == ROJO);
  digitalWrite(AMARILLO, cual == AMARILLO);
  digitalWrite(VERDE, cual == VERDE);
  delay(ms);
}
`,
    },
    wreck: { name: 'Quitar la masa común', text: 'Quita el cable del rojo a GND. Solo falla el rojo: cada LED necesita su propio camino de vuelta.', change: (b) => without(b, 'D1.k') },
  },
  {
    id: 'mesa-brillo', title: 'Regular el brillo', skill: 'Medir una tensión y regular con pulsos (PWM)', lesson: 'divisor',
    brief: 'Giras un mando y la luz sube y baja. La placa mide la posición del mando y la convierte en brillo.',
    idea: [
      'El potenciómetro reparte los 5 voltios: con el cursor en medio, salen 2,5. La placa lo mide con analogRead y te da un número de 0 a 1023.',
      'La placa no sabe dar 2 voltios: solo 0 o 5. El truco es encender y apagar 490 veces por segundo. Tu ojo ve la media, como las aspas de un ventilador que parecen un disco.',
      'map() es una regla de tres: convierte la escala de 0 a 1023 en la de 0 a 255, que es la que usa analogWrite.',
    ],
    parts: [{ id: 'P1', kind: 'POT', x: 10, y: -56 }, { id: 'R1', kind: 'R', value: 220, x: 4, y: 50 }, { id: 'D1', kind: 'LED', color: 'rojo', x: 44, y: 50 }],
    wires: [
      ['uno.5V', 'P1.b', 'El extremo derecho del mando, a 5 voltios.'],
      ['P1.a', 'uno.GND', 'El izquierdo, a 0. Si los cambias, el mando va al revés.'],
      ['P1.w', 'uno.A0', 'El cursor da un valor intermedio. A0 lo mide.'],
      ['uno.D9', 'R1.a', 'La 9 lleva la marca ~: puede regular.'],
      ['R1.b', 'D1.a', 'Resistencia y LED en fila.'],
      ['D1.k', 'uno.GND3', 'La vuelta.'],
    ],
    code: `const int MANDO = A0;
const int LED = 9;     // tiene que llevar ~

void setup() {
  pinMode(LED, OUTPUT);
}

void loop() {
  int giro = analogRead(MANDO);              // 0 a 1023
  int brillo = map(giro, 0, 1023, 0, 255);   // 0 a 255
  analogWrite(LED, brillo);
  delay(10);
}
`,
    goals: [
      { label: 'Con el mando bajo, casi no luce', test: (t) => t.knob('P1') < 15 && t.t > 0.2 && t.look.D1.i < 0.003 && t.look.D1.i > 1e-5 },
      { label: 'Con el mando alto, luce a tope', test: (t) => t.knob('P1') > 85 && t.look.D1.i > 0.01 },
    ],
    dare: {
      text: 'Dale la vuelta: que el mando a la izquierda sea luz a tope y a la derecha, apagado.',
      goals: [
        { label: 'Con el mando bajo, luce a tope', test: (t) => t.knob('P1') < 15 && t.t > 0.2 && t.look.D1.i > 0.01 },
        { label: 'Con el mando alto, casi no luce', test: (t) => t.knob('P1') > 85 && t.look.D1.i < 0.003 },
      ],
      code: `const int MANDO = A0;
const int LED = 9;

void setup() {
  pinMode(LED, OUTPUT);
}

void loop() {
  int giro = analogRead(MANDO);
  int brillo = map(giro, 0, 1023, 255, 0);   // la escala, al revés
  analogWrite(LED, brillo);
  delay(10);
}
`,
    },
    wreck: { name: 'Pasar el LED a la patilla 8', text: 'La 8 no lleva ~. En vez de regular, salta de apagado a encendido a mitad del recorrido.', change: (b) => plus(without(b, 'uno.D9'), ['uno.D8', 'R1.a']) },
    play: [[0.2, 'P1', 8], [1.2, 'P1', 95]],
  },
  {
    id: 'mesa-noche', title: 'Luz de noche', skill: 'Un sensor que decide', lesson: 'divisor',
    brief: 'Una lámpara que se enciende sola cuando oscurece. Tapa el sensor con el dedo y lo verás.',
    idea: [
      'La placa solo mide voltios, no luz ni ohmios. Con una resistencia fija al lado, el cambio del sensor se convierte en un cambio de tensión: es un divisor.',
      'Con luz, la LDR baja a unos cientos de ohmios y la salida sube cerca de 5 V. A oscuras pasa de 100 kΩ y la salida cae casi a 0.',
      'El umbral, 300, no sale de ningún libro: se mira en la ventana del puerto serie cuánto marca de día y de noche, y se elige algo en medio.',
    ],
    parts: [{ id: 'L1', kind: 'LDR', x: -20, y: -52 }, { id: 'R2', kind: 'R', value: 10000, x: 22, y: -52 }, { id: 'R1', kind: 'R', value: 220, x: 4, y: 50 }, { id: 'D1', kind: 'LED', color: 'amarillo', x: 44, y: 50 }],
    wires: [
      ['uno.5V', 'L1.a', 'El sensor cuelga de 5 voltios.'],
      ['L1.b', 'uno.A0', 'Aquí se mide: la tensión sube con la luz.'],
      ['L1.b', 'R2.a', 'La resistencia fija, en el mismo punto.'],
      ['R2.b', 'uno.GND', 'Y su otra pata, a masa.'],
      ['uno.D9', 'R1.a', 'La lámpara.'], ['R1.b', 'D1.a', 'Resistencia y LED.'], ['D1.k', 'uno.GND3', 'La vuelta.'],
    ],
    code: `const int SENSOR = A0;
const int LAMPARA = 9;
const int OSCURO = 300;   // por debajo, es de noche

void setup() {
  pinMode(LAMPARA, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int luz = analogRead(SENSOR);
  Serial.println(luz);
  digitalWrite(LAMPARA, luz < OSCURO);
  delay(100);
}
`,
    goals: [
      { label: 'Con luz de día, la lámpara está apagada', test: (t) => t.look.L1.lux > 300 && t.t > 0.3 && !lit(t, 'D1', 0.1) },
      { label: 'A oscuras, se enciende', test: (t) => t.look.L1.lux < 5 && lit(t, 'D1') },
    ],
    dare: {
      text: 'Que no sea todo o nada: cuanto más oscuro, más brillo. En penumbra (unos 10 lux) tiene que lucir a medias.',
      goals: [{ label: 'En penumbra luce a medias', test: (t, m) => { m.from = t.look.L1.lux > 7 && t.look.L1.lux < 14 && t.look.D1.i > 0.0015 && t.look.D1.i < 0.011 ? (m.from ?? t.t) : (undefined as never); return m.from !== undefined && t.t - m.from > 0.15 } }],
      code: `const int SENSOR = A0;
const int LAMPARA = 9;    // con ~, puede regular

void setup() {
  pinMode(LAMPARA, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int luz = analogRead(SENSOR);
  Serial.println(luz);
  int brillo = map(luz, 0, 900, 255, 0);   // a más luz, menos brillo
  analogWrite(LAMPARA, constrain(brillo, 0, 255));
  delay(50);
}
`,
    },
    wreck: { name: 'Quitar la resistencia de 10 kΩ', text: 'Sin ella no hay divisor: la patilla marca casi 5 V haya luz o no, y la lámpara no se entera de que anochece.', change: (b) => without(b, 'R2.a', 'R2.b') },
    play: [[0.1, 'L1', 3], [0.8, 'L1', 1], [1.6, 'L1', 0.2]],
  },
  {
    id: 'mesa-termometro', title: 'Termómetro', skill: 'Convertir una medida en algo que se entiende', lesson: 'voltaje',
    brief: 'El sensor da milivoltios y tú quieres grados. Escribe la cuenta y léelos en la ventana del puerto serie.',
    idea: [
      'Primero, de número a voltios: 1024 pasos para 5 voltios, así que cada paso vale 4,9 mV.',
      'Luego, de voltios a grados, con lo que dice la hoja del sensor: 0,5 V son 0 °C y cada grado añade 0,01 V. Por eso se resta 0,5 y se multiplica por 100.',
      'Ojo con los decimales: si escribes 5 / 1024, la placa divide enteros y le sale 0. Con 5.0 / 1024 le sale bien.',
    ],
    parts: [{ id: 'T1', kind: 'TMP', x: 10, y: -54 }, { id: 'R1', kind: 'R', value: 220, x: 4, y: 50 }, { id: 'D1', kind: 'LED', color: 'rojo', x: 44, y: 50 }],
    wires: [
      ['uno.5V', 'T1.v', 'El sensor necesita alimentación.'],
      ['T1.g', 'uno.GND', 'Y masa. Si la cambias con la otra, se quema.'],
      ['T1.o', 'uno.A0', 'La del medio trae la temperatura en voltios.'],
      ['uno.D8', 'R1.a', 'Un LED de aviso, para el reto.'], ['R1.b', 'D1.a', 'Resistencia y LED.'], ['D1.k', 'uno.GND3', 'La vuelta.'],
    ],
    code: `const int SENSOR = A0;
const int AVISO = 8;

void setup() {
  pinMode(AVISO, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  float voltios = analogRead(SENSOR) * 5.0 / 1024;
  float grados = (voltios - 0.5) * 100;
  Serial.print(grados, 1);
  Serial.println(" C");
  delay(500);
}
`,
    goals: [{ label: 'Lo que escribe coincide con la temperatura, grado arriba o abajo', test: (t) => t.t > 0.6 && Math.abs(number(t) - t.look.T1.deg) < 1.1 }],
    dare: {
      text: 'Añade una alarma: el LED se enciende si hay más de 30 °C.',
      goals: [
        { label: 'A menos de 28 °C, apagado', test: (t) => t.look.T1.deg < 28 && t.t > 0.6 && !lit(t, 'D1', 0.1) },
        { label: 'A más de 32 °C, encendido', test: (t) => t.look.T1.deg > 32 && lit(t, 'D1') },
      ],
      code: `const int SENSOR = A0;
const int AVISO = 8;

void setup() {
  pinMode(AVISO, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  float voltios = analogRead(SENSOR) * 5.0 / 1024;
  float grados = (voltios - 0.5) * 100;
  Serial.print(grados, 1);
  Serial.println(" C");
  digitalWrite(AVISO, grados > 30);
  delay(500);
}
`,
    },
    wreck: { name: 'Conectar el sensor al revés', text: 'Cambia 5 V y masa. Es el error más común con esta pieza, porque es media luna y se confunde.', change: (b) => plus(without(b, 'T1.v', 'T1.g'), ['uno.5V', 'T1.g'], ['T1.v', 'uno.GND']) },
    play: [[1.2, 'T1', 36]],
  },
  {
    id: 'mesa-timbre', title: 'Timbre', skill: 'El sonido es encender y apagar muy deprisa', lesson: 'ondas',
    brief: 'Un pulsador y un zumbador. Cada nota es solo cuántas veces por segundo se mueve la lámina.',
    idea: [
      'Con 5 voltios fijos, la lámina se dobla una vez, hace «clic» y se calla. Para que suene hay que moverla: 440 veces por segundo es la nota La.',
      'tone(patilla, hercios) hace ese trabajo por ti, sin que el programa tenga que esperar.',
      'Si quieres hacerlo a mano: medio periodo encendida y medio apagada. A 440 Hz, cada mitad dura 1136 microsegundos.',
    ],
    parts: [{ id: 'S1', kind: 'SW', x: 60, y: 10 }, { id: 'B1', kind: 'BUZ', x: 20, y: 54 }],
    wires: [
      ['uno.D2', 'S1.a', 'La patilla 2 escucha el pulsador.'], ['S1.b', 'uno.GND2', 'Al pulsar, a masa.'],
      ['uno.D8', 'B1.p', 'La 8 mueve la lámina.'], ['B1.n', 'uno.GND3', 'La vuelta.'],
    ],
    code: `const int BOTON = 2;
const int ZUMBADOR = 8;

void setup() {
  pinMode(BOTON, INPUT_PULLUP);
}

void loop() {
  if (digitalRead(BOTON) == LOW) {
    tone(ZUMBADOR, 440);    // la nota La
  } else {
    noTone(ZUMBADOR);
  }
}
`,
    goals: [
      { label: 'Al pulsar suena la nota La (440 Hz)', test: (t) => t.knob('S1') > 0.5 && Math.abs(t.look.B1.hz - 440) < 8 },
      { label: 'Al soltar se calla', test: (t, m) => { if (t.look.B1.hz > 100) m.on = 1; return !!m.on && t.knob('S1') < 0.5 && t.look.B1.hz === 0 } },
    ],
    dare: {
      text: 'Hazlo sonar como el «ding-dong» de una puerta: primero una nota aguda (más de 600 Hz) y luego una grave (menos de 550).',
      goals: [{ label: 'Primero agudo y después grave', test: (t, m) => { const f = t.look.B1.hz; if (f > 600) m.high = t.t; return !!m.high && f > 100 && f < 550 && t.t - m.high < 1.5 } }],
      code: `const int BOTON = 2;
const int ZUMBADOR = 8;

void setup() {
  pinMode(BOTON, INPUT_PULLUP);
}

void loop() {
  if (digitalRead(BOTON) == LOW) {
    tone(ZUMBADOR, 659);    // Mi
    delay(350);
    tone(ZUMBADOR, 523);    // Do
    delay(500);
    noTone(ZUMBADOR);
  }
}
`,
    },
    wreck: { name: 'Conectarlo directo a 5 V', text: 'Ponlo entre 5 V y GND. No se rompe nada, pero tampoco suena: sin movimiento no hay sonido.', change: (b) => plus(without(b, 'B1.p'), ['uno.5V', 'B1.p']) },
    play: [[0.3, 'S1', 1], [0.9, 'S1', 0], [2, 'S1', 1], [2.2, 'S1', 0]],
  },
  {
    id: 'mesa-motor', title: 'Mover un motor', skill: 'El transistor, el diodo y las pilas aparte', lesson: 'transistor',
    brief: 'Una patilla no puede con un motor. Le da la orden a un transistor y él maneja la corriente gorda, que sale de las pilas.',
    idea: [
      'El transistor es un grifo: con 4 mA en la base abre paso a cientos de miliamperios. La patilla solo empuja la llave.',
      'El motor es una bobina: cuando le cortas la corriente de golpe, la empuja como puede y crea un pico de decenas de voltios. El diodo le da un camino para que dé vueltas ahí y se gaste sola.',
      'Las pilas y la placa tienen que compartir masa. Si no, la señal de la patilla no tiene con qué compararse y el transistor no se entera.',
    ],
    parts: [
      { id: 'R1', kind: 'R', value: 1000, x: 0, y: 50 }, { id: 'Q1', kind: 'NPN', x: 46, y: 50 }, { id: 'D1', kind: 'D', x: 62, y: 20, rot: 90 },
      { id: 'M1', kind: 'MOTOR', x: 86, y: 14 }, { id: 'B1', kind: 'BAT', x: 62, y: -58 },
    ],
    wires: [
      ['uno.D9', 'R1.a', 'La orden sale de la 9.'],
      ['R1.b', 'Q1.b', 'La resistencia limita lo que entra en la base: (5 − 0,7) ÷ 1000 = 4 mA.'],
      ['Q1.e', 'uno.GND3', 'El emisor, a masa.'],
      ['M1.b', 'Q1.c', 'El motor cuelga del colector.'],
      ['B1.p', 'M1.a', 'La corriente gorda sale de las pilas.'],
      ['B1.n', 'uno.GND2', 'Masa común entre pilas y placa. Sin esto no funciona nada.'],
      ['D1.k', 'M1.a', 'El diodo, con la raya hacia el positivo.'],
      ['D1.a', 'M1.b', 'Y el otro lado, al otro cable del motor.'],
    ],
    code: `const int MOTOR = 9;

void setup() {
  pinMode(MOTOR, OUTPUT);
}

void loop() {
  digitalWrite(MOTOR, HIGH);   // en marcha
  delay(1500);
  digitalWrite(MOTOR, LOW);    // parado
  delay(1500);
}
`,
    goals: [
      { label: 'El motor gira a más de 3000 vueltas por minuto', test: (t) => Math.abs(t.look.M1.rpm) > 3000 },
      { label: 'Arranca y para dos veces sin romper el transistor', test: (t, m) => { const r = Math.abs(t.look.M1.rpm); if (r > 3000) m.on = 1; else if (r < 200 && m.on) { m.on = 0; m.n = (m.n ?? 0) + 1 } return m.n >= 2 && !t.isDead('Q1') } },
    ],
    dare: {
      text: 'Hazlo arrancar suave: que suba la velocidad poco a poco con analogWrite, en vez de dar un tirón.',
      goals: [{ label: 'Tarda más de un segundo en pasar de parado a 5000 vueltas', test: (t, m) => { const r = Math.abs(t.look.M1.rpm); if (r < 500) { m.from = t.t; m.took = 0 } else if (r > 5000 && !m.took) m.took = t.t - (m.from ?? 0); return m.took > 1 } }],
      code: `const int MOTOR = 9;

void setup() {
  pinMode(MOTOR, OUTPUT);
}

void loop() {
  for (int v = 0; v <= 255; v += 5) {   // acelera
    analogWrite(MOTOR, v);
    delay(50);
  }
  delay(1000);
  analogWrite(MOTOR, 0);
  delay(1500);
}
`,
    },
    wreck: { name: 'Quitar el diodo', text: 'Parece que sobra, porque el motor gira igual. Espera a que el programa lo apague unas cuantas veces.', change: (b) => without(b, 'D1.a', 'D1.k') },
  },
  {
    id: 'mesa-servo', title: 'Un brazo que obedece', skill: 'Mandar un ángulo con un pulso', lesson: 'motor',
    brief: 'Mueves el mando y el brazo del servo te sigue, grado a grado. Es la articulación de casi todos los robots pequeños.',
    idea: [
      'Al servo no se le dan voltios de más o de menos: se le manda un pulso 50 veces por segundo. Lo que dura el pulso es el ángulo: 0,5 ms es un extremo, 1,5 ms el centro y 2,4 ms el otro.',
      'Dentro lleva un motor, engranajes y un potenciómetro que le dice dónde está. Compara y corrige solo.',
      '#include <Servo.h> trae las órdenes del servo ya escritas. attach(9) dice en qué patilla está y write(90) a qué ángulo va.',
    ],
    parts: [{ id: 'P1', kind: 'POT', x: 0, y: -56 }, { id: 'V1', kind: 'SERVO', x: 66, y: 20 }],
    wires: [
      ['uno.5V', 'P1.b', 'El mando, entre 5 V…'], ['P1.a', 'uno.GND', '…y masa.'], ['P1.w', 'uno.A0', 'El cursor, a A0.'],
      ['uno.D9', 'V1.s', 'Cable naranja: la orden.'], ['uno.5V', 'V1.v', 'Cable rojo: alimentación. Un servo pequeño sin peso aún cabe en el USB.'], ['V1.g', 'uno.GND2', 'Cable marrón: masa.'],
    ],
    code: `#include <Servo.h>
Servo brazo;

void setup() {
  brazo.attach(9);
}

void loop() {
  int giro = analogRead(A0);
  int angulo = map(giro, 0, 1023, 0, 180);
  brazo.write(angulo);
  delay(20);
}
`,
    goals: [
      { label: 'Con el mando a la izquierda, el brazo baja de 30°', test: (t) => t.knob('P1') < 15 && t.look.V1.angle < 30 },
      { label: 'Con el mando a la derecha, pasa de 150°', test: (t) => t.knob('P1') > 85 && t.look.V1.angle > 150 },
    ],
    dare: {
      text: 'Olvida el mando y haz un limpiaparabrisas: que vaya solo de 30° a 150° y vuelva, sin parar.',
      goals: [{ label: 'Va y vuelve solo, dos veces', test: (t, m) => { const a = t.look.V1.angle; if (a < 40 && m.side !== 1) { m.side = 1; m.n = (m.n ?? 0) + 1 } if (a > 140 && m.side !== 2) { m.side = 2; m.n = (m.n ?? 0) + 1 } if (m.knob === undefined) m.knob = t.knob('P1'); if (m.knob !== t.knob('P1')) { m.knob = t.knob('P1'); m.n = 0 } return (m.n ?? 0) >= 4 } }],
      code: `#include <Servo.h>
Servo brazo;

void setup() {
  brazo.attach(9);
}

void loop() {
  brazo.write(30);
  delay(500);
  brazo.write(150);
  delay(500);
}
`,
    },
    wreck: { name: 'Cambiar el rojo por el marrón', text: 'Conecta la alimentación del servo al revés. Los servos baratos no llevan protección.', change: (b) => plus(without(b, 'V1.v', 'V1.g'), ['uno.5V', 'V1.g'], ['V1.v', 'uno.GND2']) },
    play: [[0.3, 'P1', 4], [1.5, 'P1', 97]],
  },
  {
    id: 'mesa-aparcar', title: 'Sensor de aparcar', skill: 'Medir distancia con el eco', lesson: 'ondas',
    brief: 'Como el del coche: pita más deprisa cuanto más cerca estás. Mide el tiempo que tarda un sonido en ir y volver.',
    idea: [
      'El sonido recorre 343 metros por segundo: 29 microsegundos por centímetro. Como va y vuelve, son 58 por cada centímetro de distancia.',
      'El programa da un toque de 10 µs en Trig. El sensor lanza un pitido que no se oye y sube Echo justo el tiempo que tarda en volver. pulseIn() cronometra ese tiempo.',
      'La espera entre pitidos es la propia distancia: a 100 cm, 500 ms; a 10 cm, 50 ms. Una multiplicación hace todo el trabajo.',
    ],
    parts: [{ id: 'U1', kind: 'SONAR', x: 4, y: 60 }, { id: 'B1', kind: 'BUZ', x: 62, y: 16 }],
    wires: [
      ['uno.5V', 'U1.v', 'El sensor necesita 5 voltios.'], ['uno.D7', 'U1.t', 'La orden de disparar.'], ['uno.D6', 'U1.e', 'El eco que hay que cronometrar.'], ['U1.g', 'uno.GND3', 'Masa.'],
      ['uno.D3', 'B1.p', 'El pitido.'], ['B1.n', 'uno.GND2', 'La vuelta.'],
    ],
    code: `const int TRIG = 7;
const int ECO = 6;
const int ZUMBADOR = 3;

void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(ECO, INPUT);
  Serial.begin(9600);
}

void loop() {
  int cm = distancia();
  Serial.print(cm);
  Serial.println(" cm");
  if (cm > 0 && cm < 100) {
    tone(ZUMBADOR, 1000, 40);   // pitido corto
  }
  delay(constrain(cm * 5, 60, 500));
}

int distancia() {
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  long us = pulseIn(ECO, HIGH, 30000);
  return us / 58;
}
`,
    goals: [
      { label: 'La distancia que escribe es la real, centímetro arriba o abajo', test: (t) => t.t > 0.3 && Math.abs(number(t) - t.look.U1.cm) < 1.6 },
      { label: 'A más de un metro, silencio', test: (t, m) => { if (t.look.U1.cm < 105 || t.look.B1.hz > 0) m.from = t.t; return t.t - (m.from ?? 0) > 0.8 } },
      { label: 'A menos de 20 cm, más de 5 pitidos por segundo', test: (t, m) => { if (t.look.U1.cm > 20) { m.n = 0; m.from = t.t; return false } const on = t.look.B1.hz > 0; if (on && !m.on) { m.n = (m.n ?? 0) + 1; if (m.n === 1) m.from = t.t } m.on = on ? 1 : 0; return m.n >= 6 && (m.n - 1) / (t.t - m.from) > 5 } },
    ],
    dare: {
      text: 'A menos de 10 cm, que deje de pitar a trozos y suene seguido, como en el coche.',
      goals: [{ label: 'A menos de 10 cm el pitido no se corta', test: (t, m) => { if (t.look.U1.cm >= 10 || t.look.B1.hz === 0) m.from = t.t; return t.t - (m.from ?? 0) > 0.6 } }],
      code: `const int TRIG = 7;
const int ECO = 6;
const int ZUMBADOR = 3;

void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(ECO, INPUT);
  Serial.begin(9600);
}

void loop() {
  int cm = distancia();
  Serial.print(cm);
  Serial.println(" cm");
  if (cm > 0 && cm < 10) {
    tone(ZUMBADOR, 1000);       // seguido
    delay(60);
    return;
  }
  if (cm < 100) tone(ZUMBADOR, 1000, 40);
  else noTone(ZUMBADOR);
  delay(constrain(cm * 5, 60, 500));
}

int distancia() {
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  long us = pulseIn(ECO, HIGH, 30000);
  return us / 58;
}
`,
    },
    wreck: { name: 'Cruzar Trig y Echo', text: 'Cambia los cables de la 6 y la 7. El programa espera un eco que nunca llega y mide siempre 0.', change: (b) => plus(without(b, 'U1.t', 'U1.e'), ['uno.D7', 'U1.e'], ['uno.D6', 'U1.t']) },
    play: [[1, 'U1', 150], [2.6, 'U1', 15], [4.4, 'U1', 6]],
  },
  {
    id: 'mesa-esquiva', title: 'El robot que no choca', skill: 'Todo junto: mirar, decidir y mover', lesson: 'cpu',
    brief: 'Junta el sensor de distancia con el motor y tienes el cerebro de un robot: avanza y se para solo antes de chocar.',
    idea: [
      'Todo robot es lo mismo dando vueltas: mirar, decidir y mover. Aquí mira cada 50 milisegundos, 20 veces por segundo.',
      'Frenar lleva tiempo. A medio metro por segundo, en 50 ms avanza 2,5 cm sin mirar. Por eso se para a 20 cm y no a 2.',
      'Es la misma idea que el robot de Repara, que lleva dos motores y un puente en H para poder ir también hacia atrás.',
    ],
    parts: [
      { id: 'U1', kind: 'SONAR', x: -22, y: 60 }, { id: 'R1', kind: 'R', value: 1000, x: 22, y: 50 }, { id: 'Q1', kind: 'NPN', x: 54, y: 50 },
      { id: 'D1', kind: 'D', x: 62, y: 20, rot: 90 }, { id: 'M1', kind: 'MOTOR', x: 86, y: 14 }, { id: 'B1', kind: 'BAT', x: 62, y: -58 },
    ],
    wires: [
      ['uno.5V', 'U1.v', 'Los ojos, a 5 voltios.'], ['uno.D12', 'U1.t', 'La orden de disparar.'], ['uno.D11', 'U1.e', 'El eco.'], ['U1.g', 'uno.GND3', 'Masa.'],
      ['uno.D5', 'R1.a', 'La orden al motor.'], ['R1.b', 'Q1.b', 'A la base, con su resistencia.'], ['Q1.e', 'uno.GND2', 'El emisor, a masa.'], ['M1.b', 'Q1.c', 'El motor, en el colector.'],
      ['B1.p', 'M1.a', 'Corriente de las pilas.'], ['B1.n', 'uno.GND', 'Masa común.'], ['D1.k', 'M1.a', 'El diodo, con la raya al positivo.'], ['D1.a', 'M1.b', 'Y al otro cable.'],
    ],
    code: `const int TRIG = 12, ECO = 11, MOTOR = 5;
const int PELIGRO = 20;     // centímetros

void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(MOTOR, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int cm = distancia();                  // mirar
  bool libre = cm == 0 || cm > PELIGRO;  // decidir
  digitalWrite(MOTOR, libre);            // mover
  Serial.println(cm);
  delay(50);
}

int distancia() {
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  return pulseIn(ECO, HIGH, 30000) / 58;
}
`,
    goals: [
      { label: 'Con el camino libre, avanza', test: (t) => t.look.U1.cm > 30 && Math.abs(t.look.M1.rpm) > 3000 },
      { label: 'Con un obstáculo a menos de 15 cm, se para', test: (t, m) => { if (Math.abs(t.look.M1.rpm) > 3000) m.on = 1; return !!m.on && t.look.U1.cm < 15 && Math.abs(t.look.M1.rpm) < 200 } },
    ],
    dare: {
      text: 'Conduce con cuidado: a tope de lejos y a menos de dos tercios de velocidad entre 20 y 50 cm. Ojo: la velocidad no baja en proporción al número, hay que probar.',
      goals: [{ label: 'Entre 25 y 45 cm va a menos de 4000 vueltas, sin pararse', test: (t, m) => { const r = Math.abs(t.look.M1.rpm); m.from = t.look.U1.cm > 25 && t.look.U1.cm < 45 && r > 800 && r < 4000 ? (m.from ?? t.t) : (undefined as never); return m.from !== undefined && t.t - m.from > 1.2 } }],
      code: `const int TRIG = 12, ECO = 11, MOTOR = 5;

void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(MOTOR, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int cm = distancia();
  int fuerza = 255;                       // a tope
  if (cm > 0 && cm < 50) fuerza = 70;     // con cuidado
  if (cm > 0 && cm < 20) fuerza = 0;      // parado
  analogWrite(MOTOR, fuerza);
  Serial.println(cm);
  delay(50);
}

int distancia() {
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  return pulseIn(ECO, HIGH, 30000) / 58;
}
`,
    },
    wreck: { name: 'Mover el motor directo desde la patilla', text: 'Quita el transistor y conecta el motor entre la patilla 5 y GND. Es lo primero que prueba todo el mundo.', change: (b) => plus(without(b, 'M1.a', 'M1.b', 'uno.D5'), ['uno.D5', 'M1.a'], ['M1.b', 'uno.GND3']) },
    play: [[1.5, 'U1', 35], [3.6, 'U1', 10]],
  },
]

export const findMission = (id: string) => MISSIONS.find((m) => m.id === id)
/** El montaje terminado, con las piezas cambiadas que se le digan. */
export const finished = (m: Mission, parts: Mission['dare']['parts'] = {}): Build => ({
  parts: m.parts.map((p) => ({ ...p, ...parts[p.id] })),
  wires: m.wires.map(([a, b]) => [a, b]),
})
/** Mira los objetivos y devuelve cuáles se han cumplido ya. */
export function watcher(goals: Goal[]) {
  const memory = goals.map(() => ({}) as Record<string, number>)
  const done = goals.map(() => false)
  return (t: Table) => {
    goals.forEach((g, i) => { if (!done[i]) done[i] = g.test(t, memory[i]) })
    return done
  }
}
/** Cada cuánto se miran los objetivos, en segundos. */
export const GLANCE = 0.02
