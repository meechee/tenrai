// Time of day, the sky from street to space, stars, and heaped cumulus made of puffs that part when you fly through them
import * as THREE from 'three'; import { U, make, inst, touch } from './gl.js'; import { rng, hex, lerp, clamp, smooth, TAU } from './util.js';
// hour: sunlight, shade tint, zenith, horizon, glow, lit cloud, dim cloud, haze
const KEYS = [
  [0, '#8ba6ee', '#46569f', '#080f38', '#253a80', '#2a3a7a', '#6f86c8', '#29376f', 0.8], [4.6, '#8b9be0', '#4a58a4', '#10184a', '#4a5396', '#6a4a88', '#8a8fd0', '#38427f', 0.9],
  [5.9, '#ffb68e', '#7770b8', '#2f479c', '#ffb09c', '#ff8a5c', '#ffc7b0', '#8a7dbd', 1.15], [7.2, '#ffe3b8', '#8f97d2', '#2468cc', '#ffe0bc', '#ffc27a', '#fff0dc', '#9ea4da', 1.1],
  [9.5, '#fffae8', '#9bb0da', '#0c55b8', '#b4e0f4', '#ffeec0', '#ffffff', '#9dbbe8', 0.72], [14.5, '#fffaea', '#9db2dc', '#0a4eae', '#a8daf4', '#fff0c8', '#ffffff', '#9ab9ea', 0.72],
  [16.6, '#ffe4a8', '#9492d0', '#2560bc', '#ffdca4', '#ffc060', '#ffeec8', '#a097cd', 1.05], [18.2, '#ff9c58', '#9a7cc4', '#31419a', '#ff9862', '#ff6a34', '#ffb184', '#82599a', 1.2],
  [19.3, '#c47cb4', '#695eb0', '#1d266c', '#bc668e', '#c04a70', '#b484bc', '#4a4488', 1.05], [20.6, '#8ba6ee', '#46569f', '#0a113c', '#294388', '#2c3c80', '#6f86c8', '#2c3b7a', 0.85], [24, '#8ba6ee', '#46569f', '#080f38', '#253a80', '#2a3a7a', '#6f86c8', '#29376f', 0.8]].map((k) => [k[0], ...k.slice(1, 8).map(hex), k[8]]);
export const FARZ = `
#ifdef USE_REVERSED_DEPTH_BUFFER
 gl_Position.z = 0.0;
#else
 gl_Position.z = gl_Position.w * 0.9999999;
#endif
`;
export const col = (h) => new THREE.Vector3(...hex(h)), SPACE = { sun: new THREE.Vector3(0.442, 0.563, 0.696).normalize(), col: col('#fffcf4'), shade: col('#62678a'), top: col('#1a66d8'), low: col('#a8e0fa'), glow: col('#fff0c8'), dim: col('#9db4e8') };
const SPAN = 15000, CEIL = 760;
const GLOOM = [['uSunCol', 0.74, 0.76, 0.62], ['uShade', 0.62, 0.64, 0.46], ['uSkyTop', 0.86, 0.88, 0.76], ['uSkyLow', 0.84, 0.87, 0.74], ['uSkyGlow', 0.86, 0.88, 0.74], ['uCloudLit', 0.80, 0.82, 0.70], ['uCloudDim', 0.80, 0.82, 0.68]];
export class Sky {
  constructor(scene) {
    this.hour = 10.2; this.speed = 0; // hours per second
    const dome = this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), make({ vary: 'vec3 vD', side: THREE.BackSide, depthWrite: false, vert: 'vD = position; P = position * 1000.0 + uCam;', post: FARZ, fhead: `
      float starf(vec3 d, float s, float cut) { vec3 p = d * s, i = floor(p), f = fract(p) - 0.5; float h = fract(sin(dot(i, vec3(12.9898, 78.233, 37.719))) * 43758.5453); float tw = 0.75 + 0.25 * sin(uTime * (1.0 + h * 3.0) + h * 90.0); return h > cut ? smoothstep(0.30, 0.02, length(f)) * tw : 0.0; }`,
      frag: `vec3 d = normalize(vD); float am = airTo(d); vec3 c = skyFrom(d, am); float up = dot(d, uUp), low = exp(-max(uAlt, 0.0) / 9000.0), lum = max(c.r, max(c.g, c.b));
      float hiCl = smoothstep(0.04, 0.30, up) * low * uAirK; if (hiCl > 0.01) { vec2 q = d.xz / (0.24 + up); float a = texture2D(tNoise, q * 0.10 + uTime * 0.0004).r, b = texture2D(tNoise, q * vec2(0.13, 0.42) + uTime * 0.0006).g; float ci = smoothstep(0.50, 0.80, a * 0.5 + b * 0.55); c = mix(c, uCloudLit, ci * hiCl * 0.5 * (1.0 - uNight * 0.75)); }
      float dark = smoothstep(0.42, 0.06, lum); if (dark > 0.01) { float st = starf(d, 190.0, 0.982) * 0.8 + starf(d.zxy, 105.0, 0.986) * 1.2 + starf(d.yzx, 52.0, 0.992) * 1.7; vec3 tint = mix(vec3(1.0, 0.86, 0.72), vec3(0.74, 0.86, 1.0), fract(d.x * 37.0 + d.y * 91.0));
        vec3 mn = normalize(vec3(0.42, 0.62, -0.66)); float bd = dot(d, mn), band = exp(-bd * bd * 11.0); vec2 mq = vec2(atan(dot(d, normalize(cross(mn, vec3(0, 1, 0)))), dot(d, normalize(cross(mn, normalize(cross(mn, vec3(0, 1, 0))))))) * 0.5, bd); float mw = textureLod(tNoise, mq * vec2(0.9, 1.1), 0.0).r, mz = textureLod(tNoise, mq * vec2(2.7, 3.1) + 0.3, 0.0).a, dust = smoothstep(0.45, 0.62, textureLod(tNoise, mq * vec2(1.6, 2.6) + 0.7, 0.0).g) * exp(-bd * bd * 60.0);
        vec3 milk = band * (0.25 + 0.9 * smoothstep(0.35, 0.75, mw)) * mix(vec3(0.10, 0.14, 0.36), vec3(0.30, 0.22, 0.50), smoothstep(0.42, 0.68, mz)) * (1.0 - 0.75 * dust); float neb = smoothstep(0.52, 0.78, texture2D(tNoise, d.xy * 0.35 + d.z * 0.22).r) * smoothstep(0.4, 0.7, texture2D(tNoise, d.zy * 0.5 + 0.2).a); milk += neb * vec3(0.03, 0.09, 0.17);
        float grd = smoothstep(-0.02, 0.10, up + (1.0 - low) * 1.3); float fst = starf(d.xzy, 310.0, 0.975) * 0.5; c += ((st + fst * (1.0 - low)) * tint * (0.8 + band * 0.8) * mix(1.0, 1.5, 1.0 - low) + milk * mix(0.62, 1.05, 1.0 - low)) * dark * grd * mix(0.8, 1.0, 1.0 - low); }
      float s = dot(d, uSun), sunUp = mix(1.0 - smoothstep(0.3, 0.7, uNight), 1.0, 1.0 - low);
      float disc = smoothstep(0.99930, 0.99952, s); c = mix(c, vec3(1.5, 1.36, 1.12), disc * sunUp); c += mix(uSkyGlow, vec3(1.0, 0.9, 0.72), 1.0 - low) * (smoothstep(0.984, 1.0, s) * 0.36 + pow(max(s, 0.0), 900.0) * 0.5) * sunUp;
      c += (pow(max(s, 0.0), 420.0) * 0.30 + pow(max(s, 0.0), 40.0) * 0.10) * uNight * low * vec3(0.62, 0.76, 1.0); o = vec4(c, 0.0);` })); dome.frustumCulled = false; dome.renderOrder = 5; scene.add(dome); this.clouds(scene); this.update({ position: new THREE.Vector3() });
  }
  clouds(scene) {
    const R = rng(77), n0 = []; this.groups = [];
    const heap = (x, y, z, s, tall, far) => { const g = { x, y, z, s: s * 2.3, far, items: [] }, n = Math.round((far ? 30 : 24) + tall * 30); const lobes = Array.from({ length: 3 + (tall * 4 | 0) }, () => [R.r(-1, 1) * 0.9, R.r(0.3, 1), R.r(-0.6, 0.6)]);
      for (let i = 0; i < n; i++) { const l = R.pick(lobes), t = Math.pow(R(), 1.35) * l[1], w = 1 - t * 0.62; g.items.push([(l[0] * (1 - t * 0.55) + R.r(-0.42, 0.42) * w) * s, t * s * (0.34 + tall * 1.15), (l[2] + R.r(-0.4, 0.4) * w) * s, s * (0.30 + 0.16 * R()) * (1 - t * 0.42), t, R(), 0, 0, 0]); }
      this.groups.push(g); n0.push(...g.items); };
    for (let i = 0; i < 64; i++) heap(R.r(-SPAN / 2, SPAN / 2), R.r(CEIL, CEIL + 460), R.r(-SPAN / 2, SPAN / 2), R.r(170, 430), R.r(0, 0.6), false);
    for (let i = 0; i < 22; i++) { const a = (i + R() * 0.7) / 22 * TAU, d = R.r(13500, 17500); heap(Math.cos(a) * d, R.r(300, 900), Math.sin(a) * d, R.r(1700, 3000), R.r(0.3, 1), true); }
    this.count = n0.length; const g = this.geo = inst(new THREE.PlaneGeometry(2, 2), { iA: 4, iB: 4 }, this.count); this.keys = new Float64Array(this.count); this.buf = new Float32Array(this.count * 8);
    this.mesh = new THREE.Mesh(g, make({ vary: 'vec2 vT; vec4 vB; vec3 vC', blend: 'alpha', depthWrite: false, head: 'attribute vec4 iA, iB;', vert: `vec3 f = normalize(iA.xyz - uCam); vec3 r = normalize(cross(f, abs(f.y) > 0.98 ? vec3(1, 0, 0) : vec3(0, 1, 0))), u = cross(r, f); float a = (iB.y - 0.5) * 1.1, c = cos(a), s = sin(a); vec2 q = mat2(c, s, -s, c) * position.xy; P = iA.xyz + (r * q.x + u * q.y * 0.86) * iA.w; float v = floor(iB.y * 4.0); vT = (uv + vec2(mod(v, 2.0), floor(v * 0.5))) * 0.5; vB = iB; vC = vec3(c, s, 0.0);`,
      fhead: 'uniform sampler2D tPuff;', frag: `vec4 t = texture2D(tPuff, vT); float al = smoothstep(0.35, 0.62, t.a); if (al < 0.01) discard; vec2 n2 = t.xy * 2.0 - 1.0; vec2 e2 = fract(vT * 2.0) * 2.0 - 1.0; n2 = mix(n2, e2 * 0.95, 0.5); n2 /= max(1.0, length(n2)); n2 = mat2(vC.x, vC.y, -vC.y, vC.x) * n2; vec3 f = normalize(vW - uCam), r = normalize(cross(f, abs(f.y) > 0.98 ? vec3(1, 0, 0) : vec3(0, 1, 0))), u = cross(r, f); vec3 n = normalize(r * n2.x + u * n2.y - f * sqrt(max(0.0, 1.0 - dot(n2, n2))));
      float up = vB.x; float l = dot(n, uSun) * 0.62 + n.y * 0.28 + up * 0.42 - 0.10 + (texture2D(tNoise, vW.xy * 0.0013 + vW.z * 0.0011).g - 0.5) * 0.5; vec3 c = mix(uCloudDim, mix(uCloudDim, uCloudLit, 0.62), smoothstep(0.02, 0.10, l)); c = mix(c, uCloudLit, smoothstep(0.30, 0.38, l)); float rim = pow(max(dot(f, uSun), 0.0), 6.0); c += uSkyGlow * rim * (1.0 - sqrt(max(0.0, 1.0 - dot(n2, n2)))) * 0.55;
      if (vB.w > 0.5) { float hz = 0.10 + 0.62 * smoothstep(1700.0, 200.0, vW.y); c = mix(c, skyAt(normalize(vec3(f.x, max(f.y, 0.0) * 0.4 + 0.02, f.z))), hz * exp(-uAlt / 5000.0)); } else c = air(c, vW); al *= vB.z; o = vec4(c, al);` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; scene.add(this.mesh); this.tick = 0;
  }
  // Far first. A bucket sort over distance keeps this cheap enough to redo often
  sort(cam) {
    const c = cam.position, w = U.uTime.value * 5, out = this.geo.attributes, high = smooth(16000, 7000, U.uAlt.value), near = this.near ??= []; let n = 0; near.length = 0; const L = this.list ??= []; L.length = 0; if (high < 0.01) { this.geo.instanceCount = 0; return; }
    for (const g of this.groups) { let gx = g.x, gz = g.z, edge = 1; if (!g.far) { gx = ((g.x + w - c.x + SPAN / 2) % SPAN + SPAN) % SPAN - SPAN / 2 + c.x; gz = ((g.z - c.z + SPAN / 2) % SPAN + SPAN) % SPAN - SPAN / 2 + c.z; edge = smooth(SPAN / 2, SPAN / 2 - 1300, Math.max(Math.abs(gx - c.x), Math.abs(gz - c.z))); } else { gx += c.x * 0.85; gz += c.z * 0.85; }
      g.cx = gx; g.cz = gz; const isNear = !g.far && Math.hypot(gx - c.x, g.y - c.y, gz - c.z) < g.s + 500; if (isNear) near.push(g);
      for (const p of g.items) { if (p[6] || p[7] || p[8]) { p[6] *= 0.985; p[7] *= 0.985; p[8] *= 0.985; if (Math.abs(p[6]) + Math.abs(p[7]) + Math.abs(p[8]) < 0.5) p[6] = p[7] = p[8] = 0; } const x = gx + p[0] + p[6], y = g.y + p[1] + p[7], z = gz + p[2] + p[8], d = Math.hypot(x - c.x, y - c.y, z - c.z), fade = (g.far ? 1 : smooth(p[3] * 0.3, p[3] * 1.5, d) * edge) * high; if (fade > 0.01) L.push([d, x, y, z, p[3], p[4], p[5], fade, g.far ? 1 : 0]); } }
    L.sort((x, y) => y[0] - x[0]); const a = out.iA.array, b = out.iB.array; for (const p of L) { a[n * 4] = p[1]; a[n * 4 + 1] = p[2]; a[n * 4 + 2] = p[3]; a[n * 4 + 3] = p[4]; b[n * 4] = p[5]; b[n * 4 + 1] = p[6]; b[n * 4 + 2] = p[7]; b[n * 4 + 3] = p[8]; n++; }
    this.geo.instanceCount = n; touch(out.iA, n); touch(out.iB, n);
  }
  // Flying fast through a cloud punches a hole in it. Returns how deep inside cloud the place is, 0 to 1
  part(p, vel, speed) {
    let k = 0; if (!this.near) return 0; const vl = Math.max(1, speed), r = clamp(speed * 0.22, 40, 240);
    for (const g of this.near) for (const q of g.items) { const x = g.cx + q[0] + q[6] - p.x, y = g.y + q[1] + q[7] - p.y, z = g.cz + q[2] + q[8] - p.z, d = Math.hypot(x, y, z); if (d < q[3]) k = Math.max(k, 1 - d / q[3]); if (speed > 160 && d < r + q[3]) { const t = (x * vel.x + y * vel.y + z * vel.z) / (vl * vl), ox = x - vel.x * t, oy = y - vel.y * t, oz = z - vel.z * t, o = Math.max(4, Math.hypot(ox, oy, oz)), s = (r + q[3] * 0.6 - o) * 0.16; if (s > 0) { q[6] += ox / o * s + vel.x / vl * s * 0.3; q[7] += oy / o * s + vel.y / vl * s * 0.3; q[8] += oz / o * s + vel.z / vl * s * 0.3; } } }
    return k;
  }
  update(cam, dt = 0) {
    this.hour = ((this.hour + dt * this.speed) % 24 + 24) % 24; const h = this.hour; let i = 0; while (KEYS[i + 1][0] < h) i++; const a = KEYS[i], b = KEYS[i + 1], t = clamp((h - a[0]) / (b[0] - a[0])), put = (u, k) => u.value.set(lerp(a[k][0], b[k][0], t), lerp(a[k][1], b[k][1], t), lerp(a[k][2], b[k][2], t));
    put(U.uSunCol, 1); put(U.uShade, 2); put(U.uSkyTop, 3); put(U.uSkyLow, 4); put(U.uSkyGlow, 5); put(U.uCloudLit, 6); put(U.uCloudDim, 7); U.uFog.value = lerp(a[8], b[8], t);
    U.uNight.value = this.night = h < 12 ? smooth(6.0, 4.6, h) : smooth(18.7, 20.2, h); const day = (h - 5.4) / 13.6, el = Math.sin(clamp(day) * Math.PI), az = lerp(-0.35, Math.PI + 0.35, clamp(day)), s = U.uSun.value;
    if (h > 5.4 && h < 19) s.set(Math.cos(az) * 0.95, Math.max(0.07, el * 1.02), 0.42 + 0.22 * el); else s.set(-0.42, 0.62, -0.66); s.normalize(); const swap = Math.min(Math.abs(h - 5.4), Math.abs(h - 19)); U.uSunCol.value.lerp(U.uShade.value, smooth(0.35, 0, swap) * 0.85);
    const sp = this.space || 0; if (sp > 0) { U.uNight.value = this.night *= 1 - sp; s.lerp(SPACE.sun, sp).normalize(); U.uSunCol.value.lerp(SPACE.col, sp); U.uShade.value.lerp(SPACE.shade, sp); U.uSkyTop.value.lerp(SPACE.top, sp); U.uSkyLow.value.lerp(SPACE.low, sp); U.uSkyGlow.value.lerp(SPACE.glow, sp); U.uCloudLit.value.lerp(SPACE.col, sp); U.uCloudDim.value.lerp(SPACE.dim, sp); }
    const gl = (this.gloom || 0) * (1 - 0.32 * (this.flick || 0)); if (gl > 0.003) { for (const [n, r, g, b] of GLOOM) { const v = U[n].value; v.x *= 1 - gl * r; v.y *= 1 - gl * g; v.z *= 1 - gl * b; } } // someone gathers so much power that the light goes
    if (this.tick++ % 5 === 0) this.sort(cam);
  }
}
