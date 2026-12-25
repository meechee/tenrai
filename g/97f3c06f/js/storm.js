// Blow for blow. When both of them strike at the same moment neither lands it: they trade blows faster than the eye can follow, and for
// a while nobody is there at all, only the air bursting where they meet. Whoever taps faster gets the last one in
import * as THREE from 'three'; import { bodies } from './world.js'; import { clamp, lerp, rand, smooth, hex } from './util.js';
const V = new THREE.Vector3(), W = new THREE.Vector3(), X = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), M4 = new THREE.Matrix4();
const LONG = 3.7, OUT = 1.2, BACK = 2.15, GAP = 1.55, HANDS = [['jabA', 'jabB'], ['hookA', 'hookB'], ['jabA', 'jabB'], ['kickA', 'kickB'], ['hookA', 'hookB'], ['jabA', 'jabB'], ['upA', 'upB']];
export class Storm {
  constructor(g) { this.g = g; this.on = false; this.u = 0.5; this.rest = 0; this.kick = 0; this.wins = 0; this.gone = false; this.zoom = 0; for (const k of ['at', 'home', 'dir', 'v', 'eye', 'aim']) this[k] = new THREE.Vector3(); }
  clear() { if (this.on) { this.show(true); for (const f of [this.g.hero, this.foe]) { f.act = null; f.safe = Math.min(f.safe, 0.1); } } this.on = false; this.foe = this.a = this.b = null; this.rest = 0; }
  show(on) { this.gone = !on; for (const f of [this.g.hero, this.foe]) if (f) { f.hidden = !on; f.body.show(on); } }
  // f strikes at foe. true: the other one struck too, and it has begun
  meets(f, foe) {
    const g = this.g, h = g.hero, e = f === h ? foe : f; if (this.on || this.rest > 0 || g.clash.on || g.film || !e || e === h || (f !== h && foe !== h) || !e.brain || e.brain.still || e.friend || e.side === 'hero' || !e.alive || e.gone || !h.alive) return false;
    if (h.thrown > 0 || e.thrown > 0 || h.stun > 0 || e.stun > 0 || h.near !== e.near || h.p.distanceTo(e.p) > 6.5) return false; const B = e.brain;
    if (!(h.act?.name === 'swing' || h.dash?.foe === e) || !(e.act?.name === 'swing' || e.dash?.foe === h || B.state === 'rush' && B.stage === 1)) return false; this.start(e); return true;
  }
  start(e) {
    const g = this.g, h = g.hero, D = this.dir, P = this.at; this.on = true; this.foe = e; this.t = 0; this.u = 0.5; this.kick = 0; this.top = undefined; this.beat = this.blow = this.crush = this.burst = 0; this.n = 0; this.side = 0; this.zoom = 0; this.fresh = true; this.seed = rand(0, 9);
    const c = (f) => ({ col: hex(f.pow.over > 0 ? f.body.d.power || '#ffd437' : f.body.d.aura).map((v) => v * 0.92 + 0.05), fist: true }); this.a = c(h); this.b = c(e); P.copy(h.p).lerp(e.p, 0.5); D.copy(e.p).sub(h.p); D.addScaledVector(h.up, -D.dot(h.up) * 0.8); if (D.lengthSq() < 0.04) D.copy(h.flat || h.look); D.normalize(); this.v.set(0, 0, 0);
    for (const f of [h, e]) { f.dash = null; f.plunge = false; f.stun = f.thrown = 0; f.mode = 'air'; f.act = null; f.pow.todo.length = 0; f.pow.charge = 0; f.pow.ki.stop?.(); } g.vanish.prey = null; h.lock = e;
    g.fx.flare(1, P.x, P.y, P.z, 6, [1.3, 1.2, 0.9], 0.12, 1); g.fx.sparks(P.x, P.y, P.z, 16, 22, [1.4, 1.2, 0.8], 0.02); for (let i = 0; i < 2; i++) g.fx.ring(P.x, P.y, P.z, D.x, D.y, D.z, 1, 22 + i * 16, 0.42 + i * 0.12, [1, 1, 1], 0.09, 0, 0.9); g.say('heavy', P, { k: 1 }); g.freeze(0.11); g.flash?.(0.09); g.eye.shake(0.7); g.view.post.pulse?.(0.8); g.hud?.cry?.('乱打', 'Blow for blow', '#fffaf0'); g.stats.storms = (g.stats.storms || 0) + 1; this.place();
  }
  place() { const T = this.t, q = 0.5 + 0.05 * Math.sin(T * 34); for (const [f, s] of [[this.g.hero, -1], [this.foe, 1]]) { f.p.copy(this.at).addScaledVector(this.dir, s * GAP * q).addScaledVector(f.up, 0.09 * Math.sin(T * 27 + s)); f.v.copy(this.v); f.safe = Math.max(f.safe, 0.12); f.speed = this.v.length(); } this.foe.look.copy(this.dir).negate(); }
  // Once a picture, from the controls
  press(hit) { if (!hit || !this.on) return; this.u += 0.062 * (this.g.pow.over > 0 ? 1.3 : 1); this.kick = 1; }
  room(p) { const h = this.g.hero; for (const y of [-0.6, 0.9]) { X.copy(p).addScaledVector(h.up, y); if (h.solid(X.x, X.y, X.z)) return false; } return h.under(p) > 1.6; }
  update(dt) {
    this.rest = Math.max(0, this.rest - dt); if (!this.on) return; const g = this.g, h = g.hero, e = this.foe; if (g.film || g.clash.on || !h.alive || !e.alive || e.gone || h.near !== e.near) { this.clear(); this.rest = 4; return; }
    this.t += dt; const T = this.t, up = h.up, D = this.dir, P = this.at, s = (0.12 + 0.11 * e.power) * (g.pow.peak ? 0.55 : g.pow.over > 0 ? 0.72 : 1) * (e.pow.over > 0 ? 1.2 : 1) * (1 + 0.35 * Math.sin(T * 2.6 + this.seed)) * Math.min(1, T * 1.6); this.u = Math.min(1, this.u - dt * s); this.kick = Math.max(0, this.kick - dt * 6);
    // up out of the street first, then drifting
    const gap = h.under(P); this.v.copy(up).multiplyScalar(gap < 4 ? 9 : gap < 9 ? 3 : 0.8).addScaledVector(D, 3 * Math.sin(T * 1.3 + this.seed)); P.addScaledVector(this.v, dt); g.eye.seek(D, g.eye.up, 1 - Math.exp(-dt * 8)); g.eye.trauma = Math.max(g.eye.trauma, 0.24 + 0.14 * this.kick);
    if (!this.gone && T > OUT && T < BACK) { this.home.copy(P); for (const f of [h, e]) { g.vanish.mark(f.p); f.act = null; } this.show(false); this.burst = 0.05; g.say('vanish', P, { k: 1 }); }
    if (this.gone) { this.far(dt, T); if (T >= BACK) { if (!this.room(P)) P.copy(this.home); this.show(true); for (const f of [h, e]) { f.snap = true; if (f.body.cape) f.body.cape.fresh = true; g.vanish.mark(f.p); } this.crack(P, 2.6, 1); } } else this.trade(dt, T, gap);
    this.place(); if (this.gone) for (const f of [h, e]) f.v.set(0, 0, 0); if (T > LONG || T > 0.9 && !this.gone && (this.u >= 1 || this.u <= 0)) this.end(this.u > 0.5);
  }
  // Fists and feet
  trade(dt, T, gap) {
    const g = this.g, h = g.hero, e = this.foe, D = this.dir, P = this.at, up = h.up; this.blow -= dt; if (this.blow <= 0) {
      this.blow = 0.085; const k = this.n++, f = k % 2 ? e : h, [a, b] = HANDS[(k >> 1) % HANDS.length]; f.play('swing', 0.30, { frames: [[0, a, 85], [0.045, b, 80]], upright: true, root: true, face: 3 }); W.crossVectors(D, up); X.copy(P).addScaledVector(up, rand(-0.25, 0.85)).addScaledVector(W, rand(-0.45, 0.45)).addScaledVector(D, rand(-0.3, 0.3)); const c = (k % 2 ? this.b : this.a).col;
      g.fx.flare(1, X.x, X.y, X.z, rand(0.6, 1.15), [1.2, 1.1, 0.8], 0.055, 0.9); g.fx.sparks(X.x, X.y, X.z, 3, 9, [1.3, 1.1, 0.7], 0.011); if (k % 3 === 0) g.fx.ring(X.x, X.y, X.z, D.x + rand(-0.5, 0.5), D.y + rand(-0.5, 0.5), D.z + rand(-0.5, 0.5), 0.3, rand(3, 5.5), 0.22, k % 2 ? c : [1, 1, 1], 0.14); (k % 2 ? h : e).hurtT = 0.035; g.say('hit', P, { k: rand(0.45, 0.8) }); g.eye.shake(0.05);
    }
    this.beat -= dt; if (this.beat <= 0) { this.beat = 0.30; g.fx.ring(P.x, P.y, P.z, D.x, D.y, D.z, 1.5, rand(15, 24), 0.42, [1, 1, 1], 0.07, 0, 0.7); if (h.inCity || g.town) { const n = g.panes?.(P, 26, 0.3); if (n) g.count('glass', n); g.street?.shock(P, 22, 10, true); } if (gap < 14 && gap > -2) { X.copy(P).addScaledVector(up, -gap); g.spreadDust(X, up, 3, 6, 17, g.soil(h), 1.2, 2.4); } }
    this.crush -= dt; if (this.crush <= 0) { this.crush = 0.16; const n = g.smash(P, 3.6, W.copy(up).multiplyScalar(12), { burst: 9 }); if (n) { g.count('cells', n); g.say('smash', P, { k: 0.6 }); } }
  }
  // Too fast to see: the air bursts here, then there
  far(dt, T) {
    this.burst -= dt; if (this.burst > 0 || T > BACK - 0.10) return; this.burst = 0.155; const g = this.g, h = g.hero, D = this.dir, up = h.up, P = this.at; W.crossVectors(D, up); const i = Math.round((T - OUT) / 0.155); for (let k = 0; k < 4; k++) { X.copy(this.home).addScaledVector(D, (i % 2 ? 1 : -1) * rand(3, 12)).addScaledVector(up, rand(-3, 7)).addScaledVector(W, rand(-4, 4)); if (this.room(X)) break; if (k === 3) X.copy(this.home); }
    P.copy(X); this.crack(P, rand(2.2, 3.4), 0.7); g.vanish.mark(P, 1.3); const n = h.inCity || g.town ? g.smash(P, 4.2, W.copy(up).multiplyScalar(14), { burst: 9 }) : 0; if (n) g.count('cells', n);
  }
  crack(p, s, k) { const g = this.g; V.copy(p).sub(g.eye.p).normalize(); g.fx.flare(1, p.x, p.y, p.z, s * 3.4, [1.3, 1.2, 1.0], 0.14, 1); g.fx.ring(p.x, p.y, p.z, V.x, V.y, V.z, s * 0.4, s * 6, 0.34, [1, 1, 1], 0.12); g.fx.ring(p.x, p.y, p.z, V.x + 0.4, V.y + 0.5, V.z, s * 0.3, s * 3.6, 0.26, this.a.col, 0.2, 1); g.fx.light(p.x, p.y, p.z, 40, [1.2, 1.1, 0.9], 1.4, 0.15); g.say('heavy', p, { k }); g.eye.shake(0.22); if (this.g.hero.inCity || g.town) { const n = g.panes?.(p, 30, 0.35); if (n) g.count('glass', n); } }
  end(won) {
    const g = this.g, h = g.hero, e = this.foe, f = won ? h : e, l = won ? e : h; this.show(true); this.on = false; this.a = this.b = this.foe = null; this.rest = won ? 15 : 20; h.safe = e.safe = 0; h.act = e.act = null; e.brain.rest?.(won ? 0.5 : 1.6); l.stun = Math.max(l.stun, 0.5); f.look.copy(l.p).sub(f.p).normalize(); f.combo = 3; f.comboT = 1.2; if (won) { this.wins++; g.pow.fury = clamp(g.pow.fury + 0.3); h.hp = Math.min(h.hpMax, h.hp + 15); } g.slow?.(0.38, 0.32); f.pow.swing(l, 3, won ? 0.9 : 0.2);
  }
  // The blur of fists between them, drawn anew every frame
  draw() {
    if (!this.on || this.gone) return; const fx = this.g.fx, D = this.dir, up = this.g.hero.up; W.crossVectors(D, up); for (const [f, o, s, c] of [[this.g.hero, this.foe, 1, this.a.col], [this.foe, this.g.hero, -1, this.b.col]]) for (let i = 0; i < 3; i++) {
      A.copy(f.p).addScaledVector(up, rand(0.05, 0.5)).addScaledVector(W, rand(-0.3, 0.3)).addScaledVector(D, 0.25 * s); B.copy(o.p).addScaledVector(up, rand(-0.45, 0.75)).addScaledVector(W, rand(-0.55, 0.55)).addScaledVector(D, -s * rand(0.1, 0.5)); fx.beam(A.x, A.y, A.z, B.x, B.y, B.z, rand(0.010, 0.036), i ? [1.0, 1.0, 1.05] : c.map((v) => v * 0.8 + 0.35), rand(0.25, 0.6), 0); if (!i && Math.random() < 0.5) fx.flare(0, B.x, B.y, B.z, rand(0.25, 0.5), [1.1, 1.05, 0.95], 0, 0.5);
    }
    const P = this.at; fx.light(P.x, P.y, P.z, 20, [1.2, 1.1, 0.9], 0.3 + 0.35 * Math.random());
  }
  // From the side, over the hero's shoulder. True while it holds the camera
  view(dt) {
    if (!this.on || this.g.set.cutin === false) { this.fresh = true; return false; } const g = this.g, e = g.eye, h = g.hero, up = h.up, D = this.dir, asp = g.view.cam.aspect || 1.6, F = 46, half = Math.tan(F * Math.PI / 360); W.crossVectors(D, up).normalize(); this.zoom += ((this.gone ? 1 : 0) - this.zoom) * (1 - Math.exp(-dt * (this.gone ? 13 : 9)));
    const near = Math.max(4.6, 2.6 / (half * Math.min(1.7, asp))), wide = Math.min(36, 13 / (half * Math.min(1.7, asp))), way = (s) => A.copy(W).multiplyScalar(s * 0.94).addScaledVector(D, -0.30).addScaledVector(up, 0.17).normalize(), open = (p, d) => { for (let q = 0.8; q < d + 0.6; q += 0.6) if (h.solid(p.x + A.x * q, p.y + A.y * q, p.z + A.z * q)) return q; return 1e9; };
    X.copy(this.gone ? this.home : this.at).addScaledVector(up, lerp(0.22, 2, this.zoom)); if (!this.side) { way(1); const q = open(X, near); this.side = 1; if (q < near) { way(-1); if (open(X, near) > q + 1) this.side = -1; } } way(this.side); let d = lerp(near, wide, smooth(0, 1, this.zoom)) * (1 - 0.05 * this.kick); const o = open(X, d), least = lerp(near * 0.8, 9, this.zoom); let cut = 0.3; if (o < d) { if (o - 0.5 > least) d = o - 0.5; else { d = Math.max(least, Math.min(d, o + 1)); cut = clamp(d - o + 0.4, 0.3, d - 1.6); } }
    B.copy(X).addScaledVector(A, d); if (this.fresh) { this.fresh = false; this.eye.copy(B); this.aim.copy(X); } const k = 1 - Math.exp(-dt * 13); this.eye.lerp(B, k); this.aim.lerp(X, k); e.p.copy(this.eye); const low = h.under.call({ near: h.near, g }, e.p); if (low < 0.5 && low > -60) e.p.addScaledVector(up, 0.5 - low); const tr = e.trauma * e.trauma * 0.35; V.copy(this.aim); V.x += rand(-tr, tr); V.y += rand(-tr, tr); V.z += rand(-tr, tr); M4.lookAt(e.p, V, up); e.out.setFromRotationMatrix(M4); e.cut = cut; e.fov = lerp(F, 54, this.zoom); e.trauma = Math.max(0, e.trauma - dt * 1.5); return true;
  }
  get lens() { return this.on ? { dist: 7, shoulder: 2.5, high: 1.4, fov: 4 } : null; }
}
void bodies;
