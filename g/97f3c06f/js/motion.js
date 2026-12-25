// How a body gets from one pose to the next. Every joint is a spring with some weight on it: the hips lead, hands and feet arrive late and swing a little
// past, and whatever the body does as a whole pulls at the limbs. On the ground the feet stay where they were put until a real step carries them on
import * as THREE from 'three'; import { NB, HALF, ID, PAR, REST, RD, POSES } from './rig.js'; import { clamp, lerp, smooth, noise2, TAU } from './util.js';
const N = NB - HALF.length, D2 = Math.PI / 180, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), QN = () => new THREE.Quaternion();
const A = V3(), B = V3(), C = V3(), D = V3(), F = V3(), G = V3(), K = V3(), L = V3(), O = V3(), P0 = V3(), U1 = V3(), W = V3(), X = V3(), Y = V3(), Z = V3(), Q = QN(), Q1 = QN(), Q2 = QN(), QH = QN(), QL = QN(), QS = QN(), QF = QN(), QR = QN(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), E = new THREE.Euler(), FZ = V3(0, 0, 1), AX = V3(1, 0, 0);
// For hips, spine, chest, neck, head, three for each arm and four for each leg
const row = (body, arm, leg) => [...body, ...arm, ...arm, ...leg, ...leg];
const HARD = row([1.15, 1.10, 1.0, 0.95, 0.88], [1.0, 0.86, 0.74], [0.95, 0.84, 0.72, 0.72]); // how quick
const SOFT = row([0.90, 0.86, 0.80, 0.76, 0.72], [0.70, 0.62, 0.60], [0.74, 0.66, 0.60, 0.70]); // how little it swings past
const PULL = row([0, 0.10, 0.10, 0.25, 0.30], [2.3, 1.9, 0], [1.5, 1.4, 0, 0]); // how much a push of the whole body moves it
const LEAD = row([0, 0.05, 0.07, 0, 0], [-0.10, -0.05, 0], [-0.15, 0, 0, 0]); // into a turn, or left behind by it
const TIP = row([0, 2, 3, 4, 0], [1, 1, 0], [1, 1, 0, 0]).map((t, i) => (t === 0 ? -1 : i < 5 ? t : i + 1));
// One joint for a moment dt. q goes to `to` with speed kept in v at o; w: how fast it swings, z: how soon it stops, e: where the pull holds it instead
const ZERO3 = [0, 0, 0];
export function spring(q, to, v, o, w, z, dt, e = ZERO3) {
  if (dt <= 0) return; const bx = -to.x, by = -to.y, bz = -to.z, bw = to.w; let rx = q.x * bw + q.w * bx + q.y * bz - q.z * by, ry = q.y * bw + q.w * by + q.z * bx - q.x * bz, rz = q.z * bw + q.w * bz + q.x * by - q.y * bx, rw = q.w * bw - q.x * bx - q.y * by - q.z * bz;
  if (rw < 0) { rx = -rx; ry = -ry; rz = -rz; rw = -rw; } const s = Math.hypot(rx, ry, rz), k = s > 1e-7 ? 2 * Math.atan2(s, rw) / s : 2, wz = w * z, wd = w * Math.sqrt(Math.max(1e-4, 1 - z * z)), g = Math.exp(-wz * dt), c = Math.cos(wd * dt) * g, n = Math.sin(wd * dt) * g / wd;
  const a0 = rx * k - e[0], a1 = ry * k - e[1], a2 = rz * k - e[2], b0 = v[o] + wz * a0, b1 = v[o + 1] + wz * a1, b2 = v[o + 2] + wz * a2, x = a0 * c + b0 * n, y = a1 * c + b1 * n, t = a2 * c + b2 * n;
  v[o] = b0 * c - a0 * n * wd * wd - wz * x; v[o + 1] = b1 * c - a1 * n * wd * wd - wz * y; v[o + 2] = b2 * c - a2 * n * wd * wd - wz * t; turned(x + e[0], y + e[1], t + e[2], to, q);
}
// q = the turn (x, y, z) done after t
function turned(x, y, z, t, q) { const a = Math.hypot(x, y, z), h = a * 0.5, s = a > 1e-7 ? Math.sin(h) / a : 0.5, c = Math.cos(h), qx = x * s, qy = y * s, qz = z * s; q.set(c * t.x + qx * t.w + qy * t.z - qz * t.y, c * t.y + qy * t.w + qz * t.x - qx * t.z, c * t.z + qz * t.w + qx * t.y - qy * t.x, c * t.w - qx * t.x - qy * t.y - qz * t.z).normalize(); }
const nudge = (q, x, y, z) => { Q.copy(q); turned(x, y, z, Q, q); };
// A number on a spring. s: { x, v }
export const bounce = (s, to, w, z, dt) => { if (dt <= 0) return s.x; const wz = w * z, wd = w * Math.sqrt(Math.max(1e-4, 1 - z * z)), g = Math.exp(-wz * dt), c = Math.cos(wd * dt) * g, n = Math.sin(wd * dt) * g / wd, a = s.x - to, b = s.v + wz * a; const x = a * c + b * n; s.v = b * c - a * n * wd * wd - wz * x; s.x = x + to; return s.x; };
// ---- Legs that reach for a spot --------------------------------------------------------------
const LEGS = [['legL', 'shinL', 'footL', 'toeL', 1], ['legR', 'shinR', 'footR', 'toeR', -1]].map(([a, b, c, d, m]) => ({ leg: ID[a], shin: ID[b], foot: ID[c], toe: ID[d], m, off: REST[ID[a]].clone().sub(REST[0]), l1: REST[ID[b]].distanceTo(REST[ID[a]]), l2: REST[ID[c]].distanceTo(REST[ID[b]]), ankle: REST[ID[c]].clone(), ball: REST[ID[d]].clone(), ru: V3(RD.legL.x * m, RD.legL.y, RD.legL.z), rf: V3(RD.shinL.x * m, RD.shinL.y, RD.shinL.z) }));
for (const g of LEGS) { g.long = g.l1 + g.l2; g.b = [g.ankle.y - g.ball.y, g.ankle.z - g.ball.z]; g.h = [g.ankle.y, 0.070]; }
const face = (y, z, o) => { A.copy(z).addScaledVector(y, -z.dot(y)).normalize(); B.crossVectors(y, A); return o.makeBasis(B, y, A); };
const aim = (rest, d, pole, o) => { face(rest, FZ, M).transpose(); face(d, pole, M2); return o.setFromRotationMatrix(M2.multiply(M)); };
// How high the ankle is, and how far it moves forward, when the foot tips by a (nod forward, on the ball; or back, on the heel)
const tipUp = (g, a) => { const [y, z] = a > 0 ? g.b : g.h, c = Math.cos(a), s = Math.sin(a); return (a > 0 ? g.ball.y : 0) + y * c - z * s; }, tipOn = (g, a) => { const [y, z] = a > 0 ? g.b : g.h; return y * Math.sin(a) + z * Math.cos(a) - z; };
// Where a pose puts the feet: measured once for each pose
function stance(P) {
  if (P.feet) return P.feet; const w = [], h = []; for (let i = 0; i < N; i++) { const p = PAR[i], q = P.q[i].clone(), at = REST[i].clone(); if (p < 0) at.add(V3(0, P.y, P.z)); else { at.sub(REST[p]).applyQuaternion(w[p]).add(h[p]); q.premultiply(w[p]); } w.push(q); h.push(at); }
  return P.feet = LEGS.map((g) => { const a = h[g.foot], f = FZ.clone().applyQuaternion(w[g.foot]), tip = -Math.asin(clamp(f.y, -1, 1)), flat = Math.abs(tip) < 0.22 ? 0 : tip, yaw = Math.atan2(f.x, f.z), k = h[g.shin].clone().sub(h[g.leg].clone().lerp(a, 0.5)); if (k.length() < 0.05) k.set(0.16 * g.m, 0, 1); else k.z += 0.05; k.normalize(); const up = tipUp(g, flat); return { x: a.x, z: a.z - tipOn(g, flat), tip: flat, yaw, pole: k, down: a.y - up < 0.10 && a.y < 0.42 }; });
}
// ---- Walking and running ---------------------------------------------------------------------
const pick = (T, x) => { let i = 1; while (i < T.length - 1 && T[i][0] < x) i++; const a = T[i - 1], b = T[i]; return lerp(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0]))); };
const PACE = [[0, 0.62], [1.4, 0.95], [2.6, 1.22], [4, 1.40], [6, 1.62], [9.5, 2.0], [20, 2.65], [40, 3.3], [128, 4.3]]; // two steps, times a second, at so many metres a second
// The way a foot takes through the air: [share of the way, forward, height, tip in degrees]
const AIRW = [[0, 0, 0, 40], [0.22, 0.22, 0.075, 34], [0.50, 0.62, 0.050, 6], [0.80, 0.97, 0.040, -16], [1, 1, 0, -18]], AIRR = [[0, 0, 0, 52], [0.16, -0.05, 0.22, 74], [0.34, 0.10, 0.44, 80], [0.56, 0.58, 0.40, 38], [0.78, 1.08, 0.25, 6], [0.92, 1.12, 0.09, -8], [1, 1, 0, -4]], AIRS = [[0, 0, 0, 56], [0.16, -0.06, 0.30, 86], [0.34, 0.10, 0.60, 92], [0.56, 0.62, 0.60, 44], [0.78, 1.12, 0.40, 12], [0.92, 1.14, 0.14, 4], [1, 1, 0, 4]];
const curve = (T, t, c) => { let i = 1; while (i < T.length - 1 && T[i][0] < t) i++; const a = T[i - 1], b = T[i], p = T[Math.max(0, i - 2)], n = T[Math.min(T.length - 1, i + 1)], h = b[0] - a[0], u = (t - a[0]) / h, u2 = u * u, u3 = u2 * u, s = (x, y) => (y[0] - x[0] > 0 ? (y[c] - x[c]) / (y[0] - x[0]) : 0), ma = p === a ? s(a, b) * 0.4 : s(p, b), mb = n === b ? s(a, b) * 0.8 : s(a, n); return (2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * h * ma + (3 * u2 - 2 * u3) * b[c] + (u3 - u2) * h * mb; };
const ARM = Object.fromEntries(Object.entries({ // both ends of the swing: upper arm and forearm, for the left arm
  walkF: [[0.17, -0.95, 0.28], [-0.04, -0.84, 0.54]], walkB: [[0.24, -0.93, -0.28], [0.16, -0.98, 0.02]], runF: [[0.20, -0.88, 0.42], [-0.34, 0.40, 0.85]], runB: [[0.36, -0.62, -0.70], [0.06, -0.70, 0.71]], dashF: [[0.16, -0.60, 0.78], [-0.30, 0.76, 0.58]], dashB: [[0.36, -0.30, -0.88], [0.06, -0.90, 0.42]],
}).map(([k, [u, f]]) => [k, [1, -1].map((m) => { const n = (d) => V3(d[0] * m, d[1], d[2]).normalize(), a = n(u), b = n(f), r = (n) => V3(RD[n].x * m, RD[n].y, RD[n].z), p = b.clone().addScaledVector(a, -b.dot(a)); if (p.lengthSq() < 0.01) p.set(0, 0, 1); const qa = aim(r('armL'), a, p, QN()), pb = a.clone().multiplyScalar(a.dot(b)).sub(b); const qf = aim(r('foreL'), b, pb.lengthSq() < 0.02 ? p : pb, QN()); return [qa, qa.clone().invert().multiply(qf)]; })]));
export class Motion {
  constructor(f) {
    this.f = f; this.rig = f.rig; this.v = new Float64Array(N * 3); this.rv = new Float64Array(3); this.T = Array.from({ length: N }, QN); this.R = new Float64Array(N); this.acc = V3(); this.was = V3(); this.g = V3(); this.om = V3(); this.qWas = QN(); this.t = Math.random() * 50; this.b = Math.random() * 6; this.hy = { x: 0, v: 0 }; this.hz = { x: 0, v: 0 }; this.hx = { x: 0, v: 0 }; this.sink = { x: 0, v: 0 }; this.exert = 0; this.ph = 0; this.walk = 0; this.plant = 0; this.sag = 0; this.cut = null; this.e = [0, 0, 0]; this.pole = V3(); this.first = true;
    this.feet = LEGS.map(() => ({ p: V3(), d: V3(0, 0, 1), h: 0.118, tip: 0, t: -1, dur: 0.2, a: V3(), ad: V3(), ah: 0, at: 0, w: 0, pole: V3(0, 0, 1), dh: 0 }));
  }
  reset() { this.first = true; }
  // Shoved. dir: which way, k: how hard. Head and arms are thrown the way the blow goes, and come back by themselves
  jolt(dir, k = 1) { for (const [i, c] of JOLT) { this.along(i, A).cross(dir); this.local(PAR[i], A); this.v[i * 3] += A.x * c * k; this.v[i * 3 + 1] += A.y * c * k; this.v[i * 3 + 2] += A.z * c * k; } }
  // Which way a bone points in the world
  along(i, o) { const w = this.rig.w, a = w[i].elements, c = TIP[i]; if (c < 0) o.set(a[4], a[5], a[6]); else { const b = w[c].elements; o.set(b[12] - a[12], b[13] - a[13], b[14] - a[14]); } return o.normalize(); }
  // From the world into the frame a bone hangs in
  local(p, o) { const e = this.rig.w[p].elements, s = 1 / Math.hypot(e[0], e[1], e[2]); return o.set((o.x * e[0] + o.y * e[1] + o.z * e[2]) * s, (o.x * e[4] + o.y * e[5] + o.z * e[6]) * s, (o.x * e[8] + o.y * e[9] + o.z * e[10]) * s); }
  // The ground takes the weight: how fast they came down
  land(v) { this.sink.v -= Math.min(6.5, v * 0.30 + 0.5); for (const s of this.feet) s.t = 9; }
  // The whole body turns
  turn(to, dt, w, z) { spring(this.f.qs, to, this.rv, 0, w, z, dt); }
  // P: the pose, rate: how quickly. A, k, part: a move on top of it. o: { flat, sp, walk, still }
  go(dt, P, rate, Mv, k, part, o) {
    const f = this.f, rig = this.rig, T = this.T, R = this.R, sp = f.speed, air = f.mode !== 'ground', S = P || POSES.stand; this.t += dt; const t = this.t;
    if (this.first) { this.was.copy(f.v); this.acc.set(0, 0, 0); this.qWas.copy(f.q); this.om.set(0, 0, 0); this.v.fill(0); this.walk = air ? 0 : o.walk ? 1 : 0; this.hx.x = this.hx.v = this.hy.v = this.hz.v = this.sink.x = this.sink.v = 0; this.sag = 0; }
    for (let i = 0; i < N; i++) { T[i].copy(S.q[i]); R[i] = rate; } let y = S.y, z = S.z, ry = rate;
    // What the body as a whole is doing: how hard it is pushed, and how it turns
    if (dt > 0) { A.copy(f.v).sub(this.was).divideScalar(Math.max(dt, 0.004)); this.was.copy(f.v); if (!(A.lengthSq() < 1e30)) A.set(0, 0, 0); this.acc.lerp(A, 1 - Math.exp(-dt * 16)); const l = this.acc.length(); this.g.copy(this.acc).multiplyScalar(-1 / (1 + l / 42)); Q.copy(this.qWas).invert().multiply(f.q); if (Q.w < 0) Q.set(-Q.x, -Q.y, -Q.z, -Q.w); const s = 2 / Math.max(dt, 0.004); A.set(Q.x * s, Q.y * s, Q.z * s); const m = A.length(); if (m > 5) A.multiplyScalar(5 / m); this.om.lerp(A, 1 - Math.exp(-dt * 9)); this.qWas.copy(f.q); }
    this.walk = lerp(this.walk, o.walk ? 1 : 0, 1 - Math.exp(-dt * (o.walk ? 14 : 18))); if (this.walk < 0.004) this.walk = 0; if (this.walk > 0) y = lerp(y, this.stride(dt, sp, o), this.walk);
    if (Mv) { for (let i = 0; i < N; i++) { const w = part ? part[i] ?? 0 : 1; if (w <= 0) continue; R[i] = lerp(rate, k, w); Q2.copy(Mv.q[i]); if (part && i === 1 && !(part[0] > 0)) Q2.premultiply(Mv.q[0]).premultiply(Q1.copy(T[0]).invert()); if (w < 1) T[i].slerp(Q2, w); else T[i].copy(Q2); } if (!part) { y = Mv.y; z = Mv.z; ry = k; } }
    if (air) this.drift(o, t); else if (!o.walk) this.rest(o, t, Mv && !part); this.breathe(dt, sp, o);
    if (this.first) for (let i = 0; i < N; i++) rig.q[i].copy(T[i]); else this.swing(dt); this.hips(dt, y, z, ry); this.stand(dt, S, Mv && !part ? Mv : null, o, ry); this.first = false;
  }
  // Where a spot of the resting body is now, worked out along its own bones only
  tip(i, x, y, z, o) { const r = this.rig, f = this.f, s = f.body.tall; o.set(x, y, z).sub(REST[i]); for (let b = i; b >= 0; b = PAR[b]) { o.applyQuaternion(Q.copy(r.q[b]).multiply(r.add[b])); A.copy(REST[b]); if (PAR[b] >= 0) A.sub(REST[PAR[b]]); if (b === 5 || b === 8) A.x *= r.wide; if (b === 11 || b === 15) A.x *= r.hip || 1; o.add(A); } o.x += r.x; o.y += r.y - 1; o.z += r.z; return o.multiplyScalar(s).applyQuaternion(f.q).add(f.p).addScaledVector(f.up, f.rise); }
  // Every joint for one moment. A fist or a foot on its way to strike is followed more closely, and leaves a stroke in the air
  swing(dt) { const c = this.cut; if (!c || dt <= 0) return this.step(dt); const f = this.f, fx = f.g.fx, [i, x, y, z] = TIPS[c], n = 5, key = f.key + 'c', col = f.trailCol ?? [0.86, 0.93, 1.0]; for (let k = 1; k <= n; k++) { this.step(dt / n); this.tip(i, x, y, z, W).addScaledVector(f.v, dt * (k / n - 1)); fx.trail(key, W.x, W.y, W.z, 0.060 * f.body.tall, col, 0.6, 0.13); const t = fx.trails?.get?.(key); if (t) t.gap = 0.0006; } }
  step(dt) {
    const rig = this.rig, e = this.e, om = this.om, g = this.g, fl = this.flut || 0, t = this.t; for (let i = 0; i < N; i++) {
      const o = this.R[i] * 1.9 * HARD[i], L1 = LEAD[i], T = this.T[i]; e[0] = om.x * L1; e[1] = om.y * L1; e[2] = om.z * L1; if (PULL[i]) { this.along(i, A).cross(g); this.local(PAR[i], A); const s = PULL[i] / (o * o); let x = A.x * s, y = A.y * s, z = A.z * s; const m = Math.hypot(x, y, z); if (m > 0.5) { const q = (0.5 + (m - 0.5) * 0.4) / m; x *= q; y *= q; z *= q; } e[0] += x; e[1] += y; e[2] += z; }
      if (fl > 0 && i > 4) { e[0] += noise2(t * 9 + i * 7.3, 1.7) * 0.035 * fl; e[2] += noise2(t * 8 + i * 5.1, 9.4) * 0.030 * fl; } spring(rig.q[i], T, this.v, i * 3, o, SOFT[i], dt, e);
    }
  }
  // The height of the hips, and the give of the knees when the ground hits
  hips(dt, y, z, rate) { const rig = this.rig; if (this.first) { this.hy.x = y; this.hz.x = z; } const w = rate * 1.9; bounce(this.hy, y, w, 0.85, dt); bounce(this.hz, z, w, 0.8, dt); bounce(this.hx, this.sway || 0, 9, 0.9, dt); bounce(this.sink, 0, 15, 0.52, dt); this.sink.x = Math.max(this.sink.x, -0.44); rig.y = this.hy.x + this.sink.x; rig.z = this.hz.x; rig.x = this.hx.x; }
  // ---- What never stops ------------------------------------------------------------------------
  breathe(dt, sp, o) { const T = this.T, f = this.f; this.exert = clamp(this.exert + dt * (f.boost && sp > 60 ? 0.10 : f.act ? 0.12 : -0.09)); const k = lerp(1.5, 4.4, this.exert); this.b += dt * k; const b = Math.sin(this.b), d = lerp(0.014, 0.034, this.exert) * (o.calm ?? 1); nudge(T[1], -b * d * 0.5, 0, 0); nudge(T[2], -b * d, 0, 0); nudge(T[3], b * d * 0.7, 0, 0); nudge(T[5], 0, 0, b * d * 1.1); nudge(T[8], 0, 0, -b * d * 1.1); }
  // Standing: the weight goes from one leg to the other
  rest(o, t, act) { const T = this.T, k = act ? 0.25 : 1; if (o.tense) { const h = Math.sin(t * 7.2); this.hy.v += h * 0.05 * k; nudge(T[2], h * 0.012 * k, 0, 0); nudge(T[5], h * 0.03 * k, 0, 0); nudge(T[8], Math.sin(t * 7.2 - 0.9) * 0.03 * k, 0, 0); this.sway = Math.sin(t * 1.9) * 0.018 * k; return; } const s = (Math.sin(t * 0.43) + 0.5 * Math.sin(t * 0.97 + 1)) / 1.5 * k; this.sway = s * 0.026; nudge(T[0], 0, s * 0.04, -s * 0.035); nudge(T[1], 0, 0, s * 0.030); nudge(T[2], 0, -s * 0.05, s * 0.022); nudge(T[4], noise2(t * 0.35, 3.1) * 0.05 * k, noise2(t * 0.28, 8.2) * 0.16 * k, s * 0.02); nudge(T[5], Math.sin(t * 0.7) * 0.022 * k, 0, 0); nudge(T[8], Math.sin(t * 0.7 + 1.3) * 0.022 * k, 0, 0); }
  // In the air: nothing holds them, so everything drifts, one after the other
  drift(o, t) { const T = this.T, k = (o.slow ?? 1), a = t * 1.45, s = (p, m) => Math.sin(a - p) * m * k; this.sway = 0; this.hy.v += 0; nudge(T[0], s(0, 0.030), 0, Math.sin(t * 0.8) * 0.025 * k); nudge(T[1], s(0.5, -0.020), 0, 0); nudge(T[2], s(0.8, -0.022), 0, Math.sin(t * 0.8 - 0.6) * -0.020 * k); nudge(T[4], s(1.2, 0.020), noise2(t * 0.3, 4.4) * 0.10 * k, 0); nudge(T[5], s(0.9, 0.050), 0, s(1.1, 0.045)); nudge(T[8], s(1.2, 0.050), 0, s(1.3, -0.045)); nudge(T[6], s(1.5, 0.045), 0, 0); nudge(T[9], s(1.8, 0.045), 0, 0); nudge(T[11], s(0.8, 0.060), 0, 0); nudge(T[15], s(1.5, 0.060), 0, 0); nudge(T[12], s(1.5, 0.055), 0, 0); nudge(T[16], s(2.2, 0.055), 0, 0); }
  // ---- Steps -----------------------------------------------------------------------------------
  // Turns the phase on, moves the upper body along with it, and says how high the hips are
  stride(dt, sp, o) {
    const T = this.T, R = this.R, s = this.f.body.tall, v = sp / s, run = this.run = smooth(2.1, 3.6, v), fast = this.fast = smooth(9, 30, v), f = pick(PACE, v); this.ph = (this.ph + dt * f) % 1; const p = this.ph * TAU, c = Math.cos(p), k = this.walk, reach = lerp(lerp(0.62, 0.80, run), 0.94, fast); const du = this.duty = clamp(Math.min(lerp(0.61, 0.36, run), reach * f / Math.max(v, 0.1)), lerp(0.2, 0.15, fast), 0.62); this.span = Math.min(v * du / f, reach); this.beat = f;
    const set = (i, x, y, z, w = k) => { Q1.setFromEuler(E.set(x, y, z, 'YXZ')); T[i].slerp(Q1, w); R[i] = Math.max(R[i], 15); }, m = p - du * Math.PI, side = Math.cos(m); // side: 1 with the weight on the left leg
    set(0, lerp(0.02, 0.10, run) + fast * 0.10, -c * lerp(0.13, 0.16, run), side * lerp(0.055, 0.06, run)); set(1, lerp(0, 0.06, run) + fast * 0.05, c * 0.07, -side * 0.035); set(2, lerp(-0.02, 0.07, run) + fast * 0.05, c * lerp(0.20, 0.28, run), -side * 0.04); set(3, -lerp(0, 0.09, run) - fast * 0.10, -c * 0.06, 0); set(4, -lerp(0, 0.12, run) - fast * 0.20, -c * 0.07, side * 0.02);
    for (const [i, j, a, sg] of [[5, 6, 0, 1], [8, 9, 1, -1]]) { const h = 0.5 - 0.5 * sg * Math.cos(p - 0.30), e = h * h * (3 - 2 * h) * 0.35 + h * 0.65; for (const [b, q] of [[i, 0], [j, 1]]) { Q1.copy(ARM.walkB[a][q]).slerp(ARM.walkF[a][q], e); Q2.copy(ARM.runB[a][q]).slerp(ARM.runF[a][q], e); Q1.slerp(Q2, run); if (fast > 0) { Q2.copy(ARM.dashB[a][q]).slerp(ARM.dashF[a][q], e); Q1.slerp(Q2, fast); } T[b].slerp(Q1, k); R[b] = Math.max(R[b], q ? 18 : 22); } } this.sway = side * lerp(0.026, 0.010, run) * k;
    return lerp(-0.002 + 0.012 * Math.cos(2 * m), -0.062 - 0.030 * Math.cos(2 * m) - fast * 0.045, run);
  }
  // Where that puts a foot: forward, height of the ankle over the ground, tip
  path(i, out) {
    const g = LEGS[i], ph = (this.ph + (i ? 0.5 : 0)) % 1, d = this.duty, r = this.run, q = this.fast, front = this.span * lerp(0.52, 0.42, r); if (ph < d) { const u = ph / d; const w = u < 0.16 ? lerp(-18, 0, u / 0.16) : u < 0.55 ? 0 : 40 * ((u - 0.55) / 0.45) ** 1.6, n = u < 0.3 ? lerp(-4, 0, u / 0.3) : 52 * ((u - 0.3) / 0.7) ** 1.5; out.tip = lerp(w, n, r) * D2; out.x = front - this.span * u + tipOn(g, out.tip); out.h = tipUp(g, out.tip); out.air = 0; return out; }
    const t = (ph - d) / (1 - d), c = (n) => lerp(lerp(curve(AIRW, t, n), curve(AIRR, t, n), r), curve(AIRS, t, n), q); out.tip = c(3) * D2; const x0 = front - this.span, a = tipOn(g, lerp(40, 52, r) * D2) * (1 - smooth(0, 0.4, t)); out.x = x0 + this.span * c(1) + a; out.h = c(2) + tipUp(g, out.tip * (1 - smooth(0.05, 0.35, t) * (1 - smooth(0.7, 0.95, t)))); out.air = Math.sin(t * Math.PI); return out;
  }
  // ---- Feet on the ground ------------------------------------------------------------------------
  stand(dt, S, Mv, o, rate) {
    const f = this.f, up = f.up, rig = this.rig, s = f.body.tall, on = f.mode === 'ground' && !o.loose; this.plant = this.first ? (on ? 1 : 0) : lerp(this.plant, on ? 1 : 0, 1 - Math.exp(-dt * (on ? 26 : 16))); f.rise = (s - 1) * this.plant; if (this.plant < 0.01) { for (const q of this.feet) { q.w = 0; q.t = -1; } this.sag = lerp(this.sag, 0, 1 - Math.exp(-dt * 12)); this.live = false; return; }
    const flat = o.flat, H = stance(Mv || S), gone = !this.live; X.crossVectors(up, flat).normalize(); QR.copy(f.q).invert(); C.copy(f.v).addScaledVector(up, -f.v.dot(up)); const vs = C.length(); let way = null; if (o.walk && vs > 0.4) { way = Z.copy(C).divideScalar(vs); }
    for (let i = 0; i < 2; i++) { // where each foot should be now, as an offset from the body's middle in the world
      const q = this.feet[i], g = LEGS[i], h = H[i], other = this.feet[1 - i]; if (gone) { const e = rig.w[g.foot].elements; q.fresh = true; if (this.first) { W.copy(X).multiplyScalar(h.x * s).addScaledVector(flat, h.z * s); q.p.copy(f.p).add(W).addScaledVector(up, -f.p.dot(up)); this.dirOf(q.d, h.yaw, flat); q.h = tipUp(g, h.tip); q.tip = h.tip; q.t = -1; q.w = h.down ? 1 : 0; } else { W.set(e[12], e[13], e[14]).sub(f.at0); q.p.copy(f.p).add(W); q.h = clamp(1 + (W.dot(up)) / s, 0.1, 0.6); q.d.copy(flat); q.t = 9; } }
      if (way) { const w = this.path(i, PATH), wide = lerp(0.105, 0.050, this.run) * g.m; W.copy(X).multiplyScalar(wide * s).addScaledVector(way, (w.x + 0.02) * s); L.copy(f.p).add(W); q.gait = Math.min(1, (q.gait || 0) + dt * 8); const k = smooth(0, 1, q.gait); q.p.lerp(L, k); q.h = lerp(q.h, w.h, k); q.tip = lerp(q.tip, w.tip, k); q.d.lerp(flat, k).normalize(); q.t = -1; q.w = lerp(q.w, 1, 1 - Math.exp(-dt * 30)); q.pole.copy(flat).addScaledVector(X, 0.10 * g.m); q.off = w.air; this.foot(i, q, dt); continue; }
      const was = q.gait; q.gait = 0; W.copy(X).multiplyScalar(h.x * s).addScaledVector(flat, h.z * s); L.copy(f.p).add(W); this.dirOf(D, h.yaw, flat); if (was) q.t = 9; if (vs > 1.5) q.p.addScaledVector(C, dt); G.copy(L).sub(q.p); G.addScaledVector(up, -G.dot(up)); const err = G.length(), ang = Math.acos(clamp(q.d.dot(D), -1, 1)), calm = rate < 14;
      if (q.t < 0 && h.down && (err > (calm ? 0.075 : 0.05) || ang > (calm ? 0.55 : 0.35) || Math.abs(q.tip - h.tip) > 0.12) && (other.t < 0 || other.t > 0.55 || err > 0.5 || !calm)) { q.t = 0; q.a.copy(q.p); q.ad.copy(q.d); q.ah = q.h; q.at = q.tip; q.dur = calm ? clamp(0.30 - err * 0.12, 0.16, 0.30) : clamp(4.2 / rate, 0.06, 0.16); q.lift = calm ? 0.03 + Math.min(0.08, err * 0.22) : 0.03 + Math.min(0.10, err * 0.12); } else if (q.t > 5) { q.t = 0; q.a.copy(q.p); q.ad.copy(q.d); q.ah = q.h; q.at = q.tip; q.dur = 0.11; q.lift = 0; }
      if (q.t >= 0) { q.t += dt / q.dur; const k = Math.min(1, q.t), e = k * k * (3 - 2 * k); q.p.lerpVectors(q.a, L, e); q.d.lerpVectors(q.ad, D, e).normalize(); const rise = Math.sin(k * Math.PI), end = tipUp(g, h.tip); q.tip = lerp(q.at, h.tip, e) + rise * q.lift * 4.5 * (1 - k); q.h = lerp(q.ah, end, e) + rise * q.lift + Math.max(0, tipUp(g, q.tip) - lerp(tipUp(g, q.at), end, e)); if (q.t >= 1) { q.t = -1; q.h = end; q.tip = h.tip; } } this.dirIn(h.pole, flat, X, q.pole); q.w = lerp(q.w, h.down ? 1 : 0, 1 - Math.exp(-dt * (h.down ? 34 : 60))); if (!h.down) { const e = rig.w[g.foot].elements; q.p.set(e[12], e[13], e[14]).sub(f.at0).add(f.p); q.h = 0.2; q.t = 9; } q.off = q.t >= 0 ? 0.5 : 0; this.foot(i, q, dt);
    }
    this.live = true; this.bend(dt, s);
  }
  dirOf(o, yaw, flat) { return o.copy(flat).multiplyScalar(Math.cos(yaw)).addScaledVector(X, Math.sin(yaw)); }
  dirIn(v, flat, side, o) { return o.copy(side).multiplyScalar(v.x).addScaledVector(this.f.up, v.y).addScaledVector(flat, v.z); }
  // The ground under one foot: craters and kerbs lift it or let it down
  foot(i, q, dt) { const f = this.f; let dh = 0; if (f.feel) { K.copy(q.p); K.addScaledVector(f.up, f.p.dot(f.up) - K.dot(f.up) + 0.5); dh = clamp(1.5 - f.under(K), -0.32, 0.45); } q.dh = lerp(q.dh, dh, 1 - Math.exp(-dt * 22)); }
  // Puts the hips where both legs can reach, and the legs where the feet are
  bend(dt, s) {
    const f = this.f, rig = this.rig, up = f.up, add = rig.add, pl = this.plant; QH.copy(rig.q[0]).multiply(add[0]); let low = 0; for (let i = 0; i < 2; i++) { const q = this.feet[i], g = LEGS[i]; this.spot(q, s, K); q.at2 ??= V3(); q.at2.copy(K); if (q.w < 0.5) continue; this.joint(g, F); const r = Math.hypot(K.x - F.x, K.z - F.z), can = Math.sqrt(Math.max(0.04, (g.long * 0.9985) ** 2 - r * r)); low = Math.max(low, (F.y - K.y) - can); }
    const drop = Math.min(0.45, low); this.sag = drop > this.sag ? lerp(this.sag, drop, 1 - Math.exp(-dt * 60)) : lerp(this.sag, drop, 1 - Math.exp(-dt * 14)); rig.y -= this.sag * pl;
    for (let i = 0; i < 2; i++) { const q = this.feet[i], g = LEGS[i], w = q.w * pl; if (w < 0.01) continue; this.reach(g, q, q.at2, s, w); }
  }
  joint(g, o) { const r = this.rig; return o.copy(g.off).setX(g.off.x * (r.hip || 1)).applyQuaternion(QH).add(REST[0]).add(P0.set(r.x, r.y, r.z)); }
  // A foot's place in the frame the bones are written in
  spot(q, s, o) { const f = this.f, up = f.up; o.copy(q.p).sub(f.p); o.addScaledVector(up, -o.dot(up)).addScaledVector(up, (q.h - 1) * s + (s - 1) * 1.0 - f.rise + q.dh); return o.applyQuaternion(QR).divideScalar(s).setY(o.y + 1); }
  reach(g, q, K1, s, w) {
    const rig = this.rig, up = this.f.up; this.joint(g, F); O.copy(K1).sub(F); let d = O.length(); const l1 = g.l1, l2 = g.l2; O.divideScalar(d || 1); d = clamp(d, Math.abs(l1 - l2) + 0.05, g.long * 0.9996); this.pole.copy(q.pole).applyQuaternion(QR); C.copy(this.pole).addScaledVector(O, -this.pole.dot(O)); if (C.lengthSq() < 1e-4) C.set(0, 0, 1).addScaledVector(O, -O.z); C.normalize(); const ca = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), sa = Math.sqrt(1 - ca * ca);
    U1.copy(O).multiplyScalar(ca * l1).addScaledVector(C, sa * l1); G.copy(O).multiplyScalar(d).sub(U1).normalize(); U1.normalize(); aim(g.ru, U1, C, QL); aim(g.rf, G, C, QS); Q2.copy(QH).invert().multiply(QL); rig.q[g.leg].slerp(Q2, w); Q2.copy(QL).invert().multiply(QS); rig.q[g.shin].slerp(Q2, w);
    Y.copy(up); Z.copy(q.d).addScaledVector(up, -q.d.dot(up)).normalize(); X.crossVectors(Y, Z); QF.setFromRotationMatrix(M.makeBasis(X, Y, Z)).multiply(Q1.setFromAxisAngle(AX, q.tip)).premultiply(QR); Q2.copy(QS).invert().multiply(QF); rig.q[g.foot].slerp(Q2, w); Q2.setFromAxisAngle(AX, -clamp(q.tip * (q.off > 0 ? 1 - q.off : 1), 0, 0.85)); rig.q[g.toe].slerp(Q2, w); const v = this.v, c = 1 - w; for (const b of [g.leg, g.shin, g.foot, g.toe]) { v[b * 3] *= c; v[b * 3 + 1] *= c; v[b * 3 + 2] *= c; }
  }
}
const TIPS = { handL: [ID.handL, 0.634, 1.017, -0.015], handR: [ID.handR, -0.634, 1.017, -0.015], footL: [ID.footL, 0.19, 0.05, 0.02], footR: [ID.footR, -0.19, 0.05, 0.02] }, PATH = { x: 0, h: 0, tip: 0, air: 0 }, JOLT = [[1, 3], [2, 4], [3, 9], [4, 12], [5, 9], [8, 9], [6, 6], [9, 6], [11, 2.5], [15, 2.5]];
