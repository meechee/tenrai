// Scripted play: parts one after another, what people say, places to go, clocks, short films, and things that can be broken
import * as THREE from 'three'; import { bodies, groundOf } from './world.js'; import { clamp, lerp, smooth, rand, pick } from './util.js'; import { far } from './hud.js';
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z); const V = V3(), W = V3(), D = V3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Z1 = V3(0, 0, 1), UP = V3(0, 1, 0);
export const mmss = (s) => { s = Math.max(0, s); return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; }, fine = (s) => { s = Math.round(s * 100) / 100; return `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`; };
export const yen = (n) => (n < 1e9 ? `¥${Math.round(n / 1e6)} million` : `¥${(n / 1e9).toFixed(n < 1e10 ? 2 : 1)} billion`);
export const val = (v, ...a) => (typeof v === 'function' ? v(...a) : v);
// Points the camera. from and to may be places or functions of (how far through 0..1, seconds)
export const view = (from, to, fov = 42, up = null) => (e, k, t) => { const g = e.g, a = val(from, k, t), b = val(to, k, t); e.p.copy(a); M.lookAt(a, b, val(up, k, t) || g.hero.up); e.out.setFromRotationMatrix(M); e.fov = val(fov, k, t); (g.focus ||= V3()).copy(b).sub(a).clampLength(0, 60).add(a); };
export const ease = (a, b, k) => V3().copy(a).lerp(b, smooth(0, 1, k));
export class Run {
  // def: { name, line, hour, parts: [function* (R, jump)], down: [lines], cast: [who speaks] }
  constructor(g, def, kind, i) { this.g = g; this.def = def; this.kind = kind; this.i = i; this.part = 0; this.queue = []; this.jobs = []; this.mine = []; this.clock = 0; this.cost0 = g.cost || 0; this.falls = 0; }
  start(part = 0) {
    const g = this.g; this.tidy(); this.over = false; this.part = part; g.play.begin(this.kind); g.play.run = this; g.foes.clear(); g.rebuild(); g.sky.hour = val(this.def.hour, part); g.sky.speed = 0; g.set.immortal = false; g.spawn([210, 105, 1120], [-0.1, -0.05, -1]); for (const w of this.def.cast || []) g.ui.pic(w); if (this.def.raid) g.foes.stock(); g.mission = this; this.hold = 0; this.it = this.def.parts[part](this, true); this.t0 = this.clock; if (part === 0 && this.kind === 'story') g.ui.banner(this.def.name, `Chapter ${this.i + 1}`);
  }
  // Everything this put into the world goes again
  tidy() { const g = this.g; this.queue.length = this.jobs.length = 0; this.now = null; g.ui.talk(null); this.cine(false); g.numb = false; g.hud.goal(null); g.hud.tip(''); g.hud.marks = g.hud.marks.filter((m) => !this.mine.includes(m)); this.mine.length = 0; g.foes.props.length = 0; g.foes.hold = false; g.load = null; g.escort = null; g.lens = null; g.hull = null; g.onFall = null; g.onHit = null; g.blew = null; g.hero.burden = 0; g.hero.act = null; g.hero.face = null; g.pow.drop(); g.pow.drag = null; this.sub = null; this.left = undefined; }
  end() { this.over = true; this.tidy(); this.g.mission = null; this.g.set.immortal = false; }
  again(fresh) { if (fresh) { this.clock = 0; this.cost0 = this.g.cost || 0; this.falls = 0; } this.start(fresh ? 0 : this.part); }
  fall() { this.falls++; this.now = null; this.queue.length = 0; this.g.ui.talk(null); return pick(this.def.down || ['Aurens heal fast. Give it a second.']); }
  // Lost without being knocked out
  fail(text, title = 'Not this time') { if (this.over) return; const g = this.g; this.over = true; this.falls++; g.play.halt(); g.ui.talk(null); g.ui.down(text, () => this.again(), title); }
  resumed() { if (this.g.film) this.cine(true); }
  // ---- Time ----------------------------------------------------------------------------------------------
  update(dt) {
    if (this.over) return; this.clock += dt; this.speak(dt); for (const j of [...this.jobs]) { if (this.over) return; if (j(dt) === false) this.jobs.splice(this.jobs.indexOf(j), 1); } if (this.over) return; if (this.left !== undefined && !this.g.film) { const was = this.left; this.left -= dt; if (this.left < 10.5 && Math.floor(was) !== Math.floor(this.left)) this.g.say('tick', null, { k: 1 }); if (this.left <= 0) { const f = this.late; this.left = undefined; f?.(); if (this.over) return; } }
    if (typeof this.hold === 'number') { this.hold -= dt; if (this.hold > 0) return this.tell(dt); } else if (!this.hold()) return this.tell(dt);
    for (let n = 0; n < 30; n++) { const r = this.it.next(); if (this.over) return; if (r.done) { if (this.part + 1 >= this.def.parts.length) { this.close(); return; } this.part++; this.sweepUp(); this.it = this.def.parts[this.part](this, false); this.hold = 0; continue; } this.hold = r.value ?? 0; if (typeof this.hold === 'function' ? !this.hold() : this.hold > 0) break; } this.tell(dt);
  }
  sweepUp() { const g = this.g; g.hud.marks = g.hud.marks.filter((m) => !this.mine.includes(m)); this.mine.length = 0; this.jobs.length = 0; this.left = undefined; g.hud.goal(null); this.sub = null; g.hud.tip(''); }
  job(fn) { this.jobs.push(fn); return fn; }
  timer(sec, late) { this.left = sec; this.late = late; }
  // ---- The line at the top ---------------------------------------------------------------------------------
  goal(t, sub = '') { this.title = t; this.sub = sub; this.g.hud.goal(t, val(sub)); if (t && t !== this.was) this.g.say('goal', null, { k: 0.8 }); this.was = t; }
  tell(dt) { if ((this.tellT = (this.tellT || 0) - dt) > 0 || !this.title || this.sub === null) return; this.tellT = 0.08; const s = val(this.sub), c = this.left !== undefined ? mmss(this.left) : ''; this.g.hud.goal(this.title, c && s ? `${c}, ${s}` : c || s || ''); }
  mark(p, name = '', o = {}) { const m = { p, name, near: o.near ?? 24, c: o.c || '#ffd02e' }; this.g.hud.marks.push(m); this.mine.push(m); return m; }
  unmark(m) { const H = this.g.hud; H.marks = H.marks.filter((q) => q !== m); }
  hint(keys, fingers = keys) { this.g.hud.tipT = 0; this.g.hud.tip(this.g.input.fingers ? fingers : keys); }
  // ---- Talking -------------------------------------------------------------------------------------------------
  say(who, text, sec) { this.queue.push([who, text, sec]); }
  // Says it now, whatever else was waiting
  cut(who, text) { this.queue.length = 0; this.now = null; this.say(who, text); }
  *talk(...L) { for (const l of L) this.say(...l); yield () => !this.busy; }
  get busy() { return !!this.now || this.queue.length > 0; }
  // Ends the film that runs, and everything that was still to be said in it
  leap() { if (!this.g.film) return; document.querySelector('.act')?.remove(); this.queue.length = 0; this.now = null; this.g.ui.talk(null); this.skip = true; }
  speak(dt) {
    const g = this.g; if (g.film && g.input.b.skip?.hit) this.leap(); const U = g.ui, hit = g.input.b.next.hit && !this.hitWas || this.tapped; this.hitWas = g.input.b.next.hit; this.tapped = false; if (this.now) { this.now.t -= dt; if (hit) { const L = U.line; if (L && L.n < L.text.length) { L.n = L.text.length - 0.01; this.now.t = Math.max(this.now.t, 1.2); } else this.now.t = 0; } if (this.now.t > 0) return; this.now = null; this.gap = 0.12; if (!this.queue.length) U.talk(null); } else if (hit && g.film) this.skip = true;
    if (this.gap > 0) { this.gap -= dt; return; } const q = this.queue.shift(); if (q) { this.now = { t: q[2] || Math.max(2.1, 1.0 + q[1].length * 0.052) }; U.talk(q[0], q[1]); }
  }
  // ---- Films -----------------------------------------------------------------------------------------------------
  cine(on) { const g = this.g; document.body.classList.toggle('cine', !!on); g.ui.skipper?.(!!on); if (on) { g.hud.show(false); g.thumbs?.show(false); g.input.clear(); g.pow.laser(false, 0.016, g.hero.aim); g.pow.ki.stop(); g.pow.charge = 0; if (/^(cup|palms|shot|wind|gather)$/.test(g.hero.act?.name)) g.hero.act = null; } else if (this.shot) { g.film = null; g.focus = null; g.hud.show(true); g.thumbs?.show(g.input.fingers); g.eye.short = g.eye.dist; } this.shot = !!on; }
  // shots: [seconds, camera]. Lasts until the last shot is over and everything has been said. Enter or a tap moves it along
  *film(shots, lines = []) {
    const g = this.g, e = g.eye, sum = shots.reduce((a, s) => a + s[0], 0); this.skip = false; this.cine(true); for (const l of lines) this.say(...l); let i = 0, t = 0, all = 0; g.film = (dt) => { t += dt; all += dt; while (t > shots[i][0] && i < shots.length - 1) { t -= shots[i][0]; i++; } shots[i][1](e, clamp(t / shots[i][0]), t); }; g.film(0); yield () => !this.busy && (all >= sum || this.skip); this.cine(false);
  }
  // Which way the player looks afterwards
  face(p) { const h = this.g.hero; V.copy(p).sub(h.p).normalize(); this.g.eye.face(V, h.up); h.look.copy(V); this.g.eye.short = this.g.eye.dist; }
  pose(name, face = 0, sec = 1e9) { const h = this.g.hero; if (!name) { h.act = null; h.face = null; return; } h.play(name, sec, { frames: [[0, name, 8]], face: face || 0.001, upright: true }); }
  // A chapter is over: remembers how far the story has come and offers the next one
  close() {
    const g = this.g, C = g.chapters, i = this.i, s = g.save.story; if (this.kind !== 'story') { this.over = true; return; } s.done = Math.max(s.done, i + 1); const n = C[i + 1]; this.win(n ? this.def.name : 'The end', [['Time', mmss(this.clock)], ...(this.spent > 5e6 ? [['Damage', yen(this.spent)]] : []), ...(this.falls ? [['Tries', String(this.falls + 1)]] : []), ...(this.rows || [])], n ? () => g.play.story(i + 1) : null, n ? `Next: ${n.name}` : ''); if (this.def.prize) g.note(this.def.prize);
  }
  // ---- The end of it --------------------------------------------------------------------------------------------------
  win(title, rows, next, name) { const g = this.g; if (this.over) return; this.over = true; g.play.halt(); g.ui.talk(null); g.hud.goal(null); g.hud.show(false); g.say('win', null, { k: 1 }); g.persist(); g.ui.done(title, rows, next, name); }
  get spent() { return (this.g.cost || 0) - this.cost0; }
}
// Something with a health bar that is not a machine: a fault line, a falling stone, the heart of a gun
export class Target {
  constructor(g, p, o = {}) { this.g = g; this.p = V3().copy(p); this.v = V3(); this.up = V3(0, 1, 0); this.r = 6; this.hp = 100; this.high = 6; this.alive = true; this.gone = false; this.safe = this.stun = this.thrown = 0; this.stay = true; this.flash = 0; Object.assign(this, o); this.hpMax = this.hp; g.foes.list.push(this); }
  hurt(dmg, by, dir, o = {}) { if (!this.alive) return 0; if (this.shield?.()) { this.g.foes.ping(this); this.blocked?.(); return 0; } this.hp -= dmg; if (!o.quiet || this.flash <= 0) this.flash = 0.08; if (by === this.g.hero) this.g.scored(this, dmg, o); if (this.hp <= 0) { this.hp = 0; this.alive = false; this.gone = true; this.die?.(dir, by); } return dmg; }
}
// Rings to fly through, in order
export class Gates {
  constructor(R, list, o = {}) {
    this.R = R; const g = this.g = R.g; this.o = o; this.i = 0; this.was = g.hero.p.clone(); this.L = list.map(([x, y, z, r]) => ({ p: x.isVector3 ? x.clone() : V3(x, y, z), r: (x.isVector3 ? y : r) || o.r || 11 })); this.n = this.L.length; this.L.forEach((q, i) => { const a = this.L[Math.max(0, i - 1)], b = this.L[Math.min(this.n - 1, i + 1)]; q.d = b.p.clone().sub(a.p).normalize(); if (i === 0 && this.n > 1) q.d.copy(this.L[1].p).sub(q.p).normalize(); q.prop = { kind: 'ring', size: q.r, team: 'gate', p: q.p, q: new THREE.Quaternion().setFromUnitVectors(Z1, q.d), glow: 1, flash: 0, turn: 0, off: true }; g.foes.props.push(q.prop); }); this.m = R.mark(this.L[0].p, '', { near: 0 }); this.job = R.job((dt) => this.step(dt)); this.show();
  }
  get done() { return this.i >= this.n; }
  show() { this.L.forEach((q, i) => { q.prop.off = i < this.i || i > this.i + 2; q.prop.team = i === this.i ? 'gate' : 'next'; q.prop.glow = i === this.i ? 1.1 : 0.6; }); this.m.p = this.L[this.i]?.p; this.m.off = this.done; }
  step(dt) {
    const g = this.g, h = g.hero, q = this.L[this.i]; if (!q) return false; for (const a of this.L) if (!a.prop.off) a.prop.q.multiply(Q.setFromAxisAngle(Z1, dt * 0.35)); V.copy(h.p).sub(this.was); const l = V.length() || 1; V.divideScalar(l); W.copy(q.p).sub(this.was); const t = clamp(W.dot(V), 0, l); const d = W.addScaledVector(V, -t).length(); this.was.copy(h.p); this.m.near = q.r * 3; if (d > q.r + 1.2) return true;
    this.i++; const c = [1.5, 1.2, 0.4], k = q.r / 11; g.say('ring', null, { i: this.i }); D.copy(q.d); g.fx.ring(q.p.x, q.p.y, q.p.z, D.x, D.y, D.z, q.r, q.r * 2.6, 0.5, c, 0.16, 1); if (k < 4) for (let i = 0; i < 22 * g.fx.k; i++) { const a = i * 0.9; V.set(Math.cos(a), Math.sin(a), 0).applyQuaternion(q.prop.q); g.fx.sparks(q.p.x + V.x * q.r, q.p.y + V.y * q.r, q.p.z + V.z * q.r, 1, 10, c); } g.eye.kickF = 3; this.show(); this.o.pass?.(this.i); if (this.done) { this.o.done?.(); return false; } return true;
  }
}
// ---- Places ------------------------------------------------------------------------------------------------------------
// The nearest whole building of a given height to a place
export function tower(g, x, z, lo, hi, not = []) { let b = null, m = 1e9; for (const q of g.city.list) { if (q.h < lo || q.h > hi || q.w < 18 || q.d < 18 || q.w > 60 || q.d > 60 || not.includes(q) || q.alive < q.whole * 0.98) continue; const d = Math.hypot(q.x + q.w / 2 - x, q.z + q.d / 2 - z); if (d < m) { m = d; b = q; } } return b; }
// The middle of its roof
export function roof(b) { const t = b.tiers.at(-1); return V3(b.x + (t[0] + t[2]) / 2 * b.cw, t[5] * b.ch, b.z + (t[1] + t[3]) / 2 * b.cd); }
// A patch of another world with its own compass: e metres east, n metres north, h above the ground
export class Site {
  constructor(body, dir) { this.b = body; this.up = V3().copy(dir).normalize(); this.e = V3().crossVectors(Math.abs(this.up.y) > 0.9 ? V3(1, 0, 0) : UP, this.up).normalize(); this.n = V3().crossVectors(this.up, this.e).normalize(); this.p = this.at(0, 0, 0); }
  at(e, n, h = 0) { const p = V3().copy(this.up).multiplyScalar(this.b.R).addScaledVector(this.e, e).addScaledVector(this.n, n).normalize(), q = p.clone().multiplyScalar(this.b.R).add(this.b.c); return q.addScaledVector(p, groundOf(this.b, q) + h); }
  upAt(p) { return V3().copy(p).sub(this.b.c).normalize(); }
  q(p, yaw = 0) { return new THREE.Quaternion().setFromUnitVectors(UP, this.upAt(p)).multiply(new THREE.Quaternion().setFromAxisAngle(UP, yaw)); }
}
export { bodies, clamp, lerp, smooth, rand, pick, far };
