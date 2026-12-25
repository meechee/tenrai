// The hero as he was drawn: shapes measured off the front, side and back view (clayman.js), fitted here to the player's measurements
import * as THREE from 'three'; import { INDEX, BLOB } from './clayman.js'; import { ID, REST } from './rig.js'; import { clamp, lerp, smooth as ss } from './util.js';
const COL = ['hips', 'spine', 'chest', 'neck', 'armH?', 'arm?', 'foreH?', 'fore?', 'legH?', 'leg?', 'shinH?', 'shin?', 'foot?', 'toe?', 'hand?', 'legH!', 'leg!'], BONE = { L: COL.map((n) => ID[n.replace('?', 'L').replace('!', 'R')]), R: COL.map((n) => ID[n.replace('?', 'R').replace('!', 'L')]) }; // !: the leg of the other side
let RAW = null;
function raw() {
  if (RAW) return RAW; const B = Uint8Array.from(atob(BLOB), (c) => c.charCodeAt(0)).buffer; RAW = {};
  for (const k in INDEX) { const e = INDEX[k]; if (!e.n) continue; const n = e.n, at = (o) => { const q = new Int16Array(B, o, n * 3), r = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) r[i] = e.c[i % 3] + q[i] / 32767 * e.s; return r; }, by = (T, o, m, s) => { const q = new T(B, o, n * m), r = new Float32Array(n * m); for (let i = 0; i < n * m; i++) r[i] = q[i] * s; return r; };
    const g = RAW[k] = { n, v: at(e.p), d: by(Int8Array, e.d, 3, 1 / 127), uv: e.u === undefined ? null : by(Uint16Array, e.u, 2, 1 / 65535), i: e.i === undefined ? null : new Uint16Array(B, e.i, e.t * 3) }; if (e.a !== undefined) g.a = by(Uint8Array, e.a, 2, 1 / 255); if (e.h !== undefined) g.h = by(Int8Array, e.h, 1, 0.02 / 127); if (e.b !== undefined) { g.b = new Uint8Array(B, e.b, n * 4); g.w = by(Uint8Array, e.w, 4, 1 / 255); } if (e.q !== undefined) g.q = at(e.q); if (e.z !== undefined) { g.z = by(Int8Array, e.z, 3, 1 / 127); g.y = by(Int8Array, e.y, 3, 1 / 127); } if (e.k !== undefined) { const k2 = new Uint8Array(B, e.k, n * 2); g.kind = Float32Array.from({ length: n }, (_, i) => k2[i * 2] - 1); g.t = Float32Array.from({ length: n }, (_, i) => k2[i * 2 + 1] / 255 * 1.02); } if (e.m !== undefined) g.m = by(Uint8Array, e.m, 2, 1 / 255); }
  return RAW;
}
const S = REST[ID.armL].toArray(), E = REST[ID.foreL].toArray(), H = REST[ID.handL].toArray(), HJ = REST[ID.legL].toArray(), KN = REST[ID.shinL].toArray(), AN = REST[ID.footL].toArray();
const axis = (p, a, b) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], t = ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / (d[0] * d[0] + d[1] * d[1] + d[2] * d[2]); return [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t]; };
// Both halves in one. f: what each vertex gets in the way of place, bones and markings; side 1 or -1
function geo(g, sides, put, part) {
  const m = sides.length, n = g.n * m, P = new Float32Array(n * 3), N = new Float32Array(n * 3), I = new Uint8Array(n * 4), W = new Float32Array(n * 4), A = new Float32Array(n * 4), V = new Float32Array(n * 2), Q = new Float32Array(n * 3), D = new Float32Array(n * 3), G = new Float32Array(n * 3), Z = g.z || g.d, Y = g.y || g.d, X = n > 65535 ? new Uint32Array(g.i.length * m) : new Uint16Array(g.i.length * m), o = { p: [0, 0, 0], b: null, w: null, kind: 0, t: 0, q: null };
  sides.forEach((s, h) => { const base = h * g.n; for (let k = 0; k < g.n; k++) { const j = base + k; o.q = null; put(k, s, o); P[j * 3] = Math.abs(o.p[0]) < 5e-5 ? 0 : o.p[0] * s; P[j * 3 + 1] = o.p[1]; P[j * 3 + 2] = o.p[2]; N[j * 3] = g.d[k * 3] * s; N[j * 3 + 1] = g.d[k * 3 + 1]; N[j * 3 + 2] = g.d[k * 3 + 2]; D[j * 3] = Z[k * 3] * s; D[j * 3 + 1] = Z[k * 3 + 1]; D[j * 3 + 2] = Z[k * 3 + 2]; G[j * 3] = Y[k * 3] * s; G[j * 3 + 1] = Y[k * 3 + 1]; G[j * 3 + 2] = Y[k * 3 + 2]; for (let c = 0; c < 4; c++) { I[j * 4 + c] = o.b[c] ?? 0; W[j * 4 + c] = o.w[c] ?? 0; } A[j * 4] = o.kind; A[j * 4 + 1] = o.t; A[j * 4 + 2] = -1; A[j * 4 + 3] = part; V[j * 2] = g.uv[k * 2]; V[j * 2 + 1] = g.uv[k * 2 + 1]; const q = o.q || o.p; Q[j * 3] = q[0] * s; Q[j * 3 + 1] = q[1]; Q[j * 3 + 2] = q[2]; }
    for (let k = 0; k < g.i.length; k += 3) { const at = h * g.i.length + k; X[at] = base + g.i[k]; X[at + 1] = base + g.i[k + (s > 0 ? 1 : 2)]; X[at + 2] = base + g.i[k + (s > 0 ? 2 : 1)]; } });
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.BufferAttribute(P, 3)); r.setAttribute('normal', new THREE.BufferAttribute(N, 3)); r.setAttribute('aI', new THREE.BufferAttribute(I, 4)); r.setAttribute('aW', new THREE.BufferAttribute(W, 4)); r.setAttribute('aP', new THREE.BufferAttribute(A, 4)); r.setAttribute('uv', new THREE.BufferAttribute(V, 2)); r.setAttribute('aQ', new THREE.BufferAttribute(Q, 3)); r.setAttribute('aD', new THREE.BufferAttribute(D, 3)); r.setAttribute('aE', new THREE.BufferAttribute(G, 3)); r.setIndex(new THREE.BufferAttribute(X, 1)); return r;
}
// F: measurements of this body as shares of the drawn one
// The slender figure has the same vertices in other places. k: how far toward it
const slimmed = (name, k) => { const g = raw()[name], z = RAW[name === 'body' ? 'slim' : 'slimStrap']; if (!k) return g; const q = { ...g, v: g.v.map((a, i) => lerp(a, z.v[i], k)), d: g.d.map((a, i) => lerp(a, z.d[i], k)) }; if (name === 'body') for (let i = 0; i < q.d.length; i += 3) { const l = Math.hypot(q.d[i], q.d[i + 1], q.d[i + 2]) || 1; q.d[i] /= l; q.d[i + 1] /= l; q.d[i + 2] /= l; } return q; };
// How much the slender trunk is drawn in at each height, so that what is painted on it keeps straight edges
const drawnIn = (y) => { const K = INDEX.slim.k; let i = 0; while (i < K.length - 2 && y > K[i + 1][0]) i++; const a = K[i], b = K[i + 1]; return lerp(a[1], b[1], clamp((y - a[0]) / (b[0] - a[0]))); };
export function bodyOf(F) {
  const g = slimmed('body', F.slim), p = [0, 0, 0]; return geo(g, [1, -1], (k, s, o) => {
    const x = g.v[k * 3], y = g.v[k * 3 + 1], z = g.v[k * 3 + 2], fa = g.m[k * 2], fl = g.m[k * 2 + 1], kx = lerp(lerp(lerp(F.hi, F.wa, ss(0.98, 1.10, y)), F.sh, ss(1.16, 1.32, y)), F.nk, ss(1.49, 1.53, y)), kz = 1 + (kx - 1) * 0.6, tr = 1 - fa - fl; p[0] = x; p[1] = y; p[2] = z;
    let X = x * kx * tr, Y = y * tr, Z = (z + 0.01) * kz * tr - 0.01 * tr; if (fa > 0) { const a = g.t[k] > 0.5 ? axis(p, E, H) : axis(p, S, E), w = F.am; X += (a[0] + (x - a[0]) * w) * fa; Y += (a[1] + (y - a[1]) * w) * fa; Z += (a[2] + (z - a[2]) * w) * fa; } if (fl > 0) { const a = y > KN[1] ? axis(p, HJ, KN) : axis(p, KN, AN), w = lerp(1, F.th, ss(0.10, 0.20, y)); X += lerp(x, a[0] + (x - a[0]) * w, ss(0, 0.04, x)) * fl; Y += y * fl; Z += (a[2] + (z - a[2]) * w) * fl; }
    o.p[0] = X; o.p[1] = Y; o.p[2] = Z; const B = s > 0 ? BONE.L : BONE.R; o.b = [B[g.b[k * 4]], B[g.b[k * 4 + 1]], B[g.b[k * 4 + 2]], B[g.b[k * 4 + 3]]]; o.w = [g.w[k * 4], g.w[k * 4 + 1], g.w[k * 4 + 2], g.w[k * 4 + 3]]; o.kind = g.kind[k]; o.t = g.t[k]; o.q = [g.q[k * 3], g.q[k * 3 + 1], g.q[k * 3 + 2]]; if (F.slim && tr > 0) { const f = tr * F.slim; o.q[0] = lerp(o.q[0], x / lerp(1, drawnIn(y), F.slim), f); o.q[1] = lerp(o.q[1], y, f); } }, 0);
}
const one = [1, 0, 0, 0];
export function handOf(open, side, F) { const g = raw()[open ? 'open' : 'fist'], b = [side > 0 ? ID.handL : ID.handR, 0, 0, 0], k0 = F.hand; return geo(g, [side], (k, s, o) => { for (let c = 0; c < 3; c++) o.p[c] = H[c] + (g.v[k * 3 + c] - H[c]) * k0; o.b = b; o.w = one; o.kind = -1; o.t = 1.1; }, 2); }
// Head with its neck, and the ears
export function headOf(F) {
  const R = raw(), h = R.head, e = R.ear, n = h.n + e.n, j = (a, b, m) => { const r = new Float32Array(n * m); r.set(a); r.set(b, h.n * m); return r; }, i = new Uint16Array(h.i.length + e.i.length); i.set(h.i); for (let k = 0; k < e.i.length; k++) i[h.i.length + k] = e.i[k] + h.n; const g = { n, v: j(h.v, e.v, 3), d: j(h.d, e.d, 3), z: j(h.z, e.z, 3), y: j(h.y, e.y, 3), uv: j(h.uv, e.uv, 2), i };
  return geo(g, [1, -1], (k, s, o) => { const y = g.v[k * 3 + 1], ear = k >= h.n, jaw = ear ? 1 : lerp(1, F.jaw, ss(1.690, 1.640, y) * ss(1.585, 1.605, y)), nk = ear ? 1 : lerp(1, F.nk, ss(1.620, 1.560, y)); o.p[0] = g.v[k * 3] * jaw * nk; o.p[1] = y; o.p[2] = nk === 1 ? g.v[k * 3 + 2] : -0.020 + (g.v[k * 3 + 2] + 0.020) * nk; const c = ear ? 0 : ss(1.485, 1.560, y), hd = ear ? 1 : ss(1.562, 1.612, y); o.b = [ID.head, ID.neck, ID.chest, 0]; o.w = [hd, (1 - hd) * c, (1 - hd) * (1 - c), 0]; o.kind = ear ? 2 : 0; o.t = 0; }, 1);
}
export function strapOf(F) { const g = slimmed('strap', F.slim); return geo(g, [1, -1], (k, s, o) => { o.p[0] = g.v[k * 3] * lerp(1, F.sh, 0.8); o.p[1] = g.v[k * 3 + 1]; o.p[2] = g.v[k * 3 + 2]; const w = g.m[k * 2]; o.b = [ID.chest, s > 0 ? ID.armHL : ID.armHR, 0, 0]; o.w = [1 - w, w, 0, 0]; o.kind = 0; o.t = 0; }, 4); }
// The slender neck, down to the collar. It carries the head of clay, which is given here
export function neckOf(head, F) {
  const g = raw().slimNeck, t = geo({ ...g, uv: new Float32Array(g.n * 2) }, [1, -1], (k, s, o) => { const y = g.v[k * 3 + 1], c = ss(1.485, 1.560, y), h = ss(1.562, 1.612, y); o.p[0] = g.v[k * 3] * lerp(F.sh, F.nk, ss(1.50, 1.55, y)); o.p[1] = y; o.p[2] = g.v[k * 3 + 2]; o.b = [ID.head, ID.neck, ID.chest, 0]; o.w = [h, (1 - h) * c, (1 - h) * (1 - c), 0]; o.kind = 0; o.t = 0; }, 1), n = head.attributes.position.count, m = t.attributes.position.count, r = new THREE.BufferGeometry();
  for (const k in head.attributes) { const a = head.attributes[k], b = t.attributes[k], q = new Float32Array((n + m) * a.itemSize); q.set(a.array); q.set(b.array, n * a.itemSize); r.setAttribute(k, new THREE.BufferAttribute(q, a.itemSize)); } const P = r.attributes.aP.array; for (let i = n; i < n + m; i++) P[i * 4 + 2] = 0; r.setIndex([...head.index.array, ...Array.from(t.index.array, (i) => i + n)]); return r;
}
// How far a spot on the shoulder cloth moves when the figure is slender
export function slimBy(x, y, z, k) { const a = raw().strap.v, b = RAW.slimStrap.v; let m = 9, i = 0; for (let j = 0; j < a.length; j += 3) { const d = (a[j] - Math.abs(x)) ** 2 + (a[j + 1] - y) ** 2 + (a[j + 2] - z) ** 2; if (d < m) { m = d; i = j; } } return [0, 1, 2].map((c) => (b[i + c] - a[i + c]) * k); }
export const SLIMX = INDEX.slim.x; // how far in the shoulder joints sit then
// The cape as drawn, a net of 33 by 31 points from the neck to the hem
export const capeForm = () => raw().cape.v;
// The hair: a close cap, large spikes traced from the drawing with a few more where it shows none, and two curls over the brow. up: standing on end, for the golden form
// aT: how far along (0 where a spike leaves the mass, 1 at its point), what it is (2 cap, 3 traced, 4 added, 5 curl), how much it sways, a number of its own. aU: half its width there, and half its thickness, for the bright edge
export function hairOf(up = false) {
  const R = raw(), h = R.hair, s = up ? R.hairUp : h, K = INDEX.hair.k, M = K.ring, O = K.t.length, T = new Float32Array(h.n * 4), E = new Float32Array(h.n * 4), sway = up ? 0.16 : 0.24, all = O * M + 2, P = s.v;
  for (let i = 0; i < K.cap; i++) { T[i * 4] = h.a[i * 2]; T[i * 4 + 1] = 2; T[i * 4 + 2] = sway; T[i * 4 + 3] = h.v[i * 3] * 17 + h.v[i * 3 + 2] * 9; }
  for (let i = K.cap; i < h.n; i++) { const j = i - K.cap, q = Math.floor(j / all), v = j - q * all, r = v < O * M ? Math.floor(v / M) : v === O * M ? O - 1 : 0, o = (K.cap + q * all + r * M) * 3, w = (K.edge[q] || 1) * (v === O * M ? 0.05 : 1) / 2, a = o + M / 2 * 3, b = o + M / 4 * 3, c = o + M * 0.75 * 3;
    T[i * 4] = v === O * M ? 1 : K.t[r]; T[i * 4 + 1] = q < K.edge.length ? 3 : q < K.spikes - K.curls ? 4 : 5; T[i * 4 + 2] = sway; T[i * 4 + 3] = q * 1.7; for (let k = 0; k < 3; k++) E[i * 4 + k] = (P[o + k] - P[a + k]) * w; E[i * 4 + 3] = Math.hypot(P[b] - P[c], P[b + 1] - P[c + 1], P[b + 2] - P[c + 2]) * w; }
  const g2 = (P, N, T, E, H, X) => { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', P, 3], ['normal', N, 3], ['aT', T, 4], ['aU', E, 4], ['aH', H, 1]]) g.setAttribute(k, new THREE.BufferAttribute(a, n)); g.setIndex(new THREE.BufferAttribute(X, 1)); return g; };
  if (up) return g2(P, s.d, T, E, s.h, h.i);
  // What stays dark of each spike (6): the same shape, drawn in by the width of the bright edge. The line round the hair goes without it
  const c = R.hairCore, C = new Float32Array(c.n * 4), both = (a, b) => { const r = new Float32Array(a.length + b.length); r.set(a); r.set(b, a.length); return r; }, X = new Uint16Array(h.i.length + c.i.length); X.set(h.i); for (let i = 0; i < c.i.length; i++) X[h.i.length + i] = c.i[i] + h.n;
  for (let i = 0; i < c.n; i++) { C[i * 4] = c.a[i * 2]; C[i * 4 + 1] = 6; C[i * 4 + 2] = sway; C[i * 4 + 3] = Math.floor(i / K.core) * 1.7; }
  const g = g2(both(P, c.v), both(s.d, c.d), both(T, C), both(E, new Float32Array(c.n * 4)), both(s.h, new Float32Array(c.n).fill(0.02)), X), e = new THREE.BufferGeometry(); for (const k in g.attributes) e.setAttribute(k, g.attributes[k]); e.setIndex(new THREE.BufferAttribute(h.i, 1)); g.userData.line = e; return g;
}
// How far every point of the hair stands off the skin: where that comes to nothing, a line is drawn
export function offSkin(hair, head) {
  if (!hair || hair.attributes.aH) return hair; const P = hair.attributes.position.array, V = head.attributes.position.array, N = head.attributes.normal.array, H = new Float32Array(P.length / 3), K = []; for (let i = 0; i < V.length; i += 3) if (V[i] > -0.002 && V[i + 1] > 1.58) K.push(i);
  const k = Int32Array.from(K), X = Float32Array.from(K, (i) => V[i]), Y = Float32Array.from(K, (i) => V[i + 1]), Z = Float32Array.from(K, (i) => V[i + 2]); for (let j = 0; j < H.length; j++) { const x = Math.abs(P[j * 3]), y = P[j * 3 + 1], z = P[j * 3 + 2]; let m = 9, b = 0; for (let i = 0; i < k.length; i++) { const p = X[i] - x, q = Y[i] - y, r = Z[i] - z, d = p * p + q * q + r * r; if (d < m) { m = d; b = i; } } const o = k[b]; H[j] = (x - X[b]) * N[o] + (y - Y[b]) * N[o + 1] + (z - Z[b]) * N[o + 2]; }
  hair.setAttribute('aH', new THREE.BufferAttribute(H, 1)); return hair;
}
// The finished body as something to strap things onto: rings round it, places on its front, and which bones carry a spot
export class Skin {
  constructor(g) { this.P = g.attributes.position.array; this.X = g.index.array; this.I = g.attributes.aI.array; this.W = g.attributes.aW.array; }
  // How far out the skin lies from c, in n directions round ax. Nothing beyond R counts
  ring(c, ax, e1, e2, n, R) {
    const P = this.P, X = this.X, r = new Float32Array(n), q = [[0, 0], [0, 0]], d = [0, 0, 0], u = [0, 0, 0], v = [0, 0, 0]; for (let t = 0; t < X.length; t += 3) { let s = 0; for (let k = 0; k < 3; k++) { const o = X[t + k] * 3, x = P[o] - c[0], y = P[o + 1] - c[1], z = P[o + 2] - c[2]; d[k] = x * ax[0] + y * ax[1] + z * ax[2]; if (d[k] > 0) s++; u[k] = x * e1[0] + y * e1[1] + z * e1[2]; v[k] = x * e2[0] + y * e2[1] + z * e2[2]; } if (s === 0 || s === 3 || Math.abs(d[0]) > 0.2) continue; let m = 0; for (let k = 0; k < 3; k++) { const j = (k + 1) % 3; if ((d[k] > 0) === (d[j] > 0)) continue; const w = d[k] / (d[k] - d[j]); q[m][0] = u[k] + (u[j] - u[k]) * w; q[m][1] = v[k] + (v[j] - v[k]) * w; m++; }
      const a0 = Math.atan2(q[0][1], q[0][0]); let da = Math.atan2(q[1][1], q[1][0]) - a0; if (da > Math.PI) da -= 6.283185; if (da < -Math.PI) da += 6.283185; const lo = Math.min(a0, a0 + da) * n / 6.283185, hi = Math.max(a0, a0 + da) * n / 6.283185; for (let i = Math.ceil(lo); i <= hi; i++) { const a = i / n * 6.283185, ca = Math.cos(a), sa = Math.sin(a), ex = q[1][0] - q[0][0], ey = q[1][1] - q[0][1], det = ca * ey - sa * ex; if (Math.abs(det) < 1e-9) continue; const l = (q[0][0] * ey - q[0][1] * ex) / det; const k = ((i % n) + n) % n; if (l > r[k] && l < R) r[k] = l; } }
    for (let i = 0; i < n; i++) if (!r[i]) r[i] = r[(i + n - 1) % n] || r[(i + 1) % n]; return r;
  }
  // The foremost place at x, y (back: the hindmost)
  front(x, y, back = false) { const P = this.P, X = this.X; let best = back ? 9 : -9; for (let t = 0; t < X.length; t += 3) { const a = X[t] * 3, b = X[t + 1] * 3, c = X[t + 2] * 3, x0 = P[a] - x, y0 = P[a + 1] - y, x1 = P[b] - x, y1 = P[b + 1] - y, x2 = P[c] - x, y2 = P[c + 1] - y, w2 = x0 * y1 - x1 * y0, w0 = x1 * y2 - x2 * y1, w1 = x2 * y0 - x0 * y2, s = w0 + w1 + w2; if (Math.abs(s) < 1e-12 || w0 / s < 0 || w1 / s < 0 || w2 / s < 0) continue; const z = (P[a + 2] * w0 + P[b + 2] * w1 + P[c + 2] * w2) / s; if (back ? z < best : z > best) best = z; } return best; }
  bind(x, y, z) { const P = this.P; let b = 0, m = 9; for (let i = 0; i < P.length; i += 3) { const d = (P[i] - x) ** 2 + (P[i + 1] - y) ** 2 + (P[i + 2] - z) ** 2; if (d < m) { m = d; b = i / 3; } } return { i: Array.from(this.I.subarray(b * 4, b * 4 + 4)), w: Array.from(this.W.subarray(b * 4, b * 4 + 4)), kind: 0, t: 0 }; }
}
// The painted sheets that go with it
const WAIT = [], load = (n) => {
  let done, left = 3; WAIT.push(new Promise((r) => { done = r; })); const t = new THREE.Texture(), url = new URL('../img/' + n, import.meta.url).href, get = () => new THREE.ImageLoader().load(url, (im) => { t.image = im; t.needsUpdate = true; done(); }, undefined, () => { if (--left) setTimeout(get, 700); else done(); });
  t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; get(); return t;
};
// Lines and streaks; light and shade as drawn from each side; the cape
let PAINT = null, TONES = null, CAPE = null;
export const paint = () => PAINT ??= load('hero.png'), tones = () => TONES ??= [load('tone1.png'), load('tone2.png')], capePaint = () => CAPE ??= load('cape.png');
// Settles once all sheets are there (or cannot be had)
export const painted = () => (paint(), tones(), capePaint(), Promise.all(WAIT));
