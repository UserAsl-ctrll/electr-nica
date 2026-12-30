/** La hoja de montaje se lleva a la tienda y a la mesa: lo que dice tiene que poder comprarse y medirse. */
import { expect, it } from 'vitest'
import { evaluate } from '../src/circuit/run'
import { sheet } from '../src/circuit/sheet'
import { PRACTICES, solved } from '../src/practices'

const sheetOf = (id: string) => {
  const p = PRACTICES.find((x) => x.practice.id === id)!.practice
  return sheet(solved(p), evaluate(solved(p), p.bench))
}

it.each(PRACTICES.map((p) => p.practice.id))('%s: medidas al alcance de un multímetro', (id) => {
  const s = sheetOf(id)
  for (const m of s.measures) expect(m.value).not.toMatch(/ [pnµ]V$|—/)
  expect(s.connections.map((c) => c.name)).not.toContain('Nudo 0')
})

it('no manda un electrolítico donde la tensión cambia de sentido', () => {
  expect(sheetOf('separador').bom.find((b) => b.refs.includes('C1'))!.note).toMatch(/película/)
})

it('dice en qué pata va el negativo de un electrolítico', () => {
  expect(sheetOf('chispazo').bom.find((b) => b.refs.includes('C1'))!.note).toMatch(/pata 2/)
})
