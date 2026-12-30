/** Ejecuta un programa ya traducido. Se para en cada orden que toca el mundo para que el circuito se ponga al día. */
import { ProgramError, type Code, type Scalar, type Value } from './compile'

/** Lo que cuesta cada instrucción en un ATmega328P a 16 MHz, en segundos, contado por lo alto. */
const TICK = 0.4e-6
const PURE = new Set(['millis', 'micros', 'map', 'constrain', 'min', 'max', 'abs', 'sq', 'sqrt', 'pow', 'sin', 'cos', 'log', 'round', 'random', 'randomSeed', 'F', 'String', 'isnan', 'delay', 'delayMicroseconds'])

/** Guarda un número como lo haría la placa: con los bits que tiene, y dando la vuelta si no cabe. */
export function fit(v: number, t: Scalar): number {
  switch (t) {
    case 'bool': return v ? 1 : 0
    case 'byte': return v & 255
    case 'char': return (v << 24) >> 24
    case 'int': return (Math.trunc(v) << 16) >> 16
    case 'uint': return Math.trunc(v) & 65535
    case 'long': return Math.trunc(v) | 0
    case 'ulong': return Math.trunc(v) >>> 0
    case 'float': return Math.fround(v)
    default: return v
  }
}
export const text = (v: Value, t: Scalar, digits = 2): string =>
  typeof v === 'string' ? v : t === 'char' ? String.fromCharCode(v as number) : t === 'float' ? (v as number).toFixed(digits) : String(v)

export interface Request {
  name: string
  args: Value[]
  line: number
}

export class Vm {
  /** Reloj del chip, en segundos desde que arrancó. */
  t = 0
  line = 0
  /** Orden que espera a que la placa la cumpla. */
  pending: Request | null = null
  private pc = 0
  private fp = 0
  private readonly stack: Value[] = []
  private locals: Value[] = []
  private readonly frames: { pc: number; fp: number; top: number }[] = []
  private readonly globals: Value[]
  private top = 0
  private seed = 1
  private phase: 'init' | 'setup' | 'loop' = 'init'

  constructor(private readonly code: Code, private readonly t0 = 0) {
    this.t = t0
    this.globals = new Array(code.globals).fill(0)
    this.frames.push({ pc: -1, fp: 0, top: 0 })
    this.pc = code.init
  }

  /** Entrega la respuesta de la orden pendiente. */
  resume(value: Value, cost: number) {
    this.pending = null
    this.stack.push(value)
    this.t += cost
  }

  private enter(index: number) {
    const f = this.code.fns[index]
    if (this.frames.length > 150) throw new ProgramError(`«${f.name}» se llama a sí misma sin parar y se acaba la memoria.`, this.line)
    this.frames.push({ pc: this.pc, fp: this.fp, top: this.top })
    this.fp = this.top
    this.top += f.slots
    for (let i = this.fp + f.args; i < this.top; i++) this.locals[i] = 0
    for (let i = f.args - 1; i >= 0; i--) this.locals[this.fp + i] = this.stack.pop()!
    this.pc = f.at
  }

  /** Corre hasta el instante `until` o hasta la siguiente orden que toca el mundo. */
  run(until: number): 'io' | 'time' {
    const { ops } = this.code
    const s = this.stack
    while (this.t < until) {
      const o = ops[this.pc++]
      this.t += TICK
      this.line = o.line
      switch (o.op) {
        case 'const': s.push(o.a); break
        case 'pop': s.pop(); break
        case 'ldg': s.push(this.globals[o.a]); break
        case 'stg': this.globals[o.a] = s[s.length - 1]; break
        case 'ldl': s.push(this.locals[this.fp + o.a]); break
        case 'stl': this.locals[this.fp + o.a] = s[s.length - 1]; break
        case 'dup2': s.push(s[s.length - 2], s[s.length - 1]); break
        case 'list': {
          const list: Value[] = new Array(o.a).fill(0)
          for (let i = o.b - 1; i >= 0; i--) list[i] = s.pop()!
          s.push(list)
          break
        }
        case 'ldx': {
          const i = s.pop() as number
          const list = s.pop() as Value[]
          if (!(i in list)) this.outside(i, list.length, o.line)
          s.push(list[i])
          break
        }
        case 'stx': {
          const v = s.pop()!
          const i = s.pop() as number
          const list = s.pop() as Value[]
          if (!(i in list)) this.outside(i, list.length, o.line)
          list[i] = v
          s.push(v)
          break
        }
        case '+': {
          const b = s.pop()!
          const a = s.pop()!
          s.push(o.b ? text(a, o.a) + text(b, o.b) : (a as number) + (b as number))
          break
        }
        case 'not': s.push(s.pop() ? 0 : 1); break
        case 'neg': s.push(-(s.pop() as number)); break
        case 'bnot': s.push(~(s.pop() as number)); break
        case 'conv': {
          const v = s.pop()!
          s.push(o.a === 'String' ? text(v, o.b) : fit(v as number, o.a))
          break
        }
        case 'jmp': this.pc = o.a; break
        case 'jz': if (!s.pop()) this.pc = o.a; break
        case 'jzk': if (!s[s.length - 1]) this.pc = o.a; else s.pop(); break
        case 'jnzk': if (s[s.length - 1]) { s[s.length - 1] = 1; this.pc = o.a } else s.pop(); break
        case 'call': this.enter(o.a); break
        case 'ret': {
          const f = this.frames.pop()!
          this.pc = f.pc
          this.fp = f.fp
          this.top = f.top
          if (f.pc >= 0) break
          s.length = 0
          this.phase = this.phase === 'init' ? 'setup' : 'loop'
          this.pc = -1
          this.enter(this.phase === 'setup' ? this.code.setup : this.code.loop)
          break
        }
        case 'sys': {
          const args = s.splice(s.length - o.b, o.b)
          if (PURE.has(o.a)) s.push(this.pure(o.a, args as number[]))
          else {
            // Los métodos de un servo llevan debajo el propio servo.
            if ((o.a as string).startsWith('Servo.')) args.unshift(s.pop()!)
            this.pending = { name: o.a, args, line: o.line }
            return 'io'
          }
          break
        }
        default: {
          const b = s.pop() as number
          const a = s.pop() as number
          s.push(this.math(o.op, a, b, o.a, o.line))
        }
      }
    }
    return 'time'
  }

  private outside(i: number, n: number, line: number): never {
    throw new ProgramError(`Pides la casilla ${i} de una lista de ${n}: van de la 0 a la ${n - 1}.`, line)
  }
  private math(op: string, a: number, b: number, t: Scalar, line: number): number {
    switch (op) {
      case '-': return a - b
      case '*': return t === 'long' || t === 'ulong' ? Math.imul(a, b) : a * b
      case '/': return Math.fround(a / b)
      case 'idiv':
      case '%':
        if (b === 0) throw new ProgramError('División entre cero.', line)
        return op === '%' ? a % b : Math.trunc(a / b)
      case '&': return a & b
      case '|': return a | b
      case '^': return a ^ b
      case '<<': return a << b
      case '>>': return t === 'ulong' || t === 'uint' ? a >>> b : a >> b
      case '==': return a === b ? 1 : 0
      case '!=': return a !== b ? 1 : 0
      case '<': return a < b ? 1 : 0
      case '>': return a > b ? 1 : 0
      case '<=': return a <= b ? 1 : 0
      default: return a >= b ? 1 : 0
    }
  }

  private pure(name: string, a: number[]): Value {
    const us = (this.t - this.t0) * 1e6
    switch (name) {
      case 'millis': return Math.floor(us / 1000 + 1e-6) >>> 0
      case 'micros': return (Math.floor(us / 4) * 4) >>> 0
      case 'delay': this.t += a[0] / 1e3; return 0
      case 'delayMicroseconds': this.t += a[0] / 1e6; return 0
      case 'map': {
        if (a[2] === a[1]) return a[3]
        return Math.trunc(((a[0] - a[1]) * (a[4] - a[3])) / (a[2] - a[1])) + a[3]
      }
      case 'constrain': return a[0] < a[1] ? a[1] : a[0] > a[2] ? a[2] : a[0]
      case 'min': return Math.min(a[0], a[1])
      case 'max': return Math.max(a[0], a[1])
      case 'abs': return Math.abs(a[0])
      case 'sq': return a[0] * a[0]
      case 'sqrt': return Math.fround(Math.sqrt(a[0]))
      case 'pow': return Math.fround(a[0] ** a[1])
      case 'sin': return Math.fround(Math.sin(a[0]))
      case 'cos': return Math.fround(Math.cos(a[0]))
      case 'log': return Math.fround(Math.log(a[0]))
      case 'round': return Math.round(a[0])
      case 'isnan': return Number.isNaN(a[0]) ? 1 : 0
      case 'randomSeed': this.seed = a[0] || 1; return 0
      case 'random': {
        const [lo, hi] = a.length > 1 ? a : [0, a[0]]
        this.seed = (Math.imul(this.seed, 48271) >>> 0) % 2147483647 || 1
        return hi > lo ? lo + (this.seed % (hi - lo)) : lo
      }
      default: return a[0]
    }
  }
}
