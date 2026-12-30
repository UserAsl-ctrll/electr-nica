import { readFileSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { findLesson, lessonKey } from '../src/lessons'
import { blocking, missing, MODELS, teardown } from '../src/models'
import { findPractice } from '../src/practices'
import { decode } from '../src/ui/stage'

describe.each(Object.values(MODELS))('modelo 3D: $id', (m) => {
  const file = `src/assets/modelos/${m.id}.bin`
  const ids = m.pieces.map((p) => p.id)

  it('tiene en 3D exactamente las piezas que explica, y es ligero', async () => {
    const { head, meshes } = await decode(new Uint8Array(readFileSync(file)))
    expect([...new Set(meshes.map((x) => x.piece))].sort()).toEqual([...ids].sort())
    for (const x of meshes) {
      expect(Math.max(...x.index.slice(0, 3000))).toBeLessThan(x.vertices)
      expect(Math.max(...x.slot.slice(0, 3000))).toBeLessThan(head.palette.length)
    }
    expect(meshes.reduce((n, x) => n + x.indices / 3, 0)).toBeLessThan(80_000)
    expect(statSync(file).size).toBeLessThan(700_000)
  })

  it('enlaza prácticas del mismo aparato y lecciones que existen', () => {
    for (const p of m.pieces) {
      if (p.practice) expect(findPractice(p.practice)?.device.id, p.id).toBe(m.id)
      if (p.lesson) expect(findLesson(lessonKey(p.lesson)), `${p.id}: ${p.lesson}`).toBeTruthy()
    }
  })

  it('cada pieza se apoya en otras que van antes', () => {
    m.pieces.forEach((p, i) => {
      for (const n of [...(p.needs ?? []), ...(p.on ? [p.on] : [])]) expect(ids.slice(0, i), p.id).toContain(n)
    })
  })

  it('se desmonta entero y se vuelve a montar en su orden', () => {
    const off = new Set<string>()
    for (const id of teardown(m)) {
      expect(blocking(m, off, id), id).toEqual([])
      off.add(id)
    }
    expect(off.size).toBe(ids.length - 1)
    for (const p of m.pieces.filter((x) => x.id !== m.base)) {
      expect(missing(m, off, p), p.id).toEqual([])
      off.delete(p.id)
    }
    expect(off.size).toBe(0)
  })

  it('las pistas no dicen el nombre de la pieza y dan para una ronda', () => {
    const asked = m.pieces.filter((p) => p.clue)
    expect(asked.length).toBeGreaterThanOrEqual(8)
    for (const p of asked) expect(p.clue!.toLowerCase()).not.toContain(p.name.toLowerCase())
  })
})
