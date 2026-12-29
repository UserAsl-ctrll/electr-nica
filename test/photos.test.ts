/** Cada práctica necesita su macro y su punto en la foto del aparato. Se generan en `render/`. */
import { existsSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { DEVICES } from '../src/practices'

const at = (path: string) => new URL(`../src/assets/${path}`, import.meta.url)
const spots = JSON.parse(readFileSync(at('puntos.json'), 'utf8'))

it.each(DEVICES.map((d) => [d.id, d] as const))('%s tiene todas sus fotos', (id, d) => {
  expect(existsSync(at(`aparatos/${id}.webp`))).toBe(true)
  expect(Object.keys(spots[id]).sort()).toEqual(d.practices.map((p) => p.id).sort())
  for (const p of d.practices) {
    expect(existsSync(at(`piezas/${p.id}.webp`)), p.id).toBe(true)
    for (const v of spots[id][p.id]) expect(v > 0.02 && v < 0.98, p.id).toBe(true)
  }
})

it('las piezas del cajón tienen foto', () => {
  const kinds = new Set(DEVICES.flatMap((d) => d.practices.flatMap((p) => p.tray)))
  for (const k of kinds) if (k !== 'GND') expect(existsSync(at(`componentes/${k}.webp`)), k).toBe(true)
})
