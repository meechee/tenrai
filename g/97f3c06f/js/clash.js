// Two beams that meet head on. Neither gives way until one of them has nothing left: the view goes to the side, and every press of the button leans in a little harder
import * as THREE from 'three'; import { U } from './gl.js'; import { bodies } from './world.js'; import { clamp, lerp, rand } from './util.js'; import { jag } from './aura.js';
const V = new THREE.Vector3(), W = new THREE.Vector3(), X = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), M4 = new THREE.Matrix4(), LONG = 7.5;
export class Clash {
  constructor(g) { this.g = g; this.on = false; this.u = 0.5; this.t = 0; this.rest = 0; this.at = new THREE.Vector3(); this.dir = new THREE.Vector3(0, 0, -1); this.from = null; this.lean = 0; this.kick = 0; this.wins = 0; }
  clear() { for (const k of [this.a, this.b]) if (k) { k.clash = null; k.stop(); } this.on = false; this.a = this.b = null; this.rest = 0; this.from = null; }
  // Are two of them pushing against each other right now?
  seek() {
    const g = this.g, a = g.pow.ki; if (!(a.fire > 0.06) || a.after > 0 || this.rest > 0 || g.film) return;
    for (const f of g.foes?.fighters || []) {
      const b = f.pow.ki; if (f.friend || !f.alive || f.gone || !(b.fire > 0.06)) continue; V.copy(b.from).sub(a.from); const d = V.length(); if (d < 8 || d > 900) continue; V.divideScalar(d);
      const p = V.dot(a.dir), q = -V.dot(b.dir); if (p < 0.9 || q < 0.9 || Math.sqrt(1 - Math.min(1, p * p)) * d > 7 + 0.06 * d || Math.sqrt(1 - Math.min(1, q * q)) * d > 9 + 0.08 * d || a.len + b.len < d - 3) continue; this.start(a, b, d); return;
    }
  }
  start(a, b) {
    const g = this.g; this.a = a; this.b = b; a.clash = b.clash = this; this.on = true; this.t = 0; this.u = 0.5 + 0.22 * (a.big || 0); this.seed = rand(0, 9); this.lean = 0; this.kick = 0; this.beat = this.crush = 0; this.top = undefined; this.from = null; this.side = 0; a.k = Math.max(a.k, 0.8); b.k = Math.max(b.k, 0.8); a.R = clamp(a.R, 1.7, 3.4); b.R = clamp(b.R, 1.7, 3.4); a.big = 0; this.place(); const P = this.at, D = this.dir;
    for (const k of [a, b]) { const f = k.p.f; f.dash = null; f.play('palms', LONG + 2, { frames: [[0, 'palms', 46]], upright: true, root: true, face: 3, aim: true }); }
    g.fx.flare(1, P.x, P.y, P.z, 26, [1.1, 1.0, 0.7], 0.26, 1); for (let i = 0; i < 3; i++) g.fx.ring(P.x, P.y, P.z, D.x, D.y, D.z, 2, 50 + i * 28, 0.5 + i * 0.12, [1, 1, 1], 0.07, 0, 0.8); g.say('boom', P, { k: 1 }); g.eye.shake(0.8); g.flash?.(0.09); g.view.post.pulse?.(1); g.sound?.roar(0.9); g.hud?.cry?.('激突', 'Beam clash', '#fffaf0'); g.stats.clashes = (g.stats.clashes || 0) + 1;
  }
  place() { const a = this.a, b = this.b, D = this.dir.copy(b.from).sub(a.from), d = this.d = D.length(); D.multiplyScalar(1 / Math.max(d, 0.01)); this.at.copy(a.from).addScaledVector(D, d * this.u); a.dir.copy(D); b.dir.copy(D).negate(); a.len = d * this.u; b.len = d * (1 - this.u); a.end.copy(this.at); b.end.copy(this.at); a.met = b.met = true; a.fire = b.fire = 1; }
  // Once a picture, from the controls
  press(hit, held) { if (hit) { this.u += 0.05 * (this.a.p.over > 0 ? 1.3 : 1); this.kick = 1; this.g.eye.shake(0.12); } this.lean = held ? 1 : 0; }
  update(dt) {
    this.rest = Math.max(0, this.rest - dt); if (!this.on) { this.seek(); return; } const g = this.g, { a, b } = this, h = a.p.f, e = b.p.f; if (g.film || a.clash !== this || b.clash !== this || !h.alive || !e.alive || e.gone || h.thrown > 0 || e.thrown > 0 || h.near !== e.near) { this.clear(); this.rest = 1; return; }
    this.t += dt; const s = (0.105 + 0.11 * e.power) * (a.p.peak ? 0.55 : a.p.over > 0 ? 0.72 : 1) * (b.p.over > 0 ? 1.2 : 1) * (1 + 0.4 * Math.sin(this.t * 2.3 + this.seed)) * Math.min(1, this.t * 1.5); this.u += dt * (0.075 * this.lean - s); this.kick = Math.max(0, this.kick - dt * 6); this.place(); const D = this.dir, P = this.at, d = this.d;
    // not too close and not too far apart, and nobody else has a say in it
    const want = clamp(d, 17, 25), pull = clamp((d - want) * 5, -60, 190); h.v.copy(D).multiplyScalar(pull * 0.5); e.v.copy(D).multiplyScalar(-pull * 0.5); h.safe = Math.max(h.safe, 0.12); e.safe = Math.max(e.safe, 0.12); e.look.copy(D).negate(); g.eye.seek(D, g.eye.up, 1 - Math.exp(-dt * 7)); g.eye.trauma = Math.max(g.eye.trauma, 0.34 + 0.12 * this.kick); g.sound?.whine(0.35 + 0.6 * clamp(this.u)); g.sound?.roar(0.75 + 0.2 * this.kick);
    // what stands near it does not stay
    this.beat -= dt; if (this.beat <= 0) { this.beat = 0.24; g.fx.ring(P.x, P.y, P.z, D.x, D.y, D.z, 3, 30 + rand(0, 14), 0.5, [1, 1, 1], 0.07, 0, 0.7); if (h.inCity || g.town) { const n = g.panes?.(P, 44, 0.3); if (n) g.count('glass', n); g.street?.shock(P, 34, 14, true); } const gap = h.under.call({ near: h.near, g }, P); if (gap < 26 && gap > -4) { X.copy(P).addScaledVector(h.up, -gap); const c = g.soil(h); g.spreadDust(X, h.up, 5, 7, 26, c, 1.4, 3); g.stones(X, h.up, 6, 3, 15, c); if (gap < 9 && this.t > 0.5) g.pit(X.clone(), h.up.clone(), 5, h.near, true, 0); } }
    this.crush -= dt; if (this.crush <= 0) { this.crush = 0.13; const n = g.smash(P, 6.5, W.copy(h.up).multiplyScalar(18), { heat: true, burst: 12 }); if (n) { g.count('cells', n); g.say('smash', P, { k: 0.8 }); } for (const k of [a, b]) for (let i = 1; i < 4; i++) { X.copy(k.from).addScaledVector(k.dir, k.len * i / 4); const c = g.smash(X, k.R * 1.5 + 0.8, null, { cut: true, heat: true, push: 0 }); if (c) g.count('cells', c); } }
    if (this.u >= 1 || this.u <= 0 || this.t > LONG) this.end(this.u > 0.5);
  }
  end(won) {
    const g = this.g, { a, b } = this, w = won ? a : b, l = won ? b : a, f = l.p.f, by = w.p.f, D = w.dir.clone(), P = this.at, k = won ? a.p.mul : b.p.mul; a.clash = b.clash = null; this.on = false; this.a = this.b = null; this.rest = 2; this.from = null; l.stop(); l.wait = 1.2; f.act = null; f.safe = 0; by.safe = 0; f.stun = Math.max(f.stun, 1.1); w.fire = 0.75; w.whole = 1; w.met = false; w.p.f.play('palms', 1.1, { frames: [[0, 'palms', 46]], upright: true, root: true, face: 3, aim: true }); g.sound?.whine(0); if (!won) g.sound?.roar(0);
    g.fx.flare(1, P.x, P.y, P.z, 30, [1.1, 1.0, 0.7], 0.3, 1); g.say('boom', P, { k: 1 }); g.flash?.(0.09); g.eye.shake(0.8); g.slow?.(0.7, 0.35); if (won) { this.wins++; g.pow.fury = clamp(g.pow.fury + 0.35); g.hero.hp = Math.min(g.hero.hpMax, g.hero.hp + 15); }
    w.p.at(0.2, () => { if (f.gone || !f.alive) return; const at = f.p.clone(); g.blasts.dome(at, won ? 17 : 11, w.col, { up: f.gap < 14 ? f.up.clone() : null, soil: f.gap < 14 ? g.soil(f) : null, life: 0.9, smoke: true }); const c = g.smash(at, won ? 10 : 7, W.copy(D).multiplyScalar(30), { heat: true, burst: 16 }); if (won) g.count('cells', c); f.stun = 0; g.hurt(f, (won ? 80 : 26) * k, by, D.clone(), { force: won ? 170 : 130, fin: true, sure: true }); if (f.gap < 10 && (f.near !== bodies.earth || g.landAt(at.x, at.z))) g.pit(at.clone().addScaledVector(f.up, -f.gap), f.up.clone(), 9, f.near, won, 0.6); g.say('boom', at, { k: 1 }); g.eye.shake(0.9); g.view.post.pulse?.(1); });
  }
  // Where they meet, drawn anew every frame
  draw() {
    if (!this.on) return; const g = this.g, fx = g.fx, { a, b } = this, P = this.at, D = this.dir, T = this.t, S = (this.d * 0.045 + 0.8 + Math.min(0.8, T * 0.18)) * (0.94 + 0.12 * Math.random()) + this.kick * 0.5, w = [1.12, 1.10, 1.04]; const o = S * 0.42;
    fx.flare(3, P.x - D.x * o, P.y - D.y * o, P.z - D.z * o, S * 1.5, a.col, 0, 1, 1); fx.flare(3, P.x + D.x * o, P.y + D.y * o, P.z + D.z * o, S * 1.5, b.col, 0, 1, 1); fx.flare(1, P.x, P.y, P.z, S * (2.3 + Math.random() * 0.8), w, 0, 1); fx.flare(0, P.x, P.y, P.z, S * 5, a.col.map((v, i) => (v + b.col[i]) * 0.5), 0, 0.35);
    for (let i = 0; i < 5; i++) { V.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)); V.addScaledVector(D, -V.dot(D)).normalize(); A.copy(P).addScaledVector(V, S * 0.9); X.copy(P).addScaledVector(V, S * rand(2.2, 4.6)).addScaledVector(D, rand(-3, 3)); jag(fx, A, X, 6, S * 0.35, 0.09 + 0.05 * Math.random(), i % 2 ? a.col.map((v) => v * 0.4 + 0.75) : b.col.map((v) => v * 0.4 + 0.75)); }
    if (Math.random() < 0.8) { V.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)); V.addScaledVector(D, -V.dot(D)).normalize(); fx.sparks(P.x + V.x * S, P.y + V.y * S, P.z + V.z * S, 5, 46, w, 0.09, V.x * 40, V.y * 40, V.z * 40); } fx.light(P.x, P.y, P.z, 95, a.col.map((v, i) => (v + b.col[i]) * 0.6 + 0.2), 1.8);
  }
  // From the side, both of them in the picture. True while it holds the camera
  view(dt) {
    if (!this.on || this.g.set.cutin === false) return false; const g = this.g, e = g.eye, up = this.a.p.f.up, asp = g.view.cam.aspect || 1.6; if (asp < 1.05 || this.t < 0.10) return false; const D = this.dir, F = 50, mid = V.copy(this.a.from).lerp(this.b.from, 0.5), dist = (this.d * 0.5 + 5) / (Math.tan(F * Math.PI / 360) * asp);
    W.crossVectors(D, up).normalize(); if (!this.side) { let best = -1; for (const s of e.right.dot(W) >= 0 ? [1, -1] : [-1, 1]) for (const q of [0.10, 0.42, 0.85]) { A.copy(W).multiplyScalar(s * Math.cos(q)).addScaledVector(up, Math.sin(q)).normalize(); let free = 1; for (const o of [0.15, 0.5, 0.85]) { X.copy(this.a.from).addScaledVector(D, this.d * o); for (let k = 1; k <= 8; k++) { B.copy(X).addScaledVector(A, (dist + 1) * k / 8); if (this.a.p.f.solid(B.x, B.y, B.z) || k > 5 && this.a.p.f.under.call({ near: this.a.p.f.near, g }, B) < 0.6) { free -= 0.3; break; } } } if (free - q * 0.2 > best) { best = free - q * 0.2; this.side = s; this.rise = q; } } if (best < 0.45) this.side = 9; } if (this.side === 9) return false;
    const c = Math.min(1, this.t * 0.6), q = this.rise + 0.05 * Math.sin(this.t * 0.7); A.copy(W).multiplyScalar(this.side * Math.cos(q)).addScaledVector(up, Math.sin(q)).addScaledVector(D, 0.16 * Math.sin(this.t * 0.45 + this.seed)).normalize(); X.copy(mid).lerp(this.at, 0.12); B.copy(X).addScaledVector(A, dist * lerp(1.12, 0.96, c) - this.kick * 0.5); if (!this.from) this.from = new THREE.Vector3().copy(B); this.from.lerp(B, 1 - Math.exp(-dt * 9)); e.p.copy(this.from); const tr = e.trauma * e.trauma * 0.7; X.x += rand(-tr, tr); X.y += rand(-tr, tr); X.z += rand(-tr, tr); M4.lookAt(e.p, X, up); e.out.setFromRotationMatrix(M4); e.fov = F; e.trauma = Math.max(0, e.trauma - dt * 1.5); return true;
  }
  get lens() { return this.on ? { dist: 10, shoulder: 3.7, high: 2.3, fov: 7 } : null; }
}
void U;
