/** Primitivas eléctricas que entiende el motor. No sabe nada de la interfaz ni de las prácticas. */

export type Wave =
  | { type: 'dc'; v: number }
  /** Empieza en `hi`. `edge`: lo que tardan los flancos, en segundos. `phase`: desfase en ciclos (0 a 1). */
  | { type: 'pulse'; lo: number; hi: number; freq: number; duty: number; edge?: number; phase?: number }
  | { type: 'sine'; dc: number; amp: number; freq: number }

/** Los nodos son enteros; el nodo 0 es masa. */
export type Device =
  | { k: 'R'; n: [number, number]; r: number }
  | { k: 'C'; n: [number, number]; c: number }
  | { k: 'L'; n: [number, number]; l: number }
  | { k: 'V'; n: [number, number]; wave: Wave }
  /** Carga que consume corriente de n[0] a n[1]; se apaga sola si no tiene tensión. */
  | { k: 'SINK'; n: [number, number]; wave: Wave }
  /** Fuente de corriente ideal de n[0] a n[1]. */
  | { k: 'I'; n: [number, number]; wave: Wave }
  | { k: 'D'; n: [number, number]; is: number; nf: number }
  /** MOSFET de ley cuadrática (SPICE nivel 1) con avalancha: [drenador, puerta, surtidor]. `p`: canal P. */
  | { k: 'M'; n: [number, number, number]; vth: number; kp: number; bv: number; p?: boolean }
  /** Transistor bipolar, Ebers-Moll: [colector, base, emisor]. `p`: PNP. */
  | { k: 'Q'; n: [number, number, number]; is: number; bf: number; br: number; p?: boolean }
  /** Operacional rail a rail alimentado entre masa y vdd: [+, -, salida]. */
  | { k: 'OA'; n: [number, number, number]; vdd: number; gain: number }
  /** Regulador lineal: [entrada, salida, masa]. `vdrop`: tensión fija que necesita de más en la entrada. */
  | { k: 'LDO'; n: [number, number, number]; vref: number; rout: number; rdrop: number; vdrop?: number }
  /** Interruptor que se cierra cuando la tensión entre n[2] y n[3] pasa de `vt`. */
  | { k: 'S'; n: [number, number, number, number]; vt: number; ron: number }
  /** Rozamiento seco: corriente fija que siempre se opone a la tensión, sea cual sea su signo. */
  | { k: 'F'; n: [number, number]; i: number }

export interface Transient {
  stop: number
  steps: number
  /** Desde dónde arranca: todo descargado, en reposo, o en el valor medio de las señales. */
  init: 'zero' | 'op' | 'avg'
}

/** Se llama antes de calcular la muestra k, con las anteriores ya resueltas. Puede cambiar el valor de las fuentes. */
export type BeforeStep = (k: number, v: Solution['v'], i: Solution['i']) => void

export interface Solution {
  /** Instantes calculados. En continua hay uno solo. */
  t: Float64Array
  /** Tensión del nodo n en la muestra k. */
  v: (n: number, k: number) => number
  /** Corriente que entra por el primer terminal del dispositivo d en la muestra k. */
  i: (d: number, k: number) => number
  /** Falso si el circuito no tiene solución estable. */
  ok: boolean
}
