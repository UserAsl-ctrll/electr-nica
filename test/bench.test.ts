/** La mesa en 3D y la ficha del Arduino: que cada patilla del circuito tenga su punto, y cada dato su sitio. */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { compile } from '../src/arduino/compile'
import { KIT } from '../src/arduino/kit'
import { findMission, MISSIONS } from '../src/arduino/missions'
import { BOARDS, QUIZ, USES } from '../src/arduino/sheet'
import { UNO_PINS, UNO_WORDS } from '../src/arduino/uno'
import { decode } from '../src/ui/stage'

const model = (id: string) => decode(new Uint8Array(readFileSync(`src/assets/modelos/${id}.bin`)))

describe('mesa en 3D', () => {
  it('el Arduino tiene un punto donde enchufar en cada patilla', async () => {
    const { head } = await model('uno')
    for (const p of UNO_PINS) expect(head.marks![p.id], p.id).toHaveLength(3)
  })

  it('cada pieza del cajón tiene su modelo y un punto por pata', async () => {
    const { head, meshes } = await model('mesa')
    for (const k of Object.values(KIT)) for (const name of k.colors ? k.colors.map((c) => `${k.model}-${c}`) : [k.model]) {
      expect(meshes.some((m) => m.piece === name), name).toBe(true)
      for (const pin of Object.keys(k.pins)) expect(head.marks![`${name}.${pin}`], `${name}.${pin}`).toHaveLength(3)
    }
  })

  it('en los montajes ninguna pieza se pone encima de la placa ni de otra', () => {
    for (const m of MISSIONS) m.parts.forEach((p, i) => {
      expect(Math.abs(p.x) < 34 && Math.abs(p.y) < 27, `${m.id}: ${p.id} sobre la placa`).toBe(false)
      for (const q of m.parts.slice(0, i)) expect(Math.hypot(p.x - q.x, p.y - q.y), `${m.id}: ${p.id} y ${q.id}`).toBeGreaterThan(8)
    })
  })
})

describe('ficha del Arduino', () => {
  it('los enlaces llevan a montajes que existen', () => {
    for (const u of USES) if (u.mission) expect(findMission(u.mission), u.mission).toBeTruthy()
  })
  it('cada pregunta tiene una respuesta y opciones distintas', () => {
    for (const q of QUIZ) {
      expect(q.options[q.right], q.ask).toBeTruthy()
      expect(new Set(q.options).size).toBe(q.options.length)
    }
    expect(new Set(BOARDS.map((b) => b.name)).size).toBe(BOARDS.length)
  })
  it('los programas de los montajes y de los retos compilan', () => {
    for (const m of MISSIONS) for (const c of [m.code, m.dare.code]) if (c) expect(() => compile(c, UNO_WORDS), m.id).not.toThrow()
  })
})
