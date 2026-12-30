/**
 * Traduce un programa de Arduino a instrucciones sencillas que ejecuta `vm.ts`.
 * Entiende el C++ con el que se empieza: variables con su tamaño real (un int son 16 bits y se desborda),
 * listas, funciones, bucles, condiciones, Serial y Servo. Los errores se explican en cristiano y con su línea.
 */

export class ProgramError extends Error {
  constructor(message: string, readonly line: number) {
    super(message)
  }
}

export type Scalar = 'void' | 'bool' | 'byte' | 'char' | 'int' | 'uint' | 'long' | 'ulong' | 'float' | 'String' | 'Servo'
type Type = Scalar | { of: Scalar; n: number }
export type Value = number | string | Value[]

export type Op =
  | 'const' | 'ldg' | 'stg' | 'ldl' | 'stl' | 'ldx' | 'stx' | 'dup2' | 'pop' | 'list' | 'copy'
  | '+' | '-' | '*' | '/' | '%' | '&' | '|' | '^' | '<<' | '>>' | '==' | '!=' | '<' | '>' | '<=' | '>='
  | 'idiv' | 'neg' | 'not' | 'bnot' | 'conv' | 'jmp' | 'jz' | 'jzk' | 'jnzk' | 'call' | 'ret' | 'sys'
export interface Instr {
  op: Op
  a?: any
  b?: any
  line: number
}
export interface Code {
  fns: { name: string; at: number; args: number; slots: number }[]
  ops: Instr[]
  globals: number
  /** Dónde empieza cada parte. */
  init: number
  setup: number
  loop: number
}

interface Token {
  k: 'num' | 'str' | 'id' | 'op' | 'end'
  v: string
  n?: number
  /** Tipo de un número: 1.5 es float, 100000 es long, 'a' es char. */
  t?: Scalar
  line: number
}

const TYPES: Record<string, Scalar> = {
  void: 'void', bool: 'bool', boolean: 'bool', byte: 'byte', uint8_t: 'byte', char: 'char', int: 'int', short: 'int', int16_t: 'int', word: 'uint', uint16_t: 'uint',
  long: 'long', int32_t: 'long', uint32_t: 'ulong', float: 'float', double: 'float', String: 'String', Servo: 'Servo',
}

/** Funciones de Arduino: tipos de lo que piden y de lo que devuelven. '*' es cualquier cosa y '?' un argumento que se puede omitir. */
export const BUILTINS: Record<string, [args: string[], ret: Scalar | 'same']> = {
  pinMode: [['int', 'int'], 'void'], digitalWrite: [['int', 'int'], 'void'], digitalRead: [['int'], 'int'],
  analogRead: [['int'], 'int'], analogWrite: [['int', 'int'], 'void'],
  delay: [['ulong'], 'void'], delayMicroseconds: [['uint'], 'void'], millis: [[], 'ulong'], micros: [[], 'ulong'],
  tone: [['int', 'uint', '?ulong'], 'void'], noTone: [['int'], 'void'], pulseIn: [['int', 'int', '?ulong'], 'ulong'],
  map: [['long', 'long', 'long', 'long', 'long'], 'long'], constrain: [['*', '*', '*'], 'same'], min: [['*', '*'], 'same'], max: [['*', '*'], 'same'],
  abs: [['*'], 'same'], sq: [['*'], 'same'], sqrt: [['float'], 'float'], pow: [['float', 'float'], 'float'], sin: [['float'], 'float'], cos: [['float'], 'float'], log: [['float'], 'float'], round: [['float'], 'long'],
  random: [['long', '?long'], 'long'], randomSeed: [['ulong'], 'void'], F: [['String'], 'String'], String: [['*'], 'String'], isnan: [['float'], 'bool'],
  'Serial.begin': [['ulong'], 'void'], 'Serial.print': [['*', '?int'], 'void'], 'Serial.println': [['?*', '?int'], 'void'], 'Serial.available': [[], 'int'], 'Serial.read': [[], 'int'],
  'Servo.attach': [['int', '?int', '?int'], 'void'], 'Servo.write': [['int'], 'void'], 'Servo.writeMicroseconds': [['int'], 'void'], 'Servo.read': [[], 'int'], 'Servo.detach': [[], 'void'],
}

const OPS = ['<<=', '>>=', '==', '!=', '<=', '>=', '&&', '||', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<', '>>']

function tokenize(src: string, words: Record<string, number>): Token[] {
  const out: Token[] = []
  const macros = new Map<string, Token[]>(Object.entries(words).map(([w, n]) => [w, [{ k: 'num', v: w, n, t: 'int', line: 0 }]]))
  let i = 0
  let line = 1
  const lex = (end: number, into: Token[]) => {
    while (i < end) {
      const c = src[i]
      if (c === '\n') { line++; i++; continue }
      if (/\s/.test(c)) { i++; continue }
      if (src.startsWith('//', i)) { while (i < end && src[i] !== '\n') i++; continue }
      if (src.startsWith('/*', i)) {
        const from = line
        while (i < end && !src.startsWith('*/', i)) if (src[i++] === '\n') line++
        if (i >= end) throw new ProgramError('Este comentario se abre con /* y nunca se cierra con */.', from)
        i += 2
        continue
      }
      if (c === '#') {
        const stop = src.indexOf('\n', i) < 0 ? end : src.indexOf('\n', i)
        const def = /^#\s*define\s+([A-Za-z_]\w*)\s+(.+)/.exec(src.slice(i, stop))
        if (def) {
          const body: Token[] = []
          i = stop - def[2].length
          lex(stop, body)
          macros.set(def[1], body)
        } else if (/^#\s*include/.test(src.slice(i, stop))) {
          const lib = /[<"]\s*([^>"]+?)\s*[>"]/.exec(src.slice(i, stop))?.[1] ?? ''
          if (!['Servo.h', 'Arduino.h'].includes(lib)) throw new ProgramError(`La librería «${lib}» no está en esta mesa. De momento solo tengo Servo.h.`, line)
        } else throw new ProgramError('Solo entiendo #include y #define.', line)
        i = stop
        continue
      }
      const num = /^(0[xX][\da-fA-F]+|0[bB][01]+|(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?)([uUlLfF]*)/.exec(src.slice(i, i + 40))
      if (num) {
        const n = Number(num[1])
        const float = !/^0[xXbB]/.test(num[1]) && /[.eE]/.test(num[1])
        const suffix = num[4].toLowerCase()
        into.push({ k: 'num', v: num[0], n, t: float || suffix === 'f' ? 'float' : suffix.includes('u') ? (n > 65535 || suffix.includes('l') ? 'ulong' : 'uint') : n > 32767 || suffix.includes('l') ? 'long' : 'int', line })
        i += num[0].length
        continue
      }
      const id = /^[A-Za-z_]\w*/.exec(src.slice(i, i + 80))
      if (id) {
        i += id[0].length
        const m = macros.get(id[0])
        if (m) into.push(...m.map((t) => ({ ...t, line })))
        else into.push({ k: 'id', v: id[0], line })
        continue
      }
      if (c === '"' || c === "'") {
        let s = ''
        i++
        while (i < end && src[i] !== c) {
          if (src[i] === '\n') break
          if (src[i] === '\\') { i++; s += ({ n: '\n', t: '\t', r: '\r', '0': '\0' } as Record<string, string>)[src[i]] ?? src[i] } else s += src[i]
          i++
        }
        if (src[i] !== c) throw new ProgramError(`Este texto se abre con ${c} y no se cierra.`, line)
        i++
        into.push(c === '"' ? { k: 'str', v: s, line } : { k: 'num', v: s, n: s.charCodeAt(0), t: 'char', line })
        continue
      }
      const op = OPS.find((o) => src.startsWith(o, i)) ?? c
      if (op.length === 1 && !'+-*/%=<>!&|^~?:;,.()[]{}'.includes(op)) throw new ProgramError(`No entiendo el símbolo «${op}».`, line)
      into.push({ k: 'op', v: op, line })
      i += op.length
    }
  }
  lex(src.length, out)
  out.push({ k: 'end', v: 'el final del programa', line })
  return out
}

const RANK: Scalar[] = ['bool', 'byte', 'char', 'int', 'uint', 'long', 'ulong', 'float']
const BYTES: Record<string, number> = { bool: 1, byte: 1, char: 1, int: 2, uint: 2, long: 4, ulong: 4, float: 4, String: 6, Servo: 1 }
const wider = (a: Scalar, b: Scalar): Scalar => RANK[Math.max(RANK.indexOf(a), RANK.indexOf(b), RANK.indexOf('int'))]
const PRECEDENCE: string[][] = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '>', '<=', '>='], ['<<', '>>'], ['+', '-'], ['*', '/', '%']]

interface Var {
  type: Type
  global: boolean
  at: number
  fixed: boolean
}

export function compile(src: string, words: Record<string, number>): Code {
  const tokens = tokenize(src, words)
  let p = 0
  const ops: Instr[] = []
  const inits: Instr[] = []
  let out = inits
  const fns = new Map<string, { index: number; ret: Scalar; args: Type[]; at: number; slots: number; line: number }>()
  const globals = new Map<string, Var>()
  let nGlobals = 0
  let scopes: Map<string, Var>[] = [globals]
  let slots = 0
  let maxSlots = 0
  let ret: Scalar = 'void'
  let loops: { breaks: Instr[]; nexts: Instr[]; sw?: boolean }[] = []

  const peek = (o = 0) => tokens[Math.min(p + o, tokens.length - 1)]
  const fail = (m: string, line = peek().line): never => { throw new ProgramError(m, line) }
  const is = (v: string, o = 0) => peek(o).k === 'op' && peek(o).v === v
  const word = (v: string) => peek().k === 'id' && peek().v === v
  const take = (v: string) => (is(v) ? (p++, true) : false)
  const need = (v: string, why?: string) => {
    if (take(v)) return
    const before = tokens[p - 1]
    if (v === ';') fail('Falta un punto y coma «;» al final de esta línea.', before.line)
    if (v === ')' ) fail(why ?? 'Falta cerrar un paréntesis «)».', before.line)
    if (v === '}') fail('Falta cerrar una llave «}».', before.line)
    fail(why ?? `Aquí esperaba «${v}» y hay «${peek().v}».`)
  }
  const emit = (op: Op, line: number, a?: any, b?: any): Instr => {
    const i = { op, a, b, line }
    out.push(i)
    return i
  }
  const here = () => out.length
  /** Añade un trozo ya traducido corrigiendo sus saltos. */
  const append = (code: Instr[]) => {
    const base = here()
    for (const i of code) if (['jmp', 'jz', 'jzk', 'jnzk'].includes(i.op)) i.a += base
    out.push(...code)
  }

  function typeAhead(): boolean {
    let o = 0
    while (peek(o).k === 'id' && ['const', 'static', 'unsigned', 'signed', 'volatile'].includes(peek(o).v)) o++
    if (o > 0 && peek(o - 1).v === 'unsigned') return true
    return peek(o).k === 'id' && peek(o).v in TYPES && !(is('(', o + 1) && peek(o).v === 'String')
  }
  function readType(): { type: Scalar; fixed: boolean; stat: boolean } {
    let [fixed, stat, un] = [false, false, false]
    for (;; p++) {
      if (word('const')) fixed = true
      else if (word('static')) stat = true
      else if (word('unsigned')) un = true
      else if (!word('signed') && !word('volatile')) break
    }
    let type: Scalar = 'int'
    if (peek().k === 'id' && peek().v in TYPES) {
      type = TYPES[tokens[p++].v]
      if (type === 'long' && (word('long') || word('int'))) p++
    } else if (!un) fail(`Esperaba un tipo (int, float…) y hay «${peek().v}».`)
    if (word('const')) { fixed = true; p++ }
    if (un) type = type === 'long' ? 'ulong' : type === 'char' ? 'byte' : 'uint'
    if (is('*') || is('&')) fail('Los punteros y las referencias («*», «&») todavía no los entiendo.')
    return { type, fixed, stat }
  }

  const find = (name: string): Var | undefined => {
    for (let i = scopes.length - 1; i >= 0; i--) if (scopes[i].has(name)) return scopes[i].get(name)
  }
  const unknown = (name: string, line: number, calling = false): never => {
    const known = [...scopes.flatMap((s) => [...s.keys()]), ...fns.keys(), ...Object.keys(BUILTINS), ...Object.keys(words), 'Serial', 'if', 'for', 'while', 'else', 'return', 'int', 'float', 'void']
    const twin = known.find((k) => k !== name && k.toLowerCase() === name.toLowerCase())
    if (twin) fail(`No existe «${name}», pero sí «${twin}». Las mayúsculas cuentan.`, line)
    return fail(calling ? `No conozco la función «${name}».` : `No conozco «${name}». Antes de usarla hay que crearla, por ejemplo: int ${name} = 0;`, line)
  }
  const load = (v: Var, line: number) => emit(v.global ? 'ldg' : 'ldl', line, v.at)
  const store = (v: Var, line: number) => emit(v.global ? 'stg' : 'stl', line, v.at)
  const conv = (from: Scalar, to: Scalar, line: number) => {
    if (from === to || to === 'Servo') return
    if ((from === 'String') !== (to === 'String') && to !== 'String') fail('Aquí hace falta un número y hay un texto.', line)
    if (from === 'void') fail('Eso no devuelve ningún valor que se pueda usar.', line)
    emit('conv', line, to, from)
  }
  const scalar = (t: Type, line: number): Scalar => (typeof t === 'string' ? t : fail('Falta decir qué casilla de la lista quieres, por ejemplo [0].', line))

  // ---------- Expresiones ----------
  function expr(): Type { return assignment() }

  function assignment(): Type {
    const from = p
    const start = here()
    const line = peek().line
    if (peek().k === 'id' && !typeAhead()) {
      const name = peek().v
      const v = find(name)
      const next = peek(1)
      if (v && next.k === 'op') {
        const set = /^(=|\+=|-=|\*=|\/=|%=|&=|\|=|\^=|<<=|>>=)$/
        if (set.test(next.v)) {
          if (v.fixed) fail(`«${name}» es const: no se puede cambiar.`, line)
          if (typeof v.type !== 'string') fail('A una lista no se le puede dar un valor entero: hay que ir casilla a casilla.', line)
          p += 2
          const own = v.type as Scalar
          if (next.v !== '=') load(v, line)
          const r = scalar(assignment(), line)
          const t = next.v === '=' ? r : binary(next.v.slice(0, -1), own, r, line)
          conv(t, own, line)
          store(v, line)
          return own
        }
        if (is('[', 1)) {
          p += 2
          load(v, line)
          if (typeof v.type === 'string') fail(`«${name}» no es una lista.`, line)
          const of = (v.type as { of: Scalar }).of
          conv(scalar(expr(), line), 'long', line)
          need(']', 'Falta cerrar el corchete «]».')
          const s = peek()
          if (s.k === 'op' && set.test(s.v)) {
            if (v.fixed) fail(`«${name}» es const: no se puede cambiar.`, line)
            p++
            if (s.v !== '=') { emit('dup2', line); emit('ldx', line) }
            const r = scalar(assignment(), line)
            conv(s.v === '=' ? r : binary(s.v.slice(0, -1), of, r, line), of, line)
            emit('stx', line)
            return of
          }
          if (is('++') || is('--')) {
            p++
            emit('dup2', line); emit('ldx', line); emit('const', line, 1)
            conv(binary(s.v[0], of, 'int', line), of, line)
            emit('stx', line)
            return of
          }
          // Era una lectura: se deshace y sigue el camino normal.
          p = from
          out.length = start
        }
      }
    }
    const a = ternary()
    if (is('=')) fail('A la izquierda del «=» tiene que haber una variable. Para comparar se usa «==».')
    return a
  }
  function ternary(): Type {
    const line = peek().line
    const c = binaryLevel(0)
    if (!take('?')) return c
    truth(c, line)
    const no = emit('jz', line)
    const a = scalar(expr(), line)
    const patch = emit('conv', line)
    const end = emit('jmp', line)
    need(':', 'En «condición ? a : b» falta la parte de los dos puntos.')
    no.a = here()
    const b = scalar(ternary(), line)
    const t = a === b ? a : a === 'String' || b === 'String' ? 'String' : wider(a, b)
    patch.a = t; patch.b = a
    emit('conv', line, t, b)
    end.a = here()
    return t
  }
  const truth = (t: Type, line: number) => { if (scalar(t, line) === 'String' || t === 'void') fail('Aquí hace falta algo que sea verdadero o falso.', line) }

  function binary(op: string, a: Scalar, b: Scalar, line: number): Scalar {
    if (a === 'void' || b === 'void') fail('Una de las partes no devuelve ningún valor.', line)
    if (a === 'String' || b === 'String') {
      if (op === '+') { emit('+', line, a, b); return 'String' }
      if (op === '==' || op === '!=') { emit(op, line); return 'bool' }
      fail(`Con textos no se puede usar «${op}».`, line)
    }
    const t = wider(a, b)
    if (['==', '!=', '<', '>', '<=', '>='].includes(op)) { emit(op as Op, line); return 'bool' }
    if (t === 'float' && ['%', '&', '|', '^', '<<', '>>'].includes(op)) fail(`«${op}» solo funciona con números enteros.`, line)
    if (op === '<<' || op === '>>') { const l = wider(a, 'int'); emit(op, line, l); emit('conv', line, l, 'long'); return l }
    emit(op === '/' && t !== 'float' ? 'idiv' : (op as Op), line, t)
    if (op !== '%' && op !== '/') emit('conv', line, t, 'long')
    return t
  }

  function binaryLevel(level: number): Type {
    if (level === PRECEDENCE.length) return unary()
    let a = binaryLevel(level + 1)
    while (peek().k === 'op' && PRECEDENCE[level].includes(peek().v)) {
      const { v: op, line } = tokens[p++]
      if (op === '&&' || op === '||') {
        truth(a, line)
        const j = emit(op === '&&' ? 'jzk' : 'jnzk', line)
        truth(binaryLevel(level + 1), line)
        emit('conv', line, 'bool', 'int')
        j.a = here()
        a = 'bool'
        continue
      }
      const l = scalar(a, line)
      a = binary(op, l, scalar(binaryLevel(level + 1), line), line)
    }
    return a
  }

  function unary(): Type {
    const { line } = peek()
    if (is('++') || is('--')) {
      const op = tokens[p++].v[0]
      const name = tokens[p++]
      const v = name.k === 'id' ? find(name.v) : undefined
      if (!v || typeof v.type !== 'string') return fail(`«${op}${op}» solo funciona con variables.`, line)
      if (v.fixed) fail(`«${name.v}» es const: no se puede cambiar.`, line)
      load(v, line); emit('const', line, 1)
      conv(binary(op, v.type, 'int', line), v.type, line)
      store(v, line)
      return v.type
    }
    if (take('!')) { truth(unary(), line); emit('not', line); return 'bool' }
    if (take('-')) {
      const t = wider(scalar(unary(), line), 'int')
      emit('neg', line); emit('conv', line, t, 'long')
      return t
    }
    if (take('+')) return unary()
    if (take('~')) { const t = wider(scalar(unary(), line), 'int'); emit('bnot', line); emit('conv', line, t, 'long'); return t }
    if (is('(') && peek(1).k === 'id' && (peek(1).v in TYPES || peek(1).v === 'unsigned')) {
      p++
      const { type } = readType()
      need(')')
      conv(scalar(unary(), line), type, line)
      return type
    }
    return primary()
  }

  function args(line: number, name: string, want: string[]): Scalar[] {
    need('(', `A «${name}» le faltan los paréntesis: ${name}(…).`)
    const got: Scalar[] = []
    while (!is(')')) {
      const w = want[got.length]
      if (got.length >= want.length) fail(`«${name}» lleva ${want.length === 0 ? 'los paréntesis vacíos' : `${want.length} ${want.length === 1 ? 'dato' : 'datos'} como mucho`}.`, line)
      const t = scalar(expr(), line)
      const type = w.replace('?', '')
      // Un float se imprime con los decimales que se pidan; lo demás ya sale escrito como texto.
      const print = name.startsWith('Serial.print') && got.length === 0
      if (print && t !== 'float' && !is(',')) conv(t, 'String', line)
      else if (type !== '*') conv(t, type as Scalar, line)
      got.push(type === '*' ? t : (type as Scalar))
      if (!take(',')) break
    }
    need(')', `Falta cerrar el paréntesis de «${name}».`)
    const least = want.filter((w) => !w.startsWith('?')).length
    if (got.length < least) fail(`A «${name}» le ${least - got.length === 1 ? 'falta un dato' : `faltan ${least - got.length} datos`}: lleva ${least}.`, line)
    return got
  }
  function builtin(name: string, line: number): Type {
    const [want, back] = BUILTINS[name]
    const got = args(line, name.replace('Servo.', ''), want)
    emit('sys', line, name, got.length)
    if (back !== 'same') return back
    const t = got.reduce((a, b) => wider(a, b))
    emit('conv', line, t, 'float')
    return t
  }

  function primary(): Type {
    const t = tokens[p++]
    const { line } = t
    if (t.k === 'num') { emit('const', line, t.n); return t.t! }
    if (t.k === 'str') {
      let s = t.v
      while (peek().k === 'str') s += tokens[p++].v
      emit('const', line, s)
      return 'String'
    }
    if (t.k === 'op' && t.v === '(') { const x = expr(); need(')'); return x }
    if (t.k !== 'id') return fail(t.k === 'end' ? 'El programa se acaba a medias.' : `Aquí esperaba un valor y hay «${t.v}».`, line)
    if (t.v === 'true' || t.v === 'false') { emit('const', line, t.v === 'true' ? 1 : 0); return 'bool' }
    if (t.v === 'sizeof') {
      need('(')
      const v = find(peek().v) ?? unknown(peek().v, line)
      p++
      const item = take('[')
      if (item) { while (!take(']')) p++ }
      need(')')
      emit('const', line, typeof v.type === 'string' ? BYTES[v.type] : BYTES[v.type.of] * (item ? 1 : v.type.n))
      return 'uint'
    }
    if (t.v === 'Serial') {
      need('.', 'Después de Serial va un punto: Serial.println(…).')
      const m = tokens[p++]
      if (!(`Serial.${m.v}` in BUILTINS)) unknown(m.v, line, true)
      return builtin(`Serial.${m.v}`, line)
    }
    const v = find(t.v)
    if (is('(') && !v) {
      if (t.v in BUILTINS) return builtin(t.v, line)
      const f = fns.get(t.v)
      if (!f) return unknown(t.v, line, true)
      args(line, t.v, f.args as string[])
      emit('call', line, f.index)
      return f.ret
    }
    if (!v) return unknown(t.v, line)
    load(v, line)
    if (v.type === 'Servo') {
      need('.', 'Con un servo se usa el punto: ' + t.v + '.write(90).')
      const m = tokens[p++]
      if (!(`Servo.${m.v}` in BUILTINS)) unknown(m.v, line, true)
      return builtin(`Servo.${m.v}`, line)
    }
    if (typeof v.type !== 'string') {
      if (!take('[')) return v.type
      conv(scalar(expr(), line), 'long', line)
      need(']', 'Falta cerrar el corchete «]».')
      emit('ldx', line)
      return v.type.of
    }
    if (is('++') || is('--')) {
      const op = tokens[p++].v[0]
      if (v.fixed) fail(`«${t.v}» es const: no se puede cambiar.`, line)
      load(v, line); emit('const', line, 1)
      conv(binary(op, v.type, 'int', line), v.type, line)
      store(v, line); emit('pop', line)
    }
    return v.type
  }

  // ---------- Declaraciones y órdenes ----------
  function declare(name: string, v: Var, line: number) {
    const s = scopes[scopes.length - 1]
    if (s.has(name)) fail(`«${name}» ya existe. Para cambiar su valor no se repite el tipo: ${name} = …;`, line)
    s.set(name, v)
  }
  function declaration() {
    const { type, fixed, stat } = readType()
    if (type === 'void') fail('Una variable no puede ser void: void es para funciones que no devuelven nada.')
    const local = scopes.length > 1 && !stat
    const main = out
    if (stat && scopes.length > 1) out = inits // se prepara una sola vez, al arrancar
    do {
      const t = tokens[p++]
      if (t.k !== 'id') fail(`Aquí va el nombre de la variable y hay «${t.v}».`, t.line)
      const v: Var = { type, global: !local, at: local ? slots++ : nGlobals++, fixed }
      maxSlots = Math.max(maxSlots, slots)
      if (take('[')) {
        let n = -1
        if (!is(']')) { const size = tokens[p++]; if (size.k !== 'num') fail('El tamaño de la lista tiene que ser un número.', size.line); n = size.n! }
        need(']')
        let k = 0
        if (take('=')) {
          need('{', 'Los valores de una lista van entre llaves: {1, 2, 3}.')
          while (!is('}')) {
            conv(scalar(expr(), t.line), type, t.line)
            k++
            if (!take(',')) break
          }
          need('}')
        }
        if (n < 0) n = k
        if (k > n) fail(`La lista tiene ${n} casillas y le das ${k} valores.`, t.line)
        emit('list', t.line, n, k)
        v.type = { of: type, n }
      } else if (type === 'Servo') emit('list', t.line, 1, 0)
      else if (take('=')) conv(scalar(assignment(), t.line), type, t.line)
      else if (take('(')) { conv(scalar(expr(), t.line), type, t.line); need(')') }
      else if (local) { declare(t.v, v, t.line); continue }
      else emit('const', t.line, type === 'String' ? '' : 0)
      declare(t.v, v, t.line)
      store(v, t.line)
      emit('pop', t.line)
    } while (take(','))
    out = main
    need(';')
  }

  function block() {
    scopes.push(new Map())
    const keep = slots
    while (!is('}')) {
      if (peek().k === 'end') fail('Falta cerrar una llave «}».')
      statement()
    }
    p++
    scopes.pop()
    slots = keep
  }
  function condition(what: string) {
    need('(', `Después de «${what}» va una condición entre paréntesis.`)
    const line = peek().line
    if (peek().k === 'id' && is('=', 1)) fail('Un solo «=» guarda un valor. Para comparar se usan dos: «==».', line)
    truth(expr(), line)
    need(')', `Falta cerrar el paréntesis de «${what}».`)
    if (is(';') && what !== 'do') fail(`Sobra el punto y coma después de «${what} (…)»: así no haría nada.`, line)
  }
  function statement() {
    const { line } = peek()
    if (take(';')) return
    if (take('{')) return block()
    if (isFunction(p)) fail(`Falta cerrar una llave «}» antes de «${peek(1).v}».`)
    if (typeAhead()) return declaration()
    if (peek().k === 'id') {
      switch (peek().v) {
        case 'if': {
          p++
          condition('if')
          const no = emit('jz', line)
          statement()
          if (word('else')) {
            p++
            const end = emit('jmp', line)
            no.a = here()
            statement()
            end.a = here()
          } else no.a = here()
          return
        }
        case 'while': {
          p++
          const top = here()
          condition('while')
          const no = emit('jz', line)
          const l = { breaks: [no], nexts: [] as Instr[] }
          loops.push(l); statement(); loops.pop()
          emit('jmp', line, top)
          l.nexts.forEach((j) => (j.a = top)); l.breaks.forEach((j) => (j.a = here()))
          return
        }
        case 'do': {
          p++
          const top = here()
          const l = { breaks: [] as Instr[], nexts: [] as Instr[] }
          loops.push(l); statement(); loops.pop()
          if (!word('while')) fail('Un «do» acaba en «while (condición);».')
          p++
          l.nexts.forEach((j) => (j.a = here()))
          condition('do')
          const no = emit('jz', line); emit('jmp', line, top)
          no.a = here(); l.breaks.forEach((j) => (j.a = here()))
          need(';')
          return
        }
        case 'for': {
          p++
          need('(', 'Después de «for» van tres partes entre paréntesis.')
          scopes.push(new Map())
          const keep = slots
          if (typeAhead()) declaration()
          else { if (!is(';')) { expression() } need(';') }
          const top = here()
          const l = { breaks: [] as Instr[], nexts: [] as Instr[] }
          if (!is(';')) { truth(expr(), line); l.breaks.push(emit('jz', line)) }
          need(';')
          const main = out
          const step: Instr[] = (out = [])
          if (!is(')')) do expression(); while (take(','))
          out = main
          need(')', 'Falta cerrar el paréntesis de «for».')
          loops.push(l); statement(); loops.pop()
          l.nexts.forEach((j) => (j.a = here()))
          append(step)
          emit('jmp', line, top)
          l.breaks.forEach((j) => (j.a = here()))
          scopes.pop()
          slots = keep
          return
        }
        case 'switch': {
          p++
          need('(')
          const t = scalar(expr(), line)
          need(')')
          need('{')
          const slot = slots++
          maxSlots = Math.max(maxSlots, slots)
          conv(t, 'long', line); emit('stl', line, slot); emit('pop', line)
          const l = { breaks: [] as Instr[], nexts: loops.at(-1)?.nexts ?? [], sw: true }
          loops.push(l)
          scopes.push(new Map())
          let skip: Instr | null = null
          let first = true
          while (!is('}')) {
            if (peek().k === 'end') fail('Falta cerrar una llave «}».')
            if (word('case') || word('default')) {
              const def = tokens[p++].v === 'default'
              if (def && !skip) fail('Pon «default» al final, después de los «case».', line)
              // De un caso sin «break» se cae al siguiente sin preguntar.
              const through = first ? null : emit('jmp', line)
              first = false
              if (skip) skip.a = here()
              skip = null
              if (!def) { emit('ldl', line, slot); scalar(ternary(), line); emit('==', line); skip = emit('jz', line) }
              if (through) through.a = here()
              need(':', 'Después de cada «case» van dos puntos «:».')
            } else statement()
          }
          p++
          if (skip) skip.a = here()
          l.breaks.forEach((j) => (j.a = here()))
          loops.pop(); scopes.pop()
          return
        }
        case 'break':
        case 'continue': {
          const brk = tokens[p++].v === 'break'
          const l = loops.at(-1)
          if (!l) return fail(`«${brk ? 'break' : 'continue'}» solo tiene sentido dentro de un bucle.`, line)
          ;(brk ? l.breaks : l.nexts).push(emit('jmp', line))
          need(';')
          return
        }
        case 'return': {
          p++
          if (is(';')) {
            if (ret !== 'void') fail('Esta función tiene que devolver un valor: return algo;', line)
            emit('const', line, 0)
          } else {
            if (ret === 'void') fail('Esta función es void: no puede devolver nada.', line)
            conv(scalar(expr(), line), ret, line)
          }
          emit('ret', line)
          need(';')
          return
        }
        case 'else': fail('Este «else» no tiene un «if» justo antes. ¿Sobra un punto y coma o una llave?')
      }
    }
    expression()
    need(';')
  }
  function expression() {
    const { line } = peek()
    expr()
    emit('pop', line)
  }

  /** Una función se reconoce porque acaba en `) {`; `int a(3);` es una variable. */
  function isFunction(i: number): boolean {
    if (tokens[i].k !== 'id' || !(tokens[i].v in TYPES) || tokens[i + 1]?.k !== 'id' || tokens[i + 2]?.v !== '(') return false
    let q = i + 3
    while (q < tokens.length && tokens[q].v !== ')') q++
    return tokens[q + 1]?.v === '{'
  }

  // Primero se apuntan las funciones: en Arduino se pueden usar antes de escribirlas.
  let depth = 0
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].v === '{' && tokens[i].k === 'op') depth++
    if (tokens[i].v === '}' && tokens[i].k === 'op') depth--
    if (depth || !isFunction(i)) continue
    const un = tokens[i - 1]?.v === 'unsigned'
    const base = TYPES[tokens[i].v]
    const name = tokens[i + 1]
    if (fns.has(name.v)) fail(`La función «${name.v}» está escrita dos veces.`, name.line)
    if (name.v in BUILTINS) fail(`«${name.v}» ya es una función de Arduino: ponle otro nombre a la tuya.`, name.line)
    p = i + 3
    const list: Type[] = []
    while (!is(')') && peek().k !== 'end') { const { type } = readType(); if (type === 'void') break; list.push(type); p++; if (!take(',')) break }
    fns.set(name.v, { index: fns.size, ret: un ? (base === 'long' ? 'ulong' : 'uint') : base, args: list, at: 0, slots: 0, line: name.line })
  }
  p = 0

  while (peek().k !== 'end') {
    if (take(';')) continue
    if (is('}')) fail('Sobra una llave «}».')
    if (!typeAhead() && ['struct', 'class', 'enum', 'typedef', 'template', 'union'].includes(peek().v)) fail(`«${peek().v}» es para inventar tipos nuevos, y todavía no lo entiendo. Usa variables sueltas o listas.`)
    if (!typeAhead()) fail(peek().k === 'id' ? `«${peek().v}» está fuera de setup() y de loop(). Las órdenes van dentro de una de las dos.` : `Aquí sobra «${peek().v}».`)
    // ¿Función o variable?
    const from = p
    const { type } = readType()
    const f = peek().k === 'id' && is('(', 1) ? fns.get(peek().v) : undefined
    if (!f) { p = from; out = inits; declaration(); continue }
    const name = tokens[p].v
    p += 2
    ret = type
    slots = maxSlots = 0
    out = ops
    f.at = here()
    scopes = [globals, new Map()]
    while (!is(')')) { const a = readType(); if (a.type === 'void') break; declare(tokens[p].v, { type: a.type, global: false, at: slots++, fixed: a.fixed }, tokens[p].line); p++; if (!take(',')) break }
    need(')')
    maxSlots = slots
    need('{', `Después de ${name}() va una llave «{».`)
    block()
    emit('const', tokens[p - 1].line, ret === 'String' ? '' : 0)
    emit('ret', tokens[p - 1].line)
    f.slots = maxSlots
    scopes = [globals]
  }
  for (const n of ['setup', 'loop']) if (!fns.has(n)) fail(`Falta la función ${n}(). Todo programa de Arduino lleva setup() y loop().`, 1)

  const init = ops.length
  out = ops
  append(inits)
  ops.push({ op: 'const', a: 0, line: 0 }, { op: 'ret', line: 0 })
  const list = [...fns.entries()].map(([name, f]) => ({ name, at: f.at, args: f.args.length, slots: f.slots }))
  return { fns: list, ops, globals: nGlobals, init, setup: list.findIndex((f) => f.name === 'setup'), loop: list.findIndex((f) => f.name === 'loop') }
}
