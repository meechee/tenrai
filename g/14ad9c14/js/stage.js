// Everything that is there before anyone moves: renderer, sky, city, planets, effects. Also keeps the frame of reference near the camera
import * as THREE from 'three'; import { bakeTextures, U, RE, SEA } from './gl.js'; import { View } from './view.js'; import { Sky } from './sky.js'; import { City } from './city.js'; import { Ground } from './ground.js'; import { Wreck } from './break.js'; import { Fx } from './fx.js'; import { Globe } from './globe.js'; import { Luna } from './luna.js'; import { bodies, groundOf, altitude, SQ } from './world.js'; import { clamp, smooth } from './util.js';
export const QUAL = { low: { W: 192, H: 160, cube: 256, cloud: 256, shadow: 1024, fx: 0.45, samples: 0 }, medium: { W: 224, H: 224, cube: 512, cloud: 512, shadow: 1536, fx: 0.75, samples: 2 }, high: { W: 288, H: 288, cube: 1024, cloud: 768, shadow: 2048, fx: 1, samples: 4 } };
const V = new THREE.Vector3(), W = new THREE.Vector3(), N = new THREE.Vector3();
export class Stage {
  constructor(canvas, qual = 'high') { this.canvas = canvas; this.qual = qual; this.tick = 0; this.time = 0; this.cam = new THREE.Vector3(0, 60, 200); this.near = bodies.earth; this.up = new THREE.Vector3(0, 1, 0); this.space = 0; }
  // Built in pieces so that the page can show how far along it is
  *build() {
    const Q = QUAL[this.qual]; const view = this.view = new View(this.canvas); view.shadowSize(Q.shadow); view.samples = Q.samples; bakeTextures(view.r); yield 0.08; this.sky = new Sky(view.scene); yield 0.12;
    const own = this.cityGroup = new THREE.Group(); own.matrixAutoUpdate = false; view.scene.add(own); this.city = new City(own); yield 0.45; this.ground = new Ground(own, this.city.plan, this.city); yield 0.52; this.wreck = new Wreck(this); yield 0.56; this.fx = new Fx(this, view.scene); this.fx.k = Q.fx; yield 0.60;
    this.globes = {}; for (const k in bodies) this.globes[k] = new Globe(view.r, view.scene, bodies[k], { ...Q, plan: { value: this.city.plan.tex }, dent: { tDent: this.ground.u.tDent, tDentI: this.ground.u.tDentI, tDentB: this.ground.u.tDentB } }); this.luna = new Luna(this); yield 0.64; let n = 0; for (const k in this.globes) while (this.globes[k].bakeStep()) yield 0.64 + 0.02 * ++n * 0.5;
  }
  landAt(x, z) { return Math.max(Math.abs(x), Math.abs(z)) < SQ ? this.city.plan.land(x, z) > 0 : true; }
  // Height of whatever can be stood on under a place near the city. y: look from this high down
  floorAt(x, y, z) {
    const o = U.uOrg.value; if (this.near !== bodies.earth || o.x || o.y || o.z) return this.rawFloor(x, y, z); if (Math.max(Math.abs(x), Math.abs(z)) >= SQ) { V.set(x, y, z); return groundOf(bodies.earth, V) + SEA - (x * x + z * z) / (2 * RE); }
    if (!this.landAt(x, z)) return -40; return Math.max(this.ground.height(x, z), y > 0.6 ? this.city.floor(x, z, y) : -99);
  }
  // On other worlds "down" is not -y; loose rubble there just drifts and fades
  rawFloor() { return -1e9; }
  // Moves the zero point of everything drawn along with the camera. Has to happen before anybody is posed: whoever was posed before it stands kilometres away for one picture
  centre(p) {
    const O = U.uOrg.value, near = Math.abs(p.x) < 12000 && Math.abs(p.z) < 12000 && p.y < 12000 && p.y > -4000; N.copy(O); if (near) N.set(0, 0, 0); else if (O.lengthSq() === 0 || V.copy(p).sub(O).length() > 3000) N.set(Math.round(p.x / 1024) * 1024, Math.round(p.y / 1024) * 1024, Math.round(p.z / 1024) * 1024);
    if (!N.equals(O)) { V.copy(N).sub(O); O.copy(N); this.fx?.shift(V.x, V.y, V.z); this.cityGroup.matrix.makeTranslation(-O.x, -O.y, -O.z); this.cityGroup.matrixWorldNeedsUpdate = true; } return near;
  }
  // Puts the camera somewhere in the world. p in metres from the city's middle, anywhere
  aim(p, q, fov, near0 = 0.3) {
    const v = this.view, O = U.uOrg.value, near = this.centre(p); this.cam.copy(p);
    v.cam.position.copy(p).sub(O); v.cam.quaternion.copy(q); v.cam.up.set(0, 1, 0); v.cam.near = near0; if (fov) v.cam.fov = fov;
    const E = bodies.earth, alt = altitude(E, p); U.uAlt.value = alt; U.uUp.value.copy(p).sub(E.c).normalize(); this.space = smooth(20000, 160000, alt); U.uShCity.value = U.uShOn.value * (smooth(11000, 6000, alt) > 0.5 && near ? 1 : 0); this.cityGroup.visible = alt < 260000; v.aim();
  }
  // One picture. dt: seconds since the last one, focus: what shadows should be sharpest round (global)
  draw(dt, focus) { this.sky.space = this.space; this.sky.update(this.view.cam, dt); if (this.cityGroup.visible) this.ground.update(focus); for (const k in this.globes) this.globes[k].update(this.cam); this.city.flush(); this.luna.flush(); this.view.draw(W.copy(focus).sub(U.uOrg.value)); }
}
