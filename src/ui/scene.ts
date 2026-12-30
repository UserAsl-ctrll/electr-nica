/** Escena 3D de un aparato: lo gira, separa sus piezas y dice cuál se ha tocado. No sabe nada de React. */
import * as THREE from 'three'
import type { Model } from '../models/types'
import { onTap, openStage, type Part, type Stage } from './stage'

interface Item extends Part {
  id: string
  ghost: THREE.Group
  /** Lo que se desplaza cuando está en la bandeja. */
  slot: THREE.Vector3
  goal: THREE.Vector3
  delay: number
}

export interface Hit {
  id: string
  /** Huecos que hay bajo el dedo, del más pequeño al más grande: uno grande puede tapar a otro. */
  holes: string[]
}
export interface Scene3D {
  setOff(off: ReadonlySet<string>, ghosts: ReadonlySet<string>): void
  select(id: string | null, spotlight: boolean): void
  /** Rótulos con el nombre de cada pieza. */
  names(show: boolean): void
  /** Mira el aparato entero desde un lado. */
  look(from: keyof typeof SIDES): void
  /** `null`: todo el aparato. Con `hole`, el hueco donde va la pieza en vez de la pieza. */
  focus(id: string | null, hole?: boolean): void
  dispose(): void
}

const TRAY_W = 214
const GAP = 7
/** Desde dónde se mira, en coordenadas de la pantalla: y hacia arriba. */
const SIDES = { frente: new THREE.Vector3(0, 0.12, 1), arriba: new THREE.Vector3(0, 1, 0.02), abajo: new THREE.Vector3(0, -1, 0.02) }

export async function openScene(box: HTMLElement, model: Model, tap: (h: Hit | null) => void): Promise<Scene3D> {
  const items = new Map<string, Item>()
  const stage: Stage = openStage(box, { tick, ready: () => focus(null, true) })
  const { world, camera, controls, ray, calm, wake } = stage

  // Piezas
  const kit = await stage.load(model.id)
  const mist = new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.6, depthWrite: false })
  const veil = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true })
  for (const { id } of model.pieces) {
    const it: Item = { id, ...kit.make(id), ghost: new THREE.Group(), slot: new THREE.Vector3(), goal: new THREE.Vector3(), delay: 0 }
    it.ghost.visible = false
    // Silueta limpia: primero se marca la profundidad y luego se pinta solo la cara de fuera.
    for (const mesh of it.group.children as THREE.Mesh[]) for (const [order, look] of [[1, veil], [2, mist]] as const) {
      const ghost = new THREE.Mesh(mesh.geometry, look)
      ghost.renderOrder = order
      ghost.userData.id = id
      it.ghost.add(ghost)
    }
    items.set(id, it)
    world.add(it.group, it.ghost)
  }

  // Bandeja delante del aparato: cada pieza tiene siempre el mismo sitio.
  const whole = new THREE.Box3()
  items.forEach((it) => whole.union(it.box))
  const loose = [...items.values()].filter((it) => it.id !== model.base).sort((a, b) => b.box.max.y - b.box.min.y - (a.box.max.y - a.box.min.y))
  const midX = (whole.min.x + whole.max.x) / 2
  const front = whole.min.y - 26
  let x = 0
  let y = 0
  let deep = 0
  for (const it of loose) {
    const s = it.box.getSize(new THREE.Vector3())
    const w = Math.max(s.x, 11)
    const d = Math.max(s.y, 11)
    if (x + w > TRAY_W) { x = 0; y += deep + GAP; deep = 0 }
    it.slot.set(midX - TRAY_W / 2 + x + w / 2 - (it.box.min.x + it.box.max.x) / 2, front - y - d / 2 - (it.box.min.y + it.box.max.y) / 2, 3 - it.box.min.z)
    x += w + GAP
    deep = Math.max(deep, d)
  }
  const trayD = y + deep + 2 * GAP
  const rim = new THREE.Shape()
  const [tw, r] = [TRAY_W + 2 * GAP, 9]
  rim.moveTo(-tw / 2 + r, -trayD / 2).lineTo(tw / 2 - r, -trayD / 2).quadraticCurveTo(tw / 2, -trayD / 2, tw / 2, -trayD / 2 + r).lineTo(tw / 2, trayD / 2 - r).quadraticCurveTo(tw / 2, trayD / 2, tw / 2 - r, trayD / 2)
    .lineTo(-tw / 2 + r, trayD / 2).quadraticCurveTo(-tw / 2, trayD / 2, -tw / 2, trayD / 2 - r).lineTo(-tw / 2, -trayD / 2 + r).quadraticCurveTo(-tw / 2, -trayD / 2, -tw / 2 + r, -trayD / 2)
  const tray = new THREE.Mesh(new THREE.ExtrudeGeometry(rim, { depth: 2, bevelEnabled: true, bevelSize: 1, bevelThickness: 0.6, bevelSegments: 2 }), new THREE.MeshStandardMaterial({ color: getComputedStyle(box).getPropertyValue('--mask').trim() || '#222222', roughness: 0.8 }))
  tray.position.set(midX, front - trayD / 2 + GAP, 0)
  tray.receiveShadow = true
  tray.visible = false
  world.add(tray)

  let off: ReadonlySet<string> = new Set()
  let chosen: string | null = null
  const byId = new Map(model.pieces.map((p) => [p.id, p]))
  /** Lo que se ha movido su sitio natural: el de la pieza sobre la que va. */
  const carried = (id: string): THREE.Vector3 => {
    const on = byId.get(id)!.on
    return !on ? new THREE.Vector3() : off.has(on) ? items.get(on)!.slot.clone() : carried(on)
  }
  const placed = (id: string) => items.get(id)!.box.clone().translate(items.get(id)!.goal)

  const HOME_DIR = new THREE.Vector3(0.45, 0.95, 0.8)
  const LOOKS = [HOME_DIR, new THREE.Vector3(-0.7, 0.8, 0.8), new THREE.Vector3(0.9, 0.7, -0.6), new THREE.Vector3(-0.8, 0.8, -0.7), new THREE.Vector3(0.5, -0.75, 0.8)]
  /** Encuadra una caja desde donde menos la tapen las demás piezas; si ya se ve bien, no cambia de lado. */
  function clearest(id: string, b: THREE.Box3, dirs: THREE.Vector3[]) {
    const others = [...items.values()].filter((it) => it.id !== id).flatMap((it) => it.group.children)
    const c = b.getCenter(new THREE.Vector3())
    const spots = [c, ...[0, 3, 5, 6].map((i) => new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).lerp(c, 0.35))].map((v) => v.applyMatrix4(world.matrixWorld))
    // A las pequeñas se les deja aire para ver dónde están; las grandes llenan la vista.
    const air = 2.4 - 1.3 * Math.min(1, b.getSize(new THREE.Vector3()).length() / 90)
    let best = { seen: -1, shot: stage.frame(b, dirs[0], air) }
    for (const d of dirs) {
      const shot = stage.frame(b, d, air)
      const seen = spots.filter((v) => {
        const way = v.clone().sub(shot[0])
        ray.set(shot[0], way.clone().normalize())
        ray.far = way.length() - 0.5
        return ray.intersectObjects(others, false).length === 0
      }).length
      if (seen > best.seen) best = { seen, shot }
      if (seen >= 4) break
    }
    ray.far = Infinity
    return best.shot
  }
  function focus(id: string | null, instant = calm, hole = false) {
    world.updateMatrixWorld()
    let to: [THREE.Vector3, THREE.Vector3]
    if (id && id !== model.base) {
      const dir = camera.position.clone().sub(controls.target)
      dir.y = Math.max(dir.y, dir.length() * 0.45)
      to = clearest(id, hole ? items.get(id)!.box.clone().translate(carried(id)) : placed(id), [dir, ...LOOKS])
    } else {
      const b = whole.clone()
      if (off.size) b.union(new THREE.Box3(new THREE.Vector3(midX - tw / 2, front - trayD + GAP, 0), new THREE.Vector3(midX + tw / 2, front, 10)))
      to = stage.frame(b, off.size ? new THREE.Vector3(0.12, 1.25, 0.8) : HOME_DIR, 1.06)
    }
    stage.fly(to, instant)
  }

  let named = false
  /** Punto más alto de una pieza, donde se clava su rótulo. */
  const peak = (it: Item) => {
    const c = it.box.getCenter(new THREE.Vector3())
    c.z = it.box.max.z
    return c.add(it.group.position)
  }
  function label() {
    const name = (id: string) => byId.get(id)!.name
    stage.tags([
      ...(chosen ? [{ text: name(chosen), at: peak(items.get(chosen)!), tone: 'fijo' as const }] : []),
      ...(named ? [...items.values()].filter((it) => it.id !== chosen).map((it) => ({ text: name(it.id), at: peak(it), tone: 'suave' as const })) : []),
    ])
  }

  function tick(dt: number) {
    let busy = false
    items.forEach((it) => {
      if (it.delay > 0) { it.delay -= dt; busy = true; return }
      const p = it.group.position
      const d = p.distanceTo(it.goal)
      if (d < 0.05) { p.copy(it.goal); return }
      const flat = Math.hypot(it.goal.x - p.x, it.goal.y - p.y)
      p.lerp(it.goal, calm ? 1 : 1 - Math.exp(-dt * 9))
      // Vuela por encima: primero sube y luego se desplaza.
      if (flat > 3 && !calm) p.z = Math.max(p.z, it.goal.z + Math.min(45, flat * 0.5))
      busy = true
    })
    if (busy && (chosen || named)) label()
    return busy
  }

  // Tocar: se mira en un círculo alrededor del dedo y gana la pieza más pequeña, que es la difícil de acertar.
  const volume = (id: string) => items.get(id)!.box.getSize(new THREE.Vector3()).length()
  const bySize = (a: string, b: string) => volume(a) - volume(b)
  function pick(px: number, py: number, finger: boolean): Hit | null {
    const solid = [...items.values()].flatMap((it) => it.group.children)
    const open = [...items.values()].filter((it) => it.ghost.visible)
    const reach = finger ? 11 : 4
    const hits = new Set<string>()
    const holes = new Set<string>()
    for (let i = 0; i < 9; i++) {
      const a = (i * Math.PI) / 4
      const [u, v] = i ? [px + Math.cos(a) * reach, py + Math.sin(a) * reach] : [px, py]
      stage.aim(u, v)
      const first = ray.intersectObjects(solid, false)[0]
      if (first) hits.add(first.object.userData.id)
      for (const h of ray.intersectObjects(open.map((it) => it.ghost.children[0]), false)) if (!first || h.distance < first.distance + 1) holes.add(h.object.userData.id)
    }
    // Un hueco de 2 mm no se acierta con el dedo: también vale tocar cerca.
    const near = finger ? 26 : 12
    for (const it of open) {
      const p = stage.project(it.box.getCenter(new THREE.Vector3()).add(it.ghost.position))
      if (Math.hypot(p.x - px, p.y - py) < near) holes.add(it.id)
    }
    const all = [...hits].sort(bySize)
    if (!all.length && !holes.size) return null
    // Tocar una pieza suelta es elegirla, no colocarla.
    const loose = all.find((id) => off.has(id))
    return { id: loose ?? all[0] ?? [...holes][0], holes: loose ? [] : [...holes].sort(bySize) }
  }
  onTap(box, (x, y, finger) => tap(pick(x, y, finger)))

  stage.start()
  return {
    setOff(next, ghosts) {
      const moved = off.size !== next.size
      const wasOpen = tray.visible
      const changed = [...items.keys()].filter((id) => off.has(id) !== next.has(id))
      off = next
      tray.visible = off.size > 0
      items.forEach((it) => {
        it.goal.copy(off.has(it.id) ? it.slot : carried(it.id))
        it.ghost.visible = ghosts.has(it.id)
        it.ghost.position.copy(carried(it.id))
        const n = changed.indexOf(it.id)
        it.delay = calm || changed.length < 3 || n < 0 ? 0 : (off.has(it.id) ? changed.length - n : n) * 0.07
      })
      if (moved && wasOpen !== tray.visible) focus(null)
      wake()
    },
    select(id, spotlight) {
      chosen = id
      items.forEach((it) => it.looks.forEach((l) => {
        l.uGlow.value = it.id === id ? 1 : 0
        l.uFade.value = spotlight && id && it.id !== id ? 0.6 : 0
      }))
      label()
    },
    focus: (id, hole) => focus(id, calm, hole),
    names(show) {
      named = show
      label()
    },
    look: (from) => stage.fly(stage.frame(whole, SIDES[from], 1.12)),
    dispose: stage.dispose,
  }
}
