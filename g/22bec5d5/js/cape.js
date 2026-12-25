// The cape: cloth in the wind that falls into the drawn folds once the air is still. A coarse net does the moving, a fine one is what is seen
import * as THREE from 'three'; import { U, make, cast, uncast } from './gl.js'; import { capeForm } from './model.js'; import { hold } from './flesh.js'; import { ID } from './rig.js'; import { clamp, lerp, smooth } from './util.js';
const NU = 33, NV = 31; // the fine net: 33 threads across, 31 down, as in the drawing's own form (sculpt/capeform.py)
// n, m: threads of the net that moves. fix: how many rows of it lie on the shoulders. len: how long it is, as a share of the drawn one's upper part
const CAPES = { 1: { n: 17, m: 16, fix: 2, len: 2.55 }, 2: { n: 17, m: 11, fix: 3, half: 1 }, 3: { n: 17, m: 16, fix: 2, len: 2.70, torn: 1 }, 4: { n: 4, m: 20, len: 1.55, w0: 0.050, flare: 0.05, scarf: 1 }, 5: { n: 12, m: 11, len: 0.86, w0: 0.140, flare: 0.22, coat: 1 }, 6: { n: 17, m: 16, fix: 2, len: 2.55, split: 1 } };
export const CAPENAMES = ['None', 'Full cape', 'Half cape', 'Torn cape', 'Scarf', 'Coat tails', 'Split cape'];
const A0 = new THREE.Vector3(), A1 = new THREE.Vector3();
// How the cloth lies while he stands, measured in the resting chest. Long ones start in the drawn folds and then fall straight
function form(o, k, dz) {
  const G = capeForm(), R = new Float32Array(NU * NV * 3); for (let i = 0; i < NU; i++) { const u = i / (NU - 1) * 2 - 1, q = Math.abs(u), y0 = G[i * 3 + 1], y1 = G[((NV - 1) * NU + i) * 3 + 1], all = o.half ? y0 - y1 : (y0 - 1.10) * o.len;
    for (let j = 0; j < NV; j++) { const d = j / (NV - 1) * all, h = d / (y0 - y1), a = Math.min(h, 1) * (NV - 1), b = Math.min(NV - 2, Math.floor(a)), f = a - b, at = (c) => lerp(G[(b * NU + i) * 3 + c], G[((b + 1) * NU + i) * 3 + c], f), c = (j * NU + i) * 3, x0 = G[i * 3], x1 = G[((NV - 1) * NU + i) * 3], far = smooth(0.55, 1.1, h);
      R[c] = (h <= 1 ? at(0) : x1 + (x1 - x0) * (h - 1) * 0.62) * k; R[c + 1] = y0 - d; R[c + 2] = lerp(at(2), -0.195 - 0.030 * d - 0.022 * Math.cos(u * 9.42) * (1 - q * q * 0.5) + 0.045 * q * q, o.half ? 0 : far) + dz; } }
  return R;
}
// Weights of the four coarse threads that lead to each fine one, so that the curve runs smoothly through all of them
function ways(fine, coarse) {
  const I = new Uint8Array(fine * 4), W = new Float32Array(fine * 4); for (let a = 0; a < fine; a++) { const x = a / (fine - 1) * (coarse - 1), i = Math.min(coarse - 2, Math.floor(x)), t = x - i, t2 = t * t, t3 = t2 * t, w = [-0.5 * t3 + t2 - 0.5 * t, 1.5 * t3 - 2.5 * t2 + 1, -1.5 * t3 + 2 * t2 + 0.5 * t, 0.5 * t3 - 0.5 * t2]; if (i === 0) { w[1] += w[0] * 2; w[2] -= w[0]; w[0] = 0; } if (i === coarse - 2) { w[2] += w[3] * 2; w[1] -= w[3]; w[3] = 0; } for (let k = 0; k < 4; k++) { I[a * 4 + k] = clamp(i - 1 + k, 0, coarse - 1); W[a * 4 + k] = w[k]; } }
  return [I, W];
}
const PLAN = { 17: ways(NU, 17), 16: ways(NV, 16), 11: ways(NV, 11) };
let T0 = null; const S0 = new Float32Array(NU * NV * 3), N0 = new Float32Array(NU * NV * 3);
// The fine net as the coarse one alone would have it
function spread(p, n, m, S) {
  const [I, W] = PLAN[n], [J, X] = PLAN[m]; T0 ??= new Float32Array(NU * 20 * 3); for (let j = 0; j < m; j++) for (let a = 0; a < NU; a++) { const o = (j * NU + a) * 3, b = j * n, i0 = (b + I[a * 4]) * 3, i1 = (b + I[a * 4 + 1]) * 3, i2 = (b + I[a * 4 + 2]) * 3, i3 = (b + I[a * 4 + 3]) * 3, w0 = W[a * 4], w1 = W[a * 4 + 1], w2 = W[a * 4 + 2], w3 = W[a * 4 + 3]; for (let c = 0; c < 3; c++) T0[o + c] = p[i0 + c] * w0 + p[i1 + c] * w1 + p[i2 + c] * w2 + p[i3 + c] * w3; }
  for (let b = 0; b < NV; b++) { const j0 = J[b * 4] * NU, j1 = J[b * 4 + 1] * NU, j2 = J[b * 4 + 2] * NU, j3 = J[b * 4 + 3] * NU, w0 = X[b * 4], w1 = X[b * 4 + 1], w2 = X[b * 4 + 2], w3 = X[b * 4 + 3]; for (let a = 0; a < NU; a++) { const o = (b * NU + a) * 3; for (let c = 0; c < 3; c++) S[o + c] = T0[(j0 + a) * 3 + c] * w0 + T0[(j1 + a) * 3 + c] * w1 + T0[(j2 + a) * 3 + c] * w2 + T0[(j3 + a) * 3 + c] * w3; } }
}
// Which way a net of w threads by h rows faces: outward, away from the wearer
function faces(P, w, h, N) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = (j * w + i) * 3, a = (j * w + Math.max(0, i - 1)) * 3, b = (j * w + Math.min(w - 1, i + 1)) * 3, c = (Math.max(0, j - 1) * w + i) * 3, d = (Math.min(h - 1, j + 1) * w + i) * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], x = P[d] - P[c], y = P[d + 1] - P[c + 1], z = P[d + 2] - P[c + 2], nx = y * uz - z * uy, ny = z * ux - x * uz, nz = x * uy - y * ux, l = Math.hypot(nx, ny, nz) || 1; N[o] = -nx / l; N[o + 1] = -ny / l; N[o + 2] = -nz / l; }
}
const CLIP = `
#if KIND == 3
 { float e = texture2D(tNoise, vec2(vT.x * 0.55, 0.3)).r * 0.55 + texture2D(tNoise, vec2(vT.x * 1.9, 0.6)).g * 0.25; if (vT.y > 1.10 - e * 0.62) discard; if (texture2D(tNoise, vT * vec2(0.9, 1.1) + 0.2).g > 0.72 && vT.y > 0.45) discard; }
#elif KIND == 6 || KIND == 5
 { if (abs(vT.x - 0.5) < 0.004 + 0.13 * smoothstep(0.15, 1.0, vT.y) * (KIND == 5 ? 1.2 : 1.0)) discard; }
#endif
`;
const FRAG = /* glsl */`vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0), Vv = normalize(uCam - vW), S = sideOf(Vv), Lk = keyOf(Vv, S); bool inside = !gl_FrontFacing; vec3 k = inside ? uCapeI : uCapeC, c; float l = dot(n, Lk), lit, ink = 0.0, hi = 0.0;
#if KIND == 4 || KIND == 5
 float fq = vT.x * 4.0 + 0.10 * sin(vT.y * 4.0 + floor(vT.x * 4.0) * 2.1), fold = smoothstep(0.02, -0.02, abs(fract(fq) - 0.5) - 0.05 - 0.17 * vT.y - 0.06 * sin(floor(fq) * 5.3)) * step(0.10 + 0.13 * fract(floor(fq) * 0.37 + 0.2), vT.y); lit = smoothstep(0.40, 0.44, l - fold); k = mix(k, uC3, inside ? 0.0 : smoothstep(0.945, 0.952, vT.y));
#else
 // The sheet holds the cloth as drawn: from behind (left half), from the side, and its inside as it shows from the front. Red: lines, green: how far inside the lit part, blue: gleams
 float h = abs(vT.x * 2.0 - 1.0) * 225.0; vec3 q, e = texture2D(tCape, vec2((451.5 + h) / 903.0, vT.y)).rgb;
 if (inside) q = mix(texture2D(tCape, vec2((677.5 + h) / 903.0, vT.y)).rgb, e, smoothstep(0.6, 0.95, vK.y)); else { e.g = mix(0.5 + (l - 0.45), e.g, vK.z); q = mix(mix(texture2D(tCape, vec2((450.5 - 450.0 * vT.x) / 903.0, vT.y)).rgb, texture2D(tCape, vec2((0.5 + 450.0 * vT.x) / 903.0, vT.y)).rgb, vK.x), e, vK.y); }
 float d = (q.g * 2.0 - 1.0) * 0.03 + vK.w * (inside ? 0.4 : 1.0), w = clamp(fwidth(d), 0.0004, 0.012); lit = smoothstep(-w, w, d); w = clamp(fwidth(q.b) * 0.7, 0.03, 0.4); hi = smoothstep(0.5 - w, 0.5 + w, q.b); w = clamp(fwidth(q.r) * 0.7, 0.04, 0.4); ink = smoothstep(0.46 - w, 0.46 + w, q.r); if (KIND != 2) k = mix(k, uC3, inside ? 0.0 : smoothstep(0.962, 0.967, vT.y));
#endif
 c = mix(dusk(k, 1.0) * (inside ? 1.15 : 1.0), k, lit); c = mix(c, gleam(k, 1.0), hi * lit); c *= stand(vW); c = plain(c + lamps(k, vW, n)) + uRimC * uHeat * 0.25; c = mix(c, vec3(0.040, 0.034, 0.055), ink * smoothstep(34.0, 12.0, distance(vW, uCam))); if (uPow > 0.0) c += uPowC * uPow * 0.10; c = mix(c, vec3(1.3), uHit * 0.7); o = vec4(air(c, vW), 1.0);`;
export class Cape {
  // b: who wears it. keyed: how light falls on figures (shader source)
  constructor(b, kind, keyed) {
    this.b = b; this.kind = kind; const o = this.o = CAPES[kind], { n, m } = o; this.p = new Float32Array(n * m * 3); this.v = new Float32Array(n * m * 3); this.fine = !o.scarf && !o.coat; const w = this.w = this.fine ? NU : n, h = this.h = this.fine ? NV : m, N = w * h, dyn = (a, s) => { const q = new THREE.BufferAttribute(a, s); q.setUsage(THREE.DynamicDrawUsage); return q; };
    const g = new THREE.BufferGeometry(), uv = [], ix = []; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) uv.push(i / (w - 1), j / (h - 1)); for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; ix.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
    this.pos = dyn(new Float32Array(N * 3), 3); this.nor = dyn(new Float32Array(N * 3), 3); this.still = new THREE.BufferAttribute(new Float32Array(N * 3), 3); g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aR', this.still); g.setIndex(ix); if (this.fine) { this.rest = new Float32Array(n * m * 3); this.fold = new Float32Array(N * 3); }
    const c = ID.chest * 3, seen = this.fine ? `
#ifndef SHADOW
 { vec3 V = normalize(uCam - P), S = sideOf(V), L = keyOf(V, S), v = uB[${c}].xyz * V.x + uB[${c + 1}].xyz * V.y + uB[${c + 2}].xyz * V.z, s = uB[${c}].xyz * S.x + uB[${c + 1}].xyz * S.y + uB[${c + 2}].xyz * S.z; v /= max(length(v.xz), 0.25); float e = smoothstep(0.15, 0.85, abs(v.x)) * (0.03 + smoothstep(0.0, 0.45, abs(aR.x))), f = smoothstep(0.15, 0.85, -v.z) + 0.02;
  vK = vec4(smoothstep(-0.25, 0.25, s.x), e / (e + f), smoothstep(-0.25, 0.25, s.z), clamp(0.06 * dot(normal - vec3(dot(uB[${c}].xyz, aR), dot(uB[${c + 1}].xyz, aR), dot(uB[${c + 2}].xyz, aR)), L), -0.03, 0.03)); }
#endif
` : '';
    this.mat = make({ local: true, shadow: true, side: THREE.DoubleSide, uniforms: b.u, defines: { KIND: kind }, vary: 'vec3 vN; vec2 vT; vec4 vK', head: keyed.lamp + `attribute vec3 aR; uniform vec4 uB[${b.B.length}];\n`, vert: 'P = position; vN = normal; vT = uv; vK = vec4(0.0);' + seen, fhead: keyed.paint + 'uniform sampler2D tCape; uniform vec3 uCapeC, uCapeI, uRimC, uC3, uPowC; uniform float uHit, uHeat, uPow;', clip: CLIP, frag: FRAG });
    this.mesh = cast(new THREE.Mesh(g, this.mat), 1); this.mesh.frustumCulled = false; b.scene.add(this.mesh);
    if (b.hull) { // the line round it: the cloth twice, a little in front of and behind itself and a little wider, seen only where it faces away
      const q = new THREE.BufferGeometry(), X = []; for (let t = 0; t < ix.length; t += 3) X.push(ix[t], ix[t + 1], ix[t + 2]); for (let t = 0; t < ix.length; t += 3) X.push(ix[t] + N, ix[t + 2] + N, ix[t + 1] + N); this.ipos = dyn(new Float32Array(N * 6), 3); this.ioff = dyn(new Float32Array(N * 6), 3); q.setAttribute('position', this.ipos); q.setAttribute('aOff', this.ioff); q.setAttribute('uv', new THREE.Float32BufferAttribute([...uv, ...uv], 2)); q.setIndex(X);
      this.inkMat = make({ local: true, side: THREE.BackSide, uniforms: b.u, defines: { KIND: kind }, vary: 'vec2 vT', head: 'attribute vec3 aOff; uniform float uThin;', vert: 'P = position; vT = uv; P += aOff * uThin * clamp(distance(P, uCam) / 3.2, 0.55, 7.0);', fhead: 'uniform vec3 uCapeC;', clip: CLIP, frag: 'o = vec4(air(mix(uCapeC * 0.2, vec3(0.040, 0.034, 0.055), 0.72), vW), 1.0);' }); this.ink = new THREE.Mesh(q, this.inkMat); this.ink.frustumCulled = false; this.mesh.add(this.ink);
    }
    this.fresh = true; this.fit();
  }
  drop() { this.b.scene.remove(this.mesh); uncast(this.mesh); this.mesh.geometry.dispose(); this.mat.dispose(); if (this.ink) { this.ink.geometry.dispose(); this.inkMat.dispose(); } }
  // Cut to the wearer: where it is held, how it falls in still air, and how far apart its threads then lie: to the one above, beside, two above, two beside
  fit() {
    const o = this.o, { n, m } = o, LK = 1 / (m - 1), D = this.gap = new Float32Array(n * m * 4), LEN = this.len = new Float32Array(n); this.anchors = [];
    if (!this.fine) { for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; LEN[i] = o.len; this.anchors.push(o.scarf ? [['neck', 0.030 + x * 0.018, 1.545 + x * 0.010, -0.060]] : [['hips', x * 0.150, 1.010, -0.088 + Math.abs(x) ** 3 * 0.16]]); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 4, wide = (o.w0 + o.flare * j * LK) * 2 / (n - 1); D[k] = o.len * LK; D[k + 1] = wide; D[k + 2] = o.len * LK * 1.94; D[k + 3] = wide * 1.94; } return; }
    const [k, dz] = hold(this.b.d) || [1, 0], F = form(o, k, dz), R = this.rest, a = (NU - 1) / (n - 1), b = (NV - 1) / (m - 1); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) R[(j * n + i) * 3 + c] = F[(j * b * NU + i * a) * 3 + c]; for (let i = 0; i < n; i++) { LEN[i] = R[i * 3 + 1] - R[((m - 1) * n + i) * 3 + 1]; this.anchors.push(Array.from({ length: o.fix }, (_, j) => ['chest', R[(j * n + i) * 3], R[(j * n + i) * 3 + 1], R[(j * n + i) * 3 + 2]])); }
    const far = (x, y) => Math.hypot(R[x] - R[y], R[x + 1] - R[y + 1], R[x + 2] - R[y + 2]); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = j * n + i, e = q * 3; D[q * 4] = j ? far(e, e - n * 3) : 0; D[q * 4 + 1] = i ? far(e, e - 3) : 0; D[q * 4 + 2] = j > 1 ? far(e, e - n * 6) : 0; D[q * 4 + 3] = i > 1 ? far(e, e - 6) : 0; }
    // what the drawing has beyond that: small folds, told apart by the net's own directions
    spread(R, n, m, S0); this.frame(S0, (e, tx, ty, tz, nx, ny, nz, bx, by, bz) => { const x = F[e] - S0[e], y = F[e + 1] - S0[e + 1], z = F[e + 2] - S0[e + 2]; this.fold[e] = x * tx + y * ty + z * tz; this.fold[e + 1] = x * nx + y * ny + z * nz; this.fold[e + 2] = x * bx + y * by + z * bz; }); faces(F, NU, NV, this.still.array); this.still.needsUpdate = true;
  }
  // Goes through the fine net and gives each place its own three directions: across, outward, along
  frame(S, f) { faces(S, NU, NV, N0); for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const e = (j * NU + i) * 3, a = (j * NU + Math.max(0, i - 1)) * 3, b = (j * NU + Math.min(NU - 1, i + 1)) * 3; let x = S[b] - S[a], y = S[b + 1] - S[a + 1], z = S[b + 2] - S[a + 2]; const l = Math.hypot(x, y, z) || 1, nx = N0[e], ny = N0[e + 1], nz = N0[e + 2]; x /= l; y /= l; z /= l; f(e, x, y, z, nx, ny, nz, y * nz - z * ny, z * nx - x * nz, x * ny - y * nx); } }
  // Cloth is worked out relative to the body, with the wind it feels; w is that wind reversed (how the body moves)
  update(dt, w) {
    const { n, m } = this.o, p = this.p, v = this.v, r = this.b.rig, k0 = this.b.tall || 1, L0 = this.len, LK = 1 / (m - 1), F = this.anchors[0].length; const O = r.at('chest', 0, 1.3, 0, A0), ox = O.x, oy = O.y, oz = O.z; const W0 = U.uOrg.value, gx = ox + W0.x, gy = oy + W0.y, gz = oz + W0.z; if (this.last) { const jump = Math.hypot(gx - this.last[3], gy - this.last[4], gz - this.last[5]); if (jump > 60 + (this.b.fast || 0) * 0.1) this.fresh = true; } const sp = Math.hypot(w.x, w.y, w.z), q = Math.min(1, 26 / Math.max(sp, 1)), wx = -w.x * q, wy = -w.y * q, wz = -w.z * q, gust = 1 + sp * 0.02, tm = U.uTime.value; const lx = this.last ? ox - this.last[0] : 0, ly = this.last ? oy - this.last[1] : 0, lz = this.last ? oz - this.last[2] : 0; this.last = [ox, oy, oz, gx, gy, gz];
    const DN = U.uLUp.value, REST = this.fine ? this.rest : null; if (this.fresh) { for (let i = 0; i < n; i++) { for (let j = 0; j < m; j++) { const a = this.anchors[i][Math.min(j, F - 1)], h = Math.max(0, j - F + 1) * L0[i] * LK * k0, o = (j * n + i) * 3; if (REST) r.at('chest', REST[o], REST[o + 1], REST[o + 2], A1); else { r.at(a[0], a[1], a[2], a[3], A1); A1.addScaledVector(DN, -h); } p[o] = A1.x; p[o + 1] = A1.y; p[o + 2] = A1.z; v[o] = v[o + 1] = v[o + 2] = 0; } } this.fresh = false; }
    else for (let o = 0; o < p.length; o += 3) { p[o] += lx; p[o + 1] += ly; p[o + 2] += lz; } // ride with the body; what is left is what the air does
    const steps = dt > 0 ? 2 : 0 /* while time stands still the cloth only comes along */, h = Math.min(dt, 1 / 30) / 2; const caps = CAPS.map((c) => { r.at(c[0], c[1], c[2], c[3], A1); return [A1.x, A1.y, A1.z, c[4] * k0]; });
    // Never through the wearer: two rounded walls along the back, one for the ribs and one for the hips
    const back = !this.fine ? null : [['chest', 1.30, 0.131], ['hips', 1.01, 0.112]].map(([b, y, d]) => { const o = r.at(b, 0, y, 0, new THREE.Vector3()), z = r.at(b, 0, y, -1, new THREE.Vector3()).sub(o), u = r.at(b, 0, y + 1, 0, new THREE.Vector3()).sub(o); z.normalize(); u.normalize(); return [o, z, u, d * k0, new THREE.Vector3().crossVectors(u, z)]; });
    let calm = 0; if (REST) { r.at('chest', 0, 2.3, 0, A1); const u = Math.max(0, ((A1.x - ox) * DN.x + (A1.y - oy) * DN.y + (A1.z - oz) * DN.z) / k0); calm = Math.exp(-sp * sp / 60) * u ** 6; if (calm > 0.02) { const T = this.goal ??= new Float32Array(REST.length); for (let j = F; j < m; j++) for (let i = 0; i < n; i++) { const o = (j * n + i) * 3, q = (j - F + 1) / (m - F), a = Math.sin(tm * 1.5 - q * 2.2 + i * 0.22) * q * q; r.at('chest', REST[o] + a * 0.006, REST[o + 1], REST[o + 2] - Math.max(0, a) * 0.016, A1); T[o] = A1.x; T[o + 1] = A1.y; T[o + 2] = A1.z; } } } const hold = calm > 0.02 ? 1 - Math.exp(-16 * calm * h) : 0; // hanging as it does at rest, the cloth carries its own weight
    const UPX = U.uLUp.value, G = (this.b.g ?? 9.8) * 0.9 * (1 - 0.98 * calm), FL = 5 * (1 - 0.92 * calm);
    for (let s = 0; s < steps; s++) {
      if (hold) for (let o = F * n * 3; o < p.length; o++) p[o] += (this.goal[o] - p[o]) * hold;
      for (let j = 0; j < F; j++) for (let i = 0; i < n; i++) { const a = this.anchors[i][j], o = (j * n + i) * 3; r.at(a[0], a[1], a[2], a[3], A1); p[o] = A1.x; p[o + 1] = A1.y; p[o + 2] = A1.z; }
      faces(p, n, m, NC); for (let j = F; j < m; j++) for (let i = 0; i < n; i++) { const o = (j * n + i) * 3, fl = Math.sin(tm * (7 + sp * 0.12) - j * 0.75 + i * 0.35) * (0.6 + sp * 0.09) + Math.sin(tm * 4.1 - j * 0.4 - i * 0.8) * 0.7, dr = 2.6 * gust, nx = NC[o], ny = NC[o + 1], nz = NC[o + 2]; v[o] += ((wx - v[o]) * dr + nx * fl * FL - UPX.x * G) * h; v[o + 1] += ((wy - v[o + 1]) * dr + ny * fl * FL - UPX.y * G) * h; v[o + 2] += ((wz - v[o + 2]) * dr + nz * fl * FL - UPX.z * G) * h; const ax = p[o], ay = p[o + 1], az = p[o + 2]; p[o] += v[o] * h; p[o + 1] += v[o + 1] * h; p[o + 2] += v[o + 2] * h; v[o] = ax; v[o + 1] = ay; v[o + 2] = az; } // v holds the old place until the shape has settled
      for (let it = 0; it < 5; it++) { for (let j = F; j < m; j++) { for (let i = 0; i < n; i++) { const k = j * n + i, o = k * 3, D = this.gap; link(p, o - n * 3, o, D[k * 4] * k0, j === F ? 0 : 0.5); if (i) link(p, o - 3, o, D[k * 4 + 1] * k0, 0.5); if (i > 1) link(p, o - 6, o, D[k * 4 + 3] * k0, 0.5, 0.35); if (j > 1) link(p, o - n * 6, o, D[k * 4 + 2] * k0, j < F + 2 ? 0 : 0.5, 0.30, true); } } for (let o = F * n * 3; o < p.length; o += 3) for (const c of caps) { const x = p[o] - c[0], y = p[o + 1] - c[1], z = p[o + 2] - c[2], d2 = x * x + y * y + z * z; if (d2 < c[3] * c[3]) { const d = Math.sqrt(d2) || 0.001, f = c[3] / d; p[o] = c[0] + x * f; p[o + 1] = c[1] + y * f; p[o + 2] = c[2] + z * f; } } }
      if (back) for (let o = F * n * 3; o < p.length; o += 3) { const [c0, z0, u0, d0] = back[0], hx = p[o] - c0.x, hy = p[o + 1] - c0.y, hz = p[o + 2] - c0.z, up = hx * u0.x + hy * u0.y + hz * u0.z, B = up > -0.17 * k0 ? back[0] : back[1], x = p[o] - B[0].x, y = p[o + 1] - B[0].y, z = p[o + 2] - B[0].z, q = x * B[4].x + y * B[4].y + z * B[4].z, f = B[3] - q * q * 2.2 / k0 - (x * B[1].x + y * B[1].y + z * B[1].z); if (up < -0.62 * k0) continue; if (f > 0) { p[o] += B[1].x * f; p[o + 1] += B[1].y * f; p[o + 2] += B[1].z * f; } }
      for (let o = 0; o < F * n * 3; o++) v[o] = 0; for (let o = F * n * 3; o < p.length; o += 3) { v[o] = clamp((p[o] - v[o]) / h, -40, 40); v[o + 1] = clamp((p[o + 1] - v[o + 1]) / h, -40, 40); v[o + 2] = clamp((p[o + 2] - v[o + 2]) / h, -40, 40); }
    }
    if (!Number.isFinite(p[p.length - 1])) this.fresh = true;
    this.show(k0 * (1 - 0.45 * smooth(12, 60, sp)));
  }
  // From the net that moves to the cloth that is seen. k: how deep the drawn folds are
  show(k) {
    const P = this.pos.array, N = this.nor.array, { w, h, fold } = this; if (this.fine) { spread(this.p, this.o.n, this.o.m, S0); this.frame(S0, (e, tx, ty, tz, nx, ny, nz, bx, by, bz) => { const a = fold[e] * k, b = fold[e + 1] * k, c = fold[e + 2] * k; P[e] = S0[e] + tx * a + nx * b + bx * c; P[e + 1] = S0[e + 1] + ty * a + ny * b + by * c; P[e + 2] = S0[e + 2] + tz * a + nz * b + bz * c; }); } else P.set(this.p);
    faces(P, w, h, N); this.pos.needsUpdate = this.nor.needsUpdate = true; if (!this.ink) return;
    const Q = this.ipos.array, E = this.ioff.array, M = w * h * 3; Q.set(P); Q.set(P, M); for (let i = 0; i < M; i++) { E[i] = N[i]; E[M + i] = -N[i]; }
    const out = (o, i) => { const x = P[o] - P[i], y = P[o + 1] - P[i + 1], z = P[o + 2] - P[i + 2], l = Math.hypot(x, y, z) || 1; for (const s of [0, M]) { E[s + o] += x / l; E[s + o + 1] += y / l; E[s + o + 2] += z / l; } }; for (let j = 0; j < h; j++) { const o = j * w * 3; out(o, o + 3); out(o + (w - 1) * 3, o + (w - 2) * 3); } for (let i = 0; i < w; i++) { const o = i * 3, b = ((h - 1) * w + i) * 3; out(o, o + w * 3); out(b, b - w * 3); } this.ipos.needsUpdate = this.ioff.needsUpdate = true;
  }
}
const NC = new Float32Array(17 * 20 * 3);
// What the cloth lies on: bone, place at rest, size
const CAPS = [['chest', 0, 1.36, 0.0135, 0.176], ['chest', 0.10, 1.40, 0.0085, 0.148], ['chest', -0.10, 1.40, 0.0085, 0.148], ['armHL', 0.231, 1.452, -0.0442, 0.090], ['armHR', -0.231, 1.452, -0.0442, 0.090], ['spine', 0, 1.16, 0.029, 0.166], ['hips', 0, 0.98, 0.0175, 0.182], ['hips', 0.08, 0.94, -0.003, 0.142], ['hips', -0.08, 0.94, -0.003, 0.142], ['legL', 0.12, 0.78, 0.009, 0.124], ['legR', -0.12, 0.78, 0.009, 0.124], ['shinL', 0.152, 0.42, -0.039, 0.096], ['shinR', -0.152, 0.42, -0.039, 0.096], ['legL', 0.133, 0.60, -0.001, 0.106], ['legR', -0.133, 0.60, -0.001, 0.106]];
function link(p, a, b, L, wa, k = 1, only = false) { const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-5; if (only && d >= L) return; const f = (d - L) / d * k; p[a] += x * f * wa; p[a + 1] += y * f * wa; p[a + 2] += z * f * wa; const w = 1 - wa; p[b] -= x * f * w; p[b + 1] -= y * f * w; p[b + 2] -= z * f * w; }
