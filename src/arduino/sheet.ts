/** La ficha del Arduino Uno y la comparación con otras placas. Solo datos. */
export interface Spec {
  name: string
  value: string
  /** Qué significa para quien no lo ha oído nunca. */
  means: string
}
export const SPECS: Spec[] = [
  { name: 'Chip', value: 'ATmega328P, de 8 bits', means: 'Cada operación maneja números de 0 a 255. Los más grandes los hace por trozos, como tú al sumar llevándote una.' },
  { name: 'Velocidad', value: '16 MHz', means: '16 millones de pasos por segundo. Un móvil da 150 veces más, y aun así aquí sobran: un parpadeo tuyo son 5 millones de pasos.' },
  { name: 'Programa', value: '32 kB', means: 'Lo que cabe escrito. Un parpadeo ocupa 1 kB. Se conserva sin corriente, durante años.' },
  { name: 'Memoria de trabajo', value: '2 kB', means: 'La pizarra donde el programa apunta sus variables: caben unos 1000 números. Se borra al apagar. Es lo primero que se queda corto.' },
  { name: 'Memoria permanente', value: '1 kB', means: 'Para guardar ajustes aunque se apague, como el récord de un juego. Aguanta unas 100 000 escrituras.' },
  { name: 'Voltaje de trabajo', value: '5 V', means: 'Encendido son 5 voltios y apagado, 0. Muchos sensores modernos van a 3,3 y con 5 se queman: míralo siempre antes.' },
  { name: 'Alimentación', value: 'USB, o de 7 a 12 V', means: 'Con menos de 7 V por el enchufe redondo, el regulador no llega a dar 5. Con más de 12 se achicharra.' },
  { name: 'Patillas digitales', value: '14, y 6 regulan', means: 'Mandan o escuchan sí o no. Las seis que llevan ~ encienden y apagan tan deprisa que parecen dar tensiones intermedias.' },
  { name: 'Entradas analógicas', value: '6, de 10 bits', means: 'Parten los 5 voltios en 1024 escalones de 4,9 mV. Más fino que eso no distinguen.' },
  { name: 'Corriente por patilla', value: '20 mA; muere a 40', means: 'Un LED con su resistencia, bien. Un motor pide 10 veces más: necesita un transistor.' },
  { name: 'Corriente entre todas', value: '200 mA', means: 'Aunque ninguna patilla se pase, el chip entero tampoco puede. Son unos 15 LED a la vez.' },
  { name: 'Tamaño', value: '68,6 × 53,4 mm', means: 'Como una baraja de cartas. Los agujeros están separados 2,54 mm, la medida de casi toda la electrónica para aprender.' },
]

export const CAUTIONS: { title: string; why: string }[] = [
  { title: 'Un LED, siempre con resistencia', why: 'Sin ella pasan cientos de miliamperios y muere en un cuarto de segundo. Pruébalo en la mesa: no cuesta nada.' },
  { title: 'Nada de motores directos a una patilla', why: 'Un motor pequeño pide 200 mA al arrancar y la patilla se quema a 40. Transistor, diodo y pilas aparte.' },
  { title: 'Nunca unas 5 V con GND', why: 'Es un cortocircuito. Salta el fusible del USB, y si alimentas por el enchufe redondo no hay fusible que valga.' },
  { title: 'Ni más de 5 V ni menos de 0 en una patilla', why: 'Conectar una pila de 9 V a una entrada la mata al momento. Para medir más de 5 V se usa un divisor.' },
  { title: 'Si hay dos fuentes, une sus masas', why: 'Los voltios se miden entre dos puntos. Sin un 0 común, la señal de la placa no significa nada para el otro circuito.' },
  { title: 'Cambia cables con todo apagado', why: 'Al mover un cable tocas sin querer la patilla de al lado. Apagado no pasa nada; encendido, puede ser la última vez.' },
]

export const USES: { title: string; how: string; mission?: string }[] = [
  { title: 'Riego de plantas', how: 'Un sensor mide la humedad de la tierra y un transistor abre una bomba pequeña.', mission: 'mesa-motor' },
  { title: 'Luz que se enciende sola', how: 'Una fotorresistencia decide cuándo ha oscurecido.', mission: 'mesa-noche' },
  { title: 'Ayuda para aparcar', how: 'Mide la distancia a la pared del garaje y pita cada vez más rápido.', mission: 'mesa-aparcar' },
  { title: 'Brazo o puerta con servo', how: 'Una barrera, un comedero de gato, una trampilla. Todo es girar a un ángulo.', mission: 'mesa-servo' },
  { title: 'Alarma de temperatura', how: 'Vigila un congelador o un acuario y avisa si se sale de lo normal.', mission: 'mesa-termometro' },
  { title: 'Robot que esquiva', how: 'Mirar, decidir y mover, 20 veces por segundo.', mission: 'mesa-esquiva' },
]

export const STORY = [
  'Nació en 2005 en Ivrea, un pueblo de Italia. Un grupo de profesores de diseño quería que sus alumnos hicieran objetos que reaccionaran, pero las placas de entonces costaban cerca de 100 dólares y había que ser ingeniero para usarlas.',
  'Hicieron una barata y publicaron los planos para que cualquiera pudiera fabricarla. El nombre viene de un bar del pueblo donde se juntaban, el Bar di Re Arduino.',
  'La Uno llegó en 2010 y se convirtió en el modelo con el que aprende todo el mundo. No es la más potente ni la más barata: es la que tiene más ejemplos, más tutoriales y la que mejor perdona los errores.',
]

export interface Board {
  name: string
  chip: string
  speed: string
  ram: string
  flash: string
  pins: string
  analog: string
  volts: string
  wireless: string
  pick: string
}
export const BOARDS: Board[] = [
  { name: 'Arduino Uno', chip: 'ATmega328P', speed: '16 MHz', ram: '2 kB', flash: '32 kB', pins: '14', analog: '6', volts: '5 V', wireless: 'No', pick: 'Para aprender. Aguanta errores y todo está pensado para ella.' },
  { name: 'Arduino Nano', chip: 'ATmega328P', speed: '16 MHz', ram: '2 kB', flash: '32 kB', pins: '14', analog: '8', volts: '5 V', wireless: 'No', pick: 'El mismo cerebro en un cuarto del tamaño. Para dejar el invento montado.' },
  { name: 'Arduino Mega', chip: 'ATmega2560', speed: '16 MHz', ram: '8 kB', flash: '256 kB', pins: '54', analog: '16', volts: '5 V', wireless: 'No', pick: 'Cuando te quedas sin patillas: impresoras 3D, máquinas con muchos motores.' },
  { name: 'ESP32', chip: 'Xtensa LX6 doble', speed: '240 MHz', ram: '520 kB', flash: '4 MB', pins: 'Unas 25', analog: '18', volts: '3,3 V', wireless: 'Wi-Fi y Bluetooth', pick: 'Todo lo que tenga que hablar con el móvil o con internet.' },
  { name: 'ESP8266 NodeMCU', chip: 'Tensilica L106', speed: '80 MHz', ram: '80 kB', flash: '4 MB', pins: '11', analog: '1', volts: '3,3 V', wireless: 'Wi-Fi', pick: 'Un sensor o un enchufe conectado, por muy poco dinero.' },
  { name: 'Raspberry Pi Pico', chip: 'RP2040 doble', speed: '133 MHz', ram: '264 kB', flash: '2 MB', pins: '26', analog: '3', volts: '3,3 V', wireless: 'Solo la versión W', pick: 'Mucha potencia por poco, y se programa también en Python.' },
  { name: 'Blue Pill', chip: 'STM32F103', speed: '72 MHz', ram: '20 kB', flash: '64 kB', pins: '37', analog: '10', volts: '3,3 V', wireless: 'No', pick: 'Para dar el salto a los chips que usa la industria. Hace falta un programador aparte.' },
  { name: 'Raspberry Pi 4', chip: 'Cortex-A72, 4 núcleos', speed: '1,5 GHz', ram: 'De 1 a 8 GB', flash: 'Tarjeta microSD', pins: '26', analog: 'Ninguna', volts: '3,3 V', wireless: 'Wi-Fi y Bluetooth', pick: 'Es un ordenador entero con Linux. Para cámaras y visión; para un LED, un cañón contra una mosca.' },
]

export interface Question {
  ask: string
  options: string[]
  /** Posición de la buena. */
  right: number
  why: string
}
export const QUIZ: Question[] = [
  { ask: 'Tienes un LED rojo (2 V) y quieres 15 mA desde una patilla de 5 V. ¿Qué resistencia pones?', options: ['20 Ω', '200 Ω', '2000 Ω', 'Ninguna: ya limita la patilla'], right: 1, why: 'La resistencia se queda con lo que sobra: 5 − 2 = 3 V. Y 3 V ÷ 0,015 A = 200 Ω. La patilla no limita: se quema.' },
  { ask: 'Has puesto analogWrite(8, 128) y el LED no se regula. ¿Por qué?', options: ['El LED está al revés', 'La 8 no lleva ~, no puede regular', '128 es demasiado poco', 'Falta Serial.begin'], right: 1, why: 'Solo regulan 3, 5, 6, 9, 10 y 11. En las demás, analogWrite acaba siendo todo o nada.' },
  { ask: 'analogRead(A0) devuelve 512. ¿Cuántos voltios hay en A0?', options: ['0,512 V', '1 V', '2,5 V', '5 V'], right: 2, why: '512 es la mitad de 1024, así que es la mitad de 5 voltios: 2,5.' },
  { ask: 'Un pulsador con INPUT_PULLUP. ¿Qué se lee mientras lo aprietas?', options: ['HIGH', 'LOW', 'Depende del ruido', '1023'], right: 1, why: 'La resistencia interna tira hacia 5 V. Al apretar, el pulsador une la patilla con masa y gana: LOW.' },
  { ask: 'El motor funciona, pero el transistor muere a los pocos minutos. ¿Qué falta casi seguro?', options: ['Un condensador en la base', 'Un diodo en paralelo con el motor', 'Más tensión en las pilas', 'Un delay() más largo'], right: 1, why: 'Al cortar, la bobina del motor lanza un pico de decenas de voltios. El diodo le da por dónde irse.' },
  { ask: '¿Cuánto vale 5 / 1024 en un programa de Arduino?', options: ['0,00488', '0', '1', 'Da error'], right: 1, why: 'Son dos enteros, y la división entre enteros tira los decimales. Con 5.0 / 1024 ya sale 0,00488.' },
  { ask: 'Tu programa guarda milisegundos en un int y a los 32 segundos se vuelve loco. ¿Qué pasa?', options: ['El cristal se ha desviado', 'Se ha llenado la memoria', 'El int da la vuelta al pasar de 32767', 'delay() solo cuenta hasta 32'], right: 2, why: 'Un int de 16 bits llega a 32767 y salta a −32768. Para el tiempo se usa unsigned long, que aguanta 49 días.' },
  { ask: 'Conectas un servo a unas pilas y su señal a la patilla 9, y tiembla sin control. ¿Qué revisas primero?', options: ['Que la masa de las pilas esté unida a la de la placa', 'Que el servo sea de 5 V', 'Que la patilla 9 lleve ~', 'La velocidad del puerto serie'], right: 0, why: 'La señal es «tantos voltios por encima de masa». Si no comparten masa, el servo no sabe por encima de qué.' },
]

/** Órdenes para tener a mano mientras se programa. */
export const CHEATS: [code: string, what: string][] = [
  ['pinMode(8, OUTPUT)', 'La patilla 8 va a mandar. Con INPUT escucha y con INPUT_PULLUP escucha con la resistencia interna puesta.'],
  ['digitalWrite(8, HIGH)', 'La pone a 5 V. Con LOW, a 0.'],
  ['digitalRead(2)', 'HIGH si le llegan más de 3 V, LOW si son menos de 1,5.'],
  ['analogRead(A0)', 'De 0 a 1023, según haya entre 0 y 5 V.'],
  ['analogWrite(9, 128)', 'Regula de 0 a 255. Solo en las que llevan ~.'],
  ['delay(500)', 'Espera 500 milésimas de segundo sin hacer nada más.'],
  ['millis()', 'Milésimas desde que se encendió. Sirve para medir tiempo sin pararse.'],
  ['tone(8, 440)', 'Suena a 440 Hz hasta que llames a noTone(8).'],
  ['pulseIn(6, HIGH)', 'Cronometra cuánto dura un pulso, en millonésimas de segundo.'],
  ['map(x, 0, 1023, 0, 255)', 'Regla de tres: pasa de una escala a otra.'],
  ['constrain(x, 0, 255)', 'Recorta el valor para que no se salga.'],
  ['Serial.println(x)', 'Escribe en la pestaña Serie. Antes, Serial.begin(9600) en setup().'],
]
