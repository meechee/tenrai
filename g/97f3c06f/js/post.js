// Scene to screen: ink lines from depth, bloom, sun rays, speed lines, impact frames and the final grade
import * as THREE from 'three'; import { U, pass, blit } from './gl.js';
const DOWN = 'uniform sampler2D t; uniform vec2 px; uniform float first; void main() { vec3 c = vec3(0.0); for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) { vec3 s = texture2D(t, vUv + (vec2(x, y) * 2.0 - 1.0) * px).rgb; if (first > 0.5) { float l = max(s.r, max(s.g, s.b)); s = min(s, vec3(2.4)) * smoothstep(1.0, 1.5, l); } c += s; } gl_FragColor = vec4(c * 0.25, 1.0); }';
const UP = 'uniform sampler2D t, u; uniform vec2 px; void main() { vec3 c = texture2D(t, vUv).rgb * 4.0; c += (texture2D(t, vUv + px * vec2(1, 0)).rgb + texture2D(t, vUv - px * vec2(1, 0)).rgb + texture2D(t, vUv + px * vec2(0, 1)).rgb + texture2D(t, vUv - px * vec2(0, 1)).rgb) * 2.0; c += texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + px * vec2(1, -1)).rgb + texture2D(t, vUv + px * vec2(-1, 1)).rgb; gl_FragColor = vec4(texture2D(u, vUv).rgb + c / 16.0 * 0.85, 1.0); }';
const LAST = /* glsl */`
uniform sampler2D tC, tD, tB, tNoise; uniform vec2 px, uSunS, uZ, uMid; uniform float uSunOn, uSpeed, uBlur, uTime, uHurt, uInk, uFlash, uAsp, uFade, uImpact, uNight, uSat, uRing; uniform vec3 uSkyGlow, uRingC;
float inv(vec2 u) { return texture2D(tD, u).r * uZ.x + uZ.y; }
float sky(vec2 u) { float d = texture2D(tD, u).r; return uZ.x > 0.0 ? step(d, 0.0) : step(1.0, d); }
vec3 scene(vec2 u) { vec4 s = texture2D(tC, u); vec3 c = s.rgb; float ink = s.a * uInk; if (ink > 0.01) { float m = inv(u), l = inv(u - vec2(px.x, 0)), r = inv(u + vec2(px.x, 0)), t = inv(u + vec2(0, px.y)), d = inv(u - vec2(0, px.y)); float e = max(abs(l + r - 2.0 * m), abs(t + d - 2.0 * m)) / m, dist = 1.0 / m;
    float k = smoothstep(0.010, 0.05, e) * mix(0.16, 1.0, smoothstep(700.0, 40.0, dist)) * smoothstep(4200.0, 900.0, dist); c = mix(c, c * vec3(0.20, 0.17, 0.32), k * min(ink, 1.0) * 0.86); } return c; }
void main() { vec2 uv = vUv, q = (vUv - 0.5) * vec2(uAsp, 1.0); float r = length(q);
  if (uRing > 0.0) { vec2 z = (vUv - uRingC.xy) * vec2(uAsp, 1.0); float w = length(z), b = exp(-pow((w - uRingC.z) * 11.0, 2.0)) * uRing; uv -= z / max(w, 0.001) * b * 0.035 / vec2(uAsp, 1.0); }
  vec3 c = scene(uv);
  if (uBlur > 0.01) { vec2 d = (uMid - uv) * uBlur * smoothstep(0.12, 0.75, length((uv - uMid) * vec2(uAsp, 1.0))) * 0.11; float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); vec3 b = c; for (int i = 1; i < 7; i++) b += texture2D(tC, uv + d * (float(i) - j) / 6.0).rgb; c = b / 7.0; }
  c += texture2D(tB, uv).rgb * 0.46;
  if (uSunOn > 0.01) { vec2 d = (uSunS - uv) * 0.055, p = uv; float a = 0.0, w = 1.0; float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); p += d * j; for (int i = 0; i < 14; i++) { a += sky(p) * w; w *= 0.91; p += d; } float near = smoothstep(1.1, 0.0, length((uSunS - uv) * vec2(uAsp, 1.0))); c += uSkyGlow * a / 9.0 * near * near * 0.26 * uSunOn * (1.0 - smoothstep(0.75, 1.25, max(c.r, c.g))); }
  if (uSpeed > 0.01) { vec2 z = (vUv - uMid) * vec2(uAsp, 1.0); float an = atan(z.y, z.x), rr = length(z); float n = texture2D(tNoise, vec2(an * 1.9, floor(uTime * 24.0) * 0.137)).g, n2 = texture2D(tNoise, vec2(an * 4.7, floor(uTime * 24.0) * 0.371 + 0.5)).r; float ln = smoothstep(0.60, 0.74, n * 0.55 + n2 * 0.5) * smoothstep(0.40, 0.95, rr); c = mix(c, vec3(1.0), ln * uSpeed * 0.62); }
  c = mix(c, vec3(0.75, 0.04, 0.10), uHurt * smoothstep(0.35, 1.0, r) * 0.75); c *= 1.0 - smoothstep(0.62, 1.35, r) * 0.22; c += uFlash;
  float l = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(l), c, uSat); c = mix(c, c * c * (3.0 - 2.0 * min(c, vec3(1.0))), 0.20); vec3 hi = 0.86 + 0.14 * (1.0 - exp(-(c - 0.86) / 0.14 * 0.8)); c = mix(c, hi, step(vec3(0.86), c));
  if (uImpact > 0.01) { float m = inv(uv), e = max(abs(inv(uv - vec2(px.x * 1.5, 0)) + inv(uv + vec2(px.x * 1.5, 0)) - 2.0 * m), abs(inv(uv + vec2(0, px.y * 1.5)) + inv(uv - vec2(0, px.y * 1.5)) - 2.0 * m)) / m; vec2 z = (vUv - uMid) * vec2(uAsp, 1.0); float an = atan(z.y, z.x), n = texture2D(tNoise, vec2(an * 2.3, floor(uTime * 30.0) * 0.213)).g + texture2D(tNoise, vec2(an * 7.1, floor(uTime * 30.0) * 0.371)).r; float ray = smoothstep(1.02, 1.10, n * smoothstep(0.05, 0.6, length(z)) + 0.16 * length(z)); float t = step(0.46, l); t = abs(t - smoothstep(0.02, 0.06, e) * 0.9); t = mix(t, 1.0 - t, ray); vec3 bw = mix(vec3(0.03, 0.02, 0.06), vec3(1.0, 0.99, 0.96), uImpact > 1.5 ? 1.0 - t : t); c = mix(c, bw, min(uImpact > 1.5 ? uImpact - 1.0 : uImpact, 1.0)); }
  c = mix(c, vec3(0.02, 0.025, 0.07), uFade); gl_FragColor = vec4(c, 1.0); }`;
const V2 = () => ({ value: new THREE.Vector2() }), N = (v = 0) => ({ value: v });
export class Post {
  constructor(r) {
    this.r = r; this.rev = r.capabilities.reversedDepthBuffer; this.w = 0;
    this.down = pass(DOWN, { t: N(null), px: V2(), first: N() }); this.up = pass(UP, { t: N(null), u: N(null), px: V2() });
    this.last = pass(LAST, { tC: N(null), tD: N(null), tB: N(null), tNoise: U.tNoise, px: V2(), uSunS: V2(), uZ: V2(), uMid: { value: new THREE.Vector2(0.5, 0.5) }, uSunOn: N(), uSpeed: N(), uBlur: N(), uTime: U.uTime, uHurt: N(), uInk: N(1), uFlash: N(), uFade: N(), uImpact: N(), uAsp: N(1), uSat: N(1.1), uNight: U.uNight, uSkyGlow: U.uSkyGlow, uRing: N(), uRingC: { value: new THREE.Vector3() } });
    this.u = this.last.uniforms;
  }
  size(w, h, samples) {
    if (w === this.w && h === this.h && samples === this.s) return; this.w = w; this.h = h; this.s = samples;
    this.main?.depthTexture.dispose(); this.main?.dispose(); this.mips?.forEach((m) => m.dispose()); this.ups?.forEach((m) => m.dispose());
    const dt = new THREE.DepthTexture(w, h, THREE.FloatType); dt.minFilter = dt.magFilter = THREE.NearestFilter;
    this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples, depthTexture: dt }); this.mips = []; this.ups = [];
    let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); const o = { type: THREE.HalfFloatType, depthBuffer: false }; this.mips.push(new THREE.WebGLRenderTarget(a, b, o)); if (i < 5) this.ups.push(new THREE.WebGLRenderTarget(a, b, o)); }
  }
  bloom() {
    const r = this.r, m = this.mips; let src = this.main;
    m.forEach((t, i) => { const u = this.down.uniforms; u.t.value = src.texture; u.px.value.set(0.5 / src.width, 0.5 / src.height); u.first.value = i ? 0 : 1; blit(r, this.down, t); src = t; });
    let lo = m[5]; for (let i = 4; i >= 0; i--) { const u = this.up.uniforms; u.t.value = lo.texture; u.u.value = m[i].texture; u.px.value.set(1 / lo.width, 1 / lo.height); blit(r, this.up, this.ups[i]); lo = this.ups[i]; }
  }
  pulse(k) { this.onPulse?.(k); }
  finish(cam, target = null) {
    this.bloom(); const u = this.u, n = cam.near, f = cam.far; u.tC.value = this.main.texture; u.tD.value = this.main.depthTexture; u.tB.value = this.ups[0].texture; u.px.value.set(1 / this.w, 1 / this.h).multiplyScalar(Math.max(1, this.h / 900)); u.uAsp.value = this.w / this.h;
    if (this.rev) u.uZ.value.set(1 / n - 1 / f, 1 / f); else u.uZ.value.set(1 / f - 1 / n, 1 / n);
    const s = this.t1 ??= new THREE.Vector3(), d = this.t2 ??= new THREE.Vector3(); s.copy(U.uSun.value).multiplyScalar(5000).add(cam.position).project(cam); cam.getWorldDirection(d); const k = d.dot(U.uSun.value);
    u.uSunS.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5); u.uSunOn.value = k > 0.2 && U.uAirK.value > 0.5 ? Math.min(1, (k - 0.2) * 2.5) * (1 - U.uNight.value) * Math.exp(-Math.max(0, U.uAlt.value) / 8000) : 0;
    blit(this.r, this.last, target);
  }
}
