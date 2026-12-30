/** Escena 3D de la mesa: la placa, las piezas, los cables y la corriente que pasa por ellos. No sabe nada de React. */
import * as THREE from 'three'
import { KIT, type PartSpec } from '../arduino/kit'
import type { Table, Term } from '../arduino/table'
import { colorBands } from '../circuit/format'
import { onTap, openStage, type Part, type Tag } from './stage'

export interface Table3D {
  /** Dibuja la mesa tal como está. */
  set(s: { parts: PartSpec[]; wires: [Term, Term][]; dead: ReadonlySet<string>; chosen: string | null }): void
  /** Terminales que hay que mirar: `ask` parpadea, `from` es la punta que ya está cogida. */
  hint(ask: Term[], from: Term | null, names: Record<Term, string>): void
  /** Lo que está pasando ahora mismo. `null`: sin corriente. */
  show(t: Table | null, dt: number): void
  /** Se acerca a unos terminales; sin nada, enseña la mesa entera. */
  focus(terms?: Term[]): void
  dispose(): void
}
export interface TableEvents {
  term: (t: Term) => void
  part: (id: string | null) => void
  press: (id: string, down: boolean) => void
  move: (id: string, x: number, y: number) => void
}

/** Pieza del modelo que se mueve aparte y sobre qué eje. */
const MOVING: Record<string, { piece: string; axis: 'x' | 'z' }> = {
  potenciometro: { piece: 'potenciometro-mando', axis: 'z' }, motor: { piece: 'motor-helice', axis: 'x' }, servo: { piece: 'servo-brazo', axis: 'z' }, pulsador: { piece: 'pulsador-tapa', axis: 'z' },
}
const INKS: Record<string, string> = { negro: '#17151a', marrón: '#6d3a1c', rojo: '#cf2a22', naranja: '#ef7d1c', amarillo: '#f2cb2c', verde: '#2e8a49', azul: '#2c5cb8', violeta: '#7a48a8', gris: '#85878c', blanco: '#f2f1ec', oro: '#c79a3a', plata: '#b9bbc0' }
const WIRES = ['#2f7fe0', '#e6b41e', '#2f9e57', '#e2711d', '#8b57c9', '#d9d6dd', '#1fa3a3', '#c9578f']
const modelOf = (p: PartSpec) => (p.kind === 'LED' ? `led-${p.color ?? 'rojo'}` : KIT[p.kind].model)

interface Placed {
  spec: PartSpec
  key: string
  root: THREE.Group
  body: Part
  moving?: { pivot: THREE.Group; part: Part; axis: 'x' | 'z' }
  halo?: THREE.Sprite
}
interface Wire {
  key: string
  mesh: THREE.Mesh
  curve: THREE.CatmullRomCurve3
  length: number
  dots: THREE.InstancedMesh
  phase: number
}
const DOTS = 24

export async function openTable(box: HTMLElement, on: TableEvents): Promise<Table3D> {
  const stage = openStage(box, { tick, ready: () => { sized = true; if (placed.size) home(true) } })
  const { world, controls, calm, wake } = stage
  /** El primer encuadre espera a tener tamaño y piezas. */
  let sized = false
  let count = -1
  const [uno, kit] = await Promise.all([stage.load('uno'), stage.load('mesa')])

  // La placa: todas sus piezas juntas, menos los LED que se encienden.
  const board = new THREE.Group()
  const lights: Record<string, Part> = {}
  const unoBox = new THREE.Box3()
  for (const piece of UNO_PIECES) {
    const p = uno.make(piece)
    p.group.children.forEach((m) => { m.userData.id = 'uno' })
    board.add(p.group)
    unoBox.union(p.box)
    if (piece.startsWith('led')) lights[piece] = p
  }
  world.add(board)

  const placed = new Map<string, Placed>()
  let wires: Wire[] = []
  const glow = haloTexture()
  const plug = new THREE.CylinderGeometry(1.15, 1.15, 7, 10).rotateX(Math.PI / 2).translate(0, 0, 3.5)
  const black = new THREE.MeshStandardMaterial({ color: '#17181c', roughness: 0.5 })
  const dotShape = new THREE.SphereGeometry(1.05, 10, 8)
  const dotLook = new THREE.MeshBasicMaterial({ color: '#ffe14d' })

  /** Punta de un terminal, en milímetros sobre la mesa. */
  function spot(t: Term): THREE.Vector3 | null {
    const [id, pin] = t.split('.')
    if (id === 'uno') return uno.marks[pin] ? new THREE.Vector3(...uno.marks[pin]) : null
    const p = placed.get(id)
    const m = p && kit.marks[`${modelOf(p.spec)}.${pin}`]
    return m ? p.root.localToWorld(new THREE.Vector3(...m)).applyMatrix4(new THREE.Matrix4().copy(world.matrixWorld).invert()) : null
  }

  function place(spec: PartSpec): Placed {
    const model = modelOf(spec)
    const root = new THREE.Group()
    const body = kit.make(model)
    root.add(body.group)
    const out: Placed = { spec, key: '', root, body }
    const mv = MOVING[model]
    if (mv) {
      const part = kit.make(mv.piece)
      const eje = new THREE.Vector3(...(kit.marks[`${model}.eje`] ?? [0, 0, 0]))
      const pivot = new THREE.Group()
      pivot.position.copy(eje)
      part.group.position.copy(eje).negate()
      pivot.add(part.group)
      root.add(pivot)
      out.moving = { pivot, part, axis: mv.axis }
    }
    if (spec.kind === 'R') paint(body, colorBands(spec.value ?? 220))
    if (spec.kind === 'LED') {
      out.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: { rojo: '#ff5a3c', verde: '#4dff8e', amarillo: '#ffc940' }[spec.color ?? 'rojo'], blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }))
      out.halo.position.set(0, 0, 14)
      out.halo.scale.setScalar(46)
      root.add(out.halo)
    }
    root.traverse((o) => { o.userData.id = spec.id })
    world.add(root)
    return out
  }
  function drop(p: Placed) {
    world.remove(p.root)
    p.root.traverse((o) => { if (o instanceof THREE.Mesh) (o.material as THREE.Material).dispose() })
  }

  function lay([a, b]: [Term, Term], n: number, key: string): Wire | null {
    const [p, q] = [spot(a), spot(b)]
    if (!p || !q) return null
    const far = p.distanceTo(q)
    const top = Math.max(p.z, q.z) + 8 + Math.min(34, far * 0.24) + (n % 4) * 2.4
    const up = (v: THREE.Vector3, t: Term) => v.clone().add(new THREE.Vector3(0, 0, t.startsWith('uno.') ? 11 : 9))
    const [pu, qu] = [up(p, a), up(q, b)]
    const side = new THREE.Vector3(-(q.y - p.y), q.x - p.x, 0).setLength(((n % 3) - 1) * 3)
    const at = (k: number, z: number) => pu.clone().lerp(qu, k).setZ(z).add(side)
    const curve = new THREE.CatmullRomCurve3([p, pu, at(0.28, top), at(0.72, top), qu, q], false, 'centripetal')
    const ink = [a, b].some((t) => /GND/.test(t)) ? '#26232c' : [a, b].some((t) => /5V|3V3|VIN/.test(t)) ? '#d42a1e' : WIRES[n % WIRES.length]
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.85, 8), new THREE.MeshStandardMaterial({ color: ink, roughness: 0.45 }))
    mesh.castShadow = true
    for (const v of [p, q]) {
      const tip = new THREE.Mesh(plug, black)
      tip.position.copy(v).add(new THREE.Vector3(0, 0, 0.4))
      tip.castShadow = true
      mesh.add(tip)
    }
    const dots = new THREE.InstancedMesh(dotShape, dotLook, DOTS)
    dots.count = 0
    dots.frustumCulled = false
    mesh.add(dots)
    world.add(mesh)
    return { key, mesh, curve, length: curve.getLength(), dots, phase: 0 }
  }
  function lift(w: Wire) {
    world.remove(w.mesh)
    w.mesh.geometry.dispose()
    ;(w.mesh.material as THREE.Material).dispose()
    w.dots.dispose()
  }

  // Terminales que se señalan
  const beads = new THREE.Group()
  world.add(beads)
  const bead = new THREE.SphereGeometry(1.7, 14, 10)
  const askLook = new THREE.MeshBasicMaterial({ color: '#ffd21f', transparent: true, opacity: 0.95, depthTest: false })
  const fromLook = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthTest: false })
  let asking = false
  let beat = 0

  const bounds = () => {
    const b = unoBox.clone()
    placed.forEach((p) => b.union(p.body.box.clone().applyMatrix4(p.root.matrix)))
    return b
  }
  function home(instant = false) {
    close = false
    placed.forEach((p) => p.root.updateMatrix())
    const b = bounds()
    if (stage.camera.aspect < 1.2) b.max.y += 16 // sitio para los botones de arriba
    stage.fly(stage.frame(b, new THREE.Vector3(0, 1.15, 0.72), 1.02), instant || calm)
  }

  function tick(dt: number) {
    if (!asking) return false
    beat += dt
    beads.children.forEach((m) => { if ((m as THREE.Mesh).material === askLook) m.scale.setScalar(1 + 0.28 * Math.sin(beat * 6)) })
    return !calm
  }

  // Tocar y arrastrar
  const solids = () => [...board.children.flatMap((g) => g.children), ...[...placed.values()].flatMap((p) => [...p.body.group.children, ...(p.moving?.part.group.children ?? [])])]
  const under = (x: number, y: number): string | null => stage.aim(x, y).intersectObjects(solids(), false)[0]?.object.userData.id ?? null
  let chosen: string | null = null
  let held: { id: string; mode: 'press' | 'drag'; dx: number; dy: number } | null = null
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  const onTable = (e: PointerEvent) => {
    const r = box.getBoundingClientRect()
    const v = stage.aim(e.clientX - r.left, e.clientY - r.top).ray.intersectPlane(plane, new THREE.Vector3())
    return v ? { x: v.x, y: -v.z } : null
  }
  // Va antes que los mandos de la cámara: si se coge una pieza, la mesa no gira.
  box.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) return
    const r = box.getBoundingClientRect()
    const id = under(e.clientX - r.left, e.clientY - r.top)
    const p = id ? placed.get(id) : undefined
    if (!p) return
    const at = onTable(e)
    if (p.spec.kind === 'SW') { held = { id: p.spec.id, mode: 'press', dx: 0, dy: 0 }; on.press(p.spec.id, true) } else if (chosen === id && at) held = { id: p.spec.id, mode: 'drag', dx: p.spec.x - at.x, dy: p.spec.y - at.y }
    if (held) controls.enabled = false
  }, true)
  box.addEventListener('pointermove', (e) => {
    if (held?.mode !== 'drag') return
    const at = onTable(e)
    if (at) on.move(held.id, Math.round(Math.max(-150, Math.min(150, at.x + held.dx))), Math.round(Math.max(-130, Math.min(130, at.y + held.dy))))
  })
  const free = () => {
    if (held?.mode === 'press') on.press(held.id, false)
    held = null
    controls.enabled = true
  }
  box.addEventListener('pointerup', free)
  box.addEventListener('pointercancel', free)

  let asked: Term[] = []
  let close = false
  /** Al elegir de cerca se vuelve a la vista entera, para poder ver el otro extremo. */
  function pick(t: Term) {
    if (close) home()
    on.term(t)
  }
  onTap(box, (x, y, finger) => {
    // Gana la patilla más cercana al dedo. Si hay varias apretadas, primero se acerca.
    const near = terms()
      .map((t) => { const v = spot(t)!; const p = stage.project(v); return { t, v, d: Math.hypot(p.x - x, p.y - y), z: p.z } })
      .filter((c) => c.z < 1 && c.d < (finger ? 26 : 15))
      .sort((a, b) => a.d - b.d)
    // Tocar cerca del punto que brilla basta: es el que se está buscando.
    const wanted = near.find((c) => asked.includes(c.t))
    if (wanted) return pick(wanted.t)
    if (near.length > 1 && near[1].d - near[0].d < (finger ? 9 : 4) && near[0].d > (finger ? 5 : 3)) {
      const b = new THREE.Box3().setFromPoints(near.map((c) => c.v)).expandByScalar(9)
      const dir = stage.camera.position.clone().sub(controls.target)
      dir.y = Math.max(dir.y, dir.length() * 0.6)
      close = true
      return stage.fly(stage.frame(b, dir, 1.2, 60))
    }
    if (near.length) return pick(near[0].t)
    on.part(under(x, y))
  })
  const terms = () => [...Object.keys(uno.marks).filter((m) => m !== 'L' && !/^S/.test(m)).map((m) => `uno.${m}`), ...[...placed.values()].flatMap((p) => Object.keys(KIT[p.spec.kind].pins).map((x) => `${p.spec.id}.${x}`))]

  stage.start()
  const m4 = new THREE.Matrix4()
  let running = false
  return {
    set(s) {
      chosen = s.chosen
      const seen = new Set<string>()
      for (const spec of s.parts) {
        seen.add(spec.id)
        const key = `${spec.kind}|${spec.value}|${spec.color}`
        let p = placed.get(spec.id)
        if (p && p.key !== key) { drop(p); p = undefined }
        if (!p) { p = place(spec); p.key = key; placed.set(spec.id, p) }
        p.spec = spec
        p.root.position.set(spec.x, spec.y, 0)
        p.root.rotation.z = THREE.MathUtils.degToRad(spec.rot ?? 0)
        for (const l of [...p.body.looks, ...(p.moving?.part.looks ?? [])]) {
          l.uGlow.value = s.chosen === spec.id ? 1 : 0
          l.uFade.value = s.dead.has(spec.id) ? 0.85 : 0
        }
      }
      placed.forEach((p, id) => { if (!seen.has(id)) { drop(p); placed.delete(id) } })
      world.updateMatrixWorld()
      const old = new Map(wires.map((w) => [w.key, w]))
      wires = s.wires.flatMap((w, n) => {
        const [p, q] = w.map(spot)
        const key = `${n}|${w}|${p?.toArray()}|${q?.toArray()}`
        const kept = old.get(key)
        old.delete(key)
        const made = kept ?? lay(w, n, key)
        return made ? [made] : []
      })
      old.forEach(lift)
      if (sized && count !== s.parts.length) home(count < 0)
      if (sized) count = s.parts.length
      wake()
    },
    hint(ask, from, names) {
      asked = ask
      beads.clear()
      const tags: Tag[] = []
      for (const t of new Set([...ask, ...(from ? [from] : [])])) {
        const v = spot(t)
        if (!v) continue
        const m = new THREE.Mesh(bead, t === from ? fromLook : askLook)
        m.position.copy(v)
        m.renderOrder = 5
        beads.add(m)
        if (names[t]) tags.push({ text: names[t], at: v.clone().add(new THREE.Vector3(0, 0, 3)), tone: 'fijo' })
      }
      asking = ask.length > 0
      stage.tags(tags)
    },
    show(t, dt) {
      if (!t && !running) return
      running = !!t
      wires.forEach((w, i) => {
        const mA = t ? (t.amps[i] ?? 0) * 1000 : 0
        const n = Math.abs(mA) > 0.05 ? Math.min(DOTS, Math.max(2, Math.round(w.length / 11))) : 0
        w.dots.count = n
        if (!n) return
        // La velocidad crece con la corriente, pero comprimida: de 0,1 mA a 1 A caben en la misma vista.
        w.phase = (w.phase + (Math.sign(mA) * dt * 16 * Math.log10(1 + Math.abs(mA) * 3)) / w.length + 1) % 1
        for (let k = 0; k < n; k++) {
          const v = w.curve.getPointAt((w.phase + k / n) % 1)
          w.dots.setMatrixAt(k, m4.makeTranslation(v.x, v.y, v.z + 0.9))
        }
        w.dots.instanceMatrix.needsUpdate = true
      })
      for (const p of placed.values()) {
        const look = t?.look[p.spec.id]
        if (p.halo) {
          // El ojo no es proporcional: con 1 mA un LED ya se ve bien.
          const lit = look ? Math.min(1.3, (Math.max(0, look.i) / 0.013) ** 0.5) : 0
          p.body.looks.forEach((l) => { l.uLit.value = lit * 0.55 })
          p.halo.material.opacity = Math.min(0.85, lit * 0.7)
        }
        if (p.moving) {
          const { pivot, axis } = p.moving
          if (p.spec.kind === 'POT') pivot.rotation[axis] = THREE.MathUtils.degToRad(135 - 270 * (look?.turn ?? 0.3))
          if (p.spec.kind === 'SERVO') pivot.rotation[axis] = THREE.MathUtils.degToRad(look?.angle ?? 90)
          if (p.spec.kind === 'MOTOR' && look) pivot.rotation[axis] = THREE.MathUtils.degToRad(look.angle / 8)
          if (p.spec.kind === 'SW') pivot.position.z = look?.on ? -1.3 : 0
        }
      }
      const on5 = !!t && !t.blown
      lights['led-on'].looks.forEach((l) => { l.uLit.value = on5 ? 0.8 : 0 })
      lights['led-l'].looks.forEach((l) => { l.uLit.value = t?.builtin ? 1 : 0 })
      wake()
    },
    focus(terms) {
      const at = (terms ?? []).map(spot).filter((v) => v !== null)
      if (!at.length) return home()
      close = true
      const b = new THREE.Box3().setFromPoints(at).expandByScalar(14)
      stage.fly(stage.frame(b, new THREE.Vector3(0.1, 1.1, 0.75), 1.25, 110))
    },
    dispose() {
      [plug, bead, dotShape].forEach((g) => g.dispose())
      glow.dispose()
      stage.dispose()
    },
  }
}

const UNO_PIECES = ['placa', 'usb', 'jack', 'diodo', 'regulador', 'regulador33', 'condensadores', 'fusible', 'chip-usb', 'cristal', 'reset', 'zocalo', 'chip', 'led-on', 'led-l', 'leds-datos', 'icsp', 'tira-digital', 'tira-potencia', 'tira-analogica']

/** Las bandas salen del modelo en blanco: se tiñen según el valor. */
function paint(body: Part, bands: string[]) {
  const x = [-2.2, -1.1, -0.2, 2.2]
  const tones = bands.map((c) => new THREE.Color(INKS[c]))
  const white = new THREE.Color('#f6f4f0')
  for (const mesh of body.group.children as THREE.Mesh[]) {
    const g = (mesh.geometry = mesh.geometry.clone())
    const [pos, color] = [g.getAttribute('position'), g.getAttribute('color')]
    if (!color) continue
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(color.getX(i) - white.r) > 0.01 || Math.abs(color.getZ(i) - white.b) > 0.01) continue
      const k = x.findIndex((c) => Math.abs(pos.getX(i) - c) < 0.4)
      if (k >= 0) color.setXYZ(i, tones[k].r, tones[k].g, tones[k].b)
    }
  }
}

function haloTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const x = c.getContext('2d')!
  const g = x.createRadialGradient(64, 64, 2, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.18, 'rgba(255,255,255,0.45)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = g
  x.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
}
