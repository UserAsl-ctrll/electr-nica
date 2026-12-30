import { describe, expect, it } from 'vitest'
import { compile, ProgramError } from '../src/arduino/compile'
import { Vm } from '../src/arduino/vm'

const WORDS = { HIGH: 1, LOW: 0, OUTPUT: 1, INPUT: 0, INPUT_PULLUP: 2, A0: 14, LED_BUILTIN: 13, HEX: 16 }
/** Corre el programa y devuelve lo que imprime. */
function print(src: string, seconds = 1): string {
  const vm = new Vm(compile(src, WORDS))
  let out = ''
  for (let n = 0; n < 5000 && vm.t < seconds; n++) {
    if (vm.run(seconds) !== 'io') break
    const { name, args } = vm.pending!
    if (name.startsWith('Serial.print')) out += (args.length === 0 ? '' : typeof args[0] === 'string' ? args[0] : args[1] === 16 ? args[0].toString(16) : Number(args[0]).toFixed(Number(args[1] ?? 2))) + (name.endsWith('ln') ? '\n' : ' ')
    vm.resume(0, 1e-6)
  }
  return out.trim().replace(/\s+/g, ' ')
}
const once = (body: string, before = '') => print(`${before}\nvoid setup() { ${body} }\nvoid loop() {}`)
const error = (src: string): string => {
  try { compile(src, WORDS) } catch (e) { return `${(e as ProgramError).line}: ${(e as Error).message}` }
  return ''
}

describe('los programas hacen lo mismo que en una placa', () => {
  it.each([
    ['Serial.print(7 / 2); Serial.print(7 / 2.0);', '3 3.50'],
    ['int x = 32767; x++; Serial.print(x);', '-32768'],
    ['long t = 60 * 1000; Serial.print(t); long u = 60L * 1000; Serial.print(u);', '-5536 60000'],
    ['byte b = 250; b += 10; Serial.print(b);', '4'],
    ['int s = 0; for (int i = 1; i <= 10; i++) s += i; Serial.print(s);', '55'],
    ['int s = 0; for (int i = 0; i < 10; i++) { if (i == 3) continue; if (i > 5) break; s += i; } Serial.print(s);', '12'],
    ['int n[] = {3, 1, 2}; n[1] += 5; n[0]++; Serial.print(n[0] + n[1] * n[2]); Serial.print(sizeof(n) / sizeof(n[0]));', '16 3'],
    ['Serial.print(map(512, 0, 1023, 0, 255)); Serial.print(constrain(300, 0, 255));', '127 255'],
    ['int a = 2; Serial.print(a > 1 && a < 3 ? "si" : "no"); Serial.print(!(a == 2) || a % 2 == 0);', 'si 1'],
    ['int a = 5; int b = a++ + ++a; Serial.print(b);', '12'],
    ['float t = (512 * 5.0 / 1024 - 0.5) * 100; Serial.print(t, 1);', '200.0'],
    ['Serial.print("v=" + String(3) + \'x\');', 'v=3x'],
    ['int i = 0; do { i += 2; } while (i < 7); while (true) { if (i-- < 3) break; } Serial.print(i);', '1'],
    ['int x = 5; { int x = 9; Serial.print(x); } Serial.print(x);', '9 5'],
    ['Serial.print(0xFF & 0x0F); Serial.print(1 << 4); Serial.print(~0);', '15 16 -1'],
    ['unsigned int u = 0; u--; Serial.print(u);', '65535'],
    ['Serial.print((int)3.9); Serial.print((float)1 / 4);', '3 0.25'],
    ['int k = 0; for (int i = 0; i < 4; i += i > 1 ? 1 : 2) k++; Serial.print(k);', '3'],
  ])('%s', (body, want) => expect(once(body)).toBe(want))

  it('funciones, recursión, variables globales y estáticas', () => {
    expect(once('Serial.print(fib(10)); cuenta(); cuenta(); Serial.print(total);', 'int total = 0; const int PASO = 3; int fib(int n) { return n < 2 ? n : fib(n - 1) + fib(n - 2); } void cuenta() { static int veces = 10; veces++; total = veces * PASO; }')).toBe('55 36')
  })
  it('switch: con break, cayendo al siguiente y por defecto', () => {
    const f = (n: number) => once(`switch (${n}) { case 1: Serial.print("a"); case 2: Serial.print("b"); break; case 3: Serial.print("c"); break; default: Serial.print("z"); } Serial.print("fin");`)
    expect([f(1), f(2), f(3), f(9)]).toEqual(['a b fin', 'b fin', 'c fin', 'z fin'])
  })
  it('el tiempo pasa: millis y delay', () => {
    expect(print('void setup() {} void loop() { Serial.println(millis()); delay(250); }', 0.9)).toBe('0 250 500 750')
  })
  it('#define y comentarios', () => expect(once('/* nada */ Serial.print(LED + 1); // fin\n', '#include <Servo.h>\n#define LED 13')).toBe('14'))
})

describe('los errores dicen qué línea es y cómo arreglarlo', () => {
  const wrap = (l: string) => `void setup() {\n  ${l}\n}\nvoid loop() {}`
  it.each([
    [wrap('int a = 3'), '2: Falta un punto y coma'],
    [wrap('digitalwrite(13, HIGH);'), '2: No existe «digitalwrite», pero sí «digitalWrite»'],
    [wrap('digitalWrite(13);'), '2: A «digitalWrite» le falta un dato'],
    [wrap('int a = 1; if (a = 2) a = 3;'), '2: Un solo «=» guarda'],
    [wrap('luz = 3;'), '2: No conozco «luz»'],
    [wrap('while (1); { }'), '2: Sobra el punto y coma'],
    [wrap('if (1) {'), '4: Falta cerrar una llave'],
    [wrap('const int a = 1; a = 2;'), '2: «a» es const'],
    ['void setup() {}', '1: Falta la función loop()'],
    ['digitalWrite(13, HIGH);\nvoid setup() {}\nvoid loop() {}', '1: «digitalWrite» está fuera'],
    ['struct P { int a; };\nvoid setup() {}\nvoid loop() {}', '1: «struct» es para inventar tipos'],
    ['#include <Servo.h>\n#include <Wire.h>\nvoid setup() {}\nvoid loop() {}', '2: La librería «Wire.h» no está'],
  ])('%#', (src, want) => expect(error(src)).toContain(want))
})
