/** Lo común a todas las escenas 3D: cargar modelos, luz, suelo, cámara, rótulos y dibujar solo cuando algo cambia. */
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

// Los modelos viajan dentro del código para que funcione igual en la web, en el HTML único y en Android.
const BIN = import.meta.glob<string>('../assets/modelos/*.bin', { import: 'default', query: '?inline' })
const FACE = import.meta.glob<string>('../assets/modelos/*.webp', { eager: true, import: 'default', query: '?url' })

interface Head {
  min: number[]
  size: number[]
  /** Rojo, verde, azul, metal, rugosidad y luz propia. */
  palette: number[][]
  meshes: { piece: string; face: number; vertices: number; indices: number }[]
  /** Puntos con nombre: patillas y ejes. */
  marks?: Record<string, [number, number, number]>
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

/** Mandos del material: apagado, borde encendido y luz propia. */
export type Finish = { uFade: { value: number }; uGlow: { value: number }; uLit: { value: number } }

/** Un solo material para todas las piezas lisas: color, metal y rugosidad van en cada vértice. */
function finish(face?: THREE.Texture): THREE.MeshStandardMaterial & { extra: Finish } {
  const m = new THREE.MeshStandardMaterial(face ? { map: face, roughness: 0.42, metalness: 0.12 } : { vertexColors: true })
  const extra: Finish = { uFade: { value: 0 }, uGlow: { value: 0 }, uLit: { value: 0 } }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, extra)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uFade, uGlow, uLit;${face ? '' : 'varying vec3 vFinish;'}`)
      .replace('#include <opaque_fragment>', `outgoingLight = mix(outgoingLight, vec3(dot(outgoingLight, vec3(0.3, 0.6, 0.1))) * 0.35 + 0.4, uFade);
        ${face ? '' : 'outgoingLight += (diffuseColor.rgb * 2.6 + 0.12) * uLit * (1.0 - vFinish.x);'}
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

export interface Part {
  group: THREE.Group
  box: THREE.Box3
  looks: Finish[]
}
export interface Kit {
  marks: Record<string, [number, number, number]>
  /** Una copia nueva de la pieza: comparte la forma, pero se ilumina por su cuenta. */
  make: (piece: string) => Part
}
export type Tag = { text: string; at: THREE.Vector3; tone?: 'fijo' | 'suave' }
type Shot = [eye: THREE.Vector3, target: THREE.Vector3]

export interface Stage {
  /** Todo lo que se cuelga aquí está en milímetros y con z hacia arriba. */
  world: THREE.Group
  camera: THREE.PerspectiveCamera
  controls: OrbitControls
  ray: THREE.Raycaster
  calm: boolean
  load: (name: string) => Promise<Kit>
  /** Empieza a dibujar. Se llama con la escena ya montada. */
  start: () => void
  wake: () => void
  /** Desde dónde mirar una caja para que quepa entera, mirando desde `dir`. */
  frame: (b: THREE.Box3, dir: THREE.Vector3, air: number, near?: number) => Shot
  fly: (to: Shot, instant?: boolean) => void
  /** Rótulos sobre la escena. Los que no caben se esconden; los `fijo`, nunca. */
  tags: (all: Tag[]) => void
  /** Punto del mundo → píxeles de la caja. */
  project: (v: THREE.Vector3) => { x: number; y: number; z: number }
  /** Prepara el rayo que sale del ojo por ese píxel. */
  aim: (px: number, py: number) => THREE.Raycaster
  dispose: () => void
}

/** `tick` mueve lo suyo y dice si aún le falta; `ready` se llama una vez, cuando ya se sabe el tamaño. */
export function openStage(box: HTMLElement, on: { tick: (dt: number) => boolean; ready: () => void }): Stage {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.shadowMap.enabled = true
  const sheet = document.createElement('div')
  sheet.className = 'labels'
  box.append(renderer.domElement, sheet)

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  scene.environment = pmrem.fromScene(room, 0.03).texture
  scene.environmentIntensity = 0.75
  room.dispose()
  pmrem.dispose()
  const world = new THREE.Group()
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

  const camera = new THREE.PerspectiveCamera(32, 1, 5, 4000)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = !calm
  controls.dampingFactor = 0.12
  controls.minDistance = 45
  controls.maxDistance = 900
  controls.maxPolarAngle = Math.PI * 0.98
  controls.addEventListener('change', () => wake())
  let flight: { t: number; from: Shot; to: Shot } | null = null
  controls.addEventListener('start', () => { flight = null })

  const textures: THREE.Texture[] = []
  async function load(name: string): Promise<Kit> {
    const source = await BIN[`../assets/modelos/${name}.bin`]()
    const { head, meshes } = await decode(Uint8Array.from(atob(source.slice(source.indexOf(',') + 1)), (c) => c.charCodeAt(0)))
    const faces = new Map<number, THREE.Texture>()
    const shapes = new Map<string, { g: THREE.BufferGeometry; face: number }[]>()
    for (const m of meshes) {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(m.position, 3))
      g.setAttribute('normal', new THREE.BufferAttribute(m.normal, 3, true))
      g.setIndex(new THREE.BufferAttribute(m.index, 1))
      if (m.uv) {
        g.setAttribute('uv', new THREE.BufferAttribute(m.uv, 2, true))
        if (!faces.has(m.face)) {
          const t = new THREE.TextureLoader().load(FACE[`../assets/modelos/${name}-${m.face}.webp`], () => wake())
          t.colorSpace = THREE.SRGBColorSpace
          t.anisotropy = renderer.capabilities.getMaxAnisotropy()
          faces.set(m.face, t)
          textures.push(t)
        }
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
      }
      g.computeBoundingBox()
      shapes.set(m.piece, [...(shapes.get(m.piece) ?? []), { g, face: m.face }])
    }
    return {
      marks: head.marks ?? {},
      make(piece) {
        const part: Part = { group: new THREE.Group(), box: new THREE.Box3(), looks: [] }
        for (const { g, face } of shapes.get(piece)!) {
          const m = finish(face >= 0 ? faces.get(face) : undefined)
          part.looks.push(m.extra)
          const mesh = new THREE.Mesh(g, m)
          mesh.castShadow = mesh.receiveShadow = true
          mesh.userData.id = piece
          part.group.add(mesh)
          part.box.union(g.boundingBox!)
        }
        return part
      },
    }
  }

  function frame(b: THREE.Box3, dir: THREE.Vector3, air: number, near = 70): Shot {
    world.updateMatrixWorld()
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
    return [c.clone().addScaledVector(back, Math.max(dist, near)), c]
  }
  function fly(to: Shot, instant = calm) {
    if (instant) {
      camera.position.copy(to[0])
      controls.target.copy(to[1])
      flight = null
      controls.update()
    } else flight = { t: 0, from: [camera.position.clone(), controls.target.clone()], to }
    wake()
  }

  const point = new THREE.Vector3()
  function project(v: THREE.Vector3) {
    world.localToWorld(point.copy(v)).project(camera)
    return { x: ((point.x + 1) / 2) * box.clientWidth, y: ((1 - point.y) / 2) * box.clientHeight, z: point.z }
  }

  let labels: { tag: Tag; el: HTMLElement; w: number }[] = []
  function tags(all: Tag[]) {
    sheet.replaceChildren()
    labels = all.map((tag) => {
      const el = document.createElement('b')
      el.textContent = tag.text
      if (tag.tone === 'suave') el.className = 'soft'
      sheet.append(el)
      return { tag, el, w: el.offsetWidth }
    })
    wake()
  }
  function layout() {
    const taken: [number, number, number][] = []
    // Primero los que mandan y luego los que están más cerca del ojo.
    const order = labels.map((l) => ({ ...l, p: project(l.tag.at) })).sort((a, b) => Number(b.tag.tone === 'fijo') - Number(a.tag.tone === 'fijo') || a.p.z - b.p.z)
    for (const { tag, el, w, p } of order) {
      let y = p.y - 21
      const clash = () => taken.some(([a, b, half]) => Math.abs(a - p.x) < half + w / 2 + 3 && Math.abs(b - y) < 28)
      for (let k = 0; k < 4 && clash(); k++) y -= 28
      const show = p.z < 1 && (tag.tone === 'fijo' || (!clash() && y > 12 && p.x - w / 2 > 0 && p.x + w / 2 < box.clientWidth))
      el.style.cssText = show ? `transform: translate(${p.x}px, ${y}px) translate(-50%, -100%); --stem: ${p.y - y}px` : 'visibility: hidden'
      if (show) taken.push([p.x, y, w / 2])
    }
  }

  // Solo se dibuja cuando algo cambia: en reposo no gasta batería.
  let pending = 0
  let before = 0
  /** Hasta `start` no se dibuja: quien monta la escena aún no ha terminado. */
  let started = false
  const wake = () => { if (started && !pending) { before = 0; pending = requestAnimationFrame(draw) } }
  function draw(now: number) {
    pending = 0
    const dt = before ? Math.min(0.05, (now - before) / 1000) : 0.016
    let busy = on.tick(dt)
    if (flight) {
      flight.t = Math.min(1, flight.t + dt / 0.7)
      const k = flight.t * flight.t * (3 - 2 * flight.t)
      camera.position.lerpVectors(flight.from[0], flight.to[0], k)
      controls.target.lerpVectors(flight.from[1], flight.to[1], k)
      if (flight.t === 1) flight = null
      busy = true
    }
    if (controls.update()) busy = true
    renderer.render(scene, camera)
    layout()
    if (busy) { before = now; if (!pending) pending = requestAnimationFrame(draw) }
  }

  let known = false
  const resize = new ResizeObserver(() => {
    const [w, h] = [box.clientWidth, box.clientHeight]
    if (!w || !h) return
    renderer.setSize(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    if (!known) on.ready()
    known = true
    renderer.domElement.dataset.ready = '1'
    wake()
  })

  const ray = new THREE.Raycaster()
  return {
    world, camera, controls, ray, calm, start: () => { started = true; resize.observe(box) }, load, wake, frame, fly, tags, project,
    aim(px, py) {
      ray.setFromCamera(new THREE.Vector2((px / box.clientWidth) * 2 - 1, 1 - (py / box.clientHeight) * 2), camera)
      return ray
    },
    dispose() {
      cancelAnimationFrame(pending)
      pending = -1
      resize.disconnect()
      controls.dispose()
      scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose() } })
      textures.forEach((t) => t.dispose())
      scene.environment?.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
      sheet.remove()
    },
  }
}

/** Distingue tocar de girar: avisa solo si el dedo no se ha movido. */
export function onTap(el: HTMLElement, tap: (x: number, y: number, finger: boolean) => void) {
  let down: [number, number] | null = null
  el.addEventListener('pointerdown', (e) => { down = e.isPrimary ? [e.clientX, e.clientY] : null })
  el.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 7) return
    down = null
    const r = el.getBoundingClientRect()
    tap(e.clientX - r.left, e.clientY - r.top, e.pointerType === 'touch')
  })
}
