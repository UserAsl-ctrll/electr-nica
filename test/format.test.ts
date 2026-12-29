import { expect, it } from 'vitest'
import { capCode, colorBands, E24, fmt, nearest, parseValue, series } from '../src/circuit/format'
import { nextExam } from '../src/progress/store'

it('entiende los valores como se escriben en el taller', () => {
  expect(parseValue('4k7')).toBeCloseTo(4700)
  expect(parseValue('4,7 kΩ')).toBeCloseTo(4700)
  expect(parseValue('220')).toBe(220)
  expect(parseValue('100n')).toBeCloseTo(1e-7, 12)
  expect(parseValue('10 µF')).toBeCloseTo(1e-5, 10)
  expect(parseValue('2R2')).toBeCloseTo(2.2)
  expect(parseValue('30%')).toBe(30)
  expect(parseValue('hola')).toBeNaN()
})
it('escribe con prefijo y coma decimal', () => {
  expect(fmt(0.0047, 'A')).toBe('4,7 mA')
  expect(fmt(1000, 'Ω')).toBe('1 kΩ')
  expect(fmt(NaN, 'V')).toBe('—')
})
it('lo que escribe lo vuelve a leer', () => {
  for (const v of series(E24, 1, 10e6)) expect(parseValue(fmt(v, 'Ω'))).toBeCloseTo(v, 3)
})
it('marca las piezas como en la realidad', () => {
  expect(colorBands(220)).toEqual(['rojo', 'rojo', 'marrón', 'oro'])
  expect(colorBands(4700)).toEqual(['amarillo', 'violeta', 'rojo', 'oro'])
  expect(colorBands(4.7)).toEqual(['amarillo', 'violeta', 'oro', 'oro'])
  expect(colorBands(1e6)).toEqual(['marrón', 'negro', 'verde', 'oro'])
  expect(capCode(100e-9)).toBe('104')
  expect(capCode(22e-12)).toBe('220')
  expect(nearest(series(E24, 1, 10e6), 233)).toBe(240)
})
it('espacia los repasos al acertar y los acerca al fallar', () => {
  const day = new Date(2026, 0, 10)
  expect(nextExam(0, true, day)).toEqual({ level: 1, due: '2026-01-11' })
  expect(nextExam(2, true, day)).toEqual({ level: 3, due: '2026-01-17' })
  expect(nextExam(4, false, day)).toEqual({ level: 0, due: '2026-01-11' })
})
