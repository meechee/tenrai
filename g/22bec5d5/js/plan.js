// Where everything in the city goes: streets, river, bay, parks, districts and the lots buildings stand on
import * as THREE from 'three'; import { dataTex } from './gl.js'; import { rng, noise2, fbm2, clamp, smooth, lerp } from './util.js';
export const HALF = 4096;
const RIVER = [[-1750, -4400], [-1500, -3300], [-1050, -2300], [-820, -1500], [-560, -800], [-520, -100], [-700, 600], [-720, 1250], [-480, 1850], [-420, 2700], [-420, 3600]], RW = 58;
// Tall clusters: x, z, radius, height
const PEAKS = [[260, -260, 520, 250], [420, 160, 300, 190], [-1650, -520, 420, 185], [1080, 1750, 330, 150], [1750, -420, 300, 120], [-1500, 1500, 300, 110]];
// A smooth path through the river's bends
const curve = []; for (let i = 0; i < RIVER.length - 1; i++) { const p = [RIVER[Math.max(0, i - 1)], RIVER[i], RIVER[i + 1], RIVER[Math.min(RIVER.length - 1, i + 2)]]; for (let k = 0; k < 8; k++) { const t = k / 8, c = (a, b, d, e) => 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); curve.push([c(p[0][0], p[1][0], p[2][0], p[3][0]), c(p[0][1], p[1][1], p[2][1], p[3][1])]); } } curve.push(RIVER.at(-1));
// The river runs north to south, so where it is can be looked up by z
const FX = new Float32Array(1001), FS = new Float32Array(1001); { let k = 0; for (let i = 0; i <= 1000; i++) { const z = -4400 + i * 8; while (k < curve.length - 2 && curve[k + 1][1] < z) k++; const a = curve[k], b = curve[k + 1]; FX[i] = lerp(a[0], b[0], clamp((z - a[1]) / (b[1] - a[1]))); } for (let n = 0; n < 6; n++) for (let i = 1; i < 1000; i++) FX[i] = (FX[i - 1] + FX[i] * 2 + FX[i + 1]) / 4; for (let i = 0; i <= 1000; i++) { const g = (FX[Math.min(1000, i + 1)] - FX[Math.max(0, i - 1)]) / 16; FS[i] = 1 / Math.sqrt(1 + g * g); } }
export const PARK = { x: 1010, z: 640, a: 330, b: 250 }, GARDEN = { x: -1180, z: 420, a: 130, b: 130 };
export class Plan {
  constructor(seed = 11) {
    const R = this.R = rng(seed); this.river = curve; this.rw = RW; const line = (lo, hi) => { const L = []; let p = lo, i = 0; while (p < hi) { const av = i % 4 === 2; L.push({ c: p, w: av ? 13 : R.r(6.2, 8), av, h: R() }); const near = Math.abs(p) < 1100; p += (av ? 13 : 7) + (near ? R.r(78, 118) : R.r(92, 142)) + 8; i++; } return L; };
    this.X = line(-3560, 3560); this.Z = line(-3560, 2560); this.bake();
  }
  // Metres to the nearest water: positive on land
  land(x, z) { const q = clamp((z + 4400) / 8, 0, FX.length - 2.001), i = Math.floor(q), f = q - i, fx = FX[i] + (FX[i + 1] - FX[i]) * f, sl = FS[i] + (FS[i + 1] - FS[i]) * f, w = RW + 10 * Math.sin(z * 0.002) + smooth(1500, 2600, z) * 60; return Math.min(Math.abs(x - fx) * sl - w, this.shore(x) - z); }
  shore(x) { return 2420 + 150 * Math.sin(x * 0.0013 + 0.6) + 60 * Math.sin(x * 0.0041) - smooth(1500, 3200, Math.abs(x + 300)) * 240; }
  park(x, z) { const q = (P, r) => { const dx = Math.abs(x - P.x) - P.a + r, dz = Math.abs(z - P.z) - P.b + r; return -(Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0) - r); }; return Math.max(q(PARK, 20), q(GARDEN, 20)); }
  urban(x, z) { const a = Math.atan2(z, x), r = 3060 + 330 * noise2(Math.cos(a) * 2.1 + 5, Math.sin(a) * 2.1) + 120 * noise2(Math.cos(a) * 7, Math.sin(a) * 7 + 3); return r - Math.hypot(x * 0.94, z); }
  tall(x, z) { let h = 13 + 9 * noise2(x * 0.004, z * 0.004); for (const p of PEAKS) { const d = Math.hypot(x - p[0], z - p[1]) / p[2]; h += p[3] * Math.exp(-d * d); } const d = Math.hypot(x, z); h += 26 * smooth(2100, 900, d); return h; }
  zone(x, z) { const d = Math.hypot(x, z); if (Math.hypot(x - 1900, z + 1500) < 520) return 'old'; if (z > 1700 && x > 1500) return 'dock'; if (z > 1500 && x < -1000) return 'dock'; if (Math.hypot((x - 180) * 0.7, z - 1050) < 400 || Math.hypot(x + 1250, z + 900) < 230) return 'neon'; if (this.tall(x, z) > 78) return 'core'; if (d < 2050) return 'mid'; return 'low'; }
  bake() {
    const n = 1024, k = HALF * 2 / n, d = new Uint16Array(n * n * 4), h = THREE.DataUtils.toHalfFloat, c = (v) => h(clamp(v, -400, 400));
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + 0.5) * k - HALF, z = (j + 0.5) * k - HALF, o = (j * n + i) * 4; d[o] = c(this.land(x, z)); d[o + 1] = c(this.park(x, z)); d[o + 2] = c(this.urban(x, z)); d[o + 3] = c(this.zoneTone(x, z)); }
    this.tex = dataTex(d, n, n, THREE.RGBAFormat, THREE.HalfFloatType, THREE.LinearFilter);
    const m = 2048, r = new Float32Array(m * 2 * 4); for (const [row, L] of [[0, this.X], [1, this.Z]]) { let q = 0; for (let i = 0; i < m; i++) { const p = (i + 0.5) * (HALF * 2 / m) - HALF; while (q < L.length - 1 && Math.abs(L[q + 1].c - p) < Math.abs(L[q].c - p)) q++; const o = (row * m + i) * 4; r[o] = L[q].c; r[o + 1] = L[q].w; r[o + 2] = L[q].h + (L[q].av ? 1 : 0); r[o + 3] = q; } }
    this.roadTex = dataTex(r, m, 2, THREE.RGBAFormat, THREE.FloatType);
  }
  zoneTone(x, z) { const k = this.zone(x, z); return k === 'neon' ? 3 : k === 'core' ? 2 : k === 'dock' ? 4 : k === 'old' ? 5 : k === 'mid' ? 1 : 0; }
  // Which street, if any, a place is on
  road(x, z) { let a = null, b = null; for (const r of this.X) if (Math.abs(x - r.c) < r.w) { a = r; break; } for (const r of this.Z) if (Math.abs(z - r.c) < r.w) { b = r; break; } return a || b ? { x: a, z: b } : null; }
  *blocks() { for (let i = 0; i < this.X.length - 1; i++) for (let j = 0; j < this.Z.length - 1; j++) { const a = this.X[i], b = this.X[i + 1], c = this.Z[j], d = this.Z[j + 1]; yield { i, j, x0: a.c + a.w, x1: b.c - b.w, z0: c.c + c.w, z1: d.c - d.w }; } }
}
