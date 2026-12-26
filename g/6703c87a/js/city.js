// The city: thousands of buildings, each a grid of cells that can be broken one by one, all drawn by one painter
import * as THREE from 'three'; import { U, make, cast, dataTex, touch, OCC } from './gl.js'; import { SW, SH, CELLS, HEAD, VARY, LOAD, PAINT, HSV } from './look.js'; import { Plan, HALF } from './plan.js'; import { rng, hex, clamp, lerp, smooth, mix3 } from './util.js';
export const RW = 1024, PER = 16, PIECES = 256, TS = 512, GRID = 64;
const C = (s) => s.split(' ').map((c) => hex('#' + c));
// wall, second colour, glass
const PAL = {
  tower: [C('eae5d9 b9b3a6 3d6a86'), C('f0ece2 9aa3ab 356482'), C('e4e0d5 8b94a0 2f5c78'), C('dddfdc 7f8d9a 3a6f8c'), C('ece5d7 b89a74 44728a'), C('cfd6da 6f8295 2b5876'), C('f3f0e8 8f9aa6 4a7d94'), C('e2d8c6 a08a6c 3b647c')],
  stone: [C('e6dcc8 bfa587 35566c'), C('ddd0ba a48c6c 304f63'), C('dbd6cb a9a79e 38596e'), C('cfa083 e8dac0 2f4c60'), C('bf8265 e4d6bb 2d485a'), C('e9e1d0 a7947c 3a5d72'), C('b67f66 dfcbaa 2b4658'), C('d4c4a8 8d745a 34566a')],
  flat: [C('f1e8d4 c98a5e 466f84'), C('efe9dc 8aa0aa 466f84'), C('ead9ba b77a55 4a7488'), C('e6e6de c9a060 44708a'), C('eed6c2 b86c54 487488'), C('dde3d6 7a9c8a 44707c'), C('f0ebe0 8a93a6 456f86'), C('eedcae b9874a 48748a')],
  neon: [C('e9e2d2 5a6478 2f5c78'), C('dcd8cf c4543f 2d5870'), C('98a0ac e8c04a 2f5f78'), C('e3d3b5 a86a48 2e5a70'), C('cdd2d4 44618a 2c5a74'), C('f0e8d8 d9793f 2f5c76')],
  shed: [C('c4ccc9 7f939c 3d5c68'), C('dcd4c2 b0664a 435f68'), C('a3b6ba e0dccf 3f5d6a'), C('d2c0a2 5f7580 44606a')],
  house: [C('f5efe3 8d5b44 4a7488'), C('eadfca 6b4a3c 4a7284'), C('e3e6de 5d6f7c 4a7488'), C('f3e2c8 a2603f 4a7284'), C('f0ebe4 3f5566 4a7488')],
};
// The names over the shops, white on black, two beside each other
function shopNames() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'), F = '"Dela Gothic One","Hiragino Kaku Gothic StdN","Hiragino Sans","IPAGothic",sans-serif', L = ['ほしみ書店', 'BAKERY こむぎ', '星見薬局', 'COFFEE 雲', '花の店 はな', 'らーめん月', 'HAIR AO', '古着 そら', 'カメラ のぞみ', '時計 TOKI', '文具 えんぴつ', '靴 あるく', 'RECORDS 音', 'おもちゃ箱', 'めがね堂', 'DELI みなと'];
  const draw = () => { x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 1024); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; L.forEach((t, i) => { let s = 92; x.font = `${s}px ${F}`; while (x.measureText(t).width > 480) { s -= 4; x.font = `${s}px ${F}`; } x.fillText(t, (i % 2) * 512 + 256, Math.floor(i / 2) * 128 + 68); }); };
  const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; draw(); document.fonts?.load?.('40px "Dela Gothic One"', L.join('')).then(() => { draw(); t.needsUpdate = true; }, () => {}); return t;
}
export class City {
  constructor(scene, seed = 11) {
    this.scene = scene; this.plan = new Plan(seed); this.R = rng(seed * 7 + 3); this.list = []; this.cells = new Uint8Array(SW * SH * 2); this.top = 0; this.grid = Array.from({ length: (HALF * 2 / GRID) ** 2 }, () => null); this.tiles = new Map();
    this.landmarks(); this.fill(); this.total = this.list.reduce((s, b) => s + b.alive, 0); this.finish();
  }
  // ---- Laying out ---------------------------------------------------------
  // tiers: [x0, z0, x1, z1, y0, y1] in cells
  add(x, z, w, d, o) {
    const R = this.R, cw = o.cw || 4.2, ch = o.ch || 3.9, nx = Math.max(1, Math.round(w / cw)), nz = Math.max(1, Math.round(d / cw)), tiers = o.tiers(nx, nz); let ny = 0; for (const t of tiers) ny = Math.max(ny, t[5]);
    const b = { id: this.list.length, x: x - w / 2, y: 0, z: z - d / 2, w, d, nx, ny, nz, cw: w / nx, ch, cd: d / nz, tiers, style: o.style, col: o.col, seed: o.seed ?? R(), slot: this.top, alive: 0, h: ny * ch, kind: o.kind || '', mass: o.mass || 1, hurt: false, zone: o.zone, name: o.name, roof: o.roof };
    const n = nx * ny * nz; if (this.top + n > SW * SH * 0.76) return null; const c = this.cells; for (const [x0, z0, x1, z1, y0, y1] of tiers) for (let k = z0; k < z1; k++) for (let j = y0; j < y1; j++) { let i = (b.slot + x0 + nx * (j + ny * k)) * 2; for (let q = x0; q < x1; q++, i += 2) if (!c[i]) { c[i] = 255; b.alive++; } }
    b.whole = b.alive; this.top += n; this.list.push(b); const g = this.grid, N = HALF * 2 / GRID; for (let j = Math.floor((b.z + HALF) / GRID); j <= Math.floor((b.z + d + HALF) / GRID); j++) for (let i = Math.floor((b.x + HALF) / GRID); i <= Math.floor((b.x + w + HALF) / GRID); i++) if (i >= 0 && j >= 0 && i < N && j < N) (g[j * N + i] ??= []).push(b); return b;
  }
  landmarks() {
    this.kept = []; const near = (L, p, w) => { let b = null, m = 1e9; for (let i = 0; i < L.length - 1; i++) { const c = (L[i].c + L[i + 1].c) / 2, d = Math.abs(c - p); if (d < m) { m = d; b = i; } } return b; };
    const site = (x, z, nx = 1, nz = 1) => { const P = this.plan, i = near(P.X, x), j = near(P.Z, z), r = { x0: P.X[i].c + P.X[i].w + 5, x1: P.X[i + nx].c - P.X[i + nx].w - 5, z0: P.Z[j].c + P.Z[j].w + 5, z1: P.Z[j + nz].c - P.Z[j + nz].w - 5 }; r.x = (r.x0 + r.x1) / 2; r.z = (r.z0 + r.z1) / 2; r.w = r.x1 - r.x0; r.d = r.z1 - r.z0; this.kept.push(r); return r; };
    // Zenith Tower: the tallest thing in Hoshimi
    let s = site(230, -230); const zw = Math.min(s.w, s.d, 76); this.zenith = this.add(s.x, s.z, zw, zw, { cw: 4.4, ch: 4.2, style: 5, col: C('f1ece0 c79a4e 1d6684'), seed: 0.31, name: 'Zenith Tower', kind: 'land', tiers: (a, c) => [[0, 0, a, c, 0, 9], [2, 2, a - 2, c - 2, 9, 62], [3, 3, a - 3, c - 3, 62, 92], [5, 5, a - 5, c - 5, 92, 110], [6, 6, a - 6, c - 6, 110, 116]] });
    // Twin Kagami: two glass towers over one base
    s = site(560, 60); this.twins = this.add(s.x, s.z, Math.min(s.w, 100), Math.min(s.d, 62), { cw: 4.4, ch: 4.0, style: 0, col: C('e4eef2 7d97a8 12688a'), seed: 0.72, name: 'Kagami Twins', kind: 'land', tiers: (a, c) => { const q = Math.floor(a * 0.36); return [[0, 0, a, c, 0, 6], [1, 1, 1 + q, c - 1, 6, 78], [a - 1 - q, 1, a - 1, c - 1, 6, 78], [1 + q, 3, a - 1 - q, c - 3, 48, 52]]; } });
    s = site(-60, -520); this.add(s.x, s.z, Math.min(s.w, 66), Math.min(s.d, 66), { cw: 4.2, ch: 4.1, style: 2, col: C('f4f1ea 9aa7b2 1f5c80'), seed: 0.12, kind: 'land', name: 'Aozora Building', tiers: (a, c) => [[0, 0, a, c, 0, 5], [1, 1, a - 1, c - 1, 5, 74], [2, 2, a - 5, c - 2, 74, 84]] });
    s = site(-1650, -480); this.add(s.x, s.z, Math.min(s.w, 84), Math.min(s.d, 60), { cw: 4.2, ch: 4.0, style: 2, col: C('e2dccf 8b8f98 2a5872'), seed: 0.47, kind: 'land', name: 'City Hall', tiers: (a, c) => { const q = Math.floor(a * 0.30); return [[0, 0, a, c, 0, 34], [0, 1, q, c - 1, 34, 62], [a - q, 1, a, c - 1, 34, 62]]; } });
    // Hoshimi Tower: red and white lattice, in the west by the garden
    s = site(-1500, 330); this.lattice = this.add(s.x, s.z, 72, 72, { cw: 4.5, ch: 4.6, style: 9, col: C('e9503a f4f1ea 2a5872'), seed: 0.5, kind: 'land', name: 'Hoshimi Tower', mass: 0.12, tiers: (a, c) => { const T = [], m = a / 2, w = (y) => Math.max(1, Math.round(m * (0.10 + 0.90 * Math.pow(1 - y / 74, 2.3)))); let y0 = 0; for (let y = 1; y <= 74; y++) if (y === 74 || w(y) !== w(y0)) { T.push([m - w(y0), m - w(y0), m + w(y0), m + w(y0), y0, y]); y0 = y; } T.push([m - 4, m - 4, m + 4, m + 4, 30, 33], [m - 2, m - 2, m + 2, m + 2, 56, 58]); return T; } });
    // The stadium, a low ring
    s = site(-1420, 900, 2, 2); this.add(s.x, s.z, Math.min(s.w, 190), Math.min(s.d, 170), { cw: 5.4, ch: 4.4, style: 1, col: C('f2f3f2 3d72c8 2a6c9a'), seed: 0.9, kind: 'land', name: 'Hoshimi Dome', tiers: (a, c) => [[0, 3, a, c - 3, 0, 5], [3, 0, a - 3, c, 0, 5], [3, 3, a - 3, c - 3, 5, 7], [6, 6, a - 6, c - 6, 7, 9], [10, 10, a - 10, c - 10, 9, 10]] });
  }
  fill() {
    const P = this.plan, R = this.R;
    for (const b of P.blocks()) {
      const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2; if (P.urban(cx, cz) < -70 || this.kept.some((k) => cx > k.x0 - 8 && cx < k.x1 + 8 && cz > k.z0 - 8 && cz < k.z1 + 8)) continue; const zone = P.zone(cx, cz), tall = P.tall(cx, cz);
      const want = zone === 'core' ? (tall > 160 ? 62 : 46) : zone === 'neon' ? 24 : zone === 'mid' ? 33 : zone === 'dock' ? 58 : zone === 'old' ? 17 : 21, pad = zone === 'core' ? 6 : zone === 'low' || zone === 'old' ? 5.5 : 4.6, lots = [[b.x0 + pad, b.z0 + pad, b.x1 - pad, b.z1 - pad]];
      if (zone === 'core' && R.chance(0.07) || zone === 'mid' && R.chance(0.035)) { (this.squares ??= []).push([cx, cz, b.x1 - b.x0, b.z1 - b.z0]); continue; } // a small square to breathe in
      while (lots.length) { const q = lots.pop(), w = q[2] - q[0], d = q[3] - q[1], m = Math.max(w, d); if (m > want * 1.55) { const gap = zone === 'core' ? R.r(5, 9) : zone === 'neon' ? 0.8 : zone === 'low' || zone === 'old' ? R.r(2.4, 4.5) : R.r(1.2, 4), t = R.r(0.40, 0.60); if (w > d) { const c = q[0] + w * t; lots.push([q[0], q[1], c - gap / 2, q[3]], [c + gap / 2, q[1], q[2], q[3]]); } else { const c = q[1] + d * t; lots.push([q[0], q[1], q[2], c - gap / 2], [q[0], c + gap / 2, q[2], q[3]]); } continue; }
        const x = (q[0] + q[2]) / 2, z = (q[1] + q[3]) / 2; if (w < 7 || d < 7) continue; let ok = true; for (const [i, j] of [[0, 1], [2, 1], [0, 3], [2, 3]]) if (P.land(q[i], q[j]) < 13 || P.park(q[i], q[j]) > -4 || P.urban(q[i], q[j]) < 3) { ok = false; break; } if (ok) this.lot(x, z, w, d, zone, tall, P.urban(x, z)); }
    }
  }
  lot(x, z, w, d, zone, tall, edge) {
    const R = this.R, v = R(); let o = { zone };
    if (zone === 'core') { const h = clamp(tall * R.r(0.55, 1.35), 34, 330), ch = 4.0, f = Math.round(h / ch), k = R(); o.ch = ch; o.cw = 4.3; o.style = R.pick(f > 34 ? [0, 0, 0, 2, 1, 5, 2, 0] : [1, 2, 3, 5, 0]); o.col = R.pick(o.style === 3 || o.style === 5 ? PAL.stone : PAL.tower);
      const pod = R.i(2, 5), s1 = Math.round(f * R.r(0.55, 0.75)), s2 = Math.round(f * R.r(0.84, 0.92)); w = Math.max(18, w - R.r(0, 6)); d = Math.max(18, d - R.r(0, 6));
      o.tiers = (a, c) => { const i = a > 7 && c > 7 ? 1 : 0; if (k < 0.24 || a < 6 || c < 6) return [[0, 0, a, c, 0, f]]; if (k < 0.55) return [[0, 0, a, c, 0, pod], [i, i, a - i, c - i, pod, f]]; if (k < 0.75) return [[0, 0, a, c, 0, pod], [i, i, a - i, c - i, pod, s1], [i + 1, i + 1, a - i - 1, c - i - 1, s1, f]]; if (k < 0.88 && a > 9 && c > 9) return [[0, 0, a, c, 0, Math.round(f * 0.3)], [1, 1, a - 1, c - 1, Math.round(f * 0.3), s1], [2, 2, a - 2, c - 2, s1, s2], [3, 3, a - 3, c - 3, s2, f]]; const m = Math.floor(a * 0.55); return [[0, 0, m, c, 0, f], [m, 0, a, Math.ceil(c * 0.6), 0, s1]]; }; }
    else if (zone === 'neon') { const f = R.i(5, 13) + (v > 0.86 ? R.i(4, 12) : 0); o.ch = 3.7; o.cw = 4.0; o.style = R.pick([8, 8, 8, 1, 2, 3, 4]); o.col = R.pick(o.style === 4 ? PAL.flat : PAL.neon); o.tiers = (a, c) => a > 4 && c > 4 && v < 0.3 ? [[0, 0, a, c, 0, f], [1, 1, a - 2, c - 1, f, f + 1]] : [[0, 0, a, c, 0, f]]; }
    else if (zone === 'mid') { const f = Math.max(3, Math.round(clamp(tall * R.r(0.5, 1.7), 11, 92) / 3.5)); o.ch = 3.5; o.cw = 4.2; o.style = R.pick([4, 4, 4, 3, 3, 2, 1, 5]); o.col = R.pick(o.style === 4 ? PAL.flat : o.style === 1 || o.style === 2 ? PAL.tower : PAL.stone); const k = R(); o.tiers = (a, c) => { if (a > 5 && c > 5 && k < 0.24) { const m = Math.round(a * 0.5); return [[0, 0, a, Math.round(c * 0.45), 0, f], [0, Math.round(c * 0.45), m, c, 0, f]]; } if (a > 4 && c > 4 && k < 0.5) return [[0, 0, a, c, 0, f], [1, 1, Math.max(2, a - 2), Math.max(2, c - 2), f, f + 1]]; if (f > 9 && a > 5 && c > 5 && k < 0.66) return [[0, 0, a, c, 0, f - 3], [0, 0, a, c - 1, f - 3, f - 1], [0, 0, a, c - 2, f - 1, f]]; return [[0, 0, a, c, 0, f]]; }; }
    else if (zone === 'dock') { const f = R.i(2, 4); o.ch = 4.6; o.cw = 5.2; o.style = 6; o.col = R.pick(PAL.shed); o.mass = 0.5; o.tiers = (a, c) => [[0, 0, a, c, 0, f]]; if (R.chance(0.2)) return; }
    else { const old = zone === 'old', apt = !old && v > 0.80; if (R.chance(smooth(500, 0, edge) * 0.55)) return; o.ch = apt ? 3.3 : 3.1; o.cw = 4.0; const f = apt ? R.i(4, 8) : R.i(1, 2) + (R.chance(0.3) ? 1 : 0); o.style = apt ? 4 : 7; o.col = R.pick(apt ? PAL.flat : PAL.house); o.mass = 0.7; if (!apt) { w = Math.min(w, R.r(9, 15)); d = Math.min(d, R.r(8, 13)); o.kind = 'house'; } o.tiers = (a, c) => [[0, 0, a, c, 0, f]]; }
    this.add(x, z, w, d, o);
  }
  // ---- Tables and meshes ----------------------------------------------------
  finish() {
    const n = this.list.length + PIECES, rows = Math.ceil(n / 64); this.rec = new Float32Array(RW * rows * 4); this.recTex = dataTex(this.rec, RW, rows, THREE.RGBAFormat, THREE.FloatType); this.cellTex = dataTex(this.cells, SW, SH, THREE.RGFormat, THREE.UnsignedByteType); this.base = this.list.length; for (const b of this.list) this.write(b);
    this.u = { tBuild: { value: this.recTex }, tCells: { value: this.cellTex }, tShop: { value: shopNames() } }; this.occ(); this.mats(); for (const b of this.list) { const i = Math.floor((b.x + b.w / 2 + HALF) / TS), j = Math.floor((b.z + b.d / 2 + HALF) / TS), k = j * 64 + i; if (!this.tiles.has(k)) this.tiles.set(k, []); this.tiles.get(k).push(b); }
    this.meshes = []; for (const L of this.tiles.values()) this.meshes.push(this.tile(L)); this.dirty = new Set(); this.recDirty = new Set();
  }
  // What the painter needs to know about a building or a broken-off piece
  write(b, id = b.id, m = null) {
    const r = this.rec, o = id * PER * 4, s = (k, a, c, d, e) => { r[o + k * 4] = a; r[o + k * 4 + 1] = c; r[o + k * 4 + 2] = d; r[o + k * 4 + 3] = e; }; if (m) { s(0, m[0], m[1], m[2], m[3]); s(1, m[4], m[5], m[6], m[7]); s(2, m[8], m[9], m[10], m[11]); } else { s(0, 1, 0, 0, b.x); s(1, 0, 1, 0, b.y); s(2, 0, 0, 1, b.z); }
    const B = b.of || b; s(3, B.cw, B.ch, B.cd, B.seed); s(4, b.slot, b.nx, b.ny, b.nz); s(5, b.ox || 0, b.oy || 0, b.oz || 0, B.style); s(6, ...B.col[0], b.hurt ? 1 : 0); s(7, ...B.col[1], 0); s(8, B.nx, B.ny, B.nz, b.alive > 0 ? 1 : -1); s(9, ...B.col[2], 0);
  }
  occ() { // average height of what stands nearby, for how dark the bottom of a street is
    const n = 1024, k = HALF * 2 / n, a = new Float32Array(n * n); for (const b of this.list) { const i0 = Math.max(0, Math.floor((b.x + HALF) / k)), i1 = Math.min(n - 1, Math.floor((b.x + b.w + HALF) / k)), j0 = Math.max(0, Math.floor((b.z + HALF) / k)), j1 = Math.min(n - 1, Math.floor((b.z + b.d + HALF) / k)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) a[j * n + i] = Math.max(a[j * n + i], Math.min(b.h, 160)); }
    let s = a; for (const R of [3, 2]) { const t = new Float32Array(n * n), u = new Float32Array(n * n); for (let j = 0; j < n; j++) { let q = 0; for (let i = -R; i < n; i++) { if (i + R < n) q += s[j * n + i + R]; if (i - R - 1 >= 0) q -= s[j * n + i - R - 1]; if (i >= 0) t[j * n + i] = q / (2 * R + 1); } } for (let i = 0; i < n; i++) { let q = 0; for (let j = -R; j < n; j++) { if (j + R < n) q += t[(j + R) * n + i]; if (j - R - 1 >= 0) q -= t[(j - R - 1) * n + i]; if (j >= 0) u[j * n + i] = q / (2 * R + 1); } } s = u; }
    const d = new Uint8Array(n * n); for (let i = 0; i < n * n; i++) d[i] = clamp(s[i] / 160) * 255; U.tOcc.value = dataTex(d, n, n, THREE.RedFormat, THREE.UnsignedByteType, THREE.LinearFilter);
  }
  mats() {
    const clip = `if (distance(vW, uCam) < 0.9) discard; vec3 mL = vL * vS.xyz; float brk = 0.0, hot = 0.0; if (vC.w > 0.5) { vec3 q = vL - nlOf(vK) * 0.5; vec2 t = torn(q, vA, vB.xyz, vE.xyz); hot = t.y; brk = t.x + (t.x > 0.02 ? ragged(mL) : 0.0); if (brk > 0.5) discard; }`;
    const fhead = HSV + CELLS + '#ifndef SHADOW\n' + PAINT + '#endif\n';
    const EDGE = `if (vC.w > 0.5 && brk > 0.02) { vec4 ck = texture2D(tCrack, (vK < 1.5 ? mL.zy : vK < 3.5 ? mL.xz : mL.xy) * 0.085); float near = smoothstep(0.06, 0.44, brk); float lw = near * 0.16; c = mix(c, c * vec3(0.24, 0.20, 0.30), smoothstep(lw, lw * 0.4, ck.x) * step(0.10, brk)); float raw = smoothstep(0.36, 0.39, brk); c = mix(c, toon(mix(vec3(0.72, 0.69, 0.66), vec3(0.50, 0.47, 0.48), ck.y), vN * fs, vW, 0.8, 0.0), raw); c = mix(c, c * 0.35, smoothstep(0.465, 0.49, brk)); if (hot > 0.01) { float gw = smoothstep(0.10, 0.5, brk) * hot; c = mix(c, c * 0.25, smoothstep(0.02, 0.3, brk) * 0.8); c += vec3(3.2, 0.95, 0.18) * gw * gw * 1.6; } }`;
    const face = `vec3 n = vN * fs; float ao = skyOpen(vW), dl = dot(n, uSun);`;
    const frag = `float fs = gl_FrontFacing ? 1.0 : -1.0; ${face} vec3 c; vec3 cA = vC.rgb, cB = vD.rgb; bool roof = vK > 1.5 && vK < 3.5;
      if (vB.w > 8.5) { // open steelwork
        vec2 uv = vec2(vK < 1.5 ? vL.z : vL.x, vL.y); if (roof) { c = toon(cB, n, vW, ao, 0.0); } else { vec2 f = fract(uv), w = fwidth(uv); float b = max(max(ln(min(f.x, 1.0 - f.x), 0.09, w.x), ln(min(f.y, 1.0 - f.y), 0.06, w.y)), max(ln(f.x - f.y, 0.075, w.x + w.y), ln(f.x + f.y - 1.0, 0.075, w.x + w.y))); b = mix(b, 0.75, smoothstep(0.3, 0.9, max(w.x, w.y))); if (b < 0.4) discard; vec3 k = mod(floor(vL.y / 9.0), 2.0) < 0.5 ? cA : cB; c = toonS(k * (fs > 0.0 ? 1.0 : 0.72), n, vW, ao, 0.1, dl > 0.0 ? sunLit(vW, n) : 0.0); c += k * uNight * 0.55; } }
      else if (roof) { vec2 m = mL.xz; float g = texture2D(tNoise, m * 0.12).b, tl = pt(m.x * 0.34, 0.0, 0.05, fwidth(m.x) * 0.34) + pt(m.y * 0.34, 0.0, 0.05, fwidth(m.y) * 0.34); vec3 k = mix(vec3(0.72, 0.70, 0.66), cA, 0.45) * (0.95 + 0.06 * step(0.5, g)); if (vS.w > 0.80) k = mix(k, vec3(0.52, 0.64, 0.56), 0.45); else if (vS.w < 0.14) k = mix(k, vec3(0.74, 0.52, 0.40), 0.55); k = mix(k, k * 0.84, min(tl, 1.0) * 0.5); if (vS.w > 0.93 && vE.w > 0.5) { float gr = texture2D(tNoise, m * 0.09).g; k = mix(vec3(0.36, 0.62, 0.26), vec3(0.52, 0.74, 0.32), smoothstep(0.45, 0.55, gr)); } c = toon(k, n, vW, 1.0, 0.0); }
      else if (fs < 0.0) { // the inside of an outer wall
        vec2 uv = vec2(vK < 1.5 ? vL.z : vL.x, vL.y), f = fract(uv); if (vL.y > vE.y - 0.001 || vL.y > float(int(vL.y)) + 2.0) c = toon(cA * 0.9, n, vW, 1.0, 0.0); else { float win = step(0.12, f.x) * step(f.x, 0.88) * step(0.28, f.y) * step(f.y, 0.86); vec3 k = mix(vec3(0.86, 0.83, 0.77), cA, 0.4); c = toonS(k, n, vW, 0.35, 0.2, 0.0); c = mix(c, mix(uSkyLow, vec3(1.0), 0.5) * (1.0 - 0.7 * uNight), win * 0.9); } }
      else { vec3 bt = vec3(0.0, 1.0, 0.0); bt = cross(n, vTg); vec3 v = normalize(vW - uCam), V = vec3(dot(v, vTg), dot(v, bt), -dot(v, n)), S = vec3(dot(uSun, vTg), dot(uSun, bt), dl); float u = vK < 0.5 ? vE.z - vL.z : vK < 1.5 ? vL.z : vK < 4.5 ? vL.x : vE.x - vL.x; vec2 uv = vec2(u, vL.y), cs = vec2(vK < 1.5 ? vS.z : vS.x, vS.y); float hp = 1.0; if (vC.w > 0.5) hp = cellAt(ivec3(floor(vL - nlOf(vK) * 0.5)), vA, vB.xyz, vE.xyz).x;
        vec3 rf = reflect(v, n); Skin k = skin(uv, cs, vec2(vK < 1.5 ? vE.z : vE.x, vE.y), vB.w, vS.w, cA, cB, vG, V, S, rf, ao, hp); float sh = dl > -0.03 ? sunLit(vW, n) : 0.0; vec3 a = toonS(k.wall, n, vW, ao, 0.0, sh); float gs = mix(0.70, 1.0, sh * smoothstep(-0.02, 0.05, dl) * k.rel) * mix(0.72, 1.0, ao); vec3 b = k.glass * mix(gs, 1.0, uNight * 0.7) + lamps(k.glass, vW, n) * 0.6; c = mix(a, b, k.g) + k.glow; }
      ${EDGE} o = vec4(air(c, vW), 1.0);`;
    const nl = 'vec3 nlOf(float k) { return k < 0.5 ? vec3(1, 0, 0) : k < 1.5 ? vec3(-1, 0, 0) : k < 2.5 ? vec3(0, 1, 0) : k < 3.5 ? vec3(0, -1, 0) : k < 4.5 ? vec3(0, 0, 1) : vec3(0, 0, -1); }\n';
    // Walls rise a little above the roof they stand round
    this.wall = make({ vary: VARY + '; flat vec3 vG', head: HEAD + 'attribute vec4 aP; attribute float aId;', side: THREE.DoubleSide, shadow: true, uniforms: this.u, fhead: nl + fhead, clip, frag, vert: `int id = int(aId + 0.5); float code = mod(aP.w, 8.0); vec3 l = aP.xyz; vec3 push = vec3(0.0, aP.w > 7.5 ? 1.0 : 0.0, 0.0); ${LOAD} vL.y += push.y / vS.y * 0.0; vG = rec(id, 9).rgb;` });
  }
  // Outer faces of a stack of tiers, as [x, y, z] corners in cells and which way they look
  faces(b) {
    if (b.faces) return b.faces; const ys = [...new Set(b.tiers.flatMap((t) => [t[4], t[5]]))].sort((p, q) => p - q), F = [], { nx, nz } = b, L = ys.length - 1, occ = (k, x, z) => k >= 0 && k < L && x >= 0 && z >= 0 && x < nx && z < nz && b.tiers.some((t) => t[4] <= ys[k] && t[5] > ys[k] && x >= t[0] && x < t[2] && z >= t[1] && z < t[3]);
    for (let k = 0; k < L; k++) for (let ax = 0; ax < 2; ax++) { const A = ax ? nz : nx, B = ax ? nx : nz, at = (i, j, q = k) => ax ? occ(q, j, i) : occ(q, i, j); for (let i = 0; i <= A; i++) for (const s of [1, -1]) { let from = -1, tp = 0; for (let j = 0; j <= B; j++) { const a = s > 0 ? at(i - 1, j) && !at(i, j) : at(i, j) && !at(i - 1, j), on = j < B && a, t = on && !at(s > 0 ? i - 1 : i, j, k + 1) ? 1 : 0; if (from >= 0 && (!on || t !== tp)) { F.push({ ax, s, i, a: from, b: j, y0: ys[k], y1: ys[k + 1], t: tp }); from = -1; } if (on && from < 0) { from = j; tp = t; } } } }
    b.tops = b.tiers.filter((t, i) => !b.tiers.some((q, j) => j !== i && q[4] <= t[5] && q[5] > t[5] && q[0] <= t[0] && q[1] <= t[1] && q[2] >= t[2] && q[3] >= t[3])); return b.faces = F;
  }
  tile(L) {
    let n = 0; for (const b of L) n += this.faces(b).length + b.tops.length; const P = new Int16Array(n * 16), I = new Float32Array(n * 4), X = new Uint32Array(n * 6); let q = 0, x0 = 1e9, y1 = 0, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    const quad = (id, v, code) => { for (let k = 0; k < 4; k++) { P.set([v[k][0], v[k][1], v[k][2], code + (v[k][3] ? 8 : 0)], (q * 4 + k) * 4); I[q * 4 + k] = id; } X.set([q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3], q * 6); q++; };
    for (const b of L) { x0 = Math.min(x0, b.x); z0 = Math.min(z0, b.z); x1 = Math.max(x1, b.x + b.w); z1 = Math.max(z1, b.z + b.d); y1 = Math.max(y1, b.h); for (const f of b.faces) quad(b.id, corners(f), f.ax ? (f.s > 0 ? 4 : 5) : (f.s > 0 ? 0 : 1)); for (const t of b.tops) quad(b.id, [[t[0], t[5], t[1]], [t[0], t[5], t[3]], [t[2], t[5], t[3]], [t[2], t[5], t[1]]], 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)); g.setAttribute('aP', new THREE.BufferAttribute(P, 4)); g.setAttribute('aId', new THREE.BufferAttribute(I, 1)); g.setIndex(new THREE.BufferAttribute(X, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, y1 / 2, (z0 + z1) / 2), Math.hypot(x1 - x0, y1 + 4, z1 - z0) / 2); g.boundingBox = new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, y1, z1));
    const m = new THREE.Mesh(g, this.wall); m.matrixAutoUpdate = false; m.userData.list = L; this.scene.add(m); return cast(m, 2);
  }
  // ---- Asking about it --------------------------------------------------------
  at(x, z) { const i = Math.floor((x + HALF) / GRID), j = Math.floor((z + HALF) / GRID), N = HALF * 2 / GRID; return i < 0 || j < 0 || i >= N || j >= N ? null : this.grid[j * N + i]; }
  // Is this place inside something that still stands? Fills hit with what and which cell
  // How far along a ray one can go from here without touching anything that is built: 0 when a building may be near
  clear(x, y, z, dx, dy, dz) {
    const i = Math.floor((x + HALF) / GRID), j = Math.floor((z + HALF) / GRID), N = HALF * 2 / GRID; if (i < 0 || j < 0 || i >= N || j >= N) return 4; const e = Math.min(Math.abs(dx) > 1e-6 ? ((dx > 0 ? i + 1 : i) * GRID - HALF - x) / dx : 1e9, Math.abs(dz) > 1e-6 ? ((dz > 0 ? j + 1 : j) * GRID - HALF - z) / dz : 1e9) + 0.02, L = this.grid[j * N + i];
    if (!L) return e; let h = 0; for (const b of L) h = Math.max(h, b.ny * b.ch); if (y > h) return dy >= 0 ? e : Math.min(e, (h - y) / dy + 0.02); return 0;
  }
  solid(x, y, z, hit) { if (y < 0 || y > 560) return false; const L = this.at(x, z); if (!L) return false; for (const b of L) { const i = Math.floor((x - b.x) / b.cw), j = Math.floor(y / b.ch), k = Math.floor((z - b.z) / b.cd); if (i < 0 || j < 0 || k < 0 || i >= b.nx || j >= b.ny || k >= b.nz) continue; if (this.cells[(b.slot + i + b.nx * (j + b.ny * k)) * 2] > 2) { if (hit) { hit.b = b; hit.i = i; hit.j = j; hit.k = k; } return true; } } return false; }
  // Highest standing thing at or below y
  floor(x, z, y = 1e9) { const L = this.at(x, z); let h = 0; if (L) for (const b of L) { const i = Math.floor((x - b.x) / b.cw), k = Math.floor((z - b.z) / b.cd); if (i < 0 || k < 0 || i >= b.nx || k >= b.nz) continue; for (let j = Math.min(b.ny - 1, Math.floor((y + 0.6) / b.ch) - 1); j >= 0; j--) { if ((j + 1) * b.ch <= h) break; if (this.cells[(b.slot + i + b.nx * (j + b.ny * k)) * 2] > 2) { h = (j + 1) * b.ch; break; } } } return h; }
  flush() { const t = this.cellTex; if (!this.sent) { this.sent = true; this.dirty.clear(); this.recDirty.clear(); t.needsUpdate = this.recTex.needsUpdate = true; return; } if (this.dirty.size) { for (const r of this.dirty) t.addUpdateRange(r * SW * 4, SW * 4); t.needsUpdate = true; this.dirty.clear(); } if (this.recDirty.size) { for (const r of this.recDirty) this.recTex.addUpdateRange(r * RW * 4, RW * 4); this.recTex.needsUpdate = true; this.recDirty.clear(); } }
}
export function corners(f) { const { ax, s, i, a, b, y0, y1, t } = f, p = (j, y, k) => ax ? [j, y, i, k] : [i, y, j, k], flip = ax ? s < 0 : s > 0; return flip ? [p(b, y0, 0), p(a, y0, 0), p(a, y1, t), p(b, y1, t)] : [p(a, y0, 0), p(b, y0, 0), p(b, y1, t), p(a, y1, t)]; }
