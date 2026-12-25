// Gone, and there again somewhere else: a step so quick that only a few lines hang in the air.
// Hit again while they are still flying and you are beside them. Slip a blow at the last moment and you are behind them
import * as THREE from 'three'; import { clamp, rand } from './util.js';
const V = new THREE.Vector3(), W = new THREE.Vector3(), S = new THREE.Vector3(), D = new THREE.Vector3(), U0 = new THREE.Vector3();
const STAY = 0.24;
export class Vanish {
  constructor(g) { this.g = g; this.marks = []; this.away = []; this.n = 0; this.rest = 0; this.swing = 0; }
  clear() { this.marks.length = 0; for (const a of this.away) a.f.body.show(true); this.away.length = 0; this.n = 0; this.swing = 0; }
  // What is left of them in the air
  mark(p, big = 1) { const L = []; for (let i = 0; i < 9; i++) { const x = (i - 4) * 0.17 + rand(-0.06, 0.06); L.push([x, rand(-0.9, 0.3), rand(0.7, 2.3) * (1 - Math.abs(x) * 0.5), rand(0.012, 0.034), rand(0, 0.05)]); } this.marks.push({ p: p.clone(), t: 0, L, s: big }); if (this.marks.length > 8) this.marks.shift(); }
  // Out of sight for a blink
  hide(f, t = 0.05) { if (this.away.some((a) => a.f === f)) return; f.body.show(false); this.away.push({ f, t }); }
  // Is there room to stand?
  room(f, p) { if (f.solid(p.x, p.y, p.z) || f.solid(p.x + f.up.x, p.y + f.up.y, p.z + f.up.z)) return false; const gap = f.under(p); return gap > 1.4; }
  jump(f, to, v) { const g = this.g; this.mark(f.p); f.p.copy(to); f.v.copy(v || f.v).clampLength(0, 60); f.dash = null; f.plunge = false; f.mode = 'air'; f.snap = true; if (f === g.hero) g.eye.now = true; if (f.body.cape) f.body.cape.fresh = true; this.hide(f); this.mark(to); g.say('vanish', to, { k: 1 }); g.fx.ring(to.x, to.y, to.z, f.up.x, f.up.y, f.up.z, 0.5, 5, 0.22, [1, 1, 1], 0.14, 0, 0.8); }
  // Only just hit: let them fly a little first
  fresh(f) { const e = this.prey, g = this.g; return this.n < 3 && e.alive && !e.brain.still && e.thrown > 0.2 && g.time - this.preyT < 0.34 && e.p.distanceTo(f.p) < 15 && e.v.length() > 45; }
  // They are still tumbling from the last blow. true: done, and the next blow is on its way
  chase(f, foe, charge) {
    const g = this.g, P = f.pow || g.pow, d = foe.p.distanceTo(f.p); if (f !== g.hero || !foe.brain || foe.brain.still || !foe.alive || !(foe.thrown > 0.06) || d < 7 || d > 520 || this.n > 2 || g.clash.on) return false;
    S.copy(f.p).sub(foe.p).normalize(); const r = foe.r + 2.0, at = [() => W.copy(foe.p).addScaledVector(f.up, r).addScaledVector(S, 1.3), () => W.copy(foe.p).addScaledVector(f.up, -r).addScaledVector(S, 1.3), () => W.copy(foe.p).addScaledVector(S, r)], L = [this.n % 3, 2, 0, 1]; let k = -1; for (const i of L) { at[i](); if (this.room(f, W)) { k = i; break; } } if (k < 0) return false;
    foe.v.multiplyScalar(0.12); foe.thrown = Math.max(foe.thrown, 0.42); this.jump(f, W.clone(), foe.v); this.n++; this.rest = 1.6; this.foe = foe; this.swing = 0.28; V.copy(foe.p).sub(f.p).normalize(); f.look.copy(V); g.eye.seek(V, g.eye.ref, 0.45); g.eye.kickF = 5; g.slow(0.10, 0.45);
    const n = k === 0 ? 4 : k === 1 ? 3 : 2; f.combo = n; f.comboT = 1.2; P.swing(foe, n, k === 2 ? Math.max(charge, 0.85) : charge > 0.45 ? 0 : charge); g.play?.teach?.('chase'); return true;
  }
  // A blow that only met lines. by: whose it was
  slip(f, by) {
    const g = this.g; if (f !== g.hero || !by.alive || g.film) return; S.copy(by.p).sub(f.p).normalize(); W.copy(by.p).addScaledVector(S, by.r + 1.9); if (!this.room(f, W)) { W.copy(by.p).addScaledVector(f.up, by.r + 2.4); if (!this.room(f, W)) return; }
    by.dash = null; by.v.multiplyScalar(0.14); this.jump(f, W.clone(), by.v); f.safe = Math.max(f.safe, 0.5); by.stun = Math.max(by.stun, 1.05); V.copy(by.p).sub(f.p).normalize(); f.look.copy(V); g.eye.seek(V, g.eye.ref, 1); this.foe = by; this.swing = 0.2; g.slow(0.42, 0.30); g.view.post.pulse?.(0.35); g.slips = (g.slips || 0) + 1; g.play?.teach?.('slip');
  }
  // A boss gets out of the way like this too
  blink(f, dir) { const g = this.g; for (const d of [15, 9]) { W.copy(f.p).addScaledVector(dir, d); if (!this.room(f, W)) continue; V.copy(dir).multiplyScalar(30); this.jump(f, W.clone(), V); return true; } return false; }
  update(dt, real) {
    const g = this.g; if (this.rest > 0) { this.rest -= dt; if (this.rest <= 0) this.n = 0; } for (let i = this.away.length - 1; i >= 0; i--) { const a = this.away[i]; a.t -= dt; if (a.t <= 0) { a.f.body.show(!a.f.hidden); this.away.splice(i, 1); } }
    if (this.swing > 0) { this.swing -= real; const e = this.foe; if (e && e.alive && !g.film) { V.copy(e.p).sub(g.hero.p); if (V.length() > 1.5) g.eye.seek(V.normalize(), g.eye.ref, 1 - Math.exp(-real * 14)); } }
    for (let i = this.marks.length - 1; i >= 0; i--) { const m = this.marks[i]; m.t += dt; if (m.t > STAY + 0.05) this.marks.splice(i, 1); }
  }
  draw() {
    const g = this.g, fx = g.fx; if (!this.marks.length) return; const R = g.eye.right; U0.copy(g.eye.up); for (const m of this.marks) { const near = clamp((D.copy(m.p).sub(g.eye.p).length() - 2.2) / 4, 0, 1); if (near > 0) for (const [x, y, l, w, late] of m.L) { const t = (m.t - late) / STAY; if (t < 0 || t > 1) continue; const k = 1 - t, h = l * (0.35 + 0.65 * k), y0 = y + (l - h) * 0.5 + t * 0.5; D.copy(m.p).addScaledVector(R, x * m.s * (1 + t * 0.25)); fx.beam(D.x + U0.x * y0, D.y + U0.y * y0, D.z + U0.z * y0, D.x + U0.x * (y0 + h), D.y + U0.y * (y0 + h), D.z + U0.z * (y0 + h), w * k, [1.2, 1.25, 1.4], 0.9 * k * near, 0); } }
  }
}
