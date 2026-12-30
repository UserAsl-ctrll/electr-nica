/** Las patillas del Arduino Uno: dónde están, qué hacen y qué significa su nombre en un programa. */

export type PinType = 'alimentación' | 'masa' | 'digital' | 'pwm' | 'analógica' | 'control'
export interface UnoPin {
  id: string
  type: PinType
  what: string
}

const digital: Record<number, string> = {
  0: 'Es también RX: por aquí llegan los datos del ordenador. Si le conectas algo, puede fallar la carga del programa.',
  1: 'Es también TX: por aquí salen los datos hacia el ordenador. Déjala libre siempre que puedas.',
  2: 'Puede interrumpir el programa en cuanto cambia. Ideal para contar vueltas de una rueda.',
  3: 'Interrumpe como la 2 y además regula: puede dar cualquier brillo o velocidad.',
  4: 'Encendido o apagado, sin más. Perfecta para un pulsador o un LED.',
  5: 'Regula, y al doble de ritmo que las demás: 980 veces por segundo.',
  6: 'Regula, y al doble de ritmo que las demás: 980 veces por segundo.',
  7: 'Encendido o apagado, sin más.',
  8: 'Encendido o apagado, sin más.',
  9: 'Regula 490 veces por segundo. Con un servo conectado, la 9 y la 10 dejan de regular.',
  10: 'Regula. En el bus SPI elige con qué chip se habla (SS).',
  11: 'Regula. En el bus SPI lleva los datos de salida (MOSI).',
  12: 'En el bus SPI trae los datos de vuelta (MISO).',
  13: 'Tiene un LED soldado en la propia placa, el que pone «L». En el bus SPI marca el ritmo (SCK).',
}
export const PWM = [3, 5, 6, 9, 10, 11]

export const UNO_PINS: UnoPin[] = [
  { id: '5V', type: 'alimentación', what: 'Salida de 5 voltios para sensores y módulos. Por USB reparte unos 400 mA entre todo: no le cuelgues motores.' },
  { id: '3V3', type: 'alimentación', what: 'Salida de 3,3 voltios para módulos delicados. Da como mucho 150 mA.' },
  { id: 'VIN', type: 'alimentación', what: 'Entrada para alimentar la placa sin USB: de 7 a 12 voltios. El regulador los baja a 5.' },
  { id: 'GND', type: 'masa', what: 'El 0 del circuito: por aquí vuelve toda la corriente. Las tres patillas GND son la misma por dentro.' },
  { id: 'GND2', type: 'masa', what: 'Otra masa, igual que la primera. Está para que te quepan los cables.' },
  { id: 'GND3', type: 'masa', what: 'La masa del lado digital. Es la misma que las otras dos.' },
  { id: 'RESET', type: 'control', what: 'Al unirla con masa, el programa empieza de nuevo, como el botón rojo.' },
  { id: 'AREF', type: 'control', what: 'Cambia la tensión que las entradas analógicas toman como máximo. Casi nunca se usa.' },
  { id: 'IOREF', type: 'control', what: 'Le dice a las placas que se enchufan encima a cuántos voltios trabaja esta: 5.' },
  ...Array.from({ length: 14 }, (_, n): UnoPin => ({ id: `D${n}`, type: PWM.includes(n) ? 'pwm' : 'digital', what: digital[n] })),
  ...Array.from({ length: 6 }, (_, n): UnoPin => ({
    id: `A${n}`, type: 'analógica',
    what: `Mide de 0 a 5 voltios y lo convierte en un número de 0 a 1023. ${n === 4 ? 'También es SDA, los datos del bus I²C.' : n === 5 ? 'También es SCL, el reloj del bus I²C.' : 'También sirve como digital.'}`,
  })),
]

/** Número que usa el programa para cada patilla. */
export const pinNumber = (id: string) => (id[0] === 'A' && id !== 'AREF' ? 14 + Number(id.slice(1)) : id[0] === 'D' ? Number(id.slice(1)) : -1)
export const pinId = (n: number) => (n >= 14 ? `A${n - 14}` : `D${n}`)
/** El nombre que lleva serigrafiado. */
export const pinLabel = (id: string) => (id === '3V3' ? '3.3V' : id.startsWith('GND') ? 'GND' : id[0] === 'D' ? (PWM.includes(Number(id.slice(1))) ? '~' : '') + id.slice(1) : id)

/** Palabras que el programa ya conoce. */
export const UNO_WORDS: Record<string, number> = {
  HIGH: 1, LOW: 0, INPUT: 0, OUTPUT: 1, INPUT_PULLUP: 2, LED_BUILTIN: 13, DEC: 10, HEX: 16, BIN: 2, OCT: 8, PI: Math.PI,
  A0: 14, A1: 15, A2: 16, A3: 17, A4: 18, A5: 19,
}
