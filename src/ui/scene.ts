/** Escena 3D de un aparato: carga su modelo, lo gira, separa sus piezas y dice cuál se ha tocado. No sabe nada de React. */
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { Model } from '../models/types'

// El modelo viaja dentro del código para que funcione igual en la web, en el HTML único y en Android.
const BIN = import.meta.glob<string>('../assets/modelos/*.bin', { import: 'default', query: '?inline' })
const FACE = import.meta.glob<string>('../assets/modelos/*.webp', { eager: true, import: 'default', query: '?url' })

interface Head {
  min: number[]
  size: number[]
  /** Rojo, verde, azul, metal, rugosidad y luz propia. */
  palette: number[][]
  meshes: { piece: string; face: number; vertices: number; indices: number }[]
}

/** Lee lo que escribe render/modelo.py. */
export async function decode(file: Uint8Array<ArrayBuffer>) {
  const data = await new Response(new Blob([file]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const start = new DataView(data).getUint32(0, true)
  const head: Head = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, start)))
  let at = 4 + start
  const take = (bytes: number) => data.slice(at, (at += bytes))
  return {
    head,
    meshes: head.meshes.map((m) => {
      const xyz = new Uint16Array(take(m.vertices * 6))
      const position = Float32Array.from(xyz, (v, i) => head.min[i % 3] + (v / 65535) * head.size[i % 3])
      const normal = new Int8Array(take(m.vertices * 3))
      const slot = new Uint8Array(take(m.vertices))
      const uv = m.face >= 0 ? new Uint16Array(take(m.vertices * 4)) : null
      return { ...m, position, normal, slot, uv, index: new Uint32Array(take(m.indices * 4)) }
    }),
  }
}

type Finish = { uFade: { value: number }; uGlow: { value: number } }

/** Un solo material para todas las piezas lisas: color, metal y rugosidad van en cada vértice. */
function finish(face?: THREE.Texture): THREE.MeshStandardMaterial & { extra: Finish } {
  const m = new THREE.MeshStandardMaterial(face ? { map: face, roughness: 0.42, metalness: 0.12 } : { vertexColors: true })
  const extra: Finish = { uFade: { value: 0 }, uGlow: { value: 0 } }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, extra)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uFade, uGlow;${face ? '' : 'varying vec3 vFinish;'}`)
      .replace('#include <opaque_fragment>', `outgoingLight = mix(outgoingLight, vec3(dot(outgoingLight, vec3(0.3, 0.6, 0.1))) * 0.35 + 0.4, uFade);
        outgoingLight += vec3(1.0, 0.72, 0.2) * uGlow * (0.06 + 0.8 * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0));\n#include <opaque_fragment>`)
    if (!face) {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 finish; varying vec3 vFinish;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFinish = finish;')
      s.fragmentShader = s.fragmentShader
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFinish.y;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.x;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vFinish.z;')
    }
  }
  m.customProgramCacheKey = () => (face ? 'cara' : 'lisa')
  return Object.assign(m, { extra })
}

interface Item {
  id: string
  group: THREE.Group
  ghost: THREE.Group
  box: THREE.Box3
  /** Lo que se desplaza cuando está en la bandeja. */
  slot: THREE.Vector3
  goal: THREE.Vector3
  delay: number
  looks: Finish[]
}

export interface Hit {
  id: string
  /** Huecos que hay bajo el dedo, del más pequeño al más grande: uno grande puede tapar a otro. */
  holes: string[]
}
export interface Scene3D {
  setOff(off: ReadonlySet<string>, ghosts: ReadonlySet<string>): void
  select(id: string | null, spotlight: boolean): void
  /** `null`: todo el aparato. Con `hole`, el hueco donde va la pieza en vez de la pieza. */
  focus(id: string | null, hole?: boolean): void
  dispose(): void
}

const TRAY_W = 214
const GAP = 7

export async function openScene(box: HTMLElement, model: Model, on: { tap(h: Hit | null): void; label(id: string, x: number, y: number, visible: boolean): void }): Promise<Scene3D> {
  const source = await BIN[`../assets/modelos/${model.id}.bin`]()
  const { head, meshes } = await decode(Uint8Array.from(atob(source.slice(source.indexOf(',') + 1)), (c) => c.charCodeAt(0)))
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.shadowMap.enabled = true
  box.append(renderer.domElement)

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  scene.environment = pmrem.fromScene(room, 0.03).texture
  scene.environmentIntensity = 0.75
  room.dispose()
  pmrem.dispose()
  const world = new THREE.Group() // los modelos tienen z hacia arriba, en milímetros
  world.rotation.x = -Math.PI / 2
  scene.add(world)

  const sun = new THREE.DirectionalLight('#fff3e2', 2.6)
  sun.position.set(-120, 260, 90)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -190, right: 190, top: 190, bottom: -190, near: 10, far: 700 })
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.25
  scene.add(sun, sun.target)

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.ShadowMaterial({ opacity: 0.3 }))
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -0.2
  floor.receiveShadow = true
  scene.add(floor)

  // Piezas
  const faces = new Map<number, THREE.Texture>()
  const items = new Map<string, Item>()
  const mist = new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.6, depthWrite: false })
  const veil = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true })
  for (const p of model.pieces) {
    const it: Item = { id: p.id, group: new THREE.Group(), ghost: new THREE.Group(), box: new THREE.Box3(), slot: new THREE.Vector3(), goal: new THREE.Vector3(), delay: 0, looks: [] }
    it.ghost.visible = false
    items.set(p.id, it)
    world.add(it.group, it.ghost)
  }
  for (const m of meshes) {
    const it = items.get(m.piece)!
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(m.position, 3))
    g.setAttribute('normal', new THREE.BufferAttribute(m.normal, 3, true))
    g.setIndex(new THREE.BufferAttribute(m.index, 1))
    let mat: ReturnType<typeof finish>
    if (m.uv) {
      g.setAttribute('uv', new THREE.BufferAttribute(m.uv, 2, true))
      if (!faces.has(m.face)) {
        const t = new THREE.TextureLoader().load(FACE[`../assets/modelos/${model.id}-${m.face}.webp`], () => wake())
        t.colorSpace = THREE.SRGBColorSpace
        t.anisotropy = renderer.capabilities.getMaxAnisotropy()
        faces.set(m.face, t)
      }
      mat = finish(faces.get(m.face))
    } else {
      const color = new Float32Array(m.vertices * 3)
      const look = new Float32Array(m.vertices * 3)
      m.slot.forEach((s, i) => {
        const c = head.palette[s]
        color.set(c.slice(0, 3), i * 3)
        look.set(c.slice(3), i * 3)
      })
      g.setAttribute('color', new THREE.BufferAttribute(color, 3))
      g.setAttribute('finish', new THREE.BufferAttribute(look, 3))
      mat = finish()
    }
    it.looks.push(mat.extra)
    const mesh = new THREE.Mesh(g, mat)
    mesh.castShadow = mesh.receiveShadow = true
    mesh.userData.id = m.piece
    it.group.add(mesh)
    // Silueta limpia: primero se marca la profundidad y luego se pinta solo la cara de fuera.
    for (const [order, look] of [[1, veil], [2, mist]] as const) {
      const ghost = new THREE.Mesh(g, look)
      ghost.renderOrder = order
      ghost.userData.id = m.piece
      it.ghost.add(ghost)
    }
    g.computeBoundingBox()
    it.box.union(g.boundingBox!)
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

  // Cámara
  const camera = new THREE.PerspectiveCamera(32, 1, 5, 4000)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = !calm
  controls.dampingFactor = 0.12
  controls.minDistance = 45
  controls.maxDistance = 900
  controls.maxPolarAngle = Math.PI * 0.92 // también por debajo: ahí van la rueda loca y los sensores
  controls.addEventListener('change', () => wake())
  let flight: { t: number; from: [THREE.Vector3, THREE.Vector3]; to: [THREE.Vector3, THREE.Vector3] } | null = null
  controls.addEventListener('start', () => { flight = null })

  const ray = new THREE.Raycaster()
  let off: ReadonlySet<string> = new Set()
  let chosen: string | null = null
  const byId = new Map(model.pieces.map((p) => [p.id, p]))
  /** Lo que se ha movido su sitio natural: el de la pieza sobre la que va. */
  const carried = (id: string): THREE.Vector3 => {
    const on = byId.get(id)!.on
    return !on ? new THREE.Vector3() : off.has(on) ? items.get(on)!.slot.clone() : carried(on)
  }
  const placed = (id: string) => items.get(id)!.box.clone().translate(items.get(id)!.goal)

  /** Encaja una caja en pantalla mirando desde `dir`. */
  function frame(b: THREE.Box3, dir: THREE.Vector3, air: number): [THREE.Vector3, THREE.Vector3] {
    const c = b.getCenter(new THREE.Vector3()).applyMatrix4(world.matrixWorld)
    const back = dir.clone().normalize()
    const right = new THREE.Vector3(0, 1, 0).cross(back).normalize()
    const up = back.clone().cross(right)
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    let dist = 0
    for (let i = 0; i < 8; i++) {
      const v = new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(world.matrixWorld).sub(c)
      dist = Math.max(dist, v.dot(back) + (Math.max(Math.abs(v.dot(right)) / camera.aspect, Math.abs(v.dot(up))) * air) / tan)
    }
    return [c.clone().addScaledVector(back, Math.max(dist, 70)), c]
  }
  const HOME_DIR = new THREE.Vector3(0.45, 0.95, 0.8)
  const LOOKS = [HOME_DIR, new THREE.Vector3(-0.7, 0.8, 0.8), new THREE.Vector3(0.9, 0.7, -0.6), new THREE.Vector3(-0.8, 0.8, -0.7), new THREE.Vector3(0.5, -0.75, 0.8)]
  /** Encuadra una caja desde donde menos la tapen las demás piezas; si ya se ve bien, no cambia de lado. */
  function clearest(id: string, b: THREE.Box3, dirs: THREE.Vector3[]) {
    const others = [...items.values()].filter((it) => it.id !== id).flatMap((it) => it.group.children)
    const c = b.getCenter(new THREE.Vector3())
    const spots = [c, ...[0, 3, 5, 6].map((i) => new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).lerp(c, 0.35))].map((v) => v.applyMatrix4(world.matrixWorld))
    // A las pequeñas se les deja aire para ver dónde están; las grandes llenan la vista.
    const air = 2.4 - 1.3 * Math.min(1, b.getSize(new THREE.Vector3()).length() / 90)
    let best = { seen: -1, shot: frame(b, dirs[0], air) }
    for (const d of dirs) {
      const shot = frame(b, d, air)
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
      to = frame(b, off.size ? new THREE.Vector3(0.12, 1.25, 0.8) : HOME_DIR, 1.06)
    }
    if (instant) {
      camera.position.copy(to[0])
      controls.target.copy(to[1])
      flight = null
      controls.update()
    } else flight = { t: 0, from: [camera.position.clone(), controls.target.clone()], to }
    wake()
  }

  // Solo se dibuja cuando algo cambia: en reposo no gasta batería.
  let pending = 0
  let before = 0
  const ease = (t: number) => t * t * (3 - 2 * t)
  const wake = () => { if (!pending) { before = 0; pending = requestAnimationFrame(draw) } }
  const point = new THREE.Vector3()
  function draw(now: number) {
    pending = 0
    const dt = before ? Math.min(0.05, (now - before) / 1000) : 0.016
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
    if (flight) {
      flight.t = Math.min(1, flight.t + dt / 0.7)
      const k = ease(flight.t)
      camera.position.lerpVectors(flight.from[0], flight.to[0], k)
      controls.target.lerpVectors(flight.from[1], flight.to[1], k)
      if (flight.t === 1) flight = null
      busy = true
    }
    if (controls.update()) busy = true
    renderer.render(scene, camera)
    if (chosen) {
      const it = items.get(chosen)!
      it.box.getCenter(point).add(it.group.position)
      point.z = it.box.max.z + it.group.position.z
      world.localToWorld(point).project(camera)
      on.label(chosen, ((point.x + 1) / 2) * box.clientWidth, ((1 - point.y) / 2) * box.clientHeight, point.z < 1)
    }
    if (busy) { before = now; if (!pending) pending = requestAnimationFrame(draw) }
  }

  const resize = new ResizeObserver(() => {
    const [w, h] = [box.clientWidth, box.clientHeight]
    if (!w || !h) return
    const first = !renderer.domElement.dataset.ready
    renderer.setSize(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    if (first) focus(null, true)
    renderer.domElement.dataset.ready = '1'
    wake()
  })
  resize.observe(box)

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
      ray.setFromCamera(new THREE.Vector2((u / box.clientWidth) * 2 - 1, 1 - (v / box.clientHeight) * 2), camera)
      const first = ray.intersectObjects(solid, false)[0]
      if (first) hits.add(first.object.userData.id)
      for (const h of ray.intersectObjects(open.map((it) => it.ghost.children[0]), false)) if (!first || h.distance < first.distance + 1) holes.add(h.object.userData.id)
    }
    // Un hueco de 2 mm no se acierta con el dedo: también vale tocar cerca.
    const near = finger ? 26 : 12
    for (const it of open) {
      it.box.getCenter(point).add(it.ghost.position)
      world.localToWorld(point).project(camera)
      if (Math.hypot(((point.x + 1) / 2) * box.clientWidth - px, ((1 - point.y) / 2) * box.clientHeight - py) < near) holes.add(it.id)
    }
    const all = [...hits].sort(bySize)
    if (!all.length && !holes.size) return null
    // Tocar una pieza suelta es elegirla, no colocarla.
    const loose = all.find((id) => off.has(id))
    return { id: loose ?? all[0] ?? [...holes][0], holes: loose ? [] : [...holes].sort(bySize) }
  }
  let down: [number, number] | null = null
  const press = (e: PointerEvent) => { down = e.isPrimary ? [e.clientX, e.clientY] : null }
  const release = (e: PointerEvent) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 7) return
    down = null
    const r = box.getBoundingClientRect()
    on.tap(pick(e.clientX - r.left, e.clientY - r.top, e.pointerType === 'touch'))
  }
  renderer.domElement.addEventListener('pointerdown', press)
  renderer.domElement.addEventListener('pointerup', release)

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
      wake()
    },
    focus: (id, hole) => focus(id, calm, hole),
    dispose() {
      cancelAnimationFrame(pending)
      pending = -1
      resize.disconnect()
      controls.dispose()
      scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose() } })
      faces.forEach((t) => t.dispose())
      scene.environment?.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    },
  }
}
