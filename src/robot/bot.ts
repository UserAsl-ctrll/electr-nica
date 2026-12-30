/**
 * Robot de dos ruedas motrices y una rueda loca, sobre suelo plano o en cuesta.
 * Todo rozamiento es un impulso con tope: intenta parar el deslizamiento sin pasar de su fuerza máxima.
 * Así salen solos el arranque, la parada en seco y el patinazo de las ruedas.
 */
import { MOTORS } from '../circuit/catalog'
import type { Bot } from './types'

export type { Bot }

export const BOT: Bot = {
  m: 0.3, inertia: 5e-4, r: 0.016, track: 0.09, mu: 0.6, load: 0.8, muC: 0.1, castor: 0.035, ahead: 0.04, apart: 0.026,
}
export const MOTOR = MOTORS.N20
const G = 9.81

export interface State {
  x: number
  y: number
  /** Hacia dónde mira. */
  th: number
  /** Velocidad de avance y de giro del cuerpo. */
  v: number
  w: number
  /** Velocidad de cada rueda, en rad/s. */
  wl: number
  wr: number
}
export const rest = (): State => ({ x: 0, y: 0, th: 0, v: 0, w: 0, wl: 0, wr: 0 })

const lim = (x: number, max: number) => Math.max(-max, Math.min(max, x))

/** Avanza `h` segundos con esas corrientes en los motores. `slope`: inclinación del suelo hacia +x, en radianes. */
export function step(s: State, iL: number, iR: number, h: number, bot: Bot = BOT, slope = 0): State {
  const { kt, tc, j } = MOTOR
  const { m, inertia: I, r, track, load } = bot
  const c = track / 2
  let wl = s.wl + (h * kt * iL) / j
  let wr = s.wr + (h * kt * iR) / j
  let v = s.v - h * G * Math.sin(slope) * Math.cos(s.th)
  let w = s.w
  const weight = m * G * Math.cos(slope)
  const share = 1 / ((r * r) / j + 1 / m + (c * c) / I)
  const grip = (h * bot.mu * weight * load) / 2
  const dry = h * tc
  const drag = h * bot.muC * weight * (1 - load)
  let [gl, gr, tl, tr, cx, cz] = [0, 0, 0, 0, 0, 0]
  for (let k = 0; k < 20; k++) {
    let a = lim(gl + (r * wl - v + c * w) * share, grip) // agarre izquierdo
    wl -= ((a - gl) * r) / j
    v += (a - gl) / m
    w -= ((a - gl) * c) / I
    gl = a
    a = lim(gr + (r * wr - v - c * w) * share, grip) // agarre derecho
    wr -= ((a - gr) * r) / j
    v += (a - gr) / m
    w += ((a - gr) * c) / I
    gr = a
    a = lim(tl - wl * j, dry) // reductora izquierda
    wl += (a - tl) / j
    tl = a
    a = lim(tr - wr * j, dry) // reductora derecha
    wr += (a - tr) / j
    tr = a
    a = lim(cx - v * m, drag) // rueda loca, al avanzar
    v += (a - cx) / m
    cx = a
    a = lim(cz - w * I, drag * bot.castor) // rueda loca, al girar
    w += (a - cz) / I
    cz = a
  }
  const go = (s.v + v) / 2
  const mid = s.th + (h * (s.w + w)) / 4
  return { x: s.x + h * go * Math.cos(mid), y: s.y + h * go * Math.sin(mid), th: s.th + (h * (s.w + w)) / 2, v, w, wl, wr }
}
