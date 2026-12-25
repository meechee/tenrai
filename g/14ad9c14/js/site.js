// A place that has been built on: its own frame, its cells in chunks of 16 cubed, the ground under them, and what one stands on or bumps into there
import * as THREE from 'three'; import { U } from './gl.js'; import { bodies, SQ, TOWN } from './world.js'; import { DUG, WATER, OPAQUE, GLOW, N, show, hide } from './blocks.js'; import { clamp, lerp } from './util.js';
const A = new THREE.Vector3(), M = new THREE.Matrix4(), DEEP = -9999, key = (x, y, z) => ((x + 512) * 1024 + y + 512) * 1024 + z + 512, col = (x, z) => (x + 512) * 1024 + z + 512;
export const LOW = -40, HIGH = 420, WIDE = 120; // how deep, how high, and how far from its middle a place reaches that is not the city
export const MOST = 120000, PLACES = 12; // cells in use, and places outside the city
const PAVE = 0.32; // the paving of the Moon town lies this much above the rock
export class Site {
  // o: { city } the whole city, or { b, o, x, y, z, level, soil, sink } a flat frame somewhere else: origin on the ground, y up
  constructor(g, o) {
    this.g = g; this.city = !!o.city; this.b = o.b || bodies.earth; this.o = o.o || new THREE.Vector3(); this.x = o.x || new THREE.Vector3(1, 0, 0); this.y = o.y || new THREE.Vector3(0, 1, 0); this.z = o.z || new THREE.Vector3(0, 0, 1); this.level = this.city || !!o.level; this.town = !!o.town; this.soil = o.soil ?? 0; this.sink = o.sink || 0;
    this.chunks = new Map(); this.last = null; this.lk = -1; this.n = 0; this.cols = new Map(); this.land = new Map(); this.box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; this.dirty = new Set(); this.soon = new Set(); this.lamps = new Map(); this.holes = this.wet = 0; this.order = this.city ? 0 : 5;
    const G = this.group = new THREE.Group(); G.matrixAutoUpdate = false; G.visible = false; g.view.scene.add(G); this.at = new THREE.Vector3(NaN); this.place();
  }
  free() { for (const c of this.chunks.values()) hide(this.group, c); this.g.view.scene.remove(this.group); }
  // ---- Frames -------------------------------------------------------------------------------------------------------
  to(p, l = new THREE.Vector3()) { if (this.city) return l.copy(p); const x = p.x - this.o.x, y = p.y - this.o.y, z = p.z - this.o.z, X = this.x, Y = this.y, Z = this.z; return l.set(x * X.x + y * X.y + z * X.z, x * Y.x + y * Y.y + z * Y.z, x * Z.x + y * Z.y + z * Z.z); }
  from(l, p = new THREE.Vector3()) { if (this.city) return p.copy(l); const { x, y, z } = l, X = this.x, Y = this.y, Z = this.z, o = this.o; return p.set(o.x + X.x * x + Y.x * y + Z.x * z, o.y + X.y * x + Y.y * y + Z.y * z, o.z + X.z * x + Y.z * y + Z.z * z); }
  into(v, o = new THREE.Vector3()) { if (this.city) return o.copy(v); const { x, y, z } = v, X = this.x, Y = this.y, Z = this.z; return o.set(x * X.x + y * X.y + z * X.z, x * Y.x + y * Y.y + z * Y.z, x * Z.x + y * Z.y + z * Z.z); }
  way(v, o = new THREE.Vector3()) { if (this.city) return o.copy(v); const { x, y, z } = v, X = this.x, Y = this.y, Z = this.z; return o.set(X.x * x + Y.x * y + Z.x * z, X.y * x + Y.y * y + Z.y * z, X.z * x + Y.z * y + Z.z * z); }
  // Follows the zero point of everything drawn
  place() { const O = U.uOrg.value; if (this.at.equals(O)) return; this.at.copy(O); const G = this.group; G.matrix.makeBasis(this.x, this.y, this.z).premultiply(M.makeTranslation(this.o.x - O.x, this.o.y - O.y, this.o.z - O.z)); G.matrixWorldNeedsUpdate = true; }
  // Whether a cell may be used at all
  room(i, j, k) { if (j < LOW || j > HIGH) return false; if (this.city) return Math.abs(i) < SQ - 60 && Math.abs(k) < SQ - 60 && this.g.city.plan.land(i + 0.5, k + 0.5) > 1.5; return Math.abs(i) <= WIDE && Math.abs(k) <= WIDE && !(this.b.sea && this.high(i, k) + this.o.distanceTo(this.b.c) - this.b.R < 0.5); }
  // ---- The ground as nature left it, in whole cells and at the corners ------------------------------------------------
  patch(cx, cz) {
    const q = col(cx, cz); let L = this.land.get(q); if (L) return L; const h = new Float32Array(289), t = new Int16Array(256), { b, o, x: X, y: Y, z: Z } = this; let y0 = 0;
    for (let k = 0; k <= 16; k++) { let y = y0; for (let i = 0; i <= 16; i++) { const x = cx * 16 + i, z = cz * 16 + k; for (let n = i || k ? 1 : 4; n >= 0; n--) { const px = o.x - b.c.x + X.x * x + Y.x * y + Z.x * z, py = o.y - b.c.y + X.y * x + Y.y * y + Z.y * z, pz = o.z - b.c.z + X.z * x + Y.z * y + Z.z * z, l = Math.hypot(px, py, pz); y += b.h(px / l, py / l, pz / l) + b.bulge(px / l, py / l, pz / l) + b.R - l; } h[k * 17 + i] = y; if (!i) y0 = y; } }
    for (let k = 0; k < 16; k++) for (let i = 0; i < 16; i++) { const c = k * 17 + i; t[k << 4 | i] = Math.round((h[c] + h[c + 1] + h[c + 17] + h[c + 18]) / 4); } this.land.set(q, L = { h, t }); return L;
  }
  top(i, k) { return this.level ? 0 : this.patch(i >> 4, k >> 4).t[(k & 15) << 4 | i & 15]; }
  high(i, k) { return this.level ? 0 : this.patch(i >> 4, k >> 4).h[(k & 15) * 17 + (i & 15)]; }
  // The ground between the corners. In the city it may have craters
  ground(x, z) { if (this.city) return this.g.ground.raw(x, z); if (this.level) return 0; const i = Math.floor(x), k = Math.floor(z), u = x - i, v = z - k; return lerp(lerp(this.high(i, k), this.high(i + 1, k), u), lerp(this.high(i, k + 1), this.high(i + 1, k + 1), u), v); }
  // ---- Cells ----------------------------------------------------------------------------------------------------------
  get(i, j, k) { const q = (((i >> 4) + 512) * 1024 + (j >> 4) + 512) * 1024 + (k >> 4) + 512; if (q !== this.lk) { this.lk = q; this.last = this.chunks.get(q) || null; } return this.last ? this.last.d[(j & 15) << 8 | (k & 15) << 4 | i & 15] : 0; }
  // Solid to whoever moves: a block of any kind, or soil. Soil only counts in and beside a pit, elsewhere the ground itself does that
  hard(i, j, k, pit) { const v = this.get(i, j, k); return v > WATER || v === 0 && pit && j < this.top(i, k); }
  open(i, j, k) { const v = this.get(i, j, k); return v === DUG || v === WATER || v === 0 && j >= this.top(i, k); } // air or water
  // Whether the ground is open here: something was dug out or put in where its surface was
  holed(i, k) { if (this.level) return this.get(i, -1, k) !== 0; const t = this.top(i, k); return this.get(i, t - 1, k) !== 0 || OPAQUE[this.get(i, t, k)] === 1; }
  pitBy(i, k) { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (this.holed(i + a, k + b)) return true; return false; }
  column(cx, cz, make) { const q = col(cx, cz); let c = this.cols.get(q); if (!c && make) this.cols.set(q, c = { tall: new Int16Array(256).fill(DEEP), cnt: new Uint16Array(256), hold: new Uint8Array(256) }); return c; }
  // The first cell that nothing dark hangs over
  roof(i, k) { const c = this.column(i >> 4, k >> 4), t = c ? c.tall[(k & 15) << 4 | i & 15] : DEEP; return this.holed(i, k) ? t : Math.max(t, this.top(i, k)); }
  held(i, k) { const c = this.column(i >> 4, k >> 4); return !!c && c.hold[(k & 15) << 4 | i & 15] > 0; }
  // Puts something into a cell and remembers what has to be drawn again. Returns what was there
  set(i, j, k, v) {
    const cx = i >> 4, cy = j >> 4, cz = k >> 4, q = key(cx, cy, cz); let c = this.chunks.get(q); if (!c) { if (!v) return 0; c = { cx, cy, cz, q, d: new Uint8Array(4096), n: 0 }; this.chunks.set(q, c); this.lk = -1; }
    const x = i & 15, y = j & 15, z = k & 15, o = y << 8 | z << 4 | x, was = c.d[o]; if (was === v) return was; const t = this.top(i, k), had = j < t + 2 && j > t - 3 && this.holed(i, k); c.d[o] = v; const d = (v ? 1 : 0) - (was ? 1 : 0); c.n += d; this.n += d; if (v === WATER) this.wet++; else if (was === WATER) this.wet--;
    const C = this.column(cx, cz, true), e = z << 4 | x; if (d && j < t + 3) { const w = C.cnt[e]; C.cnt[e] += d; if (!w !== !C.cnt[e]) this.hold(i, k, d); }
    if (OPAQUE[v] !== OPAQUE[was]) { const h = C.tall[e]; if (OPAQUE[v]) { if (j >= h) C.tall[e] = j + 1; } else if (j + 1 === h) { let q = j; while (q > this.box[1] - 1 && !OPAQUE[this.get(i, q - 1, k)]) q--; C.tall[e] = q > this.box[1] - 1 ? q : DEEP; } if (C.tall[e] !== h) { const a = Math.max(Math.min(h, C.tall[e]), t - 8, j - 64), b = Math.max(h, C.tall[e]); for (let s = (a >> 4); s <= b >> 4; s++) this.soon.add(key(cx, s, cz)); } this.moved(i, j, k); }
    if (GLOW[was]) this.lamps.delete(key(i, j, k)); if (GLOW[v]) { this.lamps.set(key(i, j, k), { i, j, k, r: GLOW[v] === 7 ? 6 : 9, f: null }); } if (GLOW[was] || GLOW[v]) this.near9(i, j, k);
    const B = this.box; if (v) { if (i < B[0]) B[0] = i; if (j < B[1]) B[1] = j; if (k < B[2]) B[2] = k; if (i + 1 > B[3]) B[3] = i + 1; if (j + 1 > B[4]) B[4] = j + 1; if (k + 1 > B[5]) B[5] = k + 1; }
    this.dirty.add(q); if (x === 0 || x === 15 || y === 0 || y === 15 || z === 0 || z === 15) for (let a = x ? 0 : -1; a <= (x === 15 ? 1 : 0); a++) for (let b = y ? 0 : -1; b <= (y === 15 ? 1 : 0); b++) for (let s = z ? 0 : -1; s <= (z === 15 ? 1 : 0); s++) if (a || b || s) this.dirty.add(key(cx + a, cy + b, cz + s));
    const now = j < t + 2 && j > t - 3 && this.holed(i, k); if (now !== had) { this.holes += now ? 1 : -1; this.g.build.hole(this, i, k, now); if (!this.level) for (let s = (t - 2) >> 4; s <= (t + 2) >> 4; s++) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) this.dirty.add(key((i + a) >> 4, s, (k + b) >> 4)); }
    return was;
  }
  // Round every column in use the ground keeps its shape
  hold(i, k, d) { for (let b = -2; b < 3; b++) for (let a = -2; a < 3; a++) this.column((i + a) >> 4, (k + b) >> 4, true).hold[((k + b) & 15) << 4 | (i + a) & 15] += d > 0 ? 1 : -1; }
  // ---- Lamps: light walks from cell to cell and grows weaker ------------------------------------------------------------
  near9(i, j, k) { for (let c = (k - 9) >> 4; c <= (k + 9) >> 4; c++) for (let b = (j - 9) >> 4; b <= (j + 9) >> 4; b++) for (let a = (i - 9) >> 4; a <= (i + 9) >> 4; a++) this.soon.add(key(a, b, c)); }
  // What was opened or shut since the last picture, as one box. Lamps that reach it shine anew
  moved(i, j, k) { const c = this.chg ??= [i, j, k, i, j, k]; if (i < c[0]) c[0] = i; if (j < c[1]) c[1] = j; if (k < c[2]) c[2] = k; if (i > c[3]) c[3] = i; if (j > c[4]) c[4] = j; if (k > c[5]) c[5] = k; }
  relight() { const c = this.chg; this.chg = null; for (const L of this.lamps.values()) { const r = L.r + 1; if (L.f && L.i > c[0] - r && L.i < c[3] + r && L.j > c[1] - r && L.j < c[4] + r && L.k > c[2] - r && L.k < c[5] + r) { L.f = null; this.near9(L.i, L.j, L.k); } } }
  flood(L) {
    const R = L.r, W = R * 2 + 1, seen = FL.fill(0, 0, W * W * W), Q = [], id = (x, y, z) => (y + R) * W * W + (z + R) * W + x + R; let head = 0; Q.push(0, 0, 0, 15); seen[id(0, 0, 0)] = 1; const step = 15 / (R + 1), out = [];
    while (head < Q.length) { const x = Q[head], y = Q[head + 1], z = Q[head + 2], s = Q[head + 3]; head += 4; out.push(x, y, z, Math.round(s)); if (s - step < 0.6) continue; for (let f = 0; f < 6; f++) { const a = x + DX[f], b = y + DY[f], c = z + DZ[f]; if (Math.abs(a) > R || Math.abs(b) > R || Math.abs(c) > R || seen[id(a, b, c)]) continue; seen[id(a, b, c)] = 1; const v = this.get(L.i + a, L.j + b, L.k + c); if (OPAQUE[v] || v === 0 && L.j + b < this.top(L.i + a, L.k + c)) continue; Q.push(a, b, c, s - step); } } return L.f = Int8Array.from(out);
  }
  // How bright each cell of a chunk is, a row more on every side. Null where no lamp reaches
  lights(cx, cy, cz) {
    let any = false; const X = cx * N - 1, Y = cy * N - 1, Z = cz * N - 1; for (const L of this.lamps.values()) { if (L.i + L.r < X || L.i - L.r > X + 17 || L.j + L.r < Y || L.j - L.r > Y + 17 || L.k + L.r < Z || L.k - L.r > Z + 17) continue; if (!any) { any = true; LT.fill(0); } const f = L.f || this.flood(L); for (let q = 0; q < f.length; q += 4) { const x = L.i + f[q] - X, y = L.j + f[q + 1] - Y, z = L.k + f[q + 2] - Z; if (x < 0 || y < 0 || z < 0 || x > 17 || y > 17 || z > 17) continue; const o = (y * 18 + z) * 18 + x; if (LT[o] < f[q + 3]) LT[o] = f[q + 3]; } } return any ? LT : null;
  }
  // ---- Roofs that were there before ---------------------------------------------------------------------------------------
  foot(i, j, k) { let h = -1; if (this.city) h = this.g.city.floor(i + 0.5, k + 0.5, j); else if (this.town) h = this.under(i + 0.5, j - 0.4, k + 0.5); const d = j - h; return h > 0.5 && d > 0 && d < 1.2 ? d + 0.02 : 0; }
  // The town's own roofs, in the frame of this place
  under(x, y, z) { const T = this.g.luna, l = T.to(this.from(A.set(x, y, z), A), TL), t = T.roof(l.x, l.y, l.z); return t > 0.05 ? t - PAVE + y - (l.y - PAVE) : -1; }
  // Whether something that was here before fills this cell
  taken(i, j, k) { if (this.city) return j >= 0 && (this.g.city.solid(i + 0.5, j + 0.5, k + 0.5) || !!this.g.wreck.inPiece(i + 0.5, j + 0.5, k + 0.5)); if (this.town) { const p = this.from(A.set(i + 0.5, j + 0.5, k + 0.5), TL); return this.g.luna.hits(p.x, p.y, p.z); } return false; }
  // Whether nothing from before stands anywhere in a box of cells
  bare(x0, y0, z0, x1, y1, z1) { if (y1 <= 0) return true; for (let z = z0; z < z1 + 8; z += 8) for (let x = x0; x < x1 + 8; x += 8) { const X = Math.min(x, x1), Z = Math.min(z, z1); if (this.city) { for (const b of this.g.city.at(X, Z) || []) if (b.x < x1 && b.x + b.w > x0 && b.z < z1 && b.z + b.d > z0 && b.h > y0) return false; } else if (this.under(X, 400, Z) >= 0) return false; } return !this.city || !this.g.wreck.pieces.length; }
  // ---- Standing and bumping -------------------------------------------------------------------------------------------------
  touches(a, b, pad) { const B = this.box; return Math.max(a.x, b.x) > B[0] - pad && Math.min(a.x, b.x) < B[3] + pad && Math.max(a.y, b.y) > B[1] - pad && Math.min(a.y, b.y) < B[4] + pad && Math.max(a.z, b.z) > B[2] - pad && Math.min(a.z, b.z) < B[5] + pad; }
  // The highest place to stand on in a column that is not above y: the top of a block, or the floor of a pit. DEEP if there is none
  floor(i, k, y) {
    const pit = this.holed(i, k), t = this.top(i, k), lo = Math.min(this.box[1], t) - 1; let j = Math.floor(y + 0.001) - 1, up = this.hard(i, j + 1, k, pit);
    while (j >= lo) { const q = key(i >> 4, j >> 4, k >> 4); if (!this.chunks.has(q) && !(pit && j < t)) { j = (j >> 4) * 16 - 1; up = false; continue; } const h = this.hard(i, j, k, pit); if (h && !up) return j + 1; up = h; j--; } return DEEP;
  }
  // Whether a body fits: x and z of its middle, from lo to hi metres high, r to each side
  fits(x, z, lo, hi, r, pit) { const a0 = Math.floor(x - r), a1 = Math.floor(x + r), c0 = Math.floor(z - r), c1 = Math.floor(z + r), b0 = Math.floor(lo), b1 = Math.floor(hi); for (let b = b0; b <= b1; b++) for (let c = c0; c <= c1; c++) for (let a = a0; a <= a1; a++) if (this.hard(a, b, c, pit)) return false; return true; }
  // A straight look through the cells. Returns the metres to the first block, or -1; out gets its cell and the side it was entered from
  look(o, d, max, out) {
    let i = Math.floor(o.x), j = Math.floor(o.y), k = Math.floor(o.z), t = 0, f = 1; const sx = d.x > 0 ? 1 : -1, sy = d.y > 0 ? 1 : -1, sz = d.z > 0 ? 1 : -1, ix = 1 / Math.max(1e-9, Math.abs(d.x)), iy = 1 / Math.max(1e-9, Math.abs(d.y)), iz = 1 / Math.max(1e-9, Math.abs(d.z)); let tx = (sx > 0 ? i + 1 - o.x : o.x - i) * ix, ty = (sy > 0 ? j + 1 - o.y : o.y - j) * iy, tz = (sz > 0 ? k + 1 - o.z : o.z - k) * iz;
    for (let n = 0; n < 4000 && t <= max; n++) {
      const v = this.get(i, j, k); if (v > WATER) { if (out) { out.i = i; out.j = j; out.k = k; out.v = v; out.f = f; out.s = f === 0 ? -sx : f === 1 ? -sy : -sz; } return t; }
      if (!this.last) { /* an empty chunk is crossed in one go */ const q = Math.min((sx > 0 ? (i >> 4) * 16 + 16 - o.x : o.x - (i >> 4) * 16) * ix, (sy > 0 ? (j >> 4) * 16 + 16 - o.y : o.y - (j >> 4) * 16) * iy, (sz > 0 ? (k >> 4) * 16 + 16 - o.z : o.z - (k >> 4) * 16) * iz) - 0.01; if (q > Math.min(tx, ty, tz) + 1) { t = q; i = Math.floor(o.x + d.x * t); j = Math.floor(o.y + d.y * t); k = Math.floor(o.z + d.z * t); tx = (sx > 0 ? i + 1 - o.x : o.x - i) * ix; ty = (sy > 0 ? j + 1 - o.y : o.y - j) * iy; tz = (sz > 0 ? k + 1 - o.z : o.z - k) * iz; continue; } }
      if (tx < ty && tx < tz) { t = tx; tx += ix; i += sx; f = 0; } else if (ty < tz) { t = ty; ty += iy; j += sy; f = 1; } else { t = tz; tz += iz; k += sz; f = 2; }
    } return -1;
  }
  // The same for whoever builds: blocks and the ground. Returns the metres, or -1; out gets the cell, the side it was entered from (axis f, which way s) and whether it is soil
  aim(o, d, max, out) {
    let i = Math.floor(o.x), j = Math.floor(o.y), k = Math.floor(o.z), t = 0, f = 1; const sx = d.x > 0 ? 1 : -1, sy = d.y > 0 ? 1 : -1, sz = d.z > 0 ? 1 : -1, ix = 1 / Math.max(1e-9, Math.abs(d.x)), iy = 1 / Math.max(1e-9, Math.abs(d.y)), iz = 1 / Math.max(1e-9, Math.abs(d.z)); let tx = (sx > 0 ? i + 1 - o.x : o.x - i) * ix, ty = (sy > 0 ? j + 1 - o.y : o.y - j) * iy, tz = (sz > 0 ? k + 1 - o.z : o.z - k) * iz; const hit = (j, soil, f, s, t) => { out.i = i; out.j = j; out.k = k; out.soil = soil; out.f = f; out.s = s; return t; };
    for (let n = 0; n < 400 && t <= max; n++) {
      const v = this.get(i, j, k), t1 = Math.min(tx, ty, tz), side = f === 0 ? -sx : f === 1 ? -sy : -sz; if (v > WATER) return hit(j, false, f, side, t);
      if (v === 0) { const T = this.top(i, k); if (this.holed(i, k)) { if (j < T) return hit(j, true, f, side, t); } else if (j < T + 16 && j > T - 16) { const x0 = o.x + d.x * t, y0 = o.y + d.y * t, z0 = o.z + d.z * t, a = y0 - this.ground(x0, z0); if (a < -0.04 && n > 0) return hit(Math.min(j, T - 1), true, f, side, t); const b = o.y + d.y * t1 - this.ground(o.x + d.x * t1, o.z + d.z * t1); if (b <= 0) return hit(T - 1, true, 1, 1, lerp(t, t1, clamp(a / ((a - b) || 1)))); } }
      if (tx < ty && tx < tz) { t = tx; tx += ix; i += sx; f = 0; } else if (ty < tz) { t = ty; ty += iy; j += sy; f = 1; } else { t = tz; tz += iz; k += sz; f = 2; }
    } return -1;
  }
  // Metres along a line until it enters the space in use, or -1
  enters(o, d, max) { const B = this.box; let a = 0, b = max; for (const [p, q, lo, hi] of [[o.x, d.x, B[0], B[3]], [o.y, d.y, B[1], B[4]], [o.z, d.z, B[2], B[5]]]) { if (Math.abs(q) < 1e-9) { if (p < lo || p > hi) return -1; continue; } const u = (lo - p) / q, v = (hi - p) / q; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); } return a <= b ? a : -1; }
  // ---- Drawing ------------------------------------------------------------------------------------------------------------------
  // Draws again what changed, for at most ms. Chunks that only changed their light can wait
  flush(ms, near) {
    if (this.chg) { if (this.lamps.size) this.relight(); this.chg = null; } if (!this.dirty.size && !this.soon.size) return false; const t0 = performance.now(); let first = true;
    for (const L of [this.dirty, this.soon]) { const Q = L.size > 1 && near ? [...L].sort((a, b) => this.off(a, near) - this.off(b, near)) : L; for (const q of Q) { if (!first && performance.now() - t0 > ms) return true; L.delete(q); this.soon.delete(q); const c = this.chunks.get(q); if (!c) continue; show(this.group, c, this, this.order); first = false; if (!c.n && !c.solid && !c.glass && !c.water) { this.chunks.delete(q); this.lk = -1; } } } return this.dirty.size > 0;
  }
  off(q, l) { return Math.hypot((Math.floor(q / 1048576) - 512) * 16 + 8 - l.x, (Math.floor(q / 1024) % 1024 - 512) * 16 + 8 - l.y, (q % 1024 - 512) * 16 + 8 - l.z); }
  redraw() { for (const q of this.chunks.keys()) this.dirty.add(q); }
  // ---- Kept between visits: every chunk as runs of the same cell ---------------------------------------------------------------------
  save() {
    const c = []; for (const q of this.chunks.values()) { if (!q.n) continue; let s = ''; const d = q.d; for (let i = 0; i < 4096;) { const v = d[i]; let n = 1; while (i + n < 4096 && d[i + n] === v) n++; i += n; while (n > 0) { const m = Math.min(n, 255); s += String.fromCharCode(m, v); n -= m; } } c.push([q.cx, q.cy, q.cz, btoa(s)]); }
    const a = (v) => [v.x, v.y, v.z]; return { ...(this.city ? { city: 1 } : { b: this.b.key, o: a(this.o), x: a(this.x), y: a(this.y), level: this.level ? 1 : 0, town: this.town ? 1 : 0, soil: this.soil, sink: this.sink }), c };
  }
  load(L) { for (const [cx, cy, cz, t] of L) { const s = atob(t); let i = 0; for (let q = 0; q + 1 < s.length; q += 2) { const n = s.charCodeAt(q), v = s.charCodeAt(q + 1); if (v) for (let m = 0; m < n && i + m < 4096; m++) { const o = i + m; this.set(cx * 16 + (o & 15), cy * 16 + (o >> 8), cz * 16 + (o >> 4 & 15), v); } i += n; } } }
  // Every cell in use
  *cells() { for (const c of [...this.chunks.values()]) if (c.n) for (let o = 0; o < 4096; o++) if (c.d[o]) yield [c.cx * 16 + (o & 15), c.cy * 16 + (o >> 8), c.cz * 16 + (o >> 4 & 15), c.d[o]]; }
}
const LT = new Uint8Array(5832), FL = new Uint8Array(19 * 19 * 19), DX = [1, -1, 0, 0, 0, 0], DY = [0, 0, 1, -1, 0, 0], DZ = [0, 0, 0, 0, 1, -1], TL = new THREE.Vector3();
// A frame for a new place outside the city. p: where, on or above the ground; way: which way they look
export function frame(g, b, p, way) {
  if (b === bodies.moon && g.luna) { const T = g.luna, l = T.to(p); if (Math.hypot(l.x, l.z) < 1425 && l.y < 700) { const o = T.from(new THREE.Vector3(Math.round(l.x), PAVE, Math.round(l.z))), y = o.clone().sub(b.c).normalize(), x = T.x.clone().addScaledVector(y, -T.x.dot(y)).normalize(); return { b, o, x, y, z: new THREE.Vector3().crossVectors(x, y), level: true, town: true, soil: 2, sink: 0.1 }; } }
  const y = p.clone().sub(b.c).normalize(), h = b.h(y.x, y.y, y.z) + b.bulge(y.x, y.y, y.z), z = way.clone().negate().addScaledVector(y, way.dot(y)); if (z.lengthSq() < 0.01) z.set(1, 0, 0).addScaledVector(y, -y.x); z.normalize(); const x = new THREE.Vector3().crossVectors(y, z); return { b, o: y.clone().multiplyScalar(b.R + h).add(b.c), x, y, z, soil: b === bodies.earth ? 1 : b === bodies.moon ? 2 : 3 };
}
void TOWN;
