// Things that answer a hand. Rooted things sway and squash, free things spin and dip, feathers bend.
import {MathUtils} from 'three'
const {clamp} = MathUtils

export class Spring {
  constructor(stiff = 90, damp = 7) { this.x = 0; this.v = 0; this.goal = 0; this.stiff = stiff; this.damp = damp }
  step(dt) {
    for (let left = Math.min(dt, .1); left > 0; left -= 1 / 120) { const h = Math.min(left, 1 / 120); this.v += ((this.goal - this.x) * this.stiff - this.v * this.damp) * h; this.x += this.v * h }
    return this.x
  }
}

export class Toy {
  // spin: axis a drag turns freely. sway: how far a rooted thing leans. dip: how far a floating one sinks.
  constructor(mesh, {spin = '', sway = 0, squash = 0, dip = 0, light = null, sparks = 14, dust = 1, tap = null} = {}) {
    Object.assign(this, {mesh, spin, sway, squash, dip, light, sparks, dust, tap}); mesh.toy = this
    this.lean = new Spring(70, 4.2); this.puff = new Spring(170, 9); this.turn = 0; this.speed = 0; this.shine = 0; this.held = false
    this.scale = mesh.scale.clone(); this.rest = mesh.rotation.clone(); this.y = mesh.position.y; this.glow = light ? light.value : 0
  }
  brush(d) { this.lean.v += clamp(d, -1, 1) * 1.1; if (this.spin) this.speed += clamp(d, -1, 1) * .5; this.shine = Math.max(this.shine, .45) }
  poke() { this.puff.v -= 5.5; this.lean.v += (Math.random() < .5 ? -1 : 1) * 3; this.shine = 1; if (this.spin) this.speed += 5 }
  drag(dx) { if (this.spin) { this.turn += dx * 5; this.speed = this.speed * .7 + dx * 90 } else this.lean.goal = clamp(this.lean.goal + dx * 3, -1, 1) }
  drop() { this.held = false; this.lean.goal = 0 }
  // floatY: where the thing would drift to this frame if nobody touched it.
  step(dt, floatY = this.y) {
    const p = this.puff.step(dt), l = this.lean.step(dt), m = this.mesh
    if (!this.held) this.turn += this.speed * dt
    this.speed *= Math.exp(-dt * (this.held ? 9 : 1.1)); this.shine *= Math.exp(-dt * 1.6)
    if (this.spin) m.rotation[this.spin] = this.rest[this.spin] + this.turn
    if (this.sway) m.rotation.z = this.rest.z - l * this.sway
    if (this.squash) m.scale.set(this.scale.x * (1 - p * this.squash * .5), this.scale.y * (1 + p * this.squash), this.scale.z * (1 - p * this.squash * .5))
    if (this.dip) m.position.y = floatY + p * this.dip
    if (this.light) this.light.value = this.glow + this.shine * .55
  }
}

// Feathers: twelve springs that pull on their neighbours.
export class Plume {
  constructor(feathers) { this.f = feathers.map(mesh => Object.assign(mesh, {plume: this, bend: new Spring(60, 4.5), late: -1, warm: mesh.material.uniforms.uTouch})); this.held = null }
  near(a, b) { return a.userData.side === b.userData.side ? Math.exp(-Math.abs(a.userData.i - b.userData.i) * .9) : 0 }
  brush(f, d) { for (const g of this.f) { const k = this.near(f, g); g.bend.v += clamp(d, -1, 1) * 3.2 * k; g.warm.value = Math.max(g.warm.value, k * .7) } }
  // One tap runs through every feather, starting at the finger.
  poke(f) { for (const g of this.f) g.late = .055 * Math.abs(f.userData.i - g.userData.i) + (f.userData.side === g.userData.side ? 0 : .09) }
  pull(f, angle) { this.held = f; const off = clamp(angle, -.75, .75); for (const g of this.f) { const k = this.near(f, g); g.bend.goal = off * k; g.warm.value = Math.max(g.warm.value, k) } }
  drop() { this.held = null; for (const g of this.f) g.bend.goal = 0 }
  step(dt) {
    for (const g of this.f) {
      if (g.late >= 0 && (g.late -= dt) < 0) { g.bend.v += g.userData.side * 6; g.warm.value = 1; g.late = -1 }
      g.bend.step(dt); g.warm.value *= Math.exp(-dt * 1.8)
    }
  }
}
