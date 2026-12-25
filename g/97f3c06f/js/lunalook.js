// What Mangetsu City looks like: flat clean colour, rounded windows, one light and one shade
export const TOOLS = /* glsl */`
float rbox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float fillD(float d, float px) { return 1.0 - smoothstep(-0.6 * px, 0.6 * px, d); }
float lineD(float d, float w, float px) { return 1.0 - smoothstep(w - 0.4 * px, w + 0.8 * px, abs(d)); }
`;
export const PAINT = /* glsl */`
#ifndef SHADOW
${TOOLS}const vec3 GLASSY = vec3(0.15, 0.28, 0.42), GLINT = vec3(0.80, 0.94, 1.0), WARM = vec3(1.0, 0.83, 0.42), INKY = vec3(0.13, 0.13, 0.24);
// Windows across one slice. q: metres from its middle and up from its foot, W wide, H high. Returns the distance to the nearest pane; id: which pane
float panes(vec2 q, float W, float H, float kind, out vec2 id, out vec2 at) { float n = max(1.0, floor(W / (kind < 0.5 ? 6.4 : kind < 1.5 ? 6.0 : kind < 2.5 ? 7.0 : 3.7) + 0.5)), c = W / n, u = q.x / c + n * 0.5, k = floor(u); at = vec2((u - k - 0.5) * c, q.y - H * 0.5); id = vec2(k, 0.0);
  if (kind < 0.5) return rbox(at, vec2(c * 0.36, H * 0.30), 1.25); if (kind < 1.5) return length(at * vec2(1.0, 1.0)) - min(c * 0.36, H * 0.33); if (kind < 2.5) { at.x = q.x; return rbox(vec2(0.0, at.y), vec2(1e3, H * 0.165), 0.4); } return rbox(at, vec2(c * 0.29, H * 0.36), c * 0.29); }
vec4 paint() {
  float f = vS.x, st = vS.y, sd = vS.z, H = vM.a, W = vT.w; vec3 n = normalize(vN), V = uCam - vW; float D = length(V); V /= D; if (dot(n, V) < 0.0) n = -n; vec3 main = vM.rgb, acc = vA.rgb, base = main, glow = vec3(0.0); vec2 q = vT.xy; float px = max(length(fwidth(q)) * 0.75, 0.002), ao = 1.0, near = 1.0 - smoothstep(0.35, 1.4, px);
  if (f < 0.5) { float foot = q.y, head = H - q.y;
    if (st < 0.5 || (st > 11.5 && st < 12.5)) { base = mix(main, main * 0.80, lineD(foot, 0.10, px) * near); }
    else if (st < 1.5) { vec2 id, at; float d = panes(q, W, H, vS.w, id, at), g = 1.0 - smoothstep(1.4, 4.2, px); float h = hash21(id + sd * 97.0), lit = step(0.88, h); vec3 pane = mix(GLASSY, GLINT, 0.0); float s = at.x * 0.8 + at.y + (hash21(id + 3.1) - 0.5) * 1.5; pane = mix(pane, mix(GLASSY, GLINT, 0.55), step(0.0, s) * step(s, 1.15)); pane = mix(pane, mix(GLASSY, GLINT, 0.55), step(1.6, s) * step(s, 2.0)); if (vS.w > 1.5 && vS.w < 2.5) { float m = abs(fract(q.x / 3.4 + 0.5) - 0.5) * 3.4; pane = mix(pane, main * 0.9, lineD(m, 0.16, px) * near); }
      pane = mix(pane, WARM, lit * 0.95); float in1 = fillD(d, px), rim = fillD(d - 0.42, px); base = mix(main, main * 0.80, lineD(foot, 0.10, px) * near); base = mix(base, mix(main, acc, 0.0) * 0.70, rim * near); base = mix(base, mix(mix(main, GLASSY, 0.5), pane, g), in1 * mix(0.62, 1.0, g)); glow = WARM * 0.34 * lit * in1 * g; }
    else if (st < 2.5) { base = main * 0.97; base = mix(base, main * 0.80, max(lineD(foot, 0.09, px), lineD(abs(q.x) - W * 0.5, 0.07, px)) * near); }
    else if (st < 4.5) { base = mix(acc, vec3(1.0), 0.45); glow = acc * 0.45; }
    else if (st < 5.5) { float n1 = max(1.0, floor(W / 4.6 + 0.5)), c = W / n1, u = q.x / c + n1 * 0.5, k = floor(u); vec2 a = vec2((u - k - 0.5) * c, q.y - H * 0.42); float d = rbox(a, vec2(c * 0.40, H * 0.36), 1.0); base = mix(main, mix(vec3(0.30, 0.62, 0.80), GLINT, step(0.0, a.x + a.y * 0.6) * step(a.x + a.y * 0.6, 0.9) * 0.6), fillD(d, px)); glow = vec3(1.0, 0.86, 0.5) * 0.18 * fillD(d, px); base = mix(base, main * 0.72, lineD(d - 0.2, 0.14, px) * near); base = mix(base, acc, fillD(abs(q.y - H * 0.88) - H * 0.05, px)); }
    else if (st < 6.5) { base = main; if (vT.z > 0.5 && W > 0.0 && H > 8.0) { float r = vT.z * (vS.w > 0.5 ? 56.0 / 36.6 : 1.0), pz = px * r / vT.z; base = mix(base, main * 0.90, step(0.5, fract(r / 9.0)) * 0.6 * near); base = mix(base, acc, fillD(abs(r - 40.0) - 0.9, pz)); base = mix(base, acc, fillD(abs(r - 24.0) - 0.7, pz)); base = mix(base, main * 0.72, lineD(r - 53.2, 0.3, pz)); float ang = q.x / vT.z * r, dl = length(vec2(r - 49.4, ang)) - 1.25; vec3 lc = sd < 0.62 ? vec3(1.0, 0.82, 0.30) : sd < 0.82 ? vec3(1.0, 0.32, 0.26) : vec3(0.36, 0.66, 1.0); base = mix(base, main * 0.55, fillD(dl - 0.5, pz)); float on = fillD(dl, pz); base = mix(base, lc, on); glow = lc * 0.55 * on; } }
    else if (st < 7.5) { base = main * 0.97; base = mix(base, acc, fillD(abs(foot - min(H * 0.5, 2.6)) - min(H * 0.17, 0.95), px)); base = mix(base, main * 0.78, max(lineD(foot, 0.09, px), lineD(abs(q.x) - W * 0.5, 0.06, px)) * near); }
    else if (st < 8.5) { base = main * vec3(0.74, 0.76, 0.84); }
    else if (st < 9.5) { base = main; }
    else if (st < 10.5) { float a = abs(fract(vT.z / 2.6) - 0.5) * 2.6; base = mix(main, main * 1.45, step(0.0, sin(q.x * 1.2 + vT.z * 0.8)) * 0.35); base = mix(base, vec3(0.90, 0.93, 1.0), max(lineD(a, 0.10, px), lineD(abs(q.x) - W * 0.5, 0.10, px)) * near); }
    else if (st > 12.5) { base = acc; base = mix(base, acc * 0.80, lineD(foot, 0.09, px) * near); }
    else { base = main; }
  } else if (f < 1.5) { base = mix(main, vec3(0.70, 0.72, 0.86), 0.45) * 0.88; ao = 0.7; float n1 = max(1.0, floor(W / 5.0 + 0.5)), c = W / n1; vec2 a = vec2((fract(q.x / c + n1 * 0.5) - 0.5) * c, q.y - H * 0.5); if (st > 0.5 && st < 1.5) base = mix(base, vec3(0.32, 0.52, 0.70), fillD(rbox(a, vec2(c * 0.34, H * 0.28), 1.0), px)); }
  else if (f < 5.5 || f > 7.5) { base = vec3(0.50, 0.50, 0.62); base = mix(base, vec3(0.72, 0.72, 0.82), step(0.5, fract(vT.z * 0.9))); if (f > 7.5) base = vec3(0.46, 0.46, 0.58); }
  else { base = f < 6.5 ? mix(vec3(0.92, 0.84, 0.70), vec3(0.84, 0.86, 0.94), step(0.5, sd)) : vec3(0.58, 0.60, 0.72); ao = f < 6.5 ? 0.85 : 0.6; float t = max(lineD(fract(vT.z / 3.0) * 3.0 - 0.1, 0.05, px), 0.0); base = mix(base, base * 0.86, t * near); }
  vec3 c = toon(base, n, vW, ao, 0.0) + glow; if (st > 10.5 && st < 11.5 && f < 0.5) { vec3 h = normalize(V + uSun); c += vec3(1.0, 0.92, 0.6) * smoothstep(0.90, 0.92, dot(n, h)) * 0.5; }
  return vec4(air(c, vW), 1.0); }
// The dome over the garden: white ribs, and glass that is mostly glints
vec4 pane() {
  vec3 n = normalize(vN), V = uCam - vW; float D = length(V); V /= D; if (dot(n, V) < 0.0) n = -n; float H = vM.a, W = vT.w; vec2 q = vT.xy; float px = max(length(fwidth(q)) * 0.75, 0.002); float e = min(W * 0.5 - abs(q.x), min(q.y, H - q.y)), rib = fillD(e - 0.75, px), edge = fillD(e - 1.05, px);
  if (vS.x > 1.5) return vec4(mix(vec3(0.80, 0.94, 1.0), vec3(0.55, 0.78, 0.92), 0.4), 0.8);
  vec3 r = reflect(-V, n); float s = dot(r, uSun), fr = pow(1.0 - max(dot(n, V), 0.0), 2.5), a = 0.07 + 0.34 * fr; vec3 g = vec3(0.62, 0.88, 1.0); float w = sin(vW.x * 0.021 + vW.y * 0.034 + vW.z * 0.017) + dot(r, uUp) * 2.2; a += 0.17 * step(0.62, sin(w * 2.0)) ; float hot = smoothstep(0.955, 0.965, s); a = mix(a, 0.95, hot); g = mix(g, vec3(1.0), max(hot, 0.35 * step(0.62, sin(w * 2.0))));
  vec3 f = toon(vec3(0.97, 0.97, 1.0), n, vW, 1.0, 0.1); vec3 c = mix(g, INKY, edge * 0.85); a = mix(a, 0.8, edge); c = mix(c, f, rib); a = mix(a, 1.0, rib); return vec4(air(c, vW), a); }
#endif
`;
export const FLOOR = /* glsl */`
${TOOLS}float polar1(float a, float n, float r) { float s = 6.2831853 / n; return (abs(fract(a / s + 0.5) - 0.5)) * s * r; }
float disc(vec2 q, float r, float a, float R) { return length(q - vec2(cos(a), sin(a)) * r) - R; }
vec4 ground() {
  vec2 q = vQ; float r = length(q), a = atan(q.y, q.x) + 1.5707963, px = max(length(fwidth(q)) * 0.7, 0.002), near = 1.0 - smoothstep(0.3, 1.2, px); if (r > 1437.0) discard; vec3 n = normalize(vN); vec3 mp = vW + uOrg; { vec3 l = vec3(q.x, -dot(q, q) / 324000.0, q.y); vec3 d = uMC + uTB * l; for (int i = 0; i < uDents; i++) { float t = length(d - uDent[i].xyz) / uDent[i].w; if (t < 1.34) discard; } }
  float av = polar1(a, 6.0, r); vec3 stone = vec3(0.625, 0.615, 0.600), road = vec3(0.330, 0.335, 0.375), pale = vec3(0.86, 0.84, 0.785), terra = vec3(0.80, 0.50, 0.35), lawn = vec3(0.40, 0.62, 0.30), c = stone;
  if (r < 178.0) { c = mix(lawn, lawn * vec3(0.90, 0.95, 0.86), step(0.5, fract((q.x * 0.6 + q.y) / 26.0))); float way = min(min(abs(r - 62.0), abs(r - 126.0)) - 3.2, max(av - 3.0, 22.0 - r)); way = min(way, abs(r - 28.0) - 3.5); way = min(way, r - 26.0); vec2 k = q - vec2(88.0, 22.0); float pond = length(k * vec2(0.8, 1.0)) - 23.0 - 3.0 * sin(atan(k.y, k.x) * 3.0 + 1.0); way = min(way, max(174.0 - r, 0.0) - 0.0); c = mix(c, lawn * 0.72, fillD(way - 0.7, px)); c = mix(c, vec3(0.97, 0.90, 0.74), fillD(way, px)); c = mix(c, pale, fillD(pond - 2.2, px)); c = mix(c, vec3(0.28, 0.66, 0.90), fillD(pond, px)); c = mix(c, vec3(0.78, 0.94, 1.0), fillD(abs(pond + 5.0 + 1.5 * sin(k.x * 0.4 + uTime)) - 0.35, px)); }
  else {
    float ring = min(min(abs(r - 262.0), abs(r - 462.0)), min(abs(r - 782.0), abs(r - 1142.0))) - 12.0, avn = max(av - 12.0, 200.0 - r), street = min(ring, avn), sa = mod(a, 1.04719755) - 0.52359878; vec2 s = r * vec2(cos(sa), sin(sa));
    if (r < 250.0) { c = mix(pale, terra, step(abs(r - 238.0), 2.0)); c = mix(c, pale * 0.90, step(0.5, fract(a / 6.2831853 * 36.0)) * step(r, 236.0)); street = min(ring, max(av - 12.0, 252.0 - r)); }
    else if (r > 782.0) { c = mix(vec3(0.600, 0.590, 0.575), vec3(0.575, 0.565, 0.552), step(0.5, fract(r / 74.0))); if (r > 1142.0) c = vec3(0.555, 0.545, 0.535);
      float gb = min(disc(s, 945.0, 0.0, 50.0), min(disc(s, 1066.0, 0.345, 33.0), disc(s, 1066.0, -0.345, 33.0))); c = mix(c, pale, fillD(gb - 12.0, px)); c = mix(c, lawn, fillD(gb - 1.0, px)); float bed = sin(q.x * 0.21) + sin(q.y * 0.17 + q.x * 0.09); c = mix(c, lawn * 0.82, step(0.7, bed) * fillD(gb - 1.0, px)); c = mix(c, vec3(0.90, 0.82, 0.64), fillD(abs(gb + 15.0) - 1.6, px));
      }
    else { // a cream court round every tower, with a red ring; between those of the middle row, small gardens
      float w = 6.0, p = min(disc(s, 364.0, 0.235, 47.0), disc(s, 364.0, -0.235, 47.0)); p = min(p, min(disc(s, 536.0, 0.0, 38.0), min(disc(s, 536.0, 0.315, 38.0), disc(s, 536.0, -0.315, 38.0)))); p = min(p, min(min(disc(s, 700.0, 0.1225, 36.0), disc(s, 700.0, -0.1225, 36.0)), min(disc(s, 700.0, 0.3675, 36.0), disc(s, 700.0, -0.3675, 36.0))));
      float lane = max(min(min(abs(r - 364.0), abs(r - 536.0)), abs(r - 700.0)) - 4.0, 14.0 - av); p = min(p, lane); c = mix(c, stone * 0.80, fillD(p - 0.9, px)); c = mix(c, pale, fillD(p, px)); c = mix(c, lawn, fillD(abs(p + 7.0) - 3.4, px) * step(0.0, lane + 1.0)); c = mix(c, lawn * 0.74, fillD(abs(abs(p + 7.0) - 3.4) - 0.25, px) * step(0.0, lane + 1.0) * near);
      float gd = min(disc(s, 536.0, 0.1575, 21.0), disc(s, 536.0, -0.1575, 21.0)); c = mix(c, pale, fillD(gd - 5.0, px)); c = mix(c, lawn, fillD(gd, px)); c = mix(c, vec3(0.97, 0.90, 0.74), fillD(abs(gd + 10.0) - 1.3, px)); }
    if (r > 256.0) { float t1 = texture2D(tNoise, q * 0.0034).r, t2 = texture2D(tNoise, q * 0.0190 + 0.3).g; c *= 1.0 - 0.045 * step(0.56, t1) - 0.05 * step(0.60, t2) * near; }
    if (r > 256.0) { float v = min(abs(abs(r - 462.0) - 24.0), min(abs(abs(r - 782.0) - 25.0), abs(abs(r - 1142.0) - 25.0))) - 5.0, cut = abs(fract(a * r / 96.0) - 0.5) * 96.0; v = max(v, 9.0 - cut); v = max(v, 22.0 - av); c = mix(c, pale, fillD(v - 1.6, px)); c = mix(c, lawn, fillD(v, px)); c = mix(c, lawn * 0.80, fillD(max(v, sin(a * r * 0.35) * 2.0 + abs(v + 3.0) - 1.2), px) * near); }
    { float g = min(abs(fract(r / 12.0) - 0.5) * 12.0, 9.0); float t = lineD(g, 0.07, px); c = mix(c, c * 0.92, t * near * step(r, 250.0)); }
    float kerb = fillD(street - 3.4, px); c = mix(c, vec3(0.93, 0.915, 0.88), kerb); c = mix(c, c * 0.72, lineD(street - 0.1, 0.18, px) * near); c = mix(c, road, fillD(street, px));
    float ina = fillD(avn, px) * step(12.0, ring + 12.0), inr = fillD(ring, px); float along = r, dash = step(0.5, fract(along / 14.0)); float w = max(fillD(av - 0.28, px) * dash, fillD(abs(av - 10.6) - 0.22, px)) * step(0.5, ina) * step(2.0, ring); float rr = ring + 12.0, arc = a * r; w = max(w, max(fillD(rr - 0.28, px) * step(0.5, fract(arc / 14.0)), fillD(abs(rr - 10.6) - 0.22, px)) * inr * step(14.0, avn + 12.0));
    float z = step(abs(ring - 4.6), 2.6) * step(av, 10.0) * step(0.5, fract(av / 2.6 + 0.25)); w = max(w, z * step(0.5, ina)); c = mix(c, vec3(0.96, 0.97, 1.0), w * mix(0.35, 1.0, near)); }
  c = toon(c, n, vW, 1.0, 0.0); return vec4(air(c, vW), 0.6); }
`;
