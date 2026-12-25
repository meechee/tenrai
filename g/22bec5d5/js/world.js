// The bodies you can fly to, and how high their ground is. Heights are written twice, here and in GLSL, and must agree
import * as THREE from 'three'; import { RE, SEA } from './gl.js'; import { n3, fbm, ridged, craters, NOISE } from './noise.js'; import { smooth, clamp, lerp } from './util.js';
const dir = (x, y, z) => { const l = Math.hypot(x, y, z); return new THREE.Vector3(x / l, y / l, z / l); };
export const SQ = 3950; // half the side of the square the city's own ground covers
const EC = new THREE.Vector3(0, -RE + SEA, 0), MR = 160000, MC = dir(-0.42, 0.62, -0.66).multiplyScalar(6e6).add(EC), KR = 330000, KC = dir(0.50, 0.17, -0.85).multiplyScalar(2.1e7).add(EC);
export const MAXD = 40; // craters you can make on the Moon and beyond
const shore = (x) => 2420 + 150 * Math.sin(x * 0.0013 + 0.6) + 60 * Math.sin(x * 0.0041) - smooth(1500, 3200, Math.abs(x + 300)) * 240;
export const EARTH_H = /* glsl */`
float shoreOf(float x) { return 2420.0 + 150.0 * sin(x * 0.0013 + 0.6) + 60.0 * sin(x * 0.0041) - smoothstep(1500.0, 3200.0, abs(x + 300.0)) * 240.0; }
float riverOf(vec2 q) { float t = -q.y; return abs(q.x + 1750.0 + 700.0 * sin((t - 4400.0) * 0.00042) * smoothstep(4400.0, 9000.0, t)) - 66.0 + smoothstep(15000.0, 19000.0, t) * 4000.0; }
float bulge(vec3 d) { if (d.y < 0.5) return 0.0; float r = length(d.xz) * ${RE}.0; return r * r / ${RE * 2}.0 * (1.0 - smoothstep(4600.0, 16000.0, r)); }
// d: way from the centre. gap: how far apart samples are, in metres. Returns metres above the sea; aux: how wet the land is
float bodyH(vec3 d, float gap, out float aux) {
  vec2 q = d.xz * ${RE}.0; float r = length(q), near = d.y > 0.0 ? 1.0 - smoothstep(50000.0, 120000.0, r) : 0.0; vec3 p = d * 1.9 + vec3(3.1, 7.7, 1.3); float L = log2(max(1.0, 300000.0 / gap));
  vec3 w = vec3(n3(p * 2.1, 5u), n3(p * 2.1 + 9.2, 5u), n3(p * 2.1 - 4.1, 5u)); float c = fbmL(p + w * 0.45, min(L, 7.0), 11u) * 1.3 + 0.03; aux = 0.5 + n3(p * 2.7 + w + 21.0, 8u) * 0.9;
  vec3 km = d * ${RE / 1000}.0; float wob = 0.0;
  if (near > 0.0) { wob = fbmL(km * 0.11, min(L - 4.0, 6.0), 21u); float l = shoreOf(clamp(q.x, -5000.0, 5000.0)) - q.y + wob * r * 1.1 * smoothstep(4300.0, 15000.0, r); c = mix(c, clamp(l / 60000.0, -0.6, 0.6), near); aux = mix(aux, 0.72, near); }
  if (c < 0.0) return max(c * 16000.0, -900.0);
  float nw = r > 1.0 ? dot(q / r, vec2(-0.55, -0.83)) : 0.0; float mm = smoothstep(0.02, 0.34, n3(km * 0.019 + 5.0, 31u) * 0.9 + min(c, 0.3) * 0.5); mm = mix(mm, smoothstep(5600.0, 13500.0, r) * smoothstep(-0.35, 0.45, nw + wob * 0.8) * 0.92, near) * smoothstep(0.0, 0.075, c);
  float h = 5.0 + 70.0 * smoothstep(0.0, 0.25, c) + 34.0 * smoothstep(0.0, 0.05, c) * (0.5 + fbmL(km * 0.42, min(L - 6.0, 5.0), 41u));
  if (mm > 0.0) { float m = ridgedL(km * 0.10 + w * 0.6, max(1.0, min(L - 4.2, 8.0)), 51u); h += pow(m, 1.45) * 4300.0 * mm; }
  if (near > 0.0) { h = mix(5.3, h, smoothstep(4300.0, 7600.0, r)); float rv = riverOf(q); if (rv < 5200.0 && q.y < -3000.0) h = min(h, mix(max(rv, -8.0) * 0.12 - 0.5 + max(rv, 0.0) * max(rv, 0.0) * 0.00005, h, smoothstep(500.0, 5200.0, rv)));
    float e = max(abs(q.x), abs(q.y)); h = mix(-8.0, h, smoothstep(${SQ - 170}.0, ${SQ}.0, e)); }
  return h; }
`;
export function earthH(dx, dy, dz) {
  const qx = dx * RE, qz = dz * RE, r = Math.hypot(qx, qz), near = dy > 0 ? 1 - smooth(50000, 120000, r) : 0, px = dx * 1.9 + 3.1, py = dy * 1.9 + 7.7, pz = dz * 1.9 + 1.3;
  const wx = n3(px * 2.1, py * 2.1, pz * 2.1, 5), wy = n3(px * 2.1 + 9.2, py * 2.1 + 9.2, pz * 2.1 + 9.2, 5), wz = n3(px * 2.1 - 4.1, py * 2.1 - 4.1, pz * 2.1 - 4.1, 5); let c = near < 1 ? fbm(px + wx * 0.45, py + wy * 0.45, pz + wz * 0.45, 7, 11) * 1.3 + 0.03 : 0, wob = 0; const k = RE / 1000, kx = dx * k, ky = dy * k, kz = dz * k;
  if (near > 0) { wob = fbm(kx * 0.11, ky * 0.11, kz * 0.11, 6, 21); const l = shore(clamp(qx, -5000, 5000)) - qz + wob * r * 1.1 * smooth(4300, 15000, r); c = lerp(c, clamp(l / 60000, -0.6, 0.6), near); }
  if (c < 0) return Math.max(c * 16000, -900); const nw = r > 1 ? (qx * -0.55 + qz * -0.83) / r : 0; let mm = smooth(0.02, 0.34, n3(kx * 0.019 + 5, ky * 0.019 + 5, kz * 0.019 + 5, 31) * 0.9 + Math.min(c, 0.3) * 0.5); mm = lerp(mm, smooth(5600, 13500, r) * smooth(-0.35, 0.45, nw + wob * 0.8) * 0.92, near) * smooth(0, 0.075, c);
  let h = 5 + 70 * smooth(0, 0.25, c) + 34 * smooth(0, 0.05, c) * (0.5 + fbm(kx * 0.42, ky * 0.42, kz * 0.42, 5, 41)); if (mm > 0) { const m = ridged(kx * 0.10 + wx * 0.6, ky * 0.10 + wy * 0.6, kz * 0.10 + wz * 0.6, 8, 51); h += Math.pow(m, 1.45) * 4300 * mm; }
  if (near > 0) { h = lerp(5.3, h, smooth(4300, 7600, r)); const t = -qz, rv = Math.abs(qx + 1750 + 700 * Math.sin((t - 4400) * 0.00042) * smooth(4400, 9000, t)) - 66 + smooth(15000, 19000, t) * 4000; if (rv < 5200 && qz < -3000) h = Math.min(h, lerp(Math.max(rv, -8) * 0.12 - 0.5 + Math.max(rv, 0) ** 2 * 0.00005, h, smooth(500, 5200, rv))); h = lerp(-8, h, smooth(SQ - 170, SQ, Math.max(Math.abs(qx), Math.abs(qz)))); }
  return h;
}
const bulge = (dx, dy, dz) => { if (dy < 0.5) return 0; const r = Math.hypot(dx, dz) * RE; return r * r / (RE * 2) * (1 - smooth(4600, 16000, r)); };
// Mangetsu City stands on the floor of a wide crater, on the side of the Moon from which Earth hangs low over the rim. The ground there is made level
export const TOWN = { n: new THREE.Vector3(0.9749, 0.1958, 0.1056).normalize(), r: 1480, f: 0 }, T3 = (a, b, x) => smooth(a, b, x);
// Three steps of rock round the town, their edges cut into bays and buttresses. t: metres from its middle
function bowl(x, y, z, t) { if (t < 1440) return 0; const a = n3(x * 533, y * 533, z * 533, 91), b = n3(x * 1900, y * 1900, z * 1900, 92), c = n3(x * 6100, y * 6100, z * 6100, 93), s = t + 78 * a + 34 * b + 13 * c; return (62 * T3(1550, 1598, s) + 58 * T3(1690, 1742, s) + 84 * T3(1836, 1916, s) * (1 + 0.5 * b + 0.4 * a)) * (1 - T3(1960, 3300, t)); }
export const BOWL = /* glsl */`float bowl(vec3 d, float t) { if (t < 1440.0) return 0.0; float a = n3(d * 533.0, 91u), b = n3(d * 1900.0, 92u), c = n3(d * 6100.0, 93u), s = t + 78.0 * a + 34.0 * b + 13.0 * c; return (62.0 * smoothstep(1550.0, 1598.0, s) + 58.0 * smoothstep(1690.0, 1742.0, s) + 84.0 * smoothstep(1836.0, 1916.0, s) * (1.0 + 0.5 * b + 0.4 * a)) * (1.0 - smoothstep(1960.0, 3300.0, t)); }`;
// Dead ground: craters on craters. Scales are cells across the globe
const PITS = { moon: [[3, 2600], [7, 1300], [17, 620], [45, 250], [120, 92], [420, 26], [1500, 7.5], [5200, 2.3]], karn: [[4, 1500], [19, 420], [90, 90], [600, 16], [2600, 4]] };
const pitsG = (k) => PITS[k].map(([f, a], i) => `{ float w = smoothstep(${(0.55).toFixed(2)}, 0.12, gap * ${f}.0 / uGR2); if (w > 0.0) h += ${a.toFixed(1)} * w * craters(d * ${f}.0 + ${i * 3}.0, ${70 + i}u); }`).join('\n');
function moonRaw(x, y, z) { const aux = fbm(x * 1.5 + 2, y * 1.5 + 2, z * 1.5 + 2, 5, 61); let h = 1500 * fbm(x * 3.1, y * 3.1, z * 3.1, 6, 62) - 900 * smooth(0.02, 0.16, aux); PITS.moon.forEach(([f, a], i) => { h += a * craters(x * f + i * 3, y * f + i * 3, z * f + i * 3, 70 + i); }); return h; }
TOWN.f = Math.round(moonRaw(TOWN.n.x, TOWN.n.y, TOWN.n.z)) + 40;
export function moonH(x, y, z) { let h = moonRaw(x, y, z); const t = Math.hypot(x - TOWN.n.x, y - TOWN.n.y, z - TOWN.n.z) * 160000; if (t < 6500) h = lerp(TOWN.f, h, smooth(3300, 6500, t)) + bowl(x, y, z, t); return h; }
export const MOON_H = /* glsl */`
${BOWL}
float bulge(vec3 d) { return 0.0; }
float bodyH(vec3 d, float gap, out float aux) { float L = log2(max(1.0, uGR2 / 3.0 / gap)); aux = fbmL(d * 1.5 + 2.0, min(L, 5.0), 61u); float h = 1500.0 * fbmL(d * 3.1, min(L, 6.0), 62u) - 900.0 * smoothstep(0.02, 0.16, aux);
  ${pitsG('moon')}
  { float t = length(d - vec3(${TOWN.n.x.toFixed(9)}, ${TOWN.n.y.toFixed(9)}, ${TOWN.n.z.toFixed(9)})) * 160000.0; if (t < 6500.0) { h = mix(${TOWN.f.toFixed(3)}, h, smoothstep(3300.0, 6500.0, t)); h += bowl(d, t); } }
  return h; }
`;
export const KARN_H = /* glsl */`
float bulge(vec3 d) { return 0.0; }
float bodyH(vec3 d, float gap, out float aux) { float L = log2(max(1.0, uGR2 / 3.0 / gap)); vec3 w = vec3(n3(d * 4.0, 81u), n3(d * 4.0 + 7.0, 81u), n3(d * 4.0 - 5.0, 81u)); aux = fbmL(d * 2.0 + w * 0.3, min(L, 5.0), 82u); float m = ridgedL(d * 9.0 + w, max(1.0, min(L, 8.0)), 83u); float t = fbmL(d * 17.0 + w * 0.4, min(L - 1.5, 6.0), 84u); float st = floor(t * 9.0) / 9.0 + smoothstep(0.55, 0.95, fract(t * 9.0)) / 9.0; float h = 5200.0 * pow(m, 1.6) * smoothstep(-0.05, 0.25, aux) + 3400.0 * st;
  ${pitsG('karn')}
  return h; }
`;

export function karnH(x, y, z) { const wx = n3(x * 4, y * 4, z * 4, 81), wy = n3(x * 4 + 7, y * 4 + 7, z * 4 + 7, 81), wz = n3(x * 4 - 5, y * 4 - 5, z * 4 - 5, 81), aux = fbm(x * 2 + wx * 0.3, y * 2 + wy * 0.3, z * 2 + wz * 0.3, 5, 82), m = ridged(x * 9 + wx, y * 9 + wy, z * 9 + wz, 8, 83), t = fbm(x * 17 + wx * 0.4, y * 17 + wy * 0.4, z * 17 + wz * 0.4, 6, 84), q = t * 9, st = Math.floor(q) / 9 + smooth(0.55, 0.95, q - Math.floor(q)) / 9; let h = 5200 * Math.pow(m, 1.6) * smooth(-0.05, 0.25, aux) + 3400 * st; PITS.karn.forEach(([f, a], i) => { h += a * craters(x * f + i * 3, y * f + i * 3, z * f + i * 3, 70 + i); }); return h; }
// A crater made by a punch or a landing: t is the distance from its middle over its radius
export const pit = (t) => t > 1.8 ? 0 : (t < 1 ? (t * t - 1) : 0) + 0.34 * Math.exp(-((t - 1.02) ** 2) * 11);
export const bodies = {
  earth: { key: 'earth', name: 'Earth', c: EC, R: RE, g: 9.8, h: earthH, bulge, sea: true, top: 1, glsl: EARTH_H, dents: [] },
  moon: { key: 'moon', name: 'The Moon', c: MC, R: MR, g: 2.2, h: moonH, bulge: () => 0, top: 0, glsl: MOON_H, dents: [] },
  karn: { key: 'karn', name: 'Karn', c: KC, R: KR, g: 6, h: karnH, bulge: () => 0, top: 0, glsl: KARN_H, dents: [] },
};
export const RIM = 3.6e7; // how far from Earth one can go
const V = new THREE.Vector3();
// Metres of the ground above the body's mean surface under a place, craters you made included
export function groundOf(b, p) { V.copy(p).sub(b.c); const l = V.length() || 1, x = V.x / l, y = V.y / l, z = V.z / l; let h = b.h(x, y, z) + b.bulge(x, y, z); if (b.sea) h = Math.max(h, -900); for (const q of b.dents) { const d = Math.hypot(x * b.R - q.x, y * b.R - q.y, z * b.R - q.z) / q.r; if (d < 1.8) h += pit(d) * q.d; } return h; }
export const altitude = (b, p) => p.distanceTo(b.c) - b.R;
export function nearest(p) { let best = bodies.earth, m = Infinity; for (const k in bodies) { const b = bodies[k], a = altitude(b, p) / b.R; if (a < m) { m = a; best = b; } } return best; }
export { NOISE };
