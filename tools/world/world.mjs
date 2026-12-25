// The sky the spirits live in. Built by tools/world/make.sh into media/world/world.js.
import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, InstancedMesh, Mesh, NormalBlending, Object3D, PerspectiveCamera, PlaneGeometry,
  Points, Raycaster, Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace, TextureLoader, Vector2, Vector3, Vector4, WebGLRenderer, MathUtils
} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import * as S from './shaders.mjs'
import {Plume, Spring, Toy} from './touch.mjs'

const here = new URL('.', import.meta.url).href
const C = hex => new Color(hex)
const V = (x, y, z) => new Vector3(x, y, z)
const {clamp, lerp, smoothstep} = MathUtils
let seedling = 7
const rnd = (a = 0, b = 1) => { seedling = (seedling * 16807) % 2147483647; return a + (b - a) * seedling / 2147483647 }

// Dawn, starlight, moonlight, and the last hour before sleep.
const MOODS = [
  {zenith: '#8a78e6', mid: '#ff9ec6', haze: '#ffb7a6', glow: '#ff9f4a', top: '#ffd3cf', cloud: '#ff94c4', low: '#8169d8', gold: '#ffb163', shade: '#a58fe0', light: '#fff6ea', rim: '#ffcf8a', tint: '#ffffff', stars: 0, disc: 1, galaxy: 0, night: 0},
  {zenith: '#170f4c', mid: '#4a32a6', haze: '#b98af0', glow: '#ff9ad8', top: '#dccbff', cloud: '#8d74e0', low: '#3a2b96', gold: '#ffb0dc', shade: '#4d40b4', light: '#dcd3ff', rim: '#ffbfe6', tint: '#c3bcff', stars: 1, disc: 0, galaxy: 1, night: .55},
  {zenith: '#2f2a86', mid: '#6d66cf', haze: '#aa9cee', glow: '#fff0c8', top: '#cdc4fa', cloud: '#8d84e0', low: '#4b43aa', gold: '#fff0cf', shade: '#6259ba', light: '#eae6ff', rim: '#fff0cf', tint: '#cdcaff', stars: .9, disc: 0, galaxy: 0, night: .45},
  {zenith: '#120c3d', mid: '#3b2f94', haze: '#8d76dc', glow: '#ffd9a0', top: '#b7abf5', cloud: '#6a5cc6', low: '#2b2278', gold: '#ffd9a8', shade: '#453a9e', light: '#cfc8ff', rim: '#ffe0b0', tint: '#b9b4ff', stars: 1, disc: 0, galaxy: 0, night: .65}
]
const COLOURS = ['zenith', 'mid', 'haze', 'glow', 'top', 'cloud', 'low', 'gold', 'shade', 'light', 'rim', 'tint']
for (const m of MOODS) for (const k of COLOURS) m[k] = C(m[k])

const u = {
  uTime: {value: 0}, uZenith: {value: C(0)}, uMidSky: {value: C(0)}, uHaze: {value: C(0)}, uSunGlow: {value: C(0)}, uTop: {value: C(0)}, uMid: {value: C(0)}, uLow: {value: C(0)}, uGoldRim: {value: C(0)},
  uPropShade: {value: C(0)}, uPropLight: {value: C(0)}, uRimLight: {value: C(0)}, uNightTint: {value: C(0)}, uStars: {value: 0}, uDisc: {value: 0}, uGalaxy: {value: 0}, uNight: {value: 0}, uFar: {value: 34},
  uSunAt: {value: V(-.34, .075, -1).normalize()}, uGalaxyAt: {value: V(.02, .40, -1).normalize()}, uSunDir: {value: V(-.52, .55, .66).normalize()}, uAspect: {value: 1}, uScale: {value: 800}, uHand: {value: new Vector4(0, 0, 0, 0)}
}
const SLOT = {zenith: 'uZenith', mid: 'uMidSky', haze: 'uHaze', glow: 'uSunGlow', top: 'uTop', cloud: 'uMid', low: 'uLow', gold: 'uGoldRim', shade: 'uPropShade', light: 'uPropLight', rim: 'uRimLight', tint: 'uNightTint', stars: 'uStars', disc: 'uDisc', galaxy: 'uGalaxy', night: 'uNight'}
function mood(at) {
  const i = clamp(Math.floor(at), 0, 2), t = smoothstep(at - i, 0, 1), a = MOODS[i], b = MOODS[i + 1]
  for (const k in SLOT) COLOURS.includes(k) ? u[SLOT[k]].value.lerpColors(a[k], b[k], t) : u[SLOT[k]].value = lerp(a[k], b[k], t)
}

// Slot colours of the three spirits: base, first shade, deep shade, ink, then options.
const CLOTH = {
  sun: {
    Face: ['#ffffff', '#f4bfae', '#e8a290', '#7e3426', {map: 'face', face: 1}], Body: ['#ffe8dc', '#f4bfae', '#e8a290', '#7e3426'], Mouth: ['#ffffff', '#f2d6da', '#e0bcc8', null, {map: 'mouth'}],
    Hair: ['#ffffff', '#e8b49c', '#d09880', '#7e3426', {map: 'hair', kind: 'LIQUID'}], Cap: ['#ffffff', '#e8b49c', '#d09880', null, {map: 'hair', kind: 'LIQUID'}], Coat: ['#ffffff', '#f0be86', '#de9c6c', '#7e3426', {map: 'coat', edge: .5}], Sleeve: ['#ffffff', '#f0be86', '#de9c6c', '#7e3426', {map: 'sleeve', edge: .5}],
    Liquid: ['#ee8e48', '#e8b49c', '#d09880', '#7e3426', {kind: 'LIQUID'}], Pants: ['#ffffff', '#ebd5c4', '#d8b8aa', '#7e3426', {map: 'pants', edge: .56}], Boot: ['#f6b745', '#f0c79c', '#dea883', '#7e3426', {edge: .56}], Trim: ['#e8854a', '#e8b49c', '#d09880', '#7e3426', {kind: 'LIQUID'}], Lining: ['#d9773a', '#e2b59c', '#cc9880', null]
  },
  star: {
    Face: ['#ffffff', '#f7c9c2', '#e9afb4', '#a8604e', {map: 'face', face: 1}], Body: ['#ffeadb', '#f7c9c2', '#e9afb4', '#a8604e'], Mouth: ['#ffffff', '#f2d6da', '#e0bcc8', null, {map: 'mouth'}],
    Hair: ['#f9e4b6', '#ebcba2', '#d6ab99', '#a2683c', {kind: 'HAIR'}], Cap: ['#e9c38e', '#d8ab84', '#c0917c', null], Coat: ['#fbf6f4', '#e0d7f2', '#c4b7e6', '#7a64a6', {map: 'coat', edge: .52}], Sleeve: ['#fbf6f4', '#e0d7f2', '#c4b7e6', '#7a64a6', {map: 'sleeve', edge: .52}],
    Fur: ['#fbf8ff', '#d3c7f2', '#b4a5e2', '#a08fcb', {edge: .56, soft: .06}], Pants: ['#fcf4e6', '#e5d7e3', '#cab8d8', '#8a6c84', {edge: .6}], Boot: ['#fbf1dd', '#e4d3da', '#c9b4cc', '#86667a', {edge: .56}], Shirt: ['#fff8ec', '#e2d3e4', '#c8b6da', '#96788c'],
    Gold: ['#ffd96e', '#e6ae58', '#c98647', '#94602c', {kind: 'GOLD'}], Gem: ['#bfefff', '#8fc8f0', '#6fa4e4', '#5a7fbf', {kind: 'GOLD'}], Lining: ['#ffffff', '#ffffff', '#ffffff', null, {kind: 'GALAXY'}]
  },
  moon: {
    Face: ['#ffffff', '#d8a090', '#be8474', '#5e3a40', {map: 'face', face: 1}], Body: ['#efbea0', '#d0937a', '#b07660', '#5e3a40'], Mouth: ['#ffffff', '#f2d6da', '#e0bcc8', null, {map: 'mouth'}],
    Hair: ['#e0d5de', '#bfb0c4', '#a595af', '#5e3a40', {map: 'hair', kind: 'HAIR'}], Cap: ['#c3bad5', '#a89dc0', '#9388ae', null], Coat: ['#fef5e8', '#e2d0d4', '#cdb8c6', '#5e3a40', {map: 'coat', edge: .52}], Sleeve: ['#fef5e8', '#e2d0d4', '#cdb8c6', '#5e3a40', {map: 'sleeve', edge: .52}], Hat: ['#fef5e8', '#e2d0d4', '#cdb8c6', '#5e3a40', {edge: .52}],
    Pants: ['#fcf4e6', '#e5d7e3', '#cab8d8', '#8a6c84', {edge: .6}], Boot: ['#fbf1dd', '#e4d3da', '#c9b4cc', '#86667a', {edge: .56}], Knit: ['#934068', '#b98ca8', '#a07a9c', '#5a2a44', {map: 'knit', edge: .5}], Gold: ['#ffd96e', '#e6ae58', '#c98647', '#94602c', {kind: 'GOLD'}], Lining: ['#e9d3c4', '#cdb2b4', '#b2979d', null]
  }
}
const EYES = {White: [1, 0], Iris: [2, .002], Eyeline: [3, .003], Lash: [4, .004], Brow: [5, .09]}
const ARM = {sun: [.2541, 1.0372, .007], star: [.2286, .8824, .0106], moon: [.1787, .8357, .007]}

const textures = new TextureLoader()
const pictures = [] // the page waits for these: a face without its picture is black
const picture = name => { let t; pictures.push(new Promise((ok, no) => { t = textures.load(here + 'tex/' + name + '.webp', ok, null, no) })); t.flipY = false; t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t }
const models = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)

// Compressed positions come with a scale on the node; the shaders want metres.
function metres(mesh) {
  const g = mesh.geometry, plain = (a, m, offset) => {
    const out = new Float32Array(a.count * 3), p = V()
    for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i); offset ? p.applyMatrix4(m) : p.applyMatrix4(m).sub(origin); p.toArray(out, i * 3) }
    return new BufferAttribute(out, 3)
  }
  mesh.updateWorldMatrix(true, false)
  const m = mesh.matrixWorld.clone(), origin = V().applyMatrix4(m)
  g.setAttribute('position', plain(g.attributes.position, m, true))
  if (g.morphAttributes.position) g.morphAttributes.position = g.morphAttributes.position.map(a => plain(a, m, false))
  g.boundingSphere = g.boundingBox = null
  mesh.position.set(0, 0, 0); mesh.quaternion.identity(); mesh.scale.set(1, 1, 1)
  return mesh
}

export class Spirit {
  constructor(id, file) {
    this.id = id; this.root = new Group(); this.lids = []; this.smiles = []
    this.at = {uLook: {value: new Vector2()}, uHead: {value: V(0, 1.0752, -.0129)}, uArm: {value: V(...ARM[id])}, uWave: {value: 0}, uSway: {value: 1}, uPush: {value: V()}, uShut: {value: 0}, uTurn: {value: this.root.matrixWorld}, uGlow: {value: id === 'star' ? .35 : .15}}
    const faceMap = textures.load(here + 'tex/' + id + '-facemap.webp'); faceMap.flipY = false
    const meshes = []; file.scene.traverse(o => { if (o.isMesh) meshes.push(o) })
    for (const mesh of meshes) {
      const slot = mesh.name; metres(mesh); mesh.frustumCulled = false; this.root.add(mesh)
      const shared = {...u, ...this.at, uPull: {value: 0}, uLine: {value: 0}}
      if (EYES[slot]) {
        const [order, pull] = EYES[slot], defines = {EYE: 1, MAP: 1}
        if (slot === 'White') defines.SOLID = 1
        if (slot === 'Iris') defines.IRIS = 1
        mesh.material = new ShaderMaterial({uniforms: {...shared, uPull: {value: pull}, map: {value: picture(id + '-' + slot.toLowerCase())}}, defines, vertexShader: S.heroVertex, fragmentShader: S.heroFragment, vertexColors: true, transparent: true, depthWrite: slot === 'White', side: DoubleSide})
        mesh.renderOrder = order
      } else {
        const [base, shade, deep, ink, o = {}] = CLOTH[id][slot], defines = {}
        if (o.map) defines.MAP = 1
        if (o.face) defines.FACE = 1
        if (o.kind) defines[o.kind] = 1
        const uniforms = {...shared, uColor: {value: C(base)}, uShade: {value: C(shade)}, uDeep: {value: C(deep)}, uInk: {value: C(ink || '#000')}, uEdge: {value: o.edge ?? .46}, uSoft: {value: o.soft ?? .04}, uFaceMap: {value: faceMap}, map: {value: o.map ? picture(id + '-' + o.map) : null}}
        mesh.material = new ShaderMaterial({uniforms, defines, vertexShader: S.heroVertex, fragmentShader: S.heroFragment, vertexColors: true, side: DoubleSide})
        if (ink) {
          const line = new Mesh(mesh.geometry, new ShaderMaterial({uniforms: {...uniforms, uLine: {value: 1.5}}, defines: {LINE: 1}, vertexShader: S.heroVertex, fragmentShader: S.heroFragment, vertexColors: true, side: BackSide}))
          line.frustumCulled = false; line.morphTargetInfluences = mesh.morphTargetInfluences; line.morphTargetDictionary = mesh.morphTargetDictionary; this.root.add(line)
        }
      }
      const keys = mesh.morphTargetDictionary, w = mesh.morphTargetInfluences
      if (w) { w.fill(0); if ('EYE_Close' in keys) this.lids.push([w, keys.EYE_Close, keys.EYE_Joy]); if ('MTH_Joy' in keys) this.smiles.push([w, keys.MTH_Joy, keys.MTH_Fun]) }
    }
    this.body = new Mesh(new SphereGeometry(.62, 8, 6), new ShaderMaterial({visible: false})); this.body.position.y = .8; this.body.scale.set(.6, 1.28, .5); this.turn = 0; this.turning = 0; this.tilt = 0; this.body.spirit = this; this.root.add(this.body)
    this.want = new Vector2(); this.joy = 0; this.shut = 0; this.next = 2 + rnd() * 3; this.hop = 9; this.sleepy = id === 'moon' ? 1 : 0; this.base = V(); this.spin = 0
  }
  greet() { this.hop = 0; this.awake = 7 }
  drag(dx) { this.turn += dx * 5; this.turning = this.turning * .7 + dx * 90; this.awake = 7; this.idle = 0 }
  update(t, dt, eye, pointer) {
    this.hop += dt; this.awake = Math.max(0, (this.awake || 0) - dt)
    const glad = this.hop < 3 ? 1 : 0, asleep = this.sleepy && !this.awake ? 1 : 0, ease = 1 - Math.exp(-dt * 5)
    this.joy += (glad - this.joy) * ease
    const blink = Math.max(0, 1 - Math.abs(t - this.next) / .09); if (t > this.next + .1) this.next = t + 2 + Math.random() * 3.6
    this.shut += (asleep - this.shut) * ease
    const close = Math.max(blink * (1 - this.joy), this.shut * (1 - this.joy)), joy = this.joy
    for (const [w, a, b] of this.lids) { w[a] = close; if (b !== undefined) w[b] = joy }
    for (const [w, a, b] of this.smiles) { w[a] = joy * .8; if (b !== undefined) w[b] = asleep ? 0 : .35 * (1 - joy) }
    this.at.uShut.value = Math.max(close, joy)
    asleep ? this.want.set(.16 + Math.sin(t * .5) * .03, -.24 + Math.sin(t * .9) * .025) : this.want.set(clamp(pointer.x * .75 + eye.x, -.75, .75), clamp(pointer.y * .38 + eye.y, -.34, .4))
    this.at.uLook.value.lerp(this.want, 1 - Math.exp(-dt * 4.5))
    this.at.uWave.value = this.id === 'sun' ? Math.sin(t * 5.2) * .24 * smoothstep(Math.sin(t * .8), -.4, .2) + this.joy * Math.sin(t * 11) * .10 : Math.sin(t * 1.1) * .05 + this.joy * Math.sin(t * 9) * .14
    // Turned by hand, a spirit keeps going, then comes back round to face you.
    if (!this.held) { this.idle = (this.idle || 0) + dt; this.turn += this.turning * dt; this.turning *= Math.exp(-dt * 1.6); if (this.idle > 2.5) { this.turn -= Math.round(this.turn / Math.PI / 2) * Math.PI * 2; this.turn *= Math.exp(-dt * 2.4) } } else this.turning *= Math.exp(-dt * 9)
    const h = this.hop, jump = h < .62 ? Math.sin(h / .62 * Math.PI) * .30 : h > .7 && h < 1.1 ? Math.sin((h - .7) / .4 * Math.PI) * .10 : 0
    this.at.uPush.value.set(0, jump * 1.4 * Math.cos(Math.min(h, .62) / .62 * Math.PI), 0)
    this.root.position.copy(this.base); this.root.position.y += jump + (this.float || 0) * Math.sin(t * 1.15)
    this.root.rotation.y = this.spin + this.turn + Math.sin(t * .4) * .04 + (h < .62 && this.id === 'star' ? smoothstep(h, 0, .62) * Math.PI * 2 : 0); this.root.rotation.z = this.tilt + (this.float || 0) * .35 * Math.sin(t * .9)
    this.root.updateMatrixWorld(true)
  }
}

const prop = (o = {}) => new ShaderMaterial({uniforms: {...u, uTint: {value: C(o.tint || '#fff').multiplyScalar(o.boost || 1)}, uLift: {value: o.lift || 0}, uGlow: {value: o.glow || 0}, uWind: {value: .32}}, defines: o.grass ? {GRASS: 1} : {}, vertexShader: S.propVertex, fragmentShader: S.propFragment, vertexColors: true, side: DoubleSide})
const cloud = () => new ShaderMaterial({uniforms: u, vertexShader: S.cloudVertex, fragmentShader: S.cloudFragment})
const flat = (fragmentShader, extra = {}) => new ShaderMaterial({uniforms: {...u, uShow: {value: 1}}, vertexShader: S.flatVertex, fragmentShader, transparent: true, depthWrite: false, side: DoubleSide, ...extra})

// Three homes on one climb through the clouds.
const HOME = [V(0, 0, 0), V(40, 10, -58), V(-22, 21, -122)]
const floor = z => lerp(-7, 14, smoothstep(-z, 6, 128))

function billow(x, z) {
  const n = (a, b, s) => { const X = a * s, Z = b * s, i = Math.floor(X), j = Math.floor(Z), f = X - i, g = Z - j, h = (p, q) => { const v = Math.sin(p * 127.1 + q * 311.7) * 43758.5453; return v - Math.floor(v) }, w = f * f * (3 - 2 * f), y = g * g * (3 - 2 * g); return lerp(lerp(h(i, j), h(i + 1, j), w), lerp(h(i, j + 1), h(i + 1, j + 1), w), y) * 2 - 1 }
  const round = v => 1 - (1 - Math.min(1, Math.abs(v) * 1.6)) ** 2
  const bend = n(x, z, .05) * 6
  return round(n(x + bend, z, .045)) * 5.2 + round(n(x + 31, z - bend + 17, .13)) * 2.1 + round(n(x - 9, z + 5, .37)) * .62 + n(x, z, .012) * 3.2
}
function sea(scale) {
  const nx = Math.round(230 * scale), nz = Math.round(240 * scale), pos = new Float32Array(nx * nz * 3), crest = new Float32Array(nx * nz), index = []
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const s = i / (nx - 1) * 2 - 1, t = j / (nz - 1), k = j * nx + i, x = 75 * s + 460 * s ** 5, z = 26 - 190 * t - 560 * t ** 6, h = billow(x, z)
    pos.set([x, floor(z) - 5.2 + h * (1 + Math.min(2, Math.max(0, -z - 150) / 160)), z], k * 3); crest[k] = clamp((h + 1.5) / 8, 0, 1)
    if (i < nx - 1 && j < nz - 1) index.push(k, k + 1, k + nx, k + 1, k + nx + 1, k + nx)
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('crest', new BufferAttribute(crest, 1)); g.setIndex(index); g.computeVertexNormals()
  const n = g.attributes.normal; if (n.getY(nx * 4 + 9) < 0) { for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]]; g.setIndex(index); g.computeVertexNormals() }
  const m = new Mesh(g, cloud()); m.frustumCulled = false; return m
}

function motes(kind, count, size, center, spread, flow, additive) {
  const g = new BufferGeometry(), seed = new Float32Array(count * 4); for (let i = 0; i < seed.length; i++) seed[i] = rnd()
  g.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3)); g.setAttribute('seed', new BufferAttribute(seed, 4))
  const p = new Points(g, new ShaderMaterial({uniforms: {...u, uSize: {value: size}, uShow: {value: 1}, uCenter: {value: center}, uSpread: {value: spread}, uFlow: {value: flow}}, defines: {KIND: kind}, vertexShader: S.moteVertex, fragmentShader: S.moteFragment, transparent: true, depthWrite: false, blending: additive ? AdditiveBlending : NormalBlending}))
  p.frustumCulled = false; p.renderOrder = 8; return p
}

function wings() {
  const g = new Group()
  // Each feather: a long petal, from the shoulder out. Angle, length, width.
  for (const side of [-1, 1]) [[72, 1.75, .30], [52, 1.95, .33], [32, 1.70, .30], [12, 1.32, .25], [-12, .98, .20], [-32, .70, .15]].forEach(([a, l, w], i) => {
    const n = 18, pos = [], uv = [], index = []
    for (let k = 0; k <= n; k++) for (const s of [-1, 0, 1]) { const t = k / n, half = w * Math.sin(Math.PI * Math.min(1, t ** .8)) ** .8 * (1 - .25 * t); pos.push(s * half, t * l, -.10 * t * t * l + Math.abs(s) * .03); uv.push(s, t) }
    for (let k = 0; k < n; k++) for (const s of [0, 1]) { const q = k * 3 + s; index.push(q, q + 1, q + 3, q + 1, q + 4, q + 3) }
    const b = new BufferGeometry(); b.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); b.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); b.setIndex(index)
    const f = new Mesh(b, flat(S.wingFragment, {uniforms: {...u, uShow: {value: 1}, uTouch: {value: 0}}})); f.userData = {side, a: MathUtils.degToRad(90 - a), i}; f.position.set(side * .05, .92, -.17 - i * .012); f.renderOrder = -1; g.add(f)
  })
  const plume = g.plume = new Plume([...g.children])
  g.update = (t, joy, dt) => { plume.step(dt); for (const f of g.children) { const {side, a, i} = f.userData; f.rotation.z = -side * (a + Math.sin(t * 1.5 - i * .35) * .05 - joy * .12) + f.bend.x; f.rotation.y = side * (.30 + Math.sin(t * 1.5 - i * .3) * .12) - f.bend.x * .35 } }
  return g
}

const sleep = ms => new Promise(r => setTimeout(r, ms))

export async function open(host, {phone, onSlow}) {
  const renderer = new WebGLRenderer({antialias: true, powerPreference: 'high-performance', stencil: false})
  let ratio = Math.min(devicePixelRatio || 1, phone ? 2 : 1.6); renderer.setPixelRatio(ratio)
  renderer.debug.checkShaderErrors = !!host.dataset.debug
  const scene = new Scene(), camera = new PerspectiveCamera(34, 1, .1, 900)
  const files = await Promise.all(['world', 'sun', 'star', 'moon'].map(n => models.loadAsync(here + n + '.glb?v=3')))
  const kit = {}; files[0].scene.traverse(o => { if (o.isMesh) kit[o.name || o.parent.name] = metres(o).geometry })
  await sleep(0)

  const sky = new Mesh(new SphereGeometry(1, 48, 32), new ShaderMaterial({uniforms: u, vertexShader: S.skyVertex, fragmentShader: S.skyFragment, side: BackSide, depthWrite: false})); sky.frustumCulled = false; sky.renderOrder = -9; scene.add(sky)
  scene.add(sea(phone ? .72 : 1)); await sleep(0)

  const plain = prop(), put = (name, x, y, z, s = 1, turn = 0, mat = plain) => { const m = new Mesh(kit[name].index && LAND.has(name) ? kit[name].clone() : kit[name], mat); m.kind = name; m.position.set(x, y, z); m.scale.setScalar(s); m.rotation.y = turn; scene.add(m); m.updateMatrixWorld(); return m }
  const toys = [], toy = (m, o) => { toys.push(new Toy(m, o)); return m }, own = o => { const mat = prop(o); return [mat, mat.uniforms.uGlow] }
  const lit = (name, x, y, z, s, turn, o, how) => { const [mat, light] = own(o); return toy(put(name, x, y, z, s, turn, mat), {light, ...how}) }
  const ROOF = {squash: .5, sway: .05, sparks: 18, tap: 'home'}, TREE = {sway: .26, squash: .22, sparks: 40}, ISLE = {spin: 'y', dip: 2.4, sparks: 16, dust: 2}, HALL = {squash: .28, sparks: 40, dust: 3}
  const PINK = {boost: 1.12, lift: .08}, COSY = {boost: 1.12, lift: .12}
  const floats = [], drift = (m, by = .25, pace = .4) => { floats.push({m, y: m.position.y, by, pace, at: rnd(0, 9)}); return m }
  // An isle is one piece of land plus loose bushes and cypresses. Things stand on the land, never on a bush.
  const LAND = new Set(['Isle', 'Islet', 'Clearing']), pieces = {}
  for (const name of LAND) {
    const g = kit[name], at = g.attributes.position, index = g.index.array, seen = new Map(), up = [], root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }, same = new Uint32Array(at.count)
    for (let i = 0; i < at.count; i++) { const key = [at.getX(i), at.getY(i), at.getZ(i)].map(v => Math.round(v * 800)).join(); if (!seen.has(key)) { seen.set(key, up.length); up.push(up.length) } same[i] = seen.get(key) }
    for (let i = 0; i < index.length; i += 3) { const a = root(same[index[i]]); up[root(same[index[i + 1]])] = a; up[root(same[index[i + 2]])] = root(a) }
    const parts = new Map(); for (let i = 0; i < index.length; i += 3) { const r = root(same[index[i]]); if (!parts.has(r)) parts.set(r, []); parts.get(r).push(index[i], index[i + 1], index[i + 2]) }
    pieces[name] = [...parts.values()].map(list => { const lo = V(1e9, 1e9, 1e9), hi = V(-1e9, -1e9, -1e9), p = V(); for (const i of list) { p.fromBufferAttribute(at, i); lo.min(p); hi.max(p) } return {list, lo, hi, x: (lo.x + hi.x) / 2, z: (lo.z + hi.z) / 2, r: Math.max(hi.x - lo.x, hi.z - lo.z) / 2} })
    const size = Math.max(...pieces[name].map(p => p.r)); for (const p of pieces[name]) p.land = p.r > size * .2
  }
  const soils = {}, soil = name => soils[name] ??= (() => { const g = new BufferGeometry(); g.setAttribute('position', kit[name].attributes.position); g.setIndex(pieces[name].filter(p => p.land).flatMap(p => p.list)); return new Mesh(g, new ShaderMaterial({side: DoubleSide})) })()
  const ray = new Raycaster(), ground = (island, x, z) => { const m = soil(island.kind); m.matrixWorld.copy(island.matrixWorld); ray.set(V(x, island.position.y + 30, z), V(0, -1, 0)); return ray.intersectObject(m)[0]?.point.y ?? null }
  // The lowest ground under a round foot, so no corner hangs in the air; plants inside the foot are cut away.
  const stand = (island, x, z, r, clear = r) => {
    let y = ground(island, x, z); if (y === null) return null
    for (let i = 0; i < 8; i++) y = Math.min(y, ground(island, x + Math.cos(i * .785) * r, z + Math.sin(i * .785) * r) ?? y)
    const p = island.worldToLocal(V(x, y, z)), k = clear / island.scale.x, keep = (island.keep || pieces[island.kind]).filter(q => q.land || Math.hypot(q.x - p.x, q.z - p.z) > k + q.r)
    if (keep.length !== (island.keep || pieces[island.kind]).length) island.geometry.setIndex(keep.flatMap(q => q.list)); island.keep = keep; return y
  }
  const lawn = (island, at, r, count, clear) => {
    const m = new InstancedMesh(kit.Grass, prop({grass: 1, lift: .3, tint: '#f4ffc8', boost: 1.9}), count), d = new Object3D(); let n = 0
    for (let i = 0; i < count * 2 && n < count; i++) { const a = rnd(0, 6.28), k = Math.sqrt(rnd()) * r, x = at.x + Math.cos(a) * k, z = at.z + Math.sin(a) * k; if (k < clear) continue; const y = ground(island, x, z); if (y === null || Math.abs(y - at.y) > .35) continue; d.position.set(x, y - .01, z); d.rotation.y = a * 3; d.scale.setScalar(rnd(.7, 1.5)); d.updateMatrix(); m.setMatrixAt(n++, d.matrix) }
    m.count = n; m.frustumCulled = false; scene.add(m)
  }

  // Dawn: Sun Spirit on a small isle, the temple and the village behind.
  const [sun, star, moon] = ['sun', 'star', 'moon'].map((id, i) => { const s = new Spirit(id, files[i + 1]); scene.add(s.root); return s }), spirits = [sun, star, moon]
  const isle = put('Clearing', 0, -.05, -.4, 1.25, 2.9); sun.base.set(0, ground(isle, 0, 0) ?? 0, 0)
  lawn(isle, sun.base, 3.6, phone ? 240 : 420, .22)
  const treeAt = (x, z) => ground(isle, x, z) ?? sun.base.y
  lit('StarTree', 1.75, stand(isle, 1.75, -1.7, .22, .75), -1.7, 1.15, .6, PINK, TREE); lit('StarTree', -2.5, stand(isle, -2.5, -1.9, .18, .6) ?? sun.base.y, -1.9, .8, 2, PINK, TREE); for (const [x, z, s] of [[.75, .55, 1.1], [1.05, .1, .9], [-.8, .7, 1], [1.5, -.5, 1.2], [-1.2, .2, .8]]) lit('Lily', x, treeAt(x, z), z, s, x * 9, {}, {sway: .55, squash: .5, sparks: 12, dust: .5})
  const BUSH = {squash: .45, sway: .12, sparks: 14, dust: .7}, bushes = (island, list) => { for (const [x, z, s, t] of list) { const y = stand(island, x, z, .3 * s, 0); if (y !== null) lit('Bush', x, y - .03 * s, z, s, t, {}, BUSH) } }
  bushes(isle, [[2.55, -1.15, .95, 0], [2.95, -.55, .6, 2], [-3.0, -1.2, .7, 1], [-1.5, -2.6, .8, 4], [.6, -2.9, .6, 3]])
  const village = put('Isle', 24, -1.5, -40, .95, .5); for (const [n, x, z, t] of [['HousePeach', 19, -34, .4], ['HouseMint', 26, -36, -.3], ['HouseLilac', 31, -41, -.5]]) lit(n, x, stand(village, x, z, 2.1) ?? -1.5, z, .8, t, {}, {...ROOF, dust: 3})
  drift(lit('Islet', -27, 9.5, -40, 1.1, 1, {}, ISLE)); const holy = put('Isle', -30, 2.9, -62, .9, 2); lit('Temple', -30, stand(holy, -30, -62, 6.8) ?? -1, -62, 1.05, .3, {}, HALL)
  drift(lit('Islet', 9, 5.6, -30, .55, 4, {}, ISLE), .35)

  // Starlight: the great wheel, the observatory and passing planets.
  const [sx, sy, sz] = HOME[1].toArray(), rock = put('Clearing', sx, sy - 1.5, sz - .3, 1.0, 2.9); star.base.set(sx, sy, sz); star.float = .07
  lawn(rock, V(sx, sy - 1.4, sz), 2.9, phone ? 120 : 220, 0)
  const wheel = new Mesh(new PlaneGeometry(5.6, 5.6), flat(S.wheelFragment)); wheel.position.set(sx, sy + 1.05, sz - 1.7); wheel.renderOrder = -3; scene.add(wheel); toy(wheel, {spin: 'z', sparks: 40, dust: 1.6}); wheel.ring = true
  const wing = wings(); star.root.add(wing)
  const planet = (x, y, z, r, tint) => { const m = drift(lit('Planet', sx + x, sy + y, sz + z, r, 0, {tint, lift: .1, glow: .12}, null), .3, .25); m.rotation.z = .4; toys.pop(); return toy(m, {spin: 'y', squash: .35, dip: 1.5, light: m.material.uniforms.uGlow, sparks: 30, dust: 2}) }
  const pink = planet(-8.8, 7.6, -17, 1.3, '#ffb0c8'), hoop = new Mesh(kit.Ring, prop({tint: '#fff', lift: .5, glow: .2})); hoop.scale.setScalar(1.05); pink.add(hoop); hoop.rotation.x = .35
  planet(8.4, 3.6, -13, .62, '#ffd59a'); planet(3.9, 6.4, -20, .9, '#9ad8ff')
  const tower = put('Isle', sx - 15, sy + 2.6, sz - 34, .62, 1.1); lit('Tower', sx - 15, stand(tower, sx - 15, sz - 34, 3.4) ?? sy, sz - 34, .85, .5, {}, HALL)
  const pass = put('Isle', sx + 17, sy + 3, sz - 40, .60, 4); lit('Gate', sx + 17, stand(pass, sx + 17, sz - 40, 4.6) ?? sy + 1.5, sz - 40, .72, -.35, {}, HALL)
  for (const [x, z, s] of [[-1.5, -.9, .8], [1.7, -1, .65], [1.95, .2, .4]]) { const y = ground(rock, sx + x, sz + z); if (y !== null) lit('Crystals', sx + x, y - .75 * s, sz + z, s, x * 3, {glow: .35}, {squash: .6, sparks: 24}) }

  bushes(rock, [[sx + 2.1, sz - .5, .8, 1], [sx - 2.0, sz - .2, .65, 3], [sx + .9, sz - 1.9, .7, 5]])

  // Moonlight: a cradle in front of the moon, sleepy houses below.
  const [mx, my, mz] = HOME[2].toArray(); moon.base.set(mx, my, mz); moon.float = .06; moon.spin = .12
  const disc = new Mesh(new PlaneGeometry(1, 1), flat(S.moonFragment)); disc.scale.setScalar(33); disc.position.set(mx + .8, my + 2.6, mz - 26); disc.renderOrder = -6; scene.add(disc); disc.moon = true; const swell = new Spring(60, 5), sway = new Spring(22, 1.6)
  const cradle = new Mesh(kit.Crescent, prop({tint: '#cfc0f6', lift: .15, glow: .10})); cradle.scale.setScalar(.92); cradle.rotation.z = Math.PI / 2; const nest = new Group(); nest.add(cradle); cradle.position.set(0, .60, -.22); nest.position.set(mx, my - .30, mz - .05); scene.add(nest); cradle.cradle = true
  const town = (x, y, z, s, turn, homes) => { const i = put('Isle', mx + x, my + y, mz + z, s, turn); for (const [n, a, b, k, t] of homes) { const px = mx + x + a, pz = mz + z + b, h = stand(i, px, pz, n === 'StarTree' ? .25 * k : 2.6 * k, n === 'StarTree' ? .8 * k : 2.8 * k); if (h !== null) n === 'StarTree' ? lit(n, px, h, pz, k, t, PINK, {...TREE, dust: 1.6}) : lit(n, px, h, pz, k, t, COSY, {...ROOF, dust: 1.6}) } return i }
  town(-13.5, -3.6, -13, .42, .4, [['HouseLilac', -3.3, .6, .72, .5], ['HousePeach', 1.3, .2, .6, -.2], ['StarTree', 4.3, .9, 1.2, 0]])
  town(13, -3.4, -10, .40, 2.2, [['HouseMint', -1.4, .6, .66, -.5], ['HouseLilac', 3, -.2, .58, -.2], ['StarTree', -4.7, 1, 1.15, 1]])
  drift(lit('Islet', mx - 8.5, my + 5.5, mz - 19, .5, 1, {}, ISLE), .3); drift(lit('Islet', mx + 11, my + 6.8, mz - 21, .42, 3, {}, ISLE), .3)

  // Real cloud lumps beside the path, so the climb passes through something.
  for (const [name, n] of [['CloudA', 14], ['PuffA', phone ? 4 : 9], ['CloudB', 12]]) {
    const m = new InstancedMesh(kit[name], cloud(), n), d = new Object3D()
    for (let i = 0; i < n; i++) { const t = rnd(), z = lerp(4, -150, t), side = rnd() < .5 ? -1 : 1, middle = z > -58 ? lerp(0, 40, clamp(-z / 58, 0, 1)) : lerp(40, -22, (-z - 58) / 64); d.position.set(middle + side * rnd(9, 34), floor(z) + rnd(-2.4, .4), z); d.scale.setScalar(rnd(.8, 1.9)); d.rotation.y = rnd(0, 6.28); d.updateMatrix(); m.setMatrixAt(i, d.matrix) }
    m.frustumCulled = false; scene.add(m)
  }

  const petals = motes(0, phone ? 50 : 90, .085, V(0, 1.6, -1), V(9, 5, 9), V(.35, -.16, .05)), dust = motes(1, phone ? 90 : 170, .16, V(sx, sy + 1.2, sz - 1), V(11, 6, 8), V(.05, .10, 0), true), wisps = motes(2, phone ? 22 : 34, .30, V(mx, my + 1.7, mz - 3), V(12, 5.4, 9), V(.10, .05, 0))
  scene.add(petals, dust, wisps)

  // Lanterns: a tap in the night lets one go.
  const COUNT = 90, lamps = new InstancedMesh(kit.Lantern, prop({glow: .9, lift: .7}), COUNT), lamp = [], d = new Object3D(); lamps.frustumCulled = false; scene.add(lamps)
  const release = (x, y, z) => { const l = lamp.reduce((a, b) => b.born < a.born ? b : a); Object.assign(l, {x, y, z, born: u.uTime.value, k: rnd(), up: rnd(.35, .7)}) }
  for (let i = 0; i < COUNT; i++) lamp.push({x: mx + rnd(-15, 15), y: my + rnd(-4, 0), z: mz + rnd(-17, 4), born: i < 42 ? -rnd(0, 26) : -99, k: rnd(), up: rnd(.25, .6)})
  const spark = {p: Array.from({length: 160}, () => ({at: V(), v: V(), life: 0, size: 1})), next: 0, mesh: null}; { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(480), 3)); g.setAttribute('life', new BufferAttribute(new Float32Array(160), 1))
    spark.mesh = new Points(g, new ShaderMaterial({uniforms: u, transparent: true, depthWrite: false, blending: AdditiveBlending, vertexShader: 'attribute float life; varying float vL; uniform float uScale; void main(){ vL=life; vec4 v=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; gl_PointSize=.22*life*uScale/-v.z; }', fragmentShader: 'varying float vL; void main(){ vec2 p=gl_PointCoord*2.-1.; float s=max(exp(-abs(p.x)*20.)*exp(-abs(p.y)*4.),exp(-abs(p.y)*20.)*exp(-abs(p.x)*4.))+exp(-dot(p,p)*8.)*.6; gl_FragColor=vec4(1.,.90,.62,s*smoothstep(0.,.3,vL)*min(1.,vL*3.)); }'})); spark.mesh.frustumCulled = false; spark.mesh.renderOrder = 9; scene.add(spark.mesh) }
  const burst = (at, count = 40, size = 1) => { for (let i = 0; i < count; i++) { const p = spark.p[spark.next = (spark.next + 1) % 160]; p.at.copy(at); p.v.set(rnd(-1, 1), rnd(-.3, 1.4), rnd(-.5, 1)).normalize().multiplyScalar(rnd(.8, 2.6) * size); p.life = rnd(.7, 1.1); p.size = size } }

  // Camera stops: opening view, three visits, and the goodnight view. [eye, target, field of view]
  const near = [
    [V(1.6, 2.0, 11.2), V(.6, 2.35, -8), 36], [V(.75, 1.25, 4.5), V(0, .95, 0), 32],
    [V(sx - .9, sy + .85, sz + 5.9), V(sx, sy + 1.05, sz), 36], [V(mx + .5, my + .75, mz + 5.6), V(mx, my + 1.0, mz), 36],
    [V(mx, my + 2.0, mz + 15), V(mx, my + 3.0, mz - 8), 40]
  ]
  let width = 1, height = 1, tall = false
  function size() {
    width = host.clientWidth; height = host.clientHeight; tall = height > width * 1.05
    renderer.setSize(width, height, false); camera.aspect = u.uAspect.value = width / height; u.uScale.value = height * ratio * 1.6
  }
  const eye = V(), target = V(), A = V(), B = V()
  function shot(k, e, t) {
    const [a, b, f] = near[k], back = tall ? [.92, 1.42, 1.62, 1.45, 1.0][k] : Math.max(1, 1.45 / camera.aspect)
    t.copy(b); e.copy(a).sub(b).multiplyScalar(back).add(b); if (tall && !k) { t.x -= .5; e.x -= .9 } return tall ? f + 6 : f
  }
  await Promise.all(pictures)
  const still = {frozen: false}
  let place = 0, aim = 0, running = false, last = 0, raf = 0, slow = 0, frames = 0, spent = 0
  let before = 0, kept = false; const full = ratio
  let held = null, grip = 0, over = null, moved = null, handAt = 0
  const now = V()
  const pointer = new Vector2(), soft = new Vector2(), looks = V()
  function frame(now) {
    raf = running ? requestAnimationFrame(frame) : 0
    const gap = now - last; last = now
    draw(Math.min(.05, Math.max(.001, gap / 1000)))
    if (gap < 250 && ++frames > 20) { spent += gap; if (frames === 80) { // a second of real frames decides the resolution, or the films
      const mean = spent / 60; frames = spent = 0
      // A browser saving battery holds 30 frames whatever we draw: if fewer pixels do not help, give them back.
      if (before && mean > before * .9 && mean < 42) { ratio = full; kept = true; before = 0; renderer.setPixelRatio(ratio); size() }
      else if (mean > 24 && ratio > 1 && !kept) { before = mean; ratio = Math.max(1, ratio * .75); renderer.setPixelRatio(ratio); size() }
      else if (mean > 42 && ++slow > 2) onSlow()
    } }
  }
  function draw(dt) {
    const t = u.uTime.value += still.frozen ? 0 : dt; place = Math.abs(aim - place) > 1.6 ? aim : place + (aim - place) * (1 - Math.exp(-dt * 5.5)); soft.lerp(pointer, 1 - Math.exp(-dt * 3))
    const i = clamp(Math.floor(place), 0, 3), k = place - i, m = smoothstep(k, .12, .88), f = lerp(shot(i, eye, target), shot(i + 1, A, B), m)
    const lift = i > 0 && i < 3 ? Math.sin(m * Math.PI) : 0; eye.lerp(A, m); target.lerp(B, m); eye.y += lift * 2.4; eye.z += lift * 5; target.y += lift * 1.6
    eye.x += soft.x * .28 + Math.sin(t * .31) * .05; eye.y += soft.y * .14 + Math.sin(t * .43) * .035
    if (still.view) { eye.copy(still.view[0]); target.copy(still.view[1]) } camera.position.copy(eye); camera.lookAt(target); camera.fov = f + lift * 9
    const words = place < .5 ? lerp(0, 1, smoothstep(place, 0, 1)) : place > 3 ? 1 - smoothstep(place, 3, 3.8) : 1
    // Leave room for the words: beside on wide screens, below on tall ones.
    if (tall) camera.setViewOffset(width, height, 0, height * (place > 3 ? lerp(-.07, .17, words) : lerp(.21, .17, words)), width, height); else camera.setViewOffset(width, height, -width * lerp(.10, .19, words) * (1 - smoothstep(place, 3, 4)), -height * .11 * smoothstep(place, 3, 4), width, height)
    mood(clamp(place - 1, 0, 2) + clamp(place - 3, 0, 1)); u.uFar.value = lerp(40, 30, clamp(place - 1, 0, 1))
    spirits.forEach((s, n) => { s.root.visible = Math.abs(place - n - 1) < (n ? 1 : 1.3); if (!s.root.visible) return; looks.copy(eye).sub(s.base); s.update(t, dt, {x: clamp(Math.atan2(looks.x, looks.z) - s.spin, -.5, .5) * .7, y: .02}, soft) })
    wing.update(t, star.joy, dt); reach(dt); wheel.material.uniforms.uShow.value = 1 - smoothstep(place, 2.4, 2.9); wheel.visible = place > .9 && place < 2.95; petals.visible = place < 1.95; dust.visible = place > 1.05 && place < 2.95; wisps.visible = place > 2.1
    disc.quaternion.copy(camera.quaternion); disc.scale.setScalar(33 * (1 + swell.step(dt) * .06)); moon.tilt = sway.step(dt) * .22; disc.material.uniforms.uShow.value = smoothstep(place, 1.9, 2.6); disc.visible = place > 1.9
    nest.position.y = my - .42 + Math.sin(t * 1.15 - .5) * .05; nest.rotation.z = Math.sin(t * .9) * .03 + moon.tilt
    for (const o of floats) o.m.position.y = o.y + Math.sin(t * o.pace + o.at) * o.by
    for (const o of toys) o.step(dt, o.mesh.position.y)
    lamps.visible = place > 2.2; if (lamps.visible) { lamp.forEach((l, n) => { const age = t - l.born; if (l.born > -90 && age > 30 && n < 42) Object.assign(l, {x: mx + rnd(-15, 15), y: my + rnd(-5, -2), z: mz + rnd(-17, 2), born: t}); d.position.set(l.x + Math.sin(age * .5 + l.k * 9) * .4, l.y + age * l.up, l.z); d.rotation.y = age * .6 + l.k * 6; d.scale.setScalar((.45 + l.k * .4) * smoothstep(age, 0, .8) * (1 - smoothstep(age, 22, 29)) + 1e-4); d.updateMatrix(); lamps.setMatrixAt(n, d.matrix) }); lamps.instanceMatrix.needsUpdate = true }
    const g = spark.mesh.geometry; spark.p.forEach((p, n) => { p.life = Math.max(0, p.life - dt * .9); p.v.y -= dt * 1.1 * p.size; p.at.addScaledVector(p.v, dt); p.at.toArray(g.attributes.position.array, n * 3); g.attributes.life.array[n] = p.life * p.size }); g.attributes.position.needsUpdate = g.attributes.life.needsUpdate = true
    renderer.render(scene, camera)
  }
  size(); host.append(renderer.domElement); new ResizeObserver(() => { size(); if (!running) draw(.001) }).observe(host)
  renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); onSlow() })
  if (renderer.compileAsync) await renderer.compileAsync(scene, camera)
  draw(.016)
  const touch = (x, y) => { const r = host.getBoundingClientRect(); return new Vector2((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2) }

  // What is under the pointer: the nearest model that answers. A finger may miss by a little.
  const parts = [...spirits.map(s => s.body), ...wing.children, ...toys.map(o => o.mesh), disc, cradle], lawnHit = V()
  const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true }
  function pick(x, y) {
    ray.setFromCamera(touch(x, y), camera)
    for (const hit of ray.intersectObjects(parts.filter(shown), false)) {
      if (hit.object.ring) { const r = Math.hypot(hit.uv.x - .5, hit.uv.y - .5); if (r < .33 || r > .49) continue }
      if (hit.object.moon && Math.hypot(hit.uv.x - .5, hit.uv.y - .5) > .209) continue
      if (hit.object.plume && Math.abs(hit.uv.x) > .97) continue
      return hit
    }
    return null
  }
  const feel = (x, y) => { let hit = pick(x, y); if (!hit || hit.object.moon) for (const [a, b] of [[0, 9], [9, 0], [0, -9], [-9, 0], [0, 18], [16, 9], [-16, 9]]) { const h = pick(x + a, y + b); if (h && !h.object.moon) return h } if (!hit) ray.setFromCamera(touch(x, y), camera); return hit }
  const lampAt = (x, y) => { // lanterns are small and moving: nearest one on screen
    if (!lamps.visible) return null
    const p = touch(x, y), q = V(); let best = null, near = 30 / height * 2
    for (const l of lamp) { const age = u.uTime.value - l.born; if (l.born < -90 || age > 27) continue; q.set(l.x + Math.sin(age * .5 + l.k * 9) * .4, l.y + age * l.up, l.z).project(camera); if (q.z > 1) continue; const far = Math.hypot((q.x - p.x) * camera.aspect, q.y - p.y); if (far < near) { near = far; best = l } }
    return best
  }
  const featherAngle = (f, x, y) => { // how far the pointer has pulled this feather from its rest
    ray.setFromCamera(touch(x, y), camera); const p = ray.ray.origin.clone(), v = ray.ray.direction.clone(), inv = star.root.matrixWorld.clone().invert(); p.applyMatrix4(inv); v.transformDirection(inv)
    if (Math.abs(v.z) < .05) return 0
    p.addScaledVector(v, (f.position.z - p.z) / v.z).sub(f.position); let off = Math.atan2(-p.x, p.y) + f.userData.side * f.userData.a; while (off > Math.PI) off -= Math.PI * 2; while (off < -Math.PI) off += Math.PI * 2; return off
  }
  // Once a frame: brushing with the mouse, and the grass under it.
  function reach(dt) {
    handAt = Math.max(0, handAt - dt * .5); u.uHand.value.w += ((moved || handAt > 0 ? 1 : 0) * (handAt > 0) - u.uHand.value.w) * (1 - Math.exp(-dt * 7))
    if (!moved || held) { moved = null; return }
    const {x, y, dx} = moved; moved = null
    const hit = pick(x, y), o = hit && hit.object
    if (o && o.plume) o.plume.brush(o, -dx * 14); else if (o && o.toy && o !== over) o.toy.brush(Math.sign(dx) * .6); else if (o && o.cradle && o !== over) sway.v += dx * 4
    over = o; host.dispatchEvent(new CustomEvent('hold', {detail: hit || lampAt(x, y) ? 'over' : ''}))
    const lawns = place < 1.6 ? isle : null; if (lawns) { ray.setFromCamera(touch(x, y), camera); const g = ray.intersectObject(lawns)[0]; if (g) { u.uHand.value.set(g.point.x, g.point.y, g.point.z, u.uHand.value.w); handAt = 1 } }
  }
  return {
    go(v) { aim = v }, jump(v) { aim = place = v; if (!running) draw(.016) }, get place() { return place }, get turns() { return spirits.map(s => +s.turn.toFixed(2)) }, info: renderer.info, step: draw, get ratio() { return ratio },
    freeze(on) { still.frozen = on },
    run(on) { if (on === running) return; running = on; last = performance.now(); frames = spent = 0; if (on) raf = requestAnimationFrame(frame); else cancelAnimationFrame(raf) },
    point(x, y) { const p = touch(x, y); moved = {x, y, dx: (moved ? moved.dx : 0) + p.x - pointer.x}; pointer.copy(p) },
    look(a, b) { still.view = a && [V(...a), V(...b)] }, get toys() { return toys.map(o => [o.mesh.kind, ...o.mesh.position.toArray().map(v => +v.toFixed(2)), +o.mesh.scale.x.toFixed(2)]) },
    pick(x, y) { const h = feel(x, y), o = h && h.object; return !o ? '' : o.spirit ? o.spirit.id : o.plume ? 'feather' : o.moon ? 'moon disc' : o.cradle ? 'cradle' : o.geometry === wheel.geometry ? 'wheel' : Object.keys(kit).find(k => kit[k] === o.geometry) },
    // Take hold of what is there. True when a sideways drag will do something.
    grab(x, y) {
      const hit = feel(x, y); if (!hit) return false
      const o = hit.object; held = o; pointer.copy(touch(x, y))
      if (o.spirit) o.spirit.held = true
      if (o.plume) grip = featherAngle(o, x, y) - o.bend.x
      if (o.toy) o.toy.held = true
      return !o.moon
    },
    drag(x, y) {
      if (!held) return; const p = touch(x, y), dx = (p.x - pointer.x) * Math.min(1.6, camera.aspect) * .8, o = held; pointer.copy(p)
      if (o.spirit) o.spirit.drag(dx); else if (o.plume) o.plume.pull(o, featherAngle(o, x, y) - grip); else if (o.toy) o.toy.drag(o.ring ? (p.y > (now.copy(o.position).project(camera).y) ? -dx : dx) : dx); else if (o.cradle) sway.goal = clamp(sway.goal - dx * 3, -1.6, 1.6)
    },
    drop() { if (!held) return; const o = held; held = null; if (o.spirit) o.spirit.held = false; if (o.plume) o.plume.drop(); if (o.toy) o.toy.drop(); sway.goal = 0 },
    tap(x, y) {
      const l = lampAt(x, y), hit = l ? null : feel(x, y), o = hit && hit.object
      if (l) { const age = u.uTime.value - l.born; burst(now.set(l.x + Math.sin(age * .5 + l.k * 9) * .4, l.y + age * l.up + .3, l.z), 26, 1.3); l.born = u.uTime.value - 40; return 'lantern' }
      if (!o) { const night = place > 2.6, p = ray.ray.at(place > 3.5 ? 13 : 6, V()); if (night) release(p.x, p.y, p.z); burst(p, night ? 30 : 12); return night ? 'release' : 'air' }
      if (o.spirit) { o.spirit.greet(); burst(o.getWorldPosition(V()).add(V(0, .3, .3))); return o.spirit.id }
      if (o.plume) { o.plume.poke(o); burst(hit.point, 26, .8); return 'feather' }
      if (o.moon) { swell.v += 9; for (let i = 0; i < 7; i++) release(mx + rnd(-7, 7), my + rnd(-3, 2), mz + rnd(-16, -8)); burst(hit.point, 50, 5); return 'moon disc' }
      if (o.cradle) { sway.v += (hit.point.x > mx ? -1 : 1) * 5; moon.awake = 7; burst(hit.point, 18); return 'cradle' }
      const y0 = o.toy; y0.poke(); burst(hit.point, y0.sparks, y0.dust)
      if (y0.tap === 'home' && place > 2.2) release(o.position.x, o.position.y + 1.2, o.position.z)
      return 'toy'
    },
    close() { this.run(false); renderer.domElement.remove(); renderer.dispose() }
  }
}
