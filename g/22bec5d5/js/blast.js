// Big light: beams as wide as a street, and the glowing domes they end in. Flat bands of colour with hard edges, new shapes fifteen times a second
import * as THREE from 'three'; import { U, make } from './gl.js'; import { clamp, lerp, smooth, rand, TAU } from './util.js'; import { jag } from './aura.js';
const V = new THREE.Vector3(), W = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3();
const HS = `float hs(float n) { return fract(sin(n * 91.7) * 43758.5453); }
float lick(float v, float seed) { float i = floor(v), f = v - i; return f * f * (1.0 - smoothstep(0.84, 1.0, f)) * (0.35 + 1.1 * hs(i + seed)); }\n`;
const TONES = `vec3 deep = uCol * uCol * vec3(1.0, 0.94, 1.0), light = mix(uCol, vec3(1.0), 0.50);`;
const RIB = (() => { const g = new THREE.BufferGeometry(), P = [], I = [], n = 56; for (let i = 0; i <= n; i++) for (const x of [-1, 0, 1]) P.push(x, i / n, 0); for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k; I.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; })();
const BALL = new THREE.IcosahedronGeometry(1, 5), FACE = new THREE.PlaneGeometry(2, 2);
// How wide a beam of width R is, s metres from the hands
export const wide = (R, s) => { const b = smooth(3.3, 8, R), x = clamp(s / (R * 2.6)); return lerp(lerp(Math.min(R * 0.40, 1.3), R, smooth(0, R * 8, s)), lerp(0.55, R, x * (2 - x)), b); };
export class Blasts {
  constructor(g) { this.g = g; this.domes = []; this.ribs = []; this.live = []; }
  add(geo, mat, order) { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; m.matrixAutoUpdate = false; m.visible = false; this.g.view.scene.add(m); return m; }
  // ---- Beams ------------------------------------------------------------------------------
  rib() {
    const u = { uA: { value: new THREE.Vector3() }, uD: { value: new THREE.Vector3(0, 0, 1) }, uLn: { value: 1 }, uR: { value: 1 }, uK: { value: 1 }, uCol: { value: new THREE.Vector3(0.3, 0.7, 1) }, uSd: { value: Math.random() * 9 }, uSs: { value: 0 }, uW: { value: 1 } };
    const mesh = this.add(RIB, make({ local: true, blend: 'pre', depthWrite: false, side: THREE.DoubleSide, uniforms: u, vary: 'float vX; float vY; float vF', head: 'uniform vec3 uA, uD; uniform float uLn, uR;',
      vert: 'float t = position.y, s = uLn * t * t * t; vec3 c = uA + uD * s, to = uCam - c, sd = cross(uD, to); float l = length(sd); sd = l > 0.0001 ? sd / l : vec3(1.0, 0.0, 0.0); float b = smoothstep(3.3, 8.0, uR), x = clamp(s / (uR * 2.6), 0.0, 1.0), w = mix(mix(min(uR * 0.40, 1.3), uR, smoothstep(0.0, uR * 8.0, s)), mix(0.55, uR, x * (2.0 - x)), b); w = max(w, length(to) * 0.0022); vX = position.x * 2.1; vY = s / uR; vF = length(to); P = c + sd * vX * w;',
      fhead: HS + 'uniform vec3 uCol; uniform float uK, uSd, uLn, uR;',
      frag: `float T = floor(uTime * 20.0) / 20.0, x = abs(vX), sd = (vX < 0.0 ? 3.0 : 11.0) + uSd; ${TONES} float o1 = max(x - 0.80, 0.0), yy = vY - 3.4 * o1; float e = 0.88 + 0.52 * lick(yy * 0.115 - T * 3.6, sd) + 0.24 * lick(yy * 0.31 - T * 7.3, sd * 1.7) + 0.05 * sin(vY * 0.8 - T * 40.0); float d = e - x, aa = max(fwidth(x), 0.004), a = smoothstep(-aa, aa, d);
 float n1 = texture2D(tNoise, vec2(vX * 0.23 + uSd, vY * 0.016 - T * 1.9)).r - 0.5, n2 = texture2D(tNoise, vec2(vX * 0.55 - uSd, vY * 0.010 - T * 2.7)).g, q = d + n1 * 0.34; vec3 c = mix(deep, uCol, smoothstep(0.17 - aa, 0.17 + aa, q)); c = mix(c, light, smoothstep(0.31 - aa, 0.31 + aa, q)); float w = smoothstep(0.40 - aa, 0.40 + aa, q); c = mix(c, vec3(1.08), w); c = mix(c, light, w * smoothstep(0.015, 0.03, n2 - 0.60) * smoothstep(0.10, 0.30, x)); float halo = exp(-max(-d, 0.0) * 3.6) * (1.0 - a) * smoothstep(2.1, 1.4, x); a *= uK; o = vec4(c * a + uCol * halo * 0.30 * uK, a);` }), 25);
    // Seen along its length a flat band would end in a straight cut. So its round front lies behind it, in the same colours
    const cap = this.add(FACE, make({ local: true, blend: 'pre', depthWrite: false, side: THREE.DoubleSide, uniforms: u, vary: 'vec2 vQ', head: 'uniform vec3 uA, uD; uniform float uSs, uW;',
      vert: 'vec3 c = uA + uD * uSs, to = normalize(uCam - c), sd = cross(uD, to); float l = length(sd); sd = l > 0.0001 ? sd / l : vec3(1.0, 0.0, 0.0); vQ = position.xy * 2.1; P = c + (sd * vQ.x + cross(to, sd) * vQ.y) * uW;',
      fhead: HS + 'uniform vec3 uCol; uniform float uK, uSd;',
      frag: `float T = floor(uTime * 20.0) / 20.0, x = length(vQ), a0 = atan(vQ.y, vQ.x) / 6.28318 + 0.5; ${TONES} float n = texture2D(tNoise, vec2(a0 * 2.0 + uSd, T * 1.7)).r - 0.5, e = 0.94 + 0.34 * n, d = e - x, aa = max(fwidth(x), 0.004), a = smoothstep(-aa, aa, d), q = d + 0.12 * n; vec3 c = mix(deep, uCol, smoothstep(0.17 - aa, 0.17 + aa, q)); c = mix(c, light, smoothstep(0.31 - aa, 0.31 + aa, q)); c = mix(c, vec3(1.08), smoothstep(0.40 - aa, 0.40 + aa, q)); float halo = exp(-max(-d, 0.0) * 3.6) * (1.0 - a) * smoothstep(2.1, 1.4, x); a *= uK; o = vec4(c * a + uCol * halo * 0.30 * uK, a);` }), 24.5);
    return { mesh, cap, u, used: false };
  }
  // Shows a beam for this frame. key: whose it is. a: from, d: way, len, r: how thick, col, k: 0 to 1 as it dies away
  beam(key, a, d, len, r, col, k) { let q = this.ribs.find((x) => x.key === key) || this.ribs.find((x) => !x.used); if (!q) { if (this.ribs.length > 5) return; q = this.rib(); this.ribs.push(q); } q.key = key; q.used = true; const u = q.u; u.uA.value.copy(a).sub(U.uOrg.value); u.uD.value.copy(d); u.uLn.value = Math.max(0.5, len); u.uR.value = r; u.uCol.value.set(...col); u.uK.value = k; q.mesh.visible = q.cap.visible = true;
    let at = 0, m = 0; for (let i = 1; i <= 16; i++) { const s = Math.min(len, r * 0.45 * i), w = wide(r, s), z = w / A.copy(a).addScaledVector(d, s).distanceTo(this.g.eye.p); if (z > m) { m = z; at = s; } } u.uSs.value = at; u.uW.value = wide(r, at); }
  // ---- Domes ------------------------------------------------------------------------------
  ball() {
    const u = { uAt: { value: new THREE.Vector3() }, uR: { value: 1 }, uT: { value: 0 }, uCol: { value: new THREE.Vector3(1, 0.6, 0.1) }, uSd: { value: 0 } };
    const mesh = this.add(BALL, make({ local: true, blend: 'pre', depthWrite: false, uniforms: u, vary: 'vec3 vN; vec3 vO', head: 'uniform vec3 uAt; uniform float uR, uT, uSd;',
      vert: 'float T = floor(uTime * 15.0) / 15.0; vO = position; float b = texture2D(tNoise, position.xy * 0.42 + position.z * 0.31 + uSd + T * 0.13).r - 0.5; P = uAt + position * uR * (1.0 + b * (0.10 + 0.22 * uT)); vN = position;',
      fhead: HS + 'uniform vec3 uCol; uniform float uT, uSd;',
      frag: `vec3 V = normalize(uCam - vW); float T = floor(uTime * 15.0) / 15.0, f = max(dot(normalize(vN), V), 0.0); ${TONES} float nz = texture2D(tNoise, vO.xy * 0.55 + vO.z * 0.47 + uSd + vec2(0.0, T * 0.21)).r, n2 = texture2D(tNoise, vO.zy * 1.3 - vO.x * 0.9 + uSd * 2.0).g; float die = smoothstep(0.50, 1.0, uT); if (n2 * 0.55 + nz * 0.45 < die * 1.02 - 0.02) discard;
 float q = f + (nz - 0.5) * 0.34 - uT * 0.62; vec3 c = deep * mix(1.0, 0.62, uT); c = mix(c, uCol, step(0.20, q)); c = mix(c, light, step(0.38, q)); c = mix(c, vec3(1.20), step(0.52, q)); float edge = step(n2 * 0.55 + nz * 0.45, die * 1.02 + 0.05) * step(0.01, die); c = mix(c, deep * 0.45, edge); float a = mix(0.96, 0.80, die) * smoothstep(0.0, 0.10, f + 0.02); o = vec4(c * a, a);` }), 24);
    return { mesh, u, t: 1, life: 1 };
  }
  // A dome of light at p that swells to r and burns away. up: which way it throws dust, or null out in space
  dome(p, r, col, { up = null, life = 0.95, soil = null, shake = 1, smoke = !!soil } = {}) {
    const g = this.g, fx = g.fx; let q = this.domes.find((x) => !x.mesh.visible); if (!q) { if (this.domes.length < 7) { q = this.ball(); this.domes.push(q); } else q = this.domes.reduce((a, b) => (a.t / a.life > b.t / b.life ? a : b)); } q.t = 0; q.puffs = smoke; q.life = life * (0.8 + r * 0.012); q.r = r; q.p = p.clone(); q.col = col; q.arc = 0; q.u.uCol.value.set(...col); q.u.uSd.value = Math.random() * 7; q.mesh.visible = true; q.smoke = false; q.up = up; q.soil = soil;
    W.copy(p).sub(g.eye.p).normalize(); const w = col.map((v) => v * 0.5 + 0.7); fx.flare(1, p.x, p.y, p.z, r * 2.6, w, 0.13, 1); fx.light(p.x, p.y, p.z, r * 5, col.map((v) => v * 1.3 + 0.2), 2, q.life * 0.7); fx.ring(p.x, p.y, p.z, W.x, W.y, W.z, r * 0.3, r * 3.4, 0.42, [1, 1, 1], 0.07, 0, 0.9); fx.ring(p.x, p.y, p.z, W.x, W.y, W.z, r * 0.2, r * 2.3, 0.34, w, 0.10, 1);
    if (up) { fx.ring(p.x + up.x, p.y + up.y, p.z + up.z, up.x, up.y, up.z, r * 0.4, r * 4.4, 0.75, [1, 1, 1], 0.10); if (soil) { g.spreadDust(p, up, r * 1.2, 10 + r * 0.7, r * 2.2, soil, 2.6, 4); g.stones(p, up, r * 0.8, 6 + r * 0.6, 12 + r * 0.7, soil); } } g.jolt(p, clamp(0.35 + r * 0.02) * shake, 160 + r * 14); return q;
  }
  // Moves the domes on. Beams have to be shown anew every frame
  update(dt) {
    for (const q of this.ribs) { if (!q.used) { q.mesh.visible = q.cap.visible = false; q.key = null; } q.used = false; } const fx = this.g.fx, O = U.uOrg.value;
    for (const q of this.domes) { if (!q.mesh.visible) continue; q.t += dt; const t = q.t / q.life; if (t >= 1) { q.mesh.visible = false; continue; } const s = 1 - (1 - Math.min(1, t * 1.25)) ** 5, r = q.r * s; q.u.uAt.value.copy(q.p).sub(O); q.u.uR.value = r; q.u.uT.value = t;
      q.arc -= dt; if (t < 0.7 && q.arc <= 0 && dt > 0) { q.arc = 0.045; q.L = []; for (let i = 0; i < 3; i++) { N.set(rand(-1, 1), rand(-0.2, 1), rand(-1, 1)).normalize(); A.copy(q.p).addScaledVector(N, r * 1.02); N.addScaledVector(V.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)), 0.55).normalize(); B.copy(q.p).addScaledVector(N, r * rand(1.05, 1.45)); q.L.push(A.clone(), B.clone()); } } if (q.L && t < 0.72) for (let i = 0; i < q.L.length; i += 2) jag(fx, q.L[i], q.L[i + 1], 4, r * 0.10, r * 0.014 + 0.03, q.col.map((v) => v * 0.4 + 0.9));
      if (!q.smoke && q.puffs && t > 0.42) { q.smoke = true; const n = Math.ceil(Math.min(18, 6 + q.r * 0.4) * fx.k), c = q.soil || [0.62, 0.58, 0.60]; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, u = rand(q.up ? 0 : -1, 1), h = Math.sqrt(1 - u * u), k = rand(0.85, 1.05); N.set(Math.cos(a) * h, u, Math.sin(a) * h); if (q.up && N.dot(q.up) < -0.1) N.addScaledVector(q.up, -2 * N.dot(q.up)); fx.puff(0, q.p.x + N.x * r * 0.72, q.p.y + N.y * r * 0.72, q.p.z + N.z * r * 0.72, N.x * r * 0.5, N.y * r * 0.5, N.z * r * 0.5, rand(1.2, 2.2), r * 0.16, r * rand(0.30, 0.48), c[0] * k * 0.86, c[1] * k * 0.86, c[2] * k * 0.86, 1.6, 0); } } }
  }
  clear() { for (const q of [...this.domes, ...this.ribs]) { q.mesh.visible = false; if (q.cap) q.cap.visible = false; } }
}
void lerp;
