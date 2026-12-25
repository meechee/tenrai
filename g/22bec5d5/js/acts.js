// The big things the chapters are about: an airliner to catch, a stone to break, a base on the Moon. Also the camera places the films use
import * as THREE from 'three'; import { V3, view, Target, Site, bodies, clamp, lerp, smooth, rand } from './run.js'; import { PARK } from './plan.js';
const V = V3(), W = V3(), D = V3(), X = V3(), Y = V3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), UP = V3(0, 1, 0), ZERO = V3(), wrap = (a) => a - Math.round(a / 6.283185) * 6.283185;
// ---- Camera places. A and B are functions that give a position -------------------------------------------------------
const frame = (A, B, up) => { const a = A(), b = B(), d = b.clone().sub(a), u = up.clone(); d.addScaledVector(u, -d.dot(u)).normalize(); return { a, b, d, u, s: d.clone().cross(u).normalize() }; };
export const from = {
  // Two people, seen from the side
  side: (g, A, B, r = 13, fov = 36, h = 1.2, drift = 2) => view((k, t) => { const f = frame(A, B, g.hero.up); return f.a.add(f.b).multiplyScalar(0.5).addScaledVector(f.s, r).addScaledVector(f.u, h).addScaledVector(f.d, (k - 0.5) * drift); }, () => A().add(B()).multiplyScalar(0.5).addScaledVector(g.hero.up, 0.2), fov),
  // Over the shoulder of A, at B
  over: (g, A, B, fov = 30, s = 1) => view((k) => { const f = frame(A, B, g.hero.up); return f.a.addScaledVector(f.d, -3.0 + k * 0.3).addScaledVector(f.s, 1.25 * s).addScaledVector(f.u, 0.85); }, () => B().addScaledVector(g.hero.up, 0.35), fov),
  // From behind and below A, up at something far away
  past: (g, A, B, fov = 44, r = 3.6, s = 1.15) => view((k) => { const a = A(), d = B().sub(a).normalize(), e = V3().crossVectors(d, g.hero.up).normalize(), u = V3().crossVectors(e, d); return a.addScaledVector(d, -r - k * 0.5).addScaledVector(e, s).addScaledVector(u, -0.35); }, () => { const a = A(), d = B().sub(a).normalize(); return a.addScaledVector(d, 30).addScaledVector(g.hero.up, -0.5); }, fov),
  // A's face, seen from where B is
  face: (g, A, B, fov = 28, r = 2.7, s = 0.7) => view((k) => { const f = frame(A, B, g.hero.up); return f.a.addScaledVector(f.d, r - k * 0.25).addScaledVector(f.s, s).addScaledVector(f.u, 0.55); }, () => A().addScaledVector(g.hero.up, 0.58), fov),
  // Slowly round someone. The angle counts from straight in front of the face, and grows towards their left hand
  round: (g, A, r = 9, h = 1.5, a0 = 0, a1 = 0.6, fov = 38, look = 0.3) => { let n = null; return view((k) => { const a = lerp(a0, a1, k), u = g.hero.up; n ??= V3().copy(g.hero.look).addScaledVector(u, -g.hero.look.dot(u)).normalize(); const e = V3().crossVectors(u, n); return A().addScaledVector(e, Math.sin(a) * r).addScaledVector(n, Math.cos(a) * r).addScaledVector(u, h); }, () => A().addScaledVector(g.hero.up, look), fov); },
};
export const at = (e) => () => e.p.clone();
// Puts someone somewhere, facing something
export function stand(f, p, to) { for (const k of ['l', 'r', 't']) f.g.fx.cutTrail(f.key + k); f.p.copy(p); f.v.set(0, 0, 0); f.mode = 'air'; f.dash = f.act = null; f.plunge = false; f.thrown = f.stun = 0; f.sense(); f.look.copy(to).sub(p).normalize(); f.flat = f.look.clone().addScaledVector(f.up, -f.look.dot(f.up)).normalize(); f.along = 0; f.snap = true; }
// ---- Flight 88 -------------------------------------------------------------------------------------------------------
export class Plane {
  constructor(R, p) {
    this.R = R; const g = this.g = R.g; this.p = V3().copy(p); this.v = V3(0, -12, -80); this.q = new THREE.Quaternion(); this.yaw = Math.PI; this.pitch = -0.1; this.roll = 0.1; this.hull = 100; this.state = 'fall'; this.t = 0; this.r = 3; this.prop = { kind: 'plane', team: 'air', size: 1, p: this.p, q: this.q, glow: 1, flash: 0, turn: 0 }; g.foes.props.push(this.prop); this.turn();
    g.load = (f) => (f === g.hero && this.state === 'fall' && this.reach(f.p) < 17 ? { kind: 'plane', o: this, r: 3, take: () => this.take(f), lose: () => this.lose(f) } : null); g.escort = () => (this.state === 'fall' && (this.near ?? 1e9) < 1400 ? 26 + Math.max(0, this.near - 8) * 1.25 : 0); R.job((dt) => this.step(dt));
  }
  turn() { this.q.setFromEuler(EU.set(-this.pitch, this.yaw, this.roll, 'YXZ')); }
  way(o = V3()) { return o.set(0, 0, 1).applyQuaternion(this.q); }
  // From a place to the nearest part of the fuselage
  reach(p) { this.way(D); V.copy(p).sub(this.p); const t = clamp(V.dot(D), -27, 26); return V.addScaledVector(D, -t).length(); }
  take(f) { this.state = 'held'; f.v.addScaledVector(this.v, this.k2 || 0); f.burden = 108; this.k = 0; this.was = this.p.clone(); this.g.lens = { dist: 58, high: 15, shoulder: 0 }; this.g.eye.shake(0.5); this.g.say('clank', this.p, { k: 1 }); this.onTake?.(); }
  lose(f) { f.burden = 0; this.g.lens = null; if (this.state === 'held') { this.state = 'fall'; this.v.copy(f.v); this.onLose?.(); } }
  release() {}
  carry(to, f, dt) {
    this.k = Math.min(1, this.k + dt * 1.6); const sp = Math.hypot(f.v.x, f.v.z); if (sp > 5) { const e = wrap(Math.atan2(f.v.x, f.v.z) - this.yaw); this.yaw += clamp(e, -0.7 * dt, 0.7 * dt); this.roll = lerp(this.roll, clamp(-e * 0.9, -0.42, 0.42), 1 - Math.exp(-dt * 2)); } else this.roll = lerp(this.roll, 0, 1 - Math.exp(-dt * 2)); this.pitch = lerp(this.pitch, clamp(f.v.y / 90, -0.32, 0.32), 1 - Math.exp(-dt * 1.6)); this.turn(); V.copy(f.p); V.y += 4.2; this.p.copy(this.was).lerp(V, smooth(0, 1, this.k)); if (this.k < 1) this.was.addScaledVector(f.v, dt); this.v.copy(f.v);
    // the last metres are always soft
    if (f.gap < 70) { const most = 5 + f.gap * 0.32; if (f.v.y < -most) f.v.y = -most; } this.bump(dt); if (this.inPark() && f.gap < 5 && sp < 60) this.land(f);
  }
  inPark() { return Math.abs(this.p.x - PARK.x) < PARK.a - 24 && Math.abs(this.p.z - PARK.z) < PARK.b - 24; }
  land(f) { this.state = 'down'; f.burden = 0; const P = this.g.pow; if (P.held?.o === this) { P.held = null; this.heldBy = null; } this.g.lens = null; this.g.load = null; this.v.multiplyScalar(0.6).setY(0); this.t = 0; this.g.say('land', this.p, { k: 1 }); this.g.jolt(this.p, 0.4, 300); this.onLand?.(); }
  // Wings and tail against whatever is in the way
  bump(dt) { this.hitT = (this.hitT || 0) - dt; if (this.hitT > 0 || !this.g.inSquare(this.p)) return; const g = this.g; for (const [x, y, z] of PARTS) { X.set(x, y, z).applyQuaternion(this.q).add(this.p); if (!g.city.solid(X.x, X.y, X.z) && !g.wreck.inPiece(X.x, X.y, X.z)) continue; this.hitT = 0.28; this.hull -= 9; this.prop.flash = 0.1; W.copy(this.v).multiplyScalar(0.4); g.count('cells', g.wreck.smash(X, 4, W)); g.say('smash', X, { k: 1 }); g.eye.shake(0.4); this.onHurt?.(); if (this.hull <= 0) this.lost(); return; } }
  lost() { if (this.state === 'lost') return; const g = this.g, p = this.p; this.state = 'lost'; if (g.pow.held?.o === this) g.pow.drop(); g.lens = null; this.prop.off = true; g.fx.boom(p.x, p.y, p.z, 26, { bits: 1 }); g.fx.boom(p.x + 9, p.y + 3, p.z - 7, 16); if (g.inSquare(p)) { g.wreck.smash(p, 15, W.copy(this.v).multiplyScalar(0.3), { burst: 12 }); if (p.y < 25) g.pit(V.set(p.x, 0, p.z).clone(), UP.clone(), 13, g.near, false, 0.9); } g.say('boom', p, { k: 1 }); g.jolt(p, 1, 2500); this.onLost?.(); }
  // Close by, the hero flies along with it: the airliner hangs still beside them and can be reached with small moves
  along(dt) { const g = this.g, h = g.hero, d = this.reach(h.p); this.near = d; this.k2 = smooth(520, 170, d); if (this.k2 > 0) { W.copy(this.v).multiplyScalar(dt * this.k2); h.p.add(W); g.eye.at.add(W); if (h.dash?.to) h.dash.to.add(W); } }
  step(dt) {
    const g = this.g; if (this.state === 'fall') this.along(dt); this.t += dt; this.prop.flash = Math.max(0, this.prop.flash - dt); if (this.state === 'fall') { // engines out: gliding, then falling
      this.v.y = Math.max(-34, this.v.y - dt * (this.v.y > -13 ? 1.5 : 0.12)); this.roll = Math.sin(this.t * 0.7) * 0.16; this.pitch = lerp(this.pitch, clamp(this.v.y / 90, -0.35, 0.1), dt); this.yaw += wrap(Math.atan2(this.v.x, this.v.z) - this.yaw) * dt; this.turn(); this.p.addScaledVector(this.v, dt); if (this.p.y < 700) for (const q of PARTS) { X.set(...q).applyQuaternion(this.q).add(this.p); if (X.y < 1 || g.city.solid(X.x, X.y, X.z)) { this.lost(); return; } } }
    if (this.state === 'down') { this.p.addScaledVector(this.v, dt); this.v.multiplyScalar(Math.exp(-dt * 1.7)); const f = g.ground.height(this.p.x, this.p.z) + 4.15; this.p.y = lerp(this.p.y, f, 1 - Math.exp(-dt * 3)); this.roll = lerp(this.roll, 0, dt * 3); this.pitch = lerp(this.pitch, 0, dt * 3); this.turn(); if (this.v.length() > 5) g.fx.dust(this.p.x, 1, this.p.z, 7, 2, 4, null, 0.8, 2); }
    if (this.state === 'lost' || this.t > 40 && this.state === 'down') return; for (const s of [1, -1]) if (Math.random() < 0.8) { X.set(9 * s, -2.4, -2).applyQuaternion(this.q).add(this.p); g.fx.puff(0, X.x, X.y, X.z, this.v.x * 0.3 + rand(-2, 2), rand(0, 3), this.v.z * 0.3 + rand(-2, 2), rand(1.6, 3), 1.6, rand(5, 9), 0.25, 0.24, 0.27, 0.8, -0.5); if (this.state !== 'down') g.fx.flare(0, X.x, X.y, X.z, 6 + Math.random() * 3, [1.8, 0.8, 0.2], 0, 0.9); }
  }
}
const EU = new THREE.Euler(), PARTS = [[0, 0, 26], [0, 0, 8], [0, 5, -26], [24, 0.6, -10], [-24, 0.6, -10], [13, -0.6, -4], [-13, -0.6, -4], [0, -2.6, 0]];
// ---- The stone ---------------------------------------------------------------------------------------------------------
export class Rock {
  // Falls straight at a place in so many seconds. Whoever is near it falls with it, so that it can be fought like a small world
  constructor(R, p, to, secs, size = 105) {
    this.R = R; const g = this.g = R.g; this.p = V3().copy(p); this.v = V3().copy(to).sub(p).divideScalar(secs); this.size = size; this.r = size * 0.88; this.q = new THREE.Quaternion(); this.spin = V3(0.05, 0.08, 0.02); this.gone = false; this.shake = 0; this.k = 0; this.prop = { kind: 'rock', team: 'rock', size, p: this.p, q: this.q, glow: 1, flash: 0, turn: 0 }; g.foes.props.push(this.prop); g.hull = this;
    this.cracks = [[0.75, 0.35, 0.56], [-0.62, 0.5, 0.6], [0.1, -0.55, -0.83]].map((d, i) => { const t = new Target(g, p, { r: 11, high: 12, hp: 380, name: 'Fault line', die: () => this.crack(t) }); t.d = V3(...d).normalize(); return t; }); this.place(); R.job((dt) => this.step(dt));
  }
  // How far its skin is from its middle in the direction d, on the very facets that are drawn
  skin(d) { const u = Y.copy(d).applyQuaternion(Q2.copy(this.q).conjugate()), F = facets(), x = u.x, y = u.y, z = u.z; for (let i = 0; i < F.length; i += 13) if (x * F[i] + y * F[i + 1] + z * F[i + 2] >= -1e-6 && x * F[i + 3] + y * F[i + 4] + z * F[i + 5] >= -1e-6 && x * F[i + 6] + y * F[i + 7] + z * F[i + 8] >= -1e-6) return this.size * F[i + 12] / (x * F[i + 9] + y * F[i + 10] + z * F[i + 11]); return this.size; }
  place() { for (const c of this.cracks) { V.copy(c.d).applyQuaternion(this.q); c.p.copy(this.p).addScaledVector(V, this.skin(V) + 1); c.n = (c.n || V3()).copy(V); c.v.copy(this.v); } }
  get left() { return this.cracks.filter((c) => c.alive).length; }
  crack(c) { const g = this.g, p = c.p; this.shake = 1; g.fx.boom(p.x, p.y, p.z, 24, { bits: 1 }); for (let i = 0; i < 26; i++) g.fx.chunk(p.x, p.y, p.z, this.v.x + c.n.x * 60 + rand(-50, 50), this.v.y + c.n.y * 60 + rand(-50, 50), this.v.z + c.n.z * 60 + rand(-50, 50), rand(1, 6), [0.42, 0.35, 0.34], 3); g.say('crash', p, { k: 1 }); g.eye.shake(0.8); g.freeze(0.09); this.onCrack?.(this.left); if (!this.left) this.split(); }
  split() { const g = this.g, p = this.p; this.gone = true; this.prop.off = true; g.hull = null; for (let i = 0; i < 6; i++) g.fx.boom(p.x + rand(-60, 60), p.y + rand(-60, 60), p.z + rand(-60, 60), rand(30, 60), { bits: 1 }); g.fx.ring(p.x, p.y, p.z, 0.2, 1, 0.1, 20, 900, 1.6, [1.5, 1.1, 0.7], 0.08, 1); g.say('boom', p, { k: 1 }); g.flash(0.14); g.slow(1.2, 0.25); g.eye.shake(1); this.onSplit?.(); }
  step(dt) {
    if (this.gone) return false; const g = this.g, h = g.hero; this.p.addScaledVector(this.v, dt); Q.set(this.spin.x * dt * 0.5, this.spin.y * dt * 0.5, this.spin.z * dt * 0.5, 1).normalize(); this.q.premultiply(Q).normalize(); this.shake = Math.max(0, this.shake - dt); this.place(); const d = h.p.distanceTo(this.p) - this.r; this.k = smooth(2600, 500, d); if (this.k > 0) { V.copy(this.v).multiplyScalar(dt * this.k); h.p.add(V); g.eye.at.add(V); if (h.dash?.to) h.dash.to.add(V); }
    // solid to whoever flies into it
    V.copy(h.p).sub(this.p); const l = V.length() || 1; V.divideScalar(l); const R = l < this.size * 1.4 ? this.skin(V) + 1.4 : 0; if (l < R) { h.p.copy(this.p).addScaledVector(V, R); const n = h.v.dot(V); if (n < 0) { h.v.addScaledVector(V, -n); if (n < -60) { this.clank(h.p.clone(), 1); g.eye.shake(0.4); g.fx.hit(h.p.x, h.p.y, h.p.z, 3, [1.3, 1.1, 0.9]); } } }
    // burning air ahead of it, once there is air
    const air = smooth(60000, 20000, this.p.y); if (air > 0.02) { D.copy(this.v).normalize(); const sp = this.v.length(); W.copy(h.p).sub(this.p); const near = W.length() < this.r + 170, side = Math.atan2(W.z, W.x); X.copy(this.p).addScaledVector(D, this.r * 1.1); g.fx.flare(0, X.x, X.y, X.z, this.r * 3.4, [1.5, 0.52, 0.14], 0, 0.34 + 0.4 * air, 0); for (let i = 0; i < (near ? 1 : 3); i++) { const a = near ? side + rand(1.3, 4.98) : rand(0, 6.28), rim = near || i > 0, s = this.r * (rim ? rand(0.9, 1.25) : rand(0, 0.7)), k = rim ? 0.62 : 0.9, t = rim ? rand(0.8, 1.5) : rand(0.6, 1.1); X.copy(this.p).addScaledVector(D, this.r * (rim ? 0.42 : 0.98)); X.x += Math.cos(a) * s; X.z += Math.sin(a) * s; if (!clear(h.p, X, D, sp * (1 - k) * t, 70)) continue; g.fx.puff(1, X.x, X.y, X.z, this.v.x * k, this.v.y * k, this.v.z * k, t, 12, 27, 0.42, 0.25, 0.15, 0, 0, 1.3); } if (Math.random() < 0.7) g.fx.puff(0, this.p.x + rand(-60, 60), this.p.y + this.r, this.p.z + rand(-60, 60), 0, 0, 0, rand(4, 8), 40, 110, 0.32, 0.28, 0.30, 0.2, 0); }
    for (const c of this.cracks) if (c.alive) { const b = 0.7 + 0.3 * Math.sin(g.time * 6 + c.d.x * 9), hot = c.flash > 0; c.flash = Math.max(0, c.flash - dt); g.fx.flare(0, c.p.x, c.p.y, c.p.z, 26 * b, hot ? [2, 1.8, 1.4] : [1.9, 0.7, 0.2], 0, 0.9); if ((c.ringT = (c.ringT || 0) - dt) < 0) { c.ringT = 0.9; g.fx.ring(c.p.x, c.p.y, c.p.z, c.n.x, c.n.y, c.n.z, 20, 7, 0.8, [1.6, 0.8, 0.3], 0.14, 1, 0.8, [this.v.x, this.v.y, this.v.z]); } }
    return true;
  }
  // What the camera, fists and beams ask of anything huge
  push(p, pad) { V.copy(p).sub(this.p); const l = V.length() || 1; if (l > this.size * 1.4) return; const R = this.skin(V.divideScalar(l)) + pad; if (l < R) p.copy(this.p).addScaledVector(V, R); }
  ray(o, d, max) { V.copy(o).sub(this.p); const R = this.size * 1.36, b = -V.dot(d), q = V.lengthSq() - b * b; if (q > R * R) return -1; const half = Math.sqrt(R * R - q), end = Math.min(max, b + half); let t = Math.max(0, b - half); if (t > end) return -1; for (let i = 0; i < 40 && t < end; i++) { X.copy(o).addScaledVector(d, t).sub(this.p); const l = X.length() || 1, gap = l - this.skin(X.divideScalar(l)); if (gap < 0.4) return t; t += Math.max(0.5, gap * 0.55); } return -1; }
  clank(p) { const g = this.g; if (g.time - (this.ct || -9) < 0.1) return; this.ct = g.time; for (let i = 0; i < 7; i++) g.fx.chunk(p.x, p.y, p.z, this.v.x + rand(-26, 26), this.v.y + rand(-26, 26), this.v.z + rand(-26, 26), rand(0.4, 1.6), [0.5, 0.42, 0.4], 1.6); g.say('smash', p, { k: 0.8 }); }
  nudge() {} advise() { const g = this.g; if (g.time - (this.ad || -9) < 6) return; this.ad = g.time; g.note('Solid here. Hit the glowing fault lines'); }
}
// The big rock as it is drawn (`rock` in machines.js), one row for each of its 500 facets: the three planes from the middle through its edges, then its own plane
let FACETS = null;
function facets() {
  if (FACETS) return FACETS; const p = new THREE.IcosahedronGeometry(1, 4).attributes.position, F = FACETS = new Float32Array(p.count / 3 * 13), v = [V3(), V3(), V3()], n = V3(), e = V3();
  for (let i = 0; i < p.count; i += 3) { for (let k = 0; k < 3; k++) { const a = p.getX(i + k), b = p.getY(i + k), c = p.getZ(i + k), q = 1 + 0.34 * Math.sin(a * 5 + 1.7) * Math.sin(b * 6 + 2.89) * Math.sin(c * 5 + 3.91); v[k].set(a * q, b * 0.86 * q, c * q); } const o = i / 3 * 13; for (let k = 0; k < 3; k++) n.crossVectors(v[k], v[(k + 1) % 3]).toArray(F, o + k * 3); n.subVectors(v[1], v[0]).cross(e.subVectors(v[2], v[0])).toArray(F, o + 9); F[o + 12] = n.dot(v[0]); }
  return F;
}
// Whether fire that starts at x and is left behind for l metres (d: the way of the fall) stays r metres away from somebody at p, so that nobody has to fight inside of it
function clear(p, x, d, l, r) { V.copy(p).sub(x); V.addScaledVector(d, Math.min(l, Math.max(0, -V.dot(d)))); return V.lengthSq() > r * r; }
// A piece of it on its way to a street
export class Stone extends Target {
  constructor(R, p, to, secs, size, o = {}) { super(R.g, p, { r: size * 0.95, high: size, hp: 46, name: 'Fragment', light: false, ...o }); this.R = R; this.size = size; this.v.copy(to).sub(p).divideScalar(secs); this.to = V3().copy(to); this.q = new THREE.Quaternion(); this.prop = { kind: 'stone', team: 'rock', size, p: this.p, q: this.q, glow: 1, flash: 0, turn: 0 }; this.g.foes.props.push(this.prop); this.w = V3(rand(-1, 1), rand(-1, 1), rand(-1, 1)); this.die = () => this.burst(); R.job((dt) => this.step(dt)); }
  burst() { const g = this.g, p = this.p; this.prop.off = true; g.fx.boom(p.x, p.y, p.z, this.size * 1.1, { bits: 1 }); for (let i = 0; i < 16; i++) g.fx.chunk(p.x, p.y, p.z, rand(-60, 60), rand(-50, 50), rand(-60, 60), rand(0.8, 3.5), [0.45, 0.38, 0.36], 2.4); g.say('boom2', p, { k: 1 }); g.jolt(p, 0.5, 400); this.onEnd?.(true); }
  step(dt) {
    if (!this.alive) return false; const g = this.g, p = this.p; this.flash = Math.max(0, this.flash - dt); this.prop.flash = this.flash; p.addScaledVector(this.v, dt); Q.set(this.w.x * dt * 0.5, this.w.y * dt * 0.5, this.w.z * dt * 0.5, 1).normalize(); this.q.premultiply(Q).normalize(); const h = g.hero, k = smooth(380, 60, h.p.distanceTo(p)); if (k > 0) { V.copy(this.v).multiplyScalar(dt * k); h.p.add(V); g.eye.at.add(V); }
    if (p.y < 60000 && Math.random() < 0.8) { if (clear(h.p, p, W.copy(this.v).normalize(), this.v.length() * 0.6, this.r * 1.1 + 13)) g.fx.puff(1, p.x + rand(-1, 1) * this.r * 0.6, p.y, p.z + rand(-1, 1) * this.r * 0.6, this.v.x * 0.5, this.v.y * 0.5, this.v.z * 0.5, rand(0.6, 1.2), this.r * 0.7, this.r * 1.1, 0.42, 0.25, 0.15, 0.2, 0, 1.7); g.fx.puff(0, p.x, p.y + this.r, p.z, 0, 0, 0, rand(3, 5), this.r * 0.8, this.r * 2.6, 0.30, 0.27, 0.29, 0.2, 0); }
    if (p.y < 260 && (p.y < 3 || g.city.solid(p.x, p.y - this.r * 0.7, p.z))) { this.alive = false; this.gone = true; this.prop.off = true; g.wreck.smash(p, Math.min(24, this.size), W.copy(this.v).multiplyScalar(0.2), { burst: 14 }); g.pit(V3(p.x, 0, p.z), UP.clone(), 17, g.near, false, 0.9); g.fx.boom(p.x, Math.max(6, p.y), p.z, 34, { bits: 1 }); g.fx.ring(p.x, 6, p.z, 0, 1, 0, 10, 260, 1.3, [1.4, 1.1, 0.8], 0.1, 1); g.say('boom', p, { k: 1 }); g.jolt(p, 1.2, 1800); this.onEnd?.(false); return false; } return true;
  }
}
// ---- The base on the Moon ----------------------------------------------------------------------------------------------------
// Near the edge of the side we see: Earth stands low over its horizon
export function moonSite() { const b = bodies.moon, near = bodies.earth.c.clone().sub(b.c).normalize(), s = V3(0.30, 0.78, 0.55); s.addScaledVector(near, -s.dot(near)).normalize(); return new Site(b, near.multiplyScalar(Math.cos(1.30)).addScaledVector(s, Math.sin(1.30))); }
export class Base {
  constructor(R, whole = true) {
    this.R = R; const g = this.g = R.g, S = this.S = moonSite(), P = g.foes.props; const put = (kind, e, n, h, o = {}) => { const p = S.at(e, n, h), q = { kind, team: 'dark', size: 1, glow: 1, flash: 0, turn: 0, p, q: S.q(p, o.yaw || 0), ...o }; P.push(q); return q; }; this.p = S.at(0, 0, 0); this.up = S.upAt(this.p);
    this.lance = put('lance', 0, 0, -1.5, { size: 1.5, glow: 0.4 }); this.huts = [[70, 46, 0.5], [-78, 40, 2.4], [40, -86, 4.3], [-52, -74, 3.6]].map(([e, n, yaw]) => put('hut', e, n, -0.6, { yaw, size: 1.25 })); if (!whole) { this.lance.dead = true; this.lance.glow = 0; return; }
    this.pylons = [[0, 300], [262, -152], [-262, -152]].map(([e, n]) => { const p = S.at(e, n, 0); return g.foes.machine('pylon', p, { up: S.upAt(p), hp: 1.1 }); }); this.pylons.forEach((p) => { p.near = 1; });
    this.turrets = [[120, 210], [-150, 170], [230, 10], [-226, 0], [0, -190]].map(([e, n]) => { const p = S.at(e, n, 0), t = g.foes.machine('turret', p, { up: S.upAt(p), range: 620, hp: 0.8 }); t.near = 1; return t; });
    this.core = new Target(g, S.at(0, 0, 40), { r: 17, high: 90, hp: 900, name: 'The Lance', boss: false, shield: () => this.up3, blocked: () => this.advise(), die: () => this.blow() }); this.core.up.copy(this.up); this.hut = this.huts.map((q) => { const t = new Target(g, q.p.clone().addScaledVector(this.up, 6), { r: 11, high: 12, hp: 60, name: 'Dome', light: false, die: () => { q.off = true; const p = q.p; g.fx.boom(p.x, p.y, p.z, 15, { bits: 1 }); g.say('boom2', p, { k: 1 }); g.jolt(p, 0.5, 300); } }); t.plain = true; return t; });
    R.job((dt) => this.step(dt));
  }
  get up3() { return this.pylons.some((p) => p.alive); } get left() { return this.pylons.filter((p) => p.alive).length; }
  advise() { const g = this.g; if (g.time - (this.ad || -9) < 6) return; this.ad = g.time; g.note('Shielded. Break the three pylons first'); }
  step(dt) { const g = this.g, L = this.lance; L.flash = this.core.flash; this.core.flash = Math.max(0, this.core.flash - dt); L.glow = (this.up3 ? 0.9 : 0.5) + 0.3 * Math.sin(g.time * 3); if (this.gone) return false; const top = V.copy(this.p).addScaledVector(this.up, 60); for (const p of this.pylons) if (p.alive) { X.copy(p.foot).addScaledVector(p.up, 30 * p.size); g.fx.beam(X.x, X.y, X.z, top.x, top.y, top.z, 0.8, [0.7, 0.9, 1.9], 1, 1); g.fx.flare(0, X.x, X.y, X.z, 14, [0.7, 0.9, 1.9], 0, 0.8); } if (this.up3 && (this.rt = (this.rt || 0) - dt) < 0) { this.rt = 1.1; g.fx.ring(top.x, top.y, top.z, this.up.x, this.up.y, this.up.z, 50, 46, 1.0, [0.5, 0.7, 1.6], 0.05, 1, 0.6); } return true; }
  blow() { const g = this.g, p = this.p, u = this.up; this.gone = true; this.lance.off = true; for (let i = 0; i < 9; i++) { const h = i * 15; g.fx.boom(p.x + u.x * h + rand(-9, 9), p.y + u.y * h + rand(-9, 9), p.z + u.z * h + rand(-9, 9), rand(16, 34), { bits: 1 }); } for (let i = 0; i < 40; i++) g.fx.chunk(p.x + u.x * 40, p.y + u.y * 40, p.z + u.z * 40, u.x * 40 + rand(-70, 70), u.y * 40 + rand(-70, 70), u.z * 40 + rand(-70, 70), rand(1, 6), i % 2 ? [0.23, 0.2, 0.32] : [0.5, 0.2, 0.4], 5); g.fx.ring(p.x, p.y, p.z, u.x, u.y, u.z, 10, 520, 2.2, [1.6, 1.1, 1.6], 0.06, 1); g.globes.moon.dent(p.x, p.y, p.z, 60, 14); g.say('boom', p, { k: 1 }); g.flash(0.16); g.slow(2, 0.2); g.eye.shake(1); this.onBlow?.(); }
}
void ZERO;
