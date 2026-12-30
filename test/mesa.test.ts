import { describe, expect, it } from 'vitest'
import { finished, GLANCE, MISSIONS, watcher, type Goal, type Mission } from '../src/arduino/missions'
import { KIT } from '../src/arduino/kit'
import { Table, type Build } from '../src/arduino/table'
import { UNO_PINS } from '../src/arduino/uno'
import { findLesson, lessonKey } from '../src/lessons'

function play(m: Mission, build: Build, code: string | null, goals: Goal[], seconds = 9) {
  const t = new Table(build, code)
  const watch = watcher(goals)
  const todo = [...(m.play ?? [])]
  let done: boolean[] = []
  while (t.t < seconds) {
    while (todo.length && todo[0][0] <= t.t) { const [, id, k] = todo.shift()!; t.turn(id, k) }
    t.advance(GLANCE)
    done = watch(t)
    if (goals.length && done.every(Boolean)) break
  }
  return { t, done }
}

describe.each(MISSIONS)('$id', (m) => {
  it('montado y con su programa, cumple todo sin romper nada', () => {
    const { t, done } = play(m, finished(m), m.code, m.goals)
    expect(t.error).toBeNull()
    expect(t.faults).toEqual([])
    expect(Object.fromEntries(m.goals.map((g, i) => [g.label, done[i]]))).toEqual(Object.fromEntries(m.goals.map((g) => [g.label, true])))
  })
  it('el reto se consigue con la solución, y no con el programa de partida', () => {
    const { t, done } = play(m, finished(m, m.dare.parts), m.dare.code ?? m.code, m.dare.goals)
    expect(t.error).toBeNull()
    expect(t.faults).toEqual([])
    expect(done).toEqual(done.map(() => true))
    expect(play(m, finished(m), m.code, m.dare.goals).done).not.toEqual(done)
  })
  it('sin cables no cumple nada, y con la avería deja de cumplir', () => {
    expect(play(m, { parts: m.parts, wires: [] }, m.code, m.goals, 3).done).not.toEqual(m.goals.map(() => true))
    const { t, done } = play(m, m.wreck.change(finished(m)), m.code, m.goals)
    expect(t.faults.length > 0 || done.some((d) => !d), t.faults.map((f) => f.text).join()).toBe(true)
  })
  it('usa terminales que existen, una vez cada cable, y una lección real', () => {
    const terms = new Set([...m.parts.flatMap((p) => Object.keys(KIT[p.kind].pins).map((x) => `${p.id}.${x}`)), ...UNO_PINS.map((p) => `uno.${p.id}`)])
    for (const [a, b] of [...m.wires, ...m.wreck.change(finished(m)).wires]) { expect(terms).toContain(a); expect(terms).toContain(b) }
    if (m.lesson) expect(findLesson(lessonKey(m.lesson)), m.lesson).toBeTruthy()
  })
})

it('cada avería rompe justo lo que tiene que romper', () => {
  const said = Object.fromEntries(MISSIONS.map((m) => [m.id, play(m, m.wreck.change(finished(m)), m.code, []).t.faults.map((f) => `${f.part}: ${f.text}`)]))
  expect(said).toMatchSnapshot()
})
