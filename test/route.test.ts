import { expect, it } from 'vitest'
import { route } from '../src/circuit/route'
import { PRACTICES, solved } from '../src/practices'

it.each(PRACTICES.map((p) => [p.practice.id, p.practice] as const))('las pistas de %s solo van en horizontal o vertical', (_, p) => {
  for (const c of [p.start, solved(p)])
    for (const path of route(c).paths)
      for (let i = 1; i < path.length; i++) expect(Math.abs(path[i][0] - path[i - 1][0]) + Math.abs(path[i][1] - path[i - 1][1])).toBe(1)
})
