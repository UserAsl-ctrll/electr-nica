/** Los programas que lleva el chip del robot. Cada uno sabe también escribirse como programa de Arduino. */
import { es } from '../circuit/format'

export interface Knob {
  label: string
  min: number
  max: number
  step: number
  unit: string
}

interface Senses {
  /** Segundos desde que el chip arrancó. */
  t: number
  /** Desvío que lee, en metros: positivo si la línea queda a la izquierda. */
  line: number
  /** Lo mismo en la lectura anterior. */
  last: number
  /** Metros que faltan para el borde, si el sensor delantero lo ve. */
  edge: number
}

interface Program {
  knobs: Record<string, Knob>
  /** Orden para cada rueda, en voltios. */
  run: (s: Senses, k: Record<string, number>) => [number, number]
  sketch?: (k: Record<string, number>) => string
}

/** Cada cuánto decide el programa, en segundos. */
export const TICK = 0.005
/** Voltios que da el puente interno con el PWM a tope. */
export const FULL = 6

/** Número de C++, siempre con decimales. */
const num = (x: number) => (Number.isInteger(x) ? x.toFixed(1) : String(x))

const START = 0.1
const clamp = (u: number) => Math.max(-FULL, Math.min(FULL, u))

export const PROGRAMS = {
  avanza: { knobs: {}, run: ({ t }) => (t > START ? [FULL, FULL] : [0, 0]) },
  /** Su salida es «Parar»: a 0 mientras avanza, a 1 en cuanto el sensor delantero ve el borde. */
  borde: { knobs: {}, run: ({ t, edge }) => (t > START && edge > 0 ? [0, 0] : [FULL, FULL]) },
  linea: {
    knobs: {
      kp: { label: 'Ganancia proporcional, Kp', min: 0, max: 600, step: 10, unit: 'V/m' },
      kd: { label: 'Ganancia derivativa, Kd', min: 0, max: 30, step: 0.5, unit: 'V·s/m' },
      base: { label: 'Velocidad de crucero', min: 1, max: 6, step: 0.25, unit: 'V' },
    },
    run: ({ t, line, last }, k) => {
      if (t < START) return [0, 0]
      const turn = k.kp * line + (k.kd * (line - last)) / TICK
      return [clamp(k.base - turn), clamp(k.base + turn)]
    },
    sketch: (k) => `// Sigue la línea: control PD cada ${TICK * 1000} ms
const int POS = A0;                 // 0 a 3,3 V: posición de la línea
const int IZQ = 5, DER = 6;         // IN1 de cada canal del DRV8833 (IN2 a masa)
const float KP = ${num(k.kp)};         // voltios por metro de desvío
const float KD = ${num(k.kd)};          // voltios por metro y segundo
const float BASE = ${num(k.base)};         // voltios de crucero
const float BATERIA = 6.0;
float antes = 0;

float desvio() { return (analogRead(POS) * 3.3 / 1023 - 1.65) / 50; }   // metros

void motor(int pin, float v) { analogWrite(pin, constrain(v / BATERIA, 0, 1) * 255); }

void setup() { pinMode(IZQ, OUTPUT); pinMode(DER, OUTPUT); antes = desvio(); }

void loop() {
  static unsigned long t = 0;
  if (millis() - t < ${TICK * 1000}) return;
  t = millis();
  float e = desvio();
  float giro = KP * e + KD * (e - antes) / ${TICK};
  antes = e;
  motor(IZQ, BASE - giro);
  motor(DER, BASE + giro);
}
`,
  },
} satisfies Record<string, Program>
export type ProgramId = keyof typeof PROGRAMS

export const programOf = (id: ProgramId): Program => PROGRAMS[id]
export const knobText = (k: Knob, v: number) => `${es(v)} ${k.unit}`
