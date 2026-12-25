// Blocks one metre wide: what they are made of, how they are painted, where they lie, and how a chunk of them becomes one mesh.
// What a cell holds: 0 nothing done here (air above the ground, soil below it), 1 dug out, 2 water, from 3 on a block of that material
import * as THREE from 'three'; import { make, cast, uncast } from './gl.js'; import { hex } from './util.js';
export const DUG = 1, WATER = 2, SOIL = 255, N = 16;
// name, two colours, pattern. glass: seen through. glow: gives light
export const MATS = [
  [3, 'Stone', '#c8c6c4', '#9a9ca8', 1], [4, 'Brick', '#bf5a41', '#ead7c2', 2], [5, 'Concrete', '#dedbd4', '#b9b6b4', 3], [6, 'White wall', '#f7f2e8', '#dcd5ca', 0], [7, 'Planks', '#dba263', '#a96d3d', 4], [8, 'Dark timber', '#80503a', '#553326', 5],
  [9, 'Blue roof', '#4470bd', '#2c4c8c', 6], [10, 'Red roof', '#d2503a', '#97301f', 6], [15, 'Glass', '#a9e2ff', '#ffffff', 0], [16, 'Window', '#a9e2ff', '#f7f3ea', 1], [17, 'Lamp', '#ffe6a6', '#8a5a34', 10], [18, 'Neon', '#58e6ff', '#26304f', 11],
  [11, 'Tiles', '#c4ebf1', '#8fcbdc', 7], [12, 'Marble', '#f5f3f0', '#c2c0ce', 8], [13, 'Steel', '#95a2ba', '#5d6985', 9], [14, 'Gold', '#f6bd3a', '#b8771c', 9],
  [19, 'Grass', '#7fc24e', '#8d6245', 12], [27, 'Hedge', '#58a344', '#35752f', 16], [20, 'Earth', '#93674a', '#6d4a37', 13], [21, 'Sand', '#eed9a2', '#d3b877', 14], [22, 'Moon rock', '#bfbcc2', '#908d9a', 15],
  [23, 'Red', '#dc392e', '#a82019', 17], [24, 'Blue', '#2f5bd0', '#1e3f9c', 17], [25, 'Yellow', '#ffcb3f', '#d99e1a', 17], [28, 'Pink', '#ff94b8', '#dc6590', 17], [26, 'Black', '#2b2937', '#17151f', 17],
].map(([id, name, a, b, pat]) => ({ id, name, a: hex(a), b: hex(b), css: a, css2: b, pat, glass: id === 15 || id === 16, glow: id === 17 ? 11 : id === 18 ? 7 : 0 }));
export const OF = []; for (const m of MATS) OF[m.id] = m;
export const OPAQUE = new Uint8Array(256), GLASS = new Uint8Array(256), GLOW = new Uint8Array(256); for (const m of MATS) { OPAQUE[m.id] = m.glass ? 0 : 1; GLASS[m.id] = m.glass ? 1 : 0; GLOW[m.id] = m.glow; } OPAQUE[SOIL] = 1;
const MN = 32, uA = Array.from({ length: MN }, (_, i) => new THREE.Vector3(...(OF[i]?.a || [1, 0, 1]))), uB = Array.from({ length: MN }, (_, i) => new THREE.Vector3(...(OF[i]?.b || [0, 0, 0]))), uK = new Float32Array(MN).map((_, i) => OF[i]?.pat ?? 0);

// ---- Paint -----------------------------------------------------------------------------------------------------------
const NRM = 'const vec3 NRM[6] = vec3[6](vec3(1, 0, 0), vec3(-1, 0, 0), vec3(0, 1, 0), vec3(0, -1, 0), vec3(0, 0, 1), vec3(0, 0, -1));\n';
const VARY = 'vec3 vN; vec4 vL; flat vec2 vM; vec2 vE', HEAD = `attribute vec4 aP, aM; ${NRM}`, VERT = 'int fl = int(aM.y + 0.5); vec3 n0 = NRM[fl & 7]; P = (modelMatrix * vec4(aP.xyz, 1.0)).xyz; vN = mat3(modelMatrix) * n0; vL = aP; vM = aM.xy; vE = aM.zw / 255.0;';
const LOOK = /* glsl */`
${NRM}uniform vec3 uMA[${MN}], uMB[${MN}]; uniform float uMK[${MN}];
float edge(float d, float w, float px) { return 1.0 - smoothstep(w - px * 0.5, w + px * 0.7, d); }
float seam(vec2 f, float w, float px) { vec2 e = min(f, 1.0 - f); return edge(min(e.x, e.y), w, px); }
float r1(vec3 c) { return hash21(c.xz + c.y * vec2(17.31, 5.77)); }
// How a material is drawn. q: metres along the face, up: how much it faces the sky, c: the cell, near: 1 close by and 0 where its lines would only shimmer
vec3 paint(int m, vec2 q, float up, vec3 c, float px, float near, out float shine, out float glow) {
  vec3 a = uMA[m], b = uMB[m]; float k = uMK[m], r = r1(c), n1 = texture2D(tNoise, q * 0.061 + c.y * 0.13).r, n2 = texture2D(tNoise, q * 0.29 + 0.37).g; vec2 f = fract(q); shine = 0.0; glow = 0.0; vec3 o = a; float cell = seam(f, 0.012, px) * near;
  if (k < 0.5) { o = a * (0.985 + 0.03 * step(0.5, n1)); o = mix(o, b, cell * 0.55); }
  else if (k < 1.5) { vec2 g = q * vec2(1.0, 2.0); g.x += 0.5 * mod(floor(g.y), 2.0); vec2 e = fract(g) * vec2(1.0, 0.5), s = vec2(1.0, 0.5); vec2 z = min(e, s - e); float h = hash21(floor(g) + c.xy * 0.01); o = mix(a, b, 0.42 * step(0.62, h)) * (0.94 + 0.10 * h); o = mix(o, a * 1.06, step(0.60, n2) * 0.5 * near); o = mix(o, b * 0.66, edge(min(z.x, z.y), 0.020, px) * near); }
  else if (k < 2.5) { vec2 g = q * vec2(2.0, 4.0); g.x += 0.5 * mod(floor(g.y), 2.0); vec2 e = fract(g) * vec2(0.5, 0.25), s = vec2(0.5, 0.25); vec2 z = min(e, s - e); float h = hash21(floor(g)); o = a * (0.86 + 0.24 * h); o = mix(o, vec3(0.90, 0.56, 0.40), step(0.86, h)); o = mix(mix(a, b, 0.20), mix(o, b, edge(min(z.x, z.y), 0.014, px)), near); }
  else if (k < 3.5) { o = a * (0.95 + 0.07 * step(0.52, n1)); o = mix(o, b, 0.35 * step(0.66, n2) * near); vec2 h = abs(f - 0.5); o = mix(o, b * 0.72, cell); o = mix(o, b * 0.60, edge(length(h - 0.32), 0.024, px) * near * (1.0 - step(0.5, up))); }
  else if (k < 4.5) { float y = up > 0.5 ? q.x : q.y, x = up > 0.5 ? q.y : q.x, w = floor(y * 4.0), h = hash21(vec2(w, floor(x * 0.5 + w * 0.37))); o = mix(a, b, 0.55 * h); float gr = texture2D(tNoise, vec2(x * 0.09 + w * 0.31, y * 1.3)).r; o = mix(o, o * 0.86, step(0.56, gr) * near); float s = min(fract(y * 4.0), 1.0 - fract(y * 4.0)) * 0.25, j = min(fract(x * 0.5 + w * 0.37), 1.0 - fract(x * 0.5 + w * 0.37)) * 2.0; o = mix(o, b * 0.52, max(edge(s, 0.010, px), edge(j, 0.010, px)) * near); }
  else if (k < 5.5) { if (up > 0.5) { float d = max(abs(f.x - 0.5), abs(f.y - 0.5)); o = mix(a * 1.25, b, step(0.42, d)); o = mix(o, b, edge(abs(fract(length(f - 0.5) * 7.0) - 0.5) / 7.0, 0.020, px) * near * step(d, 0.42)); } else { float gr = texture2D(tNoise, vec2(q.x * 0.9, q.y * 0.07)).r; o = mix(a, b, 0.75 * step(0.54, gr)); o = mix(o, a * 1.18, step(gr, 0.36) * 0.6); } o = mix(o, b * 0.55, cell); }
  else if (k < 6.5) { vec2 g = q * vec2(3.0, 3.0); g.x += 0.5 * mod(floor(g.y), 2.0); vec2 e = fract(g); float h = hash21(floor(g)); float d = length(vec2(e.x - 0.5, (e.y - 1.0) * 0.9)) - 0.0; o = a * (0.88 + 0.22 * h); o = mix(o, b, (1.0 - smoothstep(0.02, 0.05 + px * 3.0, abs(length(vec2(e.x - 0.5, max(0.0, 0.62 - e.y))) - 0.5))) * near); o = mix(o, vec3(1.0), edge(abs(e.x - 0.34) / 3.0, 0.016, px) * step(0.45, e.y) * step(e.y, 0.80) * 0.35 * near); o = mix(o, b, 0.35 * step(e.y, 0.14) * near); shine = 0.25; }
  else if (k < 7.5) { vec2 g = q * 4.0; float h = hash21(floor(g)); o = mix(a, b, 0.65 * step(0.72, h)) * (0.96 + 0.07 * h); o = mix(o, vec3(0.98), seam(fract(g), 0.012 * 4.0, px * 4.0) * near * 0.9); shine = 0.45; }
  else if (k < 8.5) { float v = abs(texture2D(tNoise, q * 0.11 + r * 0.7).a - 0.5), w = abs(texture2D(tNoise, q * 0.23 + 0.6).r - 0.5); o = mix(a, b, (1.0 - smoothstep(0.0, 0.035, v)) * 0.8 * near); o = mix(o, b, (1.0 - smoothstep(0.0, 0.02, w)) * 0.35 * near); o = mix(o, b * 0.84, cell * 0.9); shine = 0.4; }
  else if (k < 9.5) { o = a * (0.96 + 0.06 * r); vec2 h = abs(f - 0.5); float in1 = step(max(h.x, h.y), 0.42); o = mix(o, a * 1.13, in1 * step(0.0, f.y - f.x + 0.25) * step(f.y - f.x - 0.15, 0.0) * near); o = mix(o, b, edge(abs(max(h.x, h.y) - 0.42), 0.010, px) * near); o = mix(o, b * 0.7, edge(length(h - 0.455), 0.020, px) * near); o = mix(o, b * 0.62, cell); shine = 0.8; }
  else if (k < 10.5) { vec2 h = abs(f - 0.5); float d = max(h.x, h.y); o = a; glow = 1.0 - smoothstep(0.0, 0.95, d) * 0.30; float bar = max(step(0.445, d), edge(min(h.x, h.y), 0.012, px) * near); o = mix(o, b, bar); glow *= 1.0 - bar * 0.92; }
  else if (k < 11.5) { vec2 h = abs(f - 0.5); float d = max(h.x, h.y); float t = edge(abs(d - 0.33), 0.055, px); o = mix(b, a, t); glow = t * 1.15 + 0.12 * edge(abs(d - 0.33), 0.16, 0.2); o = mix(o, b * 0.6, cell); }
  else if (k < 12.5) { if (up > 0.5) { float t = texture2D(tNoise, q * 0.47).r * 0.6 + n2 * 0.4; o = mix(a, a * vec3(0.80, 0.88, 0.72), step(0.52, t)); o = mix(o, vec3(0.78, 0.90, 0.42), step(0.66, n2) * 0.6 * near); } else { o = mix(b, b * 0.80, step(0.55, n2)); vec4 ck = texture2D(tCrack, q * 0.23); o = mix(o, vec3(0.80, 0.72, 0.62), step(0.84, ck.y) * near); float hang = 0.80 - 0.16 * texture2D(tNoise, vec2(q.x * 1.7, 0.3)).r - 0.10 * abs(fract(q.x * 5.0) - 0.5); o = mix(o, a * mix(0.86, 1.0, step(0.9, f.y)), step(hang, f.y)); } }
  else if (k < 13.5) { o = mix(a, b, 0.7 * step(0.52, n2)); vec4 ck = texture2D(tCrack, q * 0.23); o = mix(o, vec3(0.74, 0.66, 0.58) * (0.8 + 0.3 * ck.w), step(0.78, ck.y) * smoothstep(0.05, 0.12, ck.x) * near); o = mix(o, b * 0.8, step(0.70, texture2D(tNoise, q * 0.9).r) * near); }
  else if (k < 14.5) { float w = sin((q.y + 0.10 * sin(q.x * 3.0)) * 22.0 + n1 * 9.0); o = mix(a, b, 0.45 * step(0.80, w) * near); o = mix(o, b, 0.5 * step(0.72, texture2D(tNoise, q * 1.3).b) * near); }
  else if (k < 15.5) { vec4 ck = texture2D(tCrack, q * 0.17 + 0.2); o = a * (0.90 + 0.18 * ck.y); o = mix(o, b * 0.82, (1.0 - smoothstep(0.02, 0.05 + px, ck.x)) * near); vec2 g = fract(q * 1.7 + r) - 0.5; o = mix(o, b, edge(abs(length(g) - 0.20), 0.030, px) * step(0.6, hash21(floor(q * 1.7 + r))) * near); }
  else if (k < 16.5) { float t = texture2D(tNoise, q * 0.41 + r).r * 0.55 + texture2D(tNoise, q * 1.1).g * 0.45; o = mix(b, a, step(0.44, t)); o = mix(o, vec3(0.74, 0.86, 0.40), step(0.58, t) * 0.8); o = mix(o, b * 0.62, step(t, 0.36)); }
  else { o = a * (0.985 + 0.03 * step(0.5, n1)); o = mix(o, b, cell * 0.8); o = mix(o, a * 1.08, step(f.x + f.y, 0.0)); shine = 0.2; }
  return o; }
// What lies under the ground. kind: 0 under a city, 1 open country, 2 the Moon, 3 Karn. d: metres down
vec3 earth(int kind, vec2 q, float up, float d, float px, float near) {
  vec4 ck = texture2D(tCrack, q * 0.19); float n2 = texture2D(tNoise, q * 0.31).g, wob = 0.10 * (texture2D(tNoise, vec2(q.x * 0.17, 0.4)).r - 0.5), y = d + wob; vec3 o, dirt, deep, stone;
  if (kind < 2) { dirt = vec3(0.60, 0.43, 0.31); deep = vec3(0.47, 0.36, 0.33); stone = vec3(0.80, 0.74, 0.66); } else if (kind < 3) { dirt = vec3(0.70, 0.69, 0.71); deep = vec3(0.56, 0.555, 0.60); stone = vec3(0.86, 0.85, 0.85); } else { dirt = vec3(0.82, 0.46, 0.29); deep = vec3(0.62, 0.30, 0.27); stone = vec3(0.95, 0.70, 0.46); }
  float bed = step(2.6, y + 0.35 * (ck.w - 0.5)); o = mix(dirt, deep, bed); o *= mix(1.0, 0.89, step(0.55, n2)); float st = step(mix(0.86, 0.60, bed), ck.y) * smoothstep(0.04, 0.11, ck.x); o = mix(o, mix(stone, deep * 1.22, bed) * (0.86 + 0.24 * ck.w), st * mix(0.5, 1.0, near)); o = mix(o, deep * 0.72, (1.0 - smoothstep(0.02, 0.05 + px, ck.x)) * bed * near);
  if (up < 0.5) { if (kind == 0) { o = mix(o, mix(vec3(0.66, 0.63, 0.60), vec3(0.50, 0.48, 0.48), step(0.5, ck.w)), step(y, 0.46)); o = mix(o, vec3(0.80, 0.79, 0.78), step(d, 0.17)); o = mix(o, vec3(0.30, 0.28, 0.33), max(edge(abs(d - 0.17), 0.012, px), edge(abs(y - 0.46), 0.010, px)) * near); }
    else if (kind == 1) { o = mix(o, vec3(0.42, 0.62, 0.28), step(d, 0.16 + 0.12 * n2)); } else { o = mix(o, stone, step(y, 0.22)); o = mix(o, deep, edge(abs(y - 0.22), 0.012, px) * near); } }
  return o; }
`;
const FRAG = /* glsl */`
int m = int(vM.x + 0.5), fl = int(vM.y + 0.5); vec3 n = normalize(vN), l = vL.xyz, n0 = NRM[fl & 7]; float up = abs(n0.y); vec2 q = up > 0.5 ? l.xz : vec2(abs(n0.x) > 0.5 ? l.z : l.x, l.y); vec3 cell = floor(l - n0 * 0.5); float px = max(length(fwidth(q)) * 0.72, 0.001), near = smoothstep(0.075, 0.020, px), shine = 0.0, glow = 0.0; bool wet = (fl & 8) > 0, roofed = (fl & 16) > 0;
vec3 b = m > 249 ? earth(m - 250, q, up, vL.w, px, near) : paint(m, q, up, cell, px, near, shine, glow); float ao = mix(0.30, 1.0, vE.x); b *= mix(0.80, 1.0, smoothstep(0.0, 0.75, vE.x));
if (wet) { float t = uTime * 0.55; vec2 w = q * 0.33; float c1 = texture2D(tNoise, w + vec2(t * 0.05, t * 0.031)).a, c2 = texture2D(tNoise, w * 1.3 - vec2(t * 0.043, t * 0.02)).a; b = mix(b, b * vec3(0.42, 0.86, 0.98), 0.75); b += vec3(0.55, 0.75, 0.75) * smoothstep(0.80, 0.86, min(c1, c2) + 0.10) * near * (up > 0.5 ? 0.55 : 0.30); }
vec3 v = normalize(vW - uCam); if (m > 249 || !roofed) ao = min(ao, 1.0); else ao *= 0.72; float shut = dot(uOrg, uOrg) < 0.5 && max(abs(vW.x), abs(vW.z)) < 4096.0 ? skyOpen(vW) : 1.0; vec3 c = toon(b, n, vW, ao * shut, 0.0);
if (shine > 0.0) { vec3 r = reflect(v, n); c = mix(c, vec3(1.0), smoothstep(0.93, 0.95, dot(r, uSun)) * shine * 0.55); c = mix(c, c * 1.12 + 0.03, step(0.55, fract(dot(l, vec3(0.21, 0.35, 0.17)) + r.y * 0.8)) * shine * 0.35 * near); }
c += b * vec3(1.0, 0.72, 0.38) * vE.y * vE.y * mix(roofed ? 0.85 : 0.30, 1.25, uNight); if (glow > 0.0) c = mix(c, uMA[m] * (1.02 + 0.40 * max(uNight, roofed ? 0.6 : 0.25)), min(glow, 1.0));
o = vec4(air(c, vW), 0.55);`;
const PANE = /* glsl */`
int m = int(vM.x + 0.5), fl = int(vM.y + 0.5); vec3 n = normalize(vN), l = vL.xyz, n0 = NRM[fl & 7], v = normalize(vW - uCam); vec2 q = abs(n0.y) > 0.5 ? l.xz : vec2(abs(n0.x) > 0.5 ? l.z : l.x, l.y), f = fract(q), h = abs(f - 0.5); float px = max(length(fwidth(q)) * 0.72, 0.001), near = smoothstep(0.10, 0.025, px), d = max(h.x, h.y); vec3 r = reflect(v, n); float fr = pow(1.0 - abs(dot(v, n)), 3.0), s = dot(l, vec3(0.31, 0.47, 0.31)) + dot(r, uUp) * 0.6;
vec3 g = mix(vec3(0.58, 0.84, 0.98), vec3(0.88, 0.97, 1.0), fr); float a = 0.15 + 0.45 * fr; float gl = step(0.80, fract(s)) + 0.6 * step(0.68, fract(s)) * step(fract(s), 0.74); a = mix(a, 0.62, gl * 0.6); g = mix(g, vec3(1.0), gl * 0.7); g *= mix(vec3(1.0), uShade * 0.7 + 0.25, uNight); float hot = smoothstep(mix(0.965, 0.991, uNight), mix(0.975, 0.995, uNight), dot(r, uSun)); a = mix(a, 0.95, hot); g = mix(g, mix(vec3(1.1), vec3(0.70, 0.82, 0.98), uNight), hot);
if (m == 16) { float fr1 = max(step(0.42, d), edge(min(h.x, h.y), 0.030, px)); vec3 w = toon(uMB[16], n, vW, 1.0, 0.1); w = mix(w, w * 0.62, edge(abs(d - 0.42), 0.012, px) * near); g = mix(g, w, fr1); a = mix(a, 1.0, fr1); } else { float e = edge(0.5 - d, 0.016, px) * near; g = mix(g, vec3(0.90, 0.98, 1.0), e); a = mix(a, 0.75, e); }
g += vec3(1.0, 0.72, 0.38) * vE.y * vE.y * 0.25; o = vec4(air(g, vW), a);`;
// Water: clear turquoise, a few drawn ripples, and a white line where it meets the edge. aM: which sides end at a wall, how deep, face.
// vL.w is x + 2 z within the square: dots of the picture that reach just past its edge would count as lying at the other end otherwise
const POOL = /* glsl */`
int si = int(vM.x + 0.5), fl = int(vM.y + 0.5); vec3 n0 = NRM[fl & 7], l = vL.xyz, v = normalize(vW - uCam), n = normalize(vN); vec2 q = l.xz, f = fract(q); float t = uTime, px = max(length(fwidth(q)) * 0.72, 0.001), near = smoothstep(0.30, 0.05, px), dep = vE.x * 24.0, fr = pow(1.0 - abs(dot(v, n)), 3.0);
vec3 g = mix(vec3(0.42, 0.86, 0.92), vec3(0.10, 0.50, 0.78), smoothstep(0.5, 6.0, dep)); g *= mix(vec3(1.0), uShade * 0.9, uNight * 0.7); float a = mix(0.40, 0.74, smoothstep(0.5, 6.0, dep));
if (abs(n0.y) > 0.5) { vec2 s1 = texture2D(tNoise, q * 0.047 + t * vec2(0.013, 0.008)).rg - 0.5, s2 = texture2D(tNoise, q * 0.13 - t * vec2(0.017, 0.022)).rg - 0.5; vec3 tx = normalize(cross(n, vec3(0.31, 0.17, 0.93))), tz = cross(tx, n), wn = normalize(n + (tx * (s1.x * 0.6 + s2.x * 0.5) + tz * (s1.y * 0.6 + s2.y * 0.5)) * 0.5); vec3 r = reflect(v, wn); g = mix(g, max(skyAt(normalize(r + uUp * max(0.0, 0.05 - dot(r, uUp)))), vec3(0.05, 0.09, 0.17)), 0.12 + 0.55 * fr); a = mix(a, 0.92, fr);
  float w1 = texture2D(tNoise, q * 0.21 + s1 * 0.16 + t * vec2(0.012, 0.020)).a; float line = smoothstep(0.80, 0.83, w1) * near; g = mix(g, vec3(0.97, 1.0, 1.0), line * 0.75); a = mix(a, 0.9, line * 0.7); float sun = smoothstep(mix(0.985, 0.9965, uNight), mix(0.992, 0.9985, uNight), dot(r, uSun)); g = mix(g, mix(vec3(1.15), vec3(0.66, 0.80, 0.96), uNight), sun); a = max(a, sun);
  float wr = floor(vL.w - f.x - 2.0 * f.y + 0.5), wa = abs(wr); f += wa < 0.5 ? vec2(0.0) : wa < 1.5 ? vec2(wr, 0.0) : wa < 2.5 ? vec2(0.0, sign(wr)) : vec2(sign(wr)); float e = 9.0; if ((si & 1) > 0) e = min(e, 1.0 - f.x); if ((si & 2) > 0) e = min(e, f.x); if ((si & 4) > 0) e = min(e, 1.0 - f.y); if ((si & 8) > 0) e = min(e, f.y); float foam = edge(e + 0.03 * sin(t * 1.7 + (q.x + q.y) * 2.6), 0.055, px); g = mix(g, vec3(1.0), foam * 0.85); a = mix(a, 0.95, foam * 0.85); }
else { g = mix(g, vec3(0.9, 1.0, 1.0), 0.12 + 0.3 * fr); a = 0.50; }
g += mix(vec3(0.34, 0.30, 0.20), vec3(0.16, 0.62, 0.66), uNight) * vE.y * vE.y; o = vec4(air(g, vW), a);`; // lamps under water make a pool shine at night
// Something that is not there yet: its own colours, pale and seen through, with light running over it. uBad: red where it cannot go
const GHOST = /* glsl */`
int m = int(vM.x + 0.5), fl = int(vM.y + 0.5); vec3 n = normalize(vN), l = vL.xyz, n0 = NRM[fl & 7]; vec2 q = abs(n0.y) > 0.5 ? l.xz : vec2(abs(n0.x) > 0.5 ? l.z : l.x, l.y); vec2 h = abs(fract(q) - 0.5); float px = max(length(fwidth(q)) * 0.72, 0.001), near = smoothstep(0.12, 0.03, px), line = edge(0.5 - max(h.x, h.y), 0.022, px) * near;
vec3 b = m > 249 ? vec3(0.7) : uMA[m]; b = mix(b, vec3(1.0, 0.24, 0.20), uBad * 0.8); float s = 0.74 + 0.20 * n0.y + 0.10 * abs(n0.x), w = smoothstep(0.86, 1.0, sin((l.x + l.z) * 0.22 + l.y * 0.5 - uTime * 3.2)); vec3 c = mix(b * s, vec3(1.0), 0.20 + 0.55 * line + 0.25 * w); o = vec4(c, 0.50 + 0.35 * line + 0.12 * w);`;
let gho = null;
export function ghosts() { if (gho) return gho; const uBad = { value: 0 }, o = { local: true, vary: VARY, head: HEAD, vert: VERT, uniforms: { ...UB, uBad }, blend: 'alpha', depthWrite: true, fhead: LOOK + 'uniform float uBad;', frag: GHOST }, a = make(o), b = make({ ...o, depthWrite: true }); b.colorWrite = false; return gho = { solid: a, glass: a, water: a, first: b, uBad }; }
export const UB = { uMA: { value: uA }, uMB: { value: uB }, uMK: { value: uK } };
let mats = null;
export function materials() {
  if (mats) return mats; const o = { local: true, vary: VARY, head: HEAD, vert: VERT, uniforms: UB }, solid = make({ ...o, shadow: true, fhead: LOOK, frag: FRAG }), glass = make({ ...o, blend: 'alpha', depthWrite: false, fhead: LOOK, frag: PANE }), water = make({ ...o, blend: 'alpha', depthWrite: false, side: THREE.DoubleSide, fhead: LOOK, frag: POOL });
  return mats = { solid, glass, water };
}

// ---- One chunk to three meshes -------------------------------------------------------------------------------------------
const P = 18, PP = P * P, raw = new Uint8Array(P * PP), lit = new Uint8Array(P * PP), tops = new Int16Array(PP), holes = new Uint8Array(PP), roofs = new Int16Array(PP), OFF = [1, -1, PP, -PP, P, -P], SIDE = [1, -1, 0, 0, P, -P];
// For each way a face can look: the step along it, the step up it, and whether its corners run the other way round
const FACE = [[P, PP, 1], [P, PP, 0], [1, P, 1], [1, P, 0], [1, PP, 0], [1, PP, 1]];
class Quads {
  constructor(n) { this.p = new Float32Array(n * 16); this.m = new Uint8Array(n * 16); this.i = new Uint32Array(n * 6); this.n = 0; this.max = n; }
  room() { if (this.n < this.max) return; const n = this.max * 2, p = new Float32Array(n * 16), m = new Uint8Array(n * 16), i = new Uint32Array(n * 6); p.set(this.p); m.set(this.m); i.set(this.i); this.p = p; this.m = m; this.i = i; this.max = n; }
  // Four corners [x, y, z, depth], what it is, and how open and how lit each corner is
  add(c, a, b, ao, li, turn) { this.room(); const q = this.n++, o = q * 16, P = this.p, M = this.m, I = this.i, v = q * 4, k = q * 6; for (let j = 0; j < 4; j++) { const s = o + j * 4; P[s] = c[j * 4]; P[s + 1] = c[j * 4 + 1]; P[s + 2] = c[j * 4 + 2]; P[s + 3] = c[j * 4 + 3]; M[s] = a; M[s + 1] = b; M[s + 2] = ao[j]; M[s + 3] = li[j]; } const f = ao[0] + ao[2] < ao[1] + ao[3] ? 1 : 0, e0 = v + f, e1 = v + (1 + f) % 4, e2 = v + (2 + f) % 4, e3 = v + (3 + f) % 4; I[k] = e0; I[k + 1] = turn ? e2 : e1; I[k + 2] = turn ? e1 : e2; I[k + 3] = e0; I[k + 4] = turn ? e3 : e2; I[k + 5] = turn ? e2 : e3; }
  geo() { const n = this.n, g = new THREE.BufferGeometry(); g.setAttribute('aP', new THREE.BufferAttribute(this.p.slice(0, n * 16), 4)); g.setAttribute('position', g.attributes.aP); g.setAttribute('aM', new THREE.BufferAttribute(this.m.slice(0, n * 16), 4)); g.setIndex(new THREE.BufferAttribute(n * 4 < 65536 ? new Uint16Array(this.i.subarray(0, n * 6)) : this.i.slice(0, n * 6), 1)); return g; }
}
const QS = new Quads(4096), QG = new Quads(512), QW = new Quads(512), cor = new Float32Array(16), AO = [0, 0, 0, 0], LI = [0, 0, 0, 0], KA = [0, 95, 175, 255], OPEN = [255, 255, 255, 255], WA = [0, 0, 0, 0], WL = [0, 0, 0, 0], E = 0.0015;
// S, the place it belongs to, gives: get(i, j, k); of every column top(i, k) the first cell above the soil, holed(i, k) whether the ground is open there and roof(i, k) the first cell nothing hangs over;
// high(i, k) the ground's height at a corner, level: whether it is flat, soil: which kind, sink: how far blocks reach into it, foot(i, j, k) how far down to a roof that a block stands on, lights(cx, cy, cz) how bright the lamps make each cell of a chunk, 0 to 15, with a row more on every side
export function mesh(S, cx, cy, cz, d) {
  const X = cx * N, Y = cy * N, Z = cz * N, lamps = S.lights(cx, cy, cz), level = S.level, soil = 250 + S.soil; QS.n = QG.n = QW.n = 0;
  for (let z = -1, c = 0; z <= N; z++) for (let x = -1; x <= N; x++, c++) { tops[c] = S.top(X + x, Z + z); holes[c] = S.holed(X + x, Z + z) ? 1 : 0; roofs[c] = S.roof(X + x, Z + z); }
  for (let y = -1, o = 0; y <= N; y++) for (let z = -1, c = 0; z <= N; z++) for (let x = -1; x <= N; x++, o++, c++) { let v = x >= 0 && x < N && y >= 0 && y < N && z >= 0 && z < N ? d[y << 8 | z << 4 | x] : S.get(X + x, Y + y, Z + z); if (v === 0) { const j = Y + y - tops[c]; if (j < 0) v = SOIL; else if (!level && j < 4 && holes[c]) v = DUG; /* where the ground is open, the air over it belongs to the hole */ } raw[o] = v; lit[o] = lamps && !OPAQUE[v] ? lamps[o] : 0; }
  for (let f = 0; f < 6; f++) {
    const [du, dv, turn] = FACE[f], off = OFF[f], ax = f >> 1, sg = f & 1 ? 0 : 1, sd = SIDE[f]; // ax: 0 x, 1 y, 2 z
    for (let w = 0; w < N; w++) { let open = []; const all = []; // rectangles, and those of them that may still grow a row
      for (let v = 0; v < N; v++) { const next = []; let run = null;
        for (let u = 0; u < N; u++) {
          const x = ax === 0 ? w : u, y = ax === 1 ? w : v, z = ax === 0 ? u : ax === 1 ? v : w, c = (z + 1) * P + x + 1, o = (y + 1) * PP + c, r = raw[o]; if (r === 0 || r === SOIL) { run = null; continue; }
          const q = raw[o + off], q2 = raw[o - off], i = X + x, j = Y + y, k = Z + z; let mat = 0, front = 0, into = false;
          if (r <= WATER) { if (q2 === SOIL && !(ax === 1 && j === tops[c] && !holes[c])) { mat = soil; front = o; into = true; } if (r === WATER && q !== WATER && !OPAQUE[q] && f !== 3) sheet(f, o, i, j, k); } // the soil behind it, looking the way f does
          else if (GLASS[r]) { if (q !== r && !OPAQUE[q]) { mat = r; front = o + off; } }
          else { if (!OPAQUE[q] || q === SOIL && !level && ax !== 1 && j >= tops[c + sd] - 1) { mat = r; front = o + off; } if (!level && ax !== 1 && q2 === SOIL && j === tops[c - sd] - 1) { LI.fill(0); box(f, ax, sg, true, i, j + 1, k, 1, 1, soil, f, turn, 1, 0, OPEN); } } // ground that stands higher than the block beside it
          if (!mat) { run = null; continue; }
          let full = true; for (let e = 0; e < 4; e++) { const su = e === 0 || e === 3 ? -du : du, sv = e < 2 ? -dv : dv, a = OPAQUE[raw[front + su]], b = OPAQUE[raw[front + sv]], g = OPAQUE[raw[front + su + sv]], h = a && b ? 0 : 3 - a - b - g; AO[e] = KA[h]; if (h < 3) full = false; if (lamps) { let s = lit[front], n = 1; if (!a) { s += lit[front + su]; n++; } if (!b) { s += lit[front + sv]; n++; } if (!g && !(a && b)) { s += lit[front + su + sv]; n++; } LI[e] = Math.min(255, s / n * 17); } else LI[e] = 0; }
          const fc = into ? c : c + (ax === 1 ? 0 : sd), fj = into || ax !== 1 ? j : j + (sg ? 1 : -1), flag = f | (raw[front] === WATER ? 8 : 0) | (fj < roofs[fc] ? 16 : 0), under = raw[o - PP];
          // On uneven ground soil ends where the ground does, and the lowest blocks reach down to it. On a flat one they reach down to the roof they stand on
          const edge = level || ax === 1 ? 0 : into ? (j === tops[c - sd] - 1 ? 1 : 0) : under === SOIL ? 2 : 0, foot = into || ax === 1 || !level ? 0 : under === SOIL ? S.sink : under === 0 ? S.foot(i, j, k) : 0;
          if (!full || edge || foot || LI[0] !== LI[1] || LI[1] !== LI[2] || LI[2] !== LI[3]) { box(f, ax, sg, into, i, j, k, 1, 1, mat, flag, turn, edge, foot, AO); run = null; continue; }
          const key = mat * 65536 + flag * 256 + LI[0]; if (run && run.key === key) run.u1 = u + 1; else { run = { key, u0: u, u1: u + 1, v0: v, v1: v + 1, i, j, k, mat, flag, li: LI[0], into }; next.push(run); }
        }
        // rows of the same length on top of one another become one
        const grow = []; for (const q of next) { const a = open.find((p) => p.u0 === q.u0 && p.u1 === q.u1 && p.key === q.key); if (a) { a.v1 = v + 1; grow.push(a); } else { all.push(q); grow.push(q); } } open = grow;
      }
      for (const q of all) { LI.fill(q.li); box(f, ax, sg, q.into, q.i, q.j, q.k, q.u1 - q.u0, q.v1 - q.v0, q.mat, q.flag, turn, 0, 0, OPEN); }
    }
  }
  // A face, or a run of them, of the cell at i, j, k. Seen from a hole (into), it is the wall behind that cell. edge: 1 its top follows the ground, 2 its foot does
  function box(f, ax, sg, into, i, j, k, wu, wv, mat, flag, turn, edge, foot, ao) {
    const s = into ? 1 - sg : sg, eu = wu > 1 || wv > 1 ? E : 0; let some = edge !== 1;
    for (let c = 0; c < 4; c++) { const a = c === 1 || c === 2, b = c > 1; let x = i, y = j, z = k; if (ax === 0) { x += s; z += a ? wu + eu : -eu; y += b ? wv + eu : -eu; } else if (ax === 1) { y += s; x += a ? wu + eu : -eu; z += b ? wv + eu : -eu; } else { z += s; x += a ? wu + eu : -eu; y += b ? wv + eu : -eu; }
      let deep = -y; if (!level) { const h = S.high(Math.round(x), Math.round(z)); if (edge === 1 && b) { y = Math.max(j, h + 0.02); if (y > j + 0.03) some = true; } else if (edge === 2 && !b) y = Math.min(j, Math.max(j - 3, h - 0.15)); deep = h - y; } if (foot && !b) y -= foot; const o = c * 4; cor[o] = x; cor[o + 1] = y; cor[o + 2] = z; cor[o + 3] = Math.max(0, deep); }
    if (some) (GLASS[mat] ? QG : QS).add(cor, mat, flag, ao, LI, turn);
  }
  // One square of water, on top or where it stands against glass or open air
  function sheet(f, o, i, j, k) {
    const low = raw[o + PP] !== WATER ? 0.12 : 0, ax = f >> 1, s = f & 1 ? 0 : 1; if (f !== 2 && raw[o + OFF[f]] === SOIL) return; let side = 0, dep = 1; if (f === 2) { if (raw[o + 1] !== WATER) side |= 1; if (raw[o - 1] !== WATER) side |= 2; if (raw[o + P] !== WATER) side |= 4; if (raw[o - P] !== WATER) side |= 8; for (; dep < 24 && S.get(i, j - dep, k) === WATER; dep++) ; }
    for (let c = 0; c < 4; c++) { const a = c === 1 || c === 2, b = c > 1, q = c * 4; let x = i, y = j, z = k; if (ax === 0) { x += s; z += a ? 1 : 0; y += b ? 1 - low : 0; } else if (ax === 1) { y += 1 - low; x += a ? 1 : 0; z += b ? 1 : 0; } else { z += s; x += a ? 1 : 0; y += b ? 1 - low : 0; } cor[q] = x; cor[q + 1] = y; cor[q + 2] = z; cor[q + 3] = ax === 1 ? a + 2 * b : 0; } WA.fill(Math.min(255, dep / 24 * 255)); WL.fill(Math.min(255, lit[o] * 17)); QW.add(cor, side, f, WA, WL, FACE[f][2]);
  }
  return [QS, QG, QW];
}
// A chunk's three meshes, in a group that carries the place's own frame
export function show(group, c, S, order = 0, M = materials(), shade = true) {
  const L = mesh(S, c.cx, c.cy, c.cz, c.d); ['solid', 'glass', 'water'].forEach((k, w) => {
    const Q = L[w]; let m = c[k]; if (!Q.n) { if (m) { if (w === 0) uncast(m); group.remove(m); m.geometry.dispose(); c[k] = null; } return; } const g = Q.geo(); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.cx * N + 8, c.cy * N + 8, c.cz * N + 8), 14.6);
    if (m) { m.geometry.dispose(); m.geometry = g; } else { m = c[k] = new THREE.Mesh(g, M[k]); m.matrixAutoUpdate = false; m.matrixWorldNeedsUpdate = true; m.renderOrder = w === 0 ? order : w === 1 ? 9 : 8; group.add(m); if (w === 0 && shade) cast(m, 1); }
  });
}
export function hide(group, c) { for (const k of ['solid', 'glass', 'water']) { const m = c[k]; if (!m) continue; if (k === 'solid') uncast(m); group.remove(m); m.geometry.dispose(); c[k] = null; } }
