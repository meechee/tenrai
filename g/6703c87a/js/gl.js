// The shared look. Every surface goes through toon() and air(), so light, shade and distance agree from street level to orbit.
// Colours are painted and blended as display values: there is no tone curve, so what is written is what is seen.
import * as THREE from 'three';

const v3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) }), num = (v = 0) => ({ value: v });
export const NL = 6; // moving lights: explosions, beams, power
export const RE = 600000, SEA = -5; // planet radius and sea level, in metres
export const U = {
  uTime: num(), uCam: v3(), uEye: v3(), uLUp: v3(0, 1, 0), uOrg: v3(), uGL: v3(0, -RE + SEA, 0), uShCity: num(1), uUp: v3(0, 1, 0), uAlt: num(), uGC: v3(0, -RE + SEA, 0), uGR: num(RE), uAirK: num(1),
  uSun: v3(0.5, 0.6, 0.4), uSunCol: v3(1, 1, 1), uShade: v3(0.5, 0.55, 0.8), uFill: v3(), uSkyTop: v3(), uSkyLow: v3(), uSkyGlow: v3(), uCloudLit: v3(1, 1, 1), uCloudDim: v3(0.6, 0.7, 0.9),
  uNight: num(), uFog: num(1), uWind: { value: new THREE.Vector2(1, 0.3) }, uHero: v3(), uFlashL: num(),
  uLightP: { value: Array.from({ length: NL }, () => new THREE.Vector4(0, -1e6, 0, 1)) }, uLightC: { value: Array.from({ length: NL }, () => new THREE.Vector3()) },
  tSh0: num(null), tSh1: num(null), tSh2: num(null), uShM: { value: [0, 1, 2].map(() => new THREE.Matrix4()) }, uShB: { value: new THREE.Vector3() }, uShOn: num(1),
  tNoise: num(null), tCrack: num(null), tPuff: num(null), tDust: num(null), tOcc: num(null),
};

export const COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow; precision highp samplerCube;
#define NL ${NL}
#define HA 2500.0
uniform float uTime, uAlt, uGR, uAirK, uNight, uFog, uShOn, uShCity, uFlashL; uniform vec3 uCam, uEye, uLUp, uOrg, uGL, uUp, uGC, uSun, uSunCol, uShade, uFill, uSkyTop, uSkyLow, uSkyGlow, uCloudLit, uCloudDim, uHero, uShB; uniform vec2 uWind;
uniform vec4 uLightP[NL]; uniform vec3 uLightC[NL]; uniform mat4 uShM[3];
uniform sampler2D tNoise, tCrack, tOcc;
float hash1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float hash21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 hash22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float sat(float x) { return clamp(x, 0.0, 1.0); }
`;
// Air: how much of it a line of sight crosses decides both the sky and how far things fade. One formula from the street to space.
export const AIR = /* glsl */`
float rise(float mu) { mu = max(mu, 0.0); return 1.0 / (mu + 0.052 * exp(-9.0 * mu)); }
float airTo(vec3 d) { float mu = dot(d, uUp), h = max(uAlt, 0.0), rho = exp(-h / HA); if (mu >= 0.0) return rho * rise(mu);
  float ht = max((uGR + h) * sqrt(max(1.0 - mu * mu, 0.0)) - uGR, 0.0); return max(38.4 * exp(-ht / HA) - rho * rise(-mu), 0.0); }
vec3 skyFrom(vec3 d, float am) { float s = max(dot(d, uSun), 0.0), thick = 1.0 - exp(-am * 1.9), pale = 1.0 - exp(-am * 0.155);
  vec3 c = mix(uSkyTop, uSkyLow, pale); c += uSkyGlow * (pow(s, 5.0) * 0.40 * (0.25 + pale) + pow(s, 40.0) * 0.16); return c * thick * uAirK; }
vec3 skyAt(vec3 d) { return skyFrom(d, airTo(d)); }
float altOf(vec3 w) { return length(w - uGC) - uGR; }
vec3 air(vec3 c, vec3 w) { if (uAirK < 0.01) return c; vec3 r = w - uCam; float L = length(r); vec3 d = r / max(L, 0.001); float a = max(uAlt, 0.0), b = max(altOf(w), 0.0), dh = (b - a) / HA;
  float k = abs(dh) < 0.002 ? exp(-a / HA) : (exp(-a / HA) - exp(-b / HA)) / dh; float am = L / HA * k;
  float hi = smoothstep(6000.0, 30000.0, a); if (hi > 0.0) am = mix(am, rise(dot(normalize(w - uGC), -d)) * exp(-b / HA), hi);
  float f = 1.0 - exp(-pow(am * 0.31 * uFog, 1.25)); vec3 low = normalize(d - uUp * dot(d, uUp) + uUp * 0.10); vec3 hz = mix(skyFrom(low, 7.0), (uSkyTop * 0.75 + uSkyLow * 0.35) * (1.0 - 0.8 * uNight), hi); return mix(c, hz, min(f, 0.97) * uAirK); }
`;
// Point lights: lightning, fires, eyes, engines
export const LAMPS = /* glsl */`vec3 lamps(vec3 base, vec3 w, vec3 n) { vec3 o = vec3(0.0); for (int i = 0; i < NL; i++) { vec3 r = uLightP[i].xyz - w; float L = length(r), a = 1.0 - L / uLightP[i].w; if (a <= 0.0) continue;
    float k = a * a * (0.4 + 0.6 * smoothstep(-0.1, 0.25, dot(n, r / max(L, 0.01)))); k = mix(k, floor(k * 5.0 + 0.5) / 5.0, 0.6); o += uLightC[i] * k; } o /= 1.0 + 0.45 * max(o.r, max(o.g, o.b)); return base * o + o * 0.07; }
`;
export const LIGHT = /* glsl */`
uniform sampler2DShadow tSh0, tSh1, tSh2;
float cloudShade(vec2 p) { float n = texture2D(tNoise, p * 0.00016 + uTime * vec2(0.0009, 0.0003)).r * 0.65 + texture2D(tNoise, p * 0.00061 - uTime * 0.0006).g * 0.35; return smoothstep(0.53, 0.58, n); }
float tap4(sampler2DShadow s, vec3 q, float t) { return (texture(s, vec3(q.xy + t * vec2(-0.5, -0.5), q.z)) + texture(s, vec3(q.xy + t * vec2(0.5, -0.5), q.z)) + texture(s, vec3(q.xy + t * vec2(-0.5, 0.5), q.z)) + texture(s, vec3(q.xy + t * vec2(0.5, 0.5), q.z))) * 0.25; }
float edgeOf(vec3 q) { vec3 e = abs(q - 0.5) * 2.0; return max(max(e.x, e.y), e.z); }
float sunLit(vec3 w, vec3 n) { if (uShOn < 0.5) return 1.0;
  vec3 q = (uShM[0] * vec4(w + n * 0.05, 1.0)).xyz; float e = edgeOf(q); if (e < 0.97) { q.z += uShB.x; return tap4(tSh0, q, 0.0007); }
  q = (uShM[1] * vec4(w + n * 0.3, 1.0)).xyz; e = edgeOf(q); if (e < 0.98) { q.z += uShB.y; return tap4(tSh1, q, 0.0006); }
  q = (uShM[2] * vec4(w + n * 1.6, 1.0)).xyz; e = edgeOf(q); if (e < 1.0) { q.z += uShB.z; return mix(tap4(tSh2, q, 0.0006), 1.0, smoothstep(0.9, 1.0, e)); }
  return 1.0; }
${LAMPS}// base colour, normal, place, how open the place is to the sky, how far light wraps round
vec3 toonS(vec3 base, vec3 n, vec3 w, float ao, float wrap, float sh) { float d = dot(n, uSun), lit = smoothstep(-0.03 - wrap, 0.07 - wrap * 0.3, d) * sh;
  float high = smoothstep(0.66, 0.74, d) * lit; vec3 shade = base * uShade * (0.86 + 0.20 * dot(n, uLUp)) * mix(0.70, 1.0, ao);
  vec3 c = mix(shade, base * uSunCol, lit * mix(0.8, 1.0, ao)) + base * uSunCol * high * 0.06; c = mix(c, 0.93 + (c - 0.93) * 0.3, step(vec3(0.93), c)); return c + lamps(base, w, n); }
vec3 toon(vec3 base, vec3 n, vec3 w, float ao, float wrap) { return toonS(base, n, w, ao, wrap, dot(n, uSun) > -0.03 - wrap ? sunLit(w, n) : 0.0); }
`;
// How shut in a place is by the buildings round it: streets darken toward the bottom
export const OCC = /* glsl */`
float skyOpen(vec3 w) { float h = texture2D(tOcc, w.xz / 8192.0 + 0.5).r * 160.0; return 1.0 - 0.60 * smoothstep(0.0, 1.0, (h - w.y) / 58.0); }
`;
// One material and its shadow twin. vary: 'vec3 vN; vec2 vT', vert sets `vec3 P` (place in the frame) and the varyings, frag sets `vec4 o` (o.a = ink strength on solid things), clip may discard
export function make({ vary = '', head = '', vert, fhead = '', frag, clip = '', uniforms = {}, blend = null, side = THREE.FrontSide, depthWrite = true, depthTest = true, shadow = false, defines = {}, post = '', local = false }) {
  // local: placed in the frame that moves with the hero (people, effects, the Moon). Otherwise in the city's own frame
  const HERE = local ? '#define uCam uEye\n#define uGC uGL\n' : '#define uShOn uShCity\n';
  const vs = vary.split(';').map((s) => s.trim()).filter(Boolean).map((s) => (s.startsWith('flat ') ? 'flat varying ' + s.slice(5) : 'varying ' + s) + ';').join('\n');
  const vertexShader = COMMON + HERE + 'varying vec3 vW;\n' + vs + '\n' + head + '\nvoid main() { vec3 P = vec3(0.0);\n' + vert + '\n vW = P; gl_Position = projectionMatrix * viewMatrix * vec4(P' + (local ? '' : ' - uOrg') + ', 1.0);' + post + ' }';
  const pre = COMMON + HERE + 'varying vec3 vW;\n' + vs + '\n', un = { ...U, ...uniforms };
  const m = new THREE.ShaderMaterial({ uniforms: un, defines: { ...defines }, side, depthWrite, depthTest, vertexShader, fragmentShader: pre + AIR + LIGHT + OCC + fhead + '\nvoid main() { vec4 o = vec4(1.0);\n' + clip + '\n' + frag + '\n gl_FragColor = o; }' });
  if (blend) { m.transparent = true; m.blending = THREE.CustomBlending; m.blendSrc = blend === 'alpha' ? THREE.SrcAlphaFactor : THREE.OneFactor; m.blendDst = blend === 'add' ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = blend === 'add' ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor; }
  if (shadow) m.userData.shadow = new THREE.ShaderMaterial({ uniforms: un, defines: { ...defines, SHADOW: 1 }, side: THREE.DoubleSide, vertexShader, fragmentShader: pre + fhead + '\nvoid main() { ' + clip + '\n gl_FragColor = vec4(1.0); }' });
  return m;
}
// Things that throw shadows, by how far away they still matter: 0 near only, 1 near and middle, 2 all
export const casters = [];
export function cast(mesh, reach = 2) { for (let i = 0; i <= reach; i++) mesh.layers.enable(i + 1); casters.push(mesh); return mesh; }
export function uncast(mesh) { const i = casters.indexOf(mesh); if (i >= 0) casters.splice(i, 1); }

const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const fsScene = new THREE.Scene(), fsCam = Object.assign(new THREE.Camera(), { updateProjectionMatrix() {} }), fsMesh = new THREE.Mesh(tri); fsMesh.frustumCulled = false; fsScene.add(fsMesh); fsScene.matrixWorldAutoUpdate = false;
export const pass = (frag, uniforms = {}, o = {}) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'precision highp float; precision highp int; precision highp sampler2D; varying vec2 vUv;\n' + frag, ...o });
export function blit(r, mat, target, face) { fsMesh.material = mat; r.setRenderTarget(target, face); r.render(fsScene, fsCam); }
export function inst(geo, attrs, count) {
  const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
  for (const k in attrs) { const a = new THREE.InstancedBufferAttribute(new Float32Array(count * attrs[k]), attrs[k]); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } g.instanceCount = 0; return g;
}
export function touch(attr, n, from = 0) { attr.clearUpdateRanges(); if (n > 0) { attr.addUpdateRange(from * attr.itemSize, n * attr.itemSize); attr.needsUpdate = true; } }

// ---- Textures made once at the start -----------------------------------------
const TILE = /* glsl */`
float h2(vec2 p, float per) { p = mod(p, per); vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p, float per) { p = mod(p, per); vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float vn(vec2 p, float per) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i, per), h2(i + vec2(1, 0), per), f.x), mix(h2(i + vec2(0, 1), per), h2(i + vec2(1, 1), per), f.x), f.y); }
float fb(vec2 p, float per, float s) { float a = 0.5, r = 0.0; p += s * 17.0; for (int i = 0; i < 5; i++) { r += a * vn(p * per, per); p += 3.17 / per; per *= 2.0; a *= 0.5; } return r / 0.97; }`;
const NOISE = TILE + `void main() { float r = 0.0, a = 0.5, per = 5.0; for (int i = 0; i < 5; i++) { r += a * (1.0 - abs(vn(vUv * per + 9.0 * float(i), per) * 2.0 - 1.0)); per *= 2.0; a *= 0.5; }
  gl_FragColor = vec4(fb(vUv, 4.0, 1.0), fb(vUv, 7.0, 2.0), h2(floor(vUv * 256.0) + 0.5, 256.0), r); }`;
// Cracks: distance to the nearest break, a number for each fragment, and a finer set of breaks inside
const CRACK = TILE + `vec3 vor(vec2 x, float per) { vec2 c = floor(x), f = fract(x), mr = vec2(0.0), mg = vec2(0.0); float md = 8.0; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j), r = g + h22(c + g, per) * 0.9 + 0.05 - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = g; } }
  float e = 8.0; for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 g = mg + vec2(i, j), r = g + h22(c + g, per) * 0.9 + 0.05 - f; vec2 q = r - mr; if (dot(q, q) > 1e-4) e = min(e, dot(0.5 * (mr + r), normalize(q))); } return vec3(e, h22(c + mg + 31.0, per).x, sqrt(md)); }
  void main() { vec2 w = vUv + (vec2(fb(vUv, 9.0, 3.0), fb(vUv, 9.0, 5.0)) - 0.5) * 0.03; vec3 a = vor(w * 9.0, 9.0), b = vor(w * 26.0, 26.0); gl_FragColor = vec4(sat(a.x * 2.0), a.y, sat(b.x * 2.0), b.y); }`.replace(/sat\(/g, 'min(1.0, ');
// One cloud of dust drawn as an inker would: a few round lumps, one before the other. Slope, how far forward, and a line (0.62) where one stands before the next
const DUST = `float h(float n) { return fract(sin(n * 91.345 + 7.7) * 47453.5453); }
void main() { vec2 c = floor(vUv * 2.0), p = fract(vUv * 2.0) * 2.0 - 1.0; float s = c.x + c.y * 2.0, best = -9.0, next = -9.0, rim = 1.0; vec3 n = vec3(0.0, 0.0, 1.0);
  for (int i = 0; i < 19; i++) { float f = float(i) * 3.0 + s * 71.0, u = float(i), a, r, R, z0; if (i == 0) { a = 0.0; r = 0.0; R = 0.56; z0 = 0.0; } else if (i < 10) { a = (u + 0.55 * h(f)) / 9.0 * 6.2832; r = 0.50 + 0.10 * h(f + 1.0); R = 0.25 + 0.12 * h(f + 2.0); z0 = 0.10 + 0.22 * h(f + 4.0); } else { a = (u + 0.8 * h(f)) / 9.0 * 6.2832 + 0.4; r = 0.10 + 0.34 * h(f + 1.0); R = 0.17 + 0.13 * h(f + 2.0); z0 = 0.42 + 0.22 * h(f + 4.0); }
    vec2 e = p - vec2(cos(a), sin(a)) * r; float q = R * R - dot(e, e); if (q > 0.0) { float z = z0 + sqrt(q); if (z > best) { next = best; best = z; rim = R - length(e); n = vec3(e, sqrt(q)) / R; } else next = max(next, z); } }
  float line = smoothstep(0.018, 0.010, rim) * step(-1.0, next) * step(next + 0.10, best); gl_FragColor = vec4(n.xy * 0.5 + 0.5, clamp(best * 0.95, 0.0, 1.0), best > -1.0 ? 1.0 - 0.38 * line : 0.0); }`;
// Rounded puffs for cloud: surface slope and how thick
const PUFF = `float h(float n) { return fract(sin(n * 91.345 + 7.7) * 47453.5453); }
void main() { vec2 c = floor(vUv * 2.0); vec2 p = fract(vUv * 2.0) * 2.0 - 1.0; float s = c.x + c.y * 2.0; float best = -1.0; vec3 n = vec3(0.0, 0.0, 1.0);
  for (int i = 0; i < 60; i++) { float f = float(i) + s * 100.0; float a = h(f) * 6.2832, r = sqrt(h(f + 0.31)) * (i < 14 ? 0.34 : 0.62), R = i < 14 ? 0.34 + 0.16 * h(f + 0.7) : mix(0.27, 0.15, h(f + 0.7)); vec2 o = vec2(cos(a), sin(a)) * r; float z0 = (i < 14 ? 0.1 : sqrt(max(0.0, 0.46 - r * r)) * 0.8); vec2 e = p - o; float q = R * R - dot(e, e); if (q > 0.0) { float z = z0 + sqrt(q); if (z > best) { best = z; n = vec3(e, sqrt(q)) / R; } } }
  gl_FragColor = vec4(n.xy * 0.5 + 0.5, clamp(best, 0.0, 1.0), best > -0.5 ? 1.0 : 0.0); }`;
export function bakeTextures(r) {
  const rt = (n, wrap) => new THREE.WebGLRenderTarget(n, n, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: wrap, wrapT: wrap, depthBuffer: false, anisotropy: 4 });
  const a = rt(256, THREE.RepeatWrapping), b = rt(512, THREE.RepeatWrapping), c = rt(1024, THREE.ClampToEdgeWrapping), d = rt(1024, THREE.ClampToEdgeWrapping);
  blit(r, pass(NOISE), a); blit(r, pass(CRACK), b); blit(r, pass(PUFF), c); blit(r, pass(DUST), d); r.setRenderTarget(null);
  U.tNoise.value = a.texture; U.tCrack.value = b.texture; U.tPuff.value = c.texture; U.tDust.value = d.texture;
}
export const dataTex = (data, w, h, format, type, filter = THREE.NearestFilter) => { const t = new THREE.DataTexture(data, w, h, format, type); t.minFilter = t.magFilter = filter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
