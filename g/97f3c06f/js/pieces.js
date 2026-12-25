// Ready-made pieces: a house, a tower, a pool, a dome for the Moon and a few smaller things, all put together from the same blocks one places by hand.
// A piece is drawn up in its own frame: x to the right, y up from the ground (-1 is the ground's top layer), z away from whoever builds, with 0 nearest to them
import { DUG, WATER } from './blocks.js';
const AIR = DUG, STONE = 3, WHITE = 6, PLANK = 7, TIMBER = 8, BLUE = 9, RED = 10, TILE = 11, MARBLE = 12, STEEL = 13, GLASS = 15, WINDOW = 16, LAMP = 17, NEON = 18, GRASS = 19, HEDGE = 27, CONCRETE = 5, BRICK = 4, ROCK = 22;
const ID = (x, y, z) => (y + 60) * 65536 + (x + 128) * 256 + z + 20;
class Plan {
  constructor() { this.c = new Map(); this.under = []; }
  set(x, y, z, v) { this.c.set(ID(x, y, z), [x, y, z, v]); }
  is(x, y, z) { return this.c.get(ID(x, y, z))?.[3] ?? 0; }
  box(x0, y0, z0, x1, y1, z1, v) { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.set(x, y, z, v); }
  ring(x0, y, z0, x1, z1, v) { for (let x = x0; x <= x1; x++) { this.set(x, y, z0, v); this.set(x, y, z1, v); } for (let z = z0; z <= z1; z++) { this.set(x0, y, z, v); this.set(x1, y, z, v); } }
  // From the lowest layer upward, so that a piece grows out of the ground
  get list() { return [...this.c.values()].sort((a, b) => a[1] - b[1]); }
}
const rnd = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function tree(P, x, y, z, h, r) { for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) for (let i = -r; i <= r; i++) { const d = Math.hypot(i, j * 1.15, k); if (d < r + 0.35 && (d < r - 0.6 || rnd(x + i, y + j, z + k) > 0.22)) P.set(x + i, y + h + j, z + k, HEDGE); } for (let j = 0; j < h; j++) P.set(x, y + j, z, TIMBER); }
// Kinds. sizes: what + and - run through; mat: what it is made of unless told otherwise; far: how far away it is held
export const PIECES = {
  house: { name: 'House', mat: WHITE, sizes: ['Small', 'Medium', 'Large'], make(s, m, moon) {
    const P = new Plan(), hw = [3, 4, 6][s], d = [7, 9, 11][s], H = [3, 3, 7][s], mid = (d + 1) / 2, base = moon ? ROCK : STONE, roof = m === BLUE ? RED : BLUE;
    P.box(-hw, -1, 1, hw, -1, d, PLANK); P.ring(-hw, -1, 1, hw, d, base); P.set(0, -1, 0, base); P.box(-hw + 1, 0, 2, hw - 1, H, d - 1, AIR); for (let y = 0; y < H; y++) { P.ring(-hw, y, 1, hw, d, m); for (const x of [-hw, hw]) for (const z of [1, d]) P.set(x, y, z, TIMBER); }
    if (H > 3) { P.box(-hw + 1, 3, 2, hw - 1, 3, d - 1, PLANK); P.ring(-hw, 3, 1, hw, d, TIMBER); for (let i = 0; i < 4; i++) { P.box(-hw + 1 + i, 0, d - 1, -hw + 1 + i, i, d - 1, PLANK); if (i < 3) P.set(-hw + 1 + i, 3, d - 1, AIR); } P.set(-hw + 1, 3, d - 1, AIR); }
    const pane = (x, y, z) => P.set(x, y, z, WINDOW); for (let f = 0; f < H; f += 4) { const y = f + 1; for (let x = 2; x < hw; x++) if (hw < 6 || x !== 3) { pane(x, y, 1); pane(-x, y, 1); } if (f) pane(0, y, 1); for (let x = 1; x < hw; x += 1) if (x % 3 || hw < 6) { pane(x, y, d); pane(-x, y, d); } for (let z = 3; z <= d - 2; z++) if (z !== mid || d < 8) { pane(-hw, y, z); pane(hw, y, z); } }
    P.set(0, 0, 1, AIR); P.set(0, 1, 1, AIR); P.set(0, 2, 1, LAMP);
    for (let z = 0; z <= d + 1; z++) { const r = Math.min(z, d + 1 - z), y = H - 1 + r; for (let x = -hw - 1; x <= hw + 1; x++) { P.set(x, y, z, roof); if (r > 1) P.set(x, y - 1, z, Math.abs(x) < hw ? PLANK : Math.abs(x) === hw ? m : roof); } if (r > 1) for (let q = H; q < y - 1; q++) { P.set(-hw, q, z, m); P.set(hw, q, z, m); P.box(-hw + 1, q, z, hw - 1, q, z, AIR); } }
    if (mid > 3) for (const x of [-hw, hw]) P.set(x, H, mid, WINDOW); P.box(-hw + 1, H, mid, hw - 1, H, mid, TIMBER); for (const x of hw > 4 ? [-3, 3] : [0]) { P.set(x, H - 1, mid, LAMP); if (H > 3) P.set(x, 2, mid, LAMP); }
    if (s) { const t = H - 1 + Math.min(d - 1, 2) + 1; P.box(hw - 1, t, d - 1, hw - 1, H + mid + 1, d - 1, BRICK); } if (!moon) for (let x = 2; x <= hw; x++) { P.set(x, 0, 0, HEDGE); P.set(-x, 0, 0, HEDGE); } P.floor = [-hw, 1, hw, d, base]; return P;
  } },
  tower: { name: 'Tower', mat: WHITE, floors: [2, 60, 12], make(n, m, moon) {
    const P = new Plan(), out = (f) => (n > 9 && f >= Math.round(n * 0.72) ? 1 : 0), HW = 6, D = 13;
    for (let f = 0; f < n; f++) { const q = out(f), hw = HW - q, z0 = q, z1 = D - 1 - q, y = f * 4, mx = (z0 + z1) / 2; P.box(-HW + (f ? out(f - 1) : 0), y - 1, f ? out(f - 1) : 0, HW - (f ? out(f - 1) : 0), y - 1, D - 1 - (f ? out(f - 1) : 0), f ? CONCRETE : MARBLE); if (f) P.ring(-HW + out(f - 1), y - 1, out(f - 1), HW - out(f - 1), D - 1 - out(f - 1), m);
      if (f && q !== out(f - 1)) for (let i = -HW; i <= HW; i++) { P.set(i, y, 0, HEDGE); P.set(i, y, D - 1, HEDGE); P.set(-HW, y, i + HW, HEDGE); P.set(HW, y, i + HW, HEDGE); }
      P.box(-hw + 1, y, z0 + 1, hw - 1, y + 2, z1 - 1, AIR); for (let j = 0; j < 3; j++) { for (let x = -hw; x <= hw; x++) for (const z of [z0, z1]) P.set(x, y + j, z, Math.abs(x) === hw || (Math.abs(x) % 3 === 0 && x) ? m : GLASS); for (let z = z0; z <= z1; z++) for (const x of [-hw, hw]) P.set(x, y + j, z, z === z0 || z === z1 || (Math.abs(z - mx) % 3 === 0 && z !== mx) ? m : GLASS); }
      if (f) P.box(-1, y - 1, mx - 1, 1, y - 1, mx + 1, AIR); for (const x of [-3, 3]) P.set(x, y + 2, mx, LAMP); if (!f) { P.box(-1, 0, 0, 1, 1, 0, AIR); P.box(-1, 2, 0, 1, 2, 0, m); P.set(0, 2, 0, LAMP); } }
    const q = out(n - 1), hw = HW - q, y = n * 4, z1 = D - 1 - q; P.box(-hw, y - 1, q, hw, y - 1, z1, m); P.ring(-hw, y, q, hw, z1, m); P.box(-hw + 1, y, q + 1, hw - 1, y, z1 - 1, AIR); if (n > 5) { const cz = z1 - 3, t = 3 + Math.round(n / 5); P.box(-2, y, cz - 1, 2, y + 1, cz + 1, CONCRETE); P.box(0, y + 2, cz, 0, y + 1 + t, cz, STEEL); P.set(0, y + 2 + t, cz, NEON); for (const x of [-hw, hw]) for (const z of [q, z1]) P.set(x, y + 1, z, LAMP); }
    P.floor = [-HW, 0, HW, D - 1, moon ? ROCK : CONCRETE]; return P;
  } },
  pool: { name: 'Pool', mat: MARBLE, sizes: ['Small', 'Medium', 'Large'], make(s, m, moon) {
    const P = new Plan(), hw = [3, 5, 8][s], l = [5, 9, 14][s], d = [2, 3, 4][s]; P.box(-hw - 1, -d - 1, 0, hw + 1, -d - 1, l + 1, TILE); for (let y = -d; y < -1; y++) P.ring(-hw - 1, y, 0, hw + 1, l + 1, TILE); P.ring(-hw - 1, -1, 0, hw + 1, l + 1, m); P.box(-hw, -d, 1, hw, -1, l, WATER); if (d > 2) for (let i = 1; i < d; i++) P.box(-hw, -d, i, hw, -1 - i, i, TILE);
    for (let z = 3; z < l; z += 4) for (const x of [-hw - 1, hw + 1]) P.set(x, -2, z, LAMP); P.box(-hw - 1, 0, 0, hw + 1, 1, l + 1, AIR); P.floor = [-hw - 1, 0, hw + 1, l + 1, moon ? ROCK : STONE]; P.deep = -d - 1; return P;
  } },
  dome: { name: 'Dome', mat: STEEL, sizes: ['Small', 'Medium', 'Large'], make(s, m) {
    const P = new Plan(), R = [5, 7, 10][s], cz = R + 2; for (let z = -R; z <= R; z++) for (let x = -R; x <= R; x++) { const r = Math.hypot(x, z); if (r > R + 0.5) continue; P.set(x, -1, cz + z, r > R - 0.6 ? m : r < 2.8 ? GRASS : (x + z) & 1 ? CONCRETE : MARBLE); for (let y = 0; y <= R; y++) { const q = Math.hypot(x, y + 0.2, z); if (q < R - 0.5) P.set(x, y, cz + z, AIR); else if (q < R + 0.5) P.set(x, y, cz + z, !y || !x || !z || Math.abs(x) === Math.abs(z) ? m : GLASS); } }
    for (let z = 0; z <= 2; z++) { P.box(-1, -1, z, 1, -1, z, m); for (const x of [-1, 1]) P.box(x, 0, z, x, 2, z, m); P.set(0, 2, z, z ? m : LAMP); P.set(0, 0, z, AIR); P.set(0, 1, z, AIR); } P.set(0, 0, 3, AIR); P.set(0, 1, 3, AIR); tree(P, 0, 0, cz, s ? 4 : 2, s ? 2 : 1); const a = R - 2; for (const [x, z] of [[a, 0], [-a, 0], [0, a]]) { P.set(x, 0, cz + z, m); P.set(x, 1, cz + z, LAMP); }
    P.floor = [-R, 2, R, cz + R, ROCK]; return P;
  } },
  stairs: { name: 'Stairs', mat: STONE, floors: [2, 60, 6], word: 'steps', make(n, m) { const P = new Plan(); for (let i = 0; i < n; i++) for (let x = -1; x <= 1; x++) { P.set(x, i, i, m); if (i) P.set(x, i - 1, i, m); P.set(x, i + 1, i, AIR); P.set(x, i + 2, i, AIR); } return P; } },
  tree: { name: 'Tree', mat: 0, sizes: ['Small', 'Medium', 'Large'], make(s) { const P = new Plan(); tree(P, 0, 0, s + 1, [3, 5, 7][s], [1, 2, 3][s]); return P; } },
  post: { name: 'Lamp post', mat: STEEL, floors: [2, 12, 4], word: 'high', make(n, m) { const P = new Plan(); for (let i = 0; i < n - 1; i++) P.set(0, i, 0, m); P.set(0, n - 1, 0, LAMP); return P; } },
};
