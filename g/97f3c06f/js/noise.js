// Noise written twice, in JavaScript and in GLSL, with the same integer hash: the ground that is drawn is the ground that is stood on
const imul = Math.imul;

export function n3(x, y, z, seed) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const w = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  const x0 = imul(ix, 1597334673), x1 = imul(ix + 1, 1597334673);
  const y0 = imul(iy, -482951495), y1 = imul(iy + 1, -482951495);
  const z0 = imul(iz, -1496170881), z1 = imul(iz + 1, -1496170881);
  const a = g(x0 ^ y0 ^ z0 ^ seed, fx, fy, fz), b = g(x1 ^ y0 ^ z0 ^ seed, fx - 1, fy, fz);
  const c = g(x0 ^ y1 ^ z0 ^ seed, fx, fy - 1, fz), d = g(x1 ^ y1 ^ z0 ^ seed, fx - 1, fy - 1, fz);
  const e = g(x0 ^ y0 ^ z1 ^ seed, fx, fy, fz - 1), f = g(x1 ^ y0 ^ z1 ^ seed, fx - 1, fy, fz - 1);
  const h = g(x0 ^ y1 ^ z1 ^ seed, fx, fy - 1, fz - 1), k = g(x1 ^ y1 ^ z1 ^ seed, fx - 1, fy - 1, fz - 1);
  const ab = a + (b - a) * u, cd = c + (d - c) * u, ef = e + (f - e) * u, hk = h + (k - h) * u;
  const p = ab + (cd - ab) * v, q = ef + (hk - ef) * v;
  return p + (q - p) * w;
}
function mix32(n) {
  n = imul(n, 1597334673);
  n ^= n >>> 15; n = imul(n, -2048144777); n ^= n >>> 13;
  return n;
}
function g(n, x, y, z) {
  const h = mix32(n) & 15;
  const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z;
  return (h & 1 ? -u : u) + (h & 2 ? -v : v);
}

export function fbm(x, y, z, oct, seed) {
  let a = 0.5, s = 0;
  for (let i = 0; i < oct; i++) {
    s += a * n3(x, y, z, seed);
    x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; z = z * 2.03 + 3.7; a *= 0.5;
  }
  return s;
}
export function ridged(x, y, z, oct, seed) {
  let a = 0.5, s = 0, prev = 1;
  for (let i = 0; i < oct; i++) {
    let r = 1 - Math.abs(n3(x, y, z, seed)); r = r * r * r;
    s += a * r * prev; prev = Math.min(1, r * 1.6);
    x = x * 2.07 + 11.3; y = y * 2.07 + 5.9; z = z * 2.07 + 7.7; a *= 0.5;
  }
  return s;
}
export function craters(x, y, z, seed) {
  const bx = Math.floor(x - 0.5), by = Math.floor(y - 0.5), bz = Math.floor(z - 0.5);
  let s = 0;
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) {
    const cx = bx + i, cy = by + j, cz = bz + k;
    const h = mix32(imul(cx, 1597334673) ^ imul(cy, -482951495) ^ imul(cz, -1496170881) ^ seed);
    const dx = cx + 0.25 + 0.5 * ((h & 1023) / 1023) - x;
    const dy = cy + 0.25 + 0.5 * (((h >>> 10) & 1023) / 1023) - y;
    const dz = cz + 0.25 + 0.5 * (((h >>> 20) & 1023) / 1023) - z;
    const r = 0.12 + 0.3 * (((h >>> 5) & 255) / 255) * (((h >>> 17) & 255) / 255) * 1.4;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz) / r;
    if (d < 1.7) {
      const bowl = d < 1 ? (d * d - 1) * 0.55 : 0;
      const rim = 0.32 * Math.exp(-(d - 1) * (d - 1) * 14);
      s += (Math.max(bowl, -0.42) + rim) * r * 2.2;
    }
  }
  return s;
}
export const NOISE = /* glsl */`
uint mix32(uint n){ n*=1597334673u; n^=n>>15; n*=2246822519u; n^=n>>13; return n; }
uint cellh(ivec3 p,uint s){ uvec3 q=uvec3(p)*uvec3(1597334673u,3812015801u,2798796415u); return mix32(q.x^q.y^q.z^s); }
float gr(uint n,vec3 p){ uint h=n&15u; float u=h<8u?p.x:p.y; float v=h<4u?p.y:((h==12u||h==14u)?p.x:p.z);
  return ((h&1u)==0u?u:-u)+((h&2u)==0u?v:-v); }
float n3(vec3 p,uint s){ vec3 fl=floor(p); ivec3 i=ivec3(fl); vec3 f=p-fl; vec3 u=f*f*f*(f*(f*6.-15.)+10.);
  float a=gr(cellh(i,s),f), b=gr(cellh(i+ivec3(1,0,0),s),f-vec3(1,0,0));
  float c=gr(cellh(i+ivec3(0,1,0),s),f-vec3(0,1,0)), d=gr(cellh(i+ivec3(1,1,0),s),f-vec3(1,1,0));
  float e=gr(cellh(i+ivec3(0,0,1),s),f-vec3(0,0,1)), g=gr(cellh(i+ivec3(1,0,1),s),f-vec3(1,0,1));
  float h=gr(cellh(i+ivec3(0,1,1),s),f-vec3(0,1,1)), k=gr(cellh(i+ivec3(1,1,1),s),f-vec3(1,1,1));
  return mix(mix(mix(a,b,u.x),mix(c,d,u.x),u.y),mix(mix(e,g,u.x),mix(h,k,u.x),u.y),u.z); }
float fbm(vec3 p,int o,uint s){ float a=.5,r=0.; for(int i=0;i<o;i++){ r+=a*n3(p,s); p=p*2.03+vec3(17.1,9.2,3.7); a*=.5; } return r; }
float ridged(vec3 p,int o,uint s){ float a=.5,r=0.,pr=1.; for(int i=0;i<o;i++){ float q=1.-abs(n3(p,s)); q=q*q*q;
  r+=a*q*pr; pr=min(1.,q*1.6); p=p*2.07+vec3(11.3,5.9,7.7); a*=.5; } return r; }
float craters(vec3 p,uint s){ ivec3 b=ivec3(floor(p-.5)); float r=0.;
  for(int i=0;i<2;i++)for(int j=0;j<2;j++)for(int k=0;k<2;k++){ ivec3 c=b+ivec3(i,j,k); uint h=cellh(c,s);
    vec3 o=vec3(c)+.25+.5*vec3(float(h&1023u),float((h>>10)&1023u),float((h>>20)&1023u))/1023.-p;
    float rr=.12+.3*(float((h>>5)&255u)/255.)*(float((h>>17)&255u)/255.)*1.4; float d=length(o)/rr;
    if(d<1.7){ float bowl=d<1.?(d*d-1.)*.55:0.; r+=(max(bowl,-.42)+.32*exp(-(d-1.)*(d-1.)*14.))*rr*2.2; } }
  return r; }
// The same sums with a fractional number of octaves, so that distant ground loses detail without a jump
float fbmL(vec3 p, float L, uint s) { float a = 0.5, r = 0.0; for (int i = 0; i < 9; i++) { float w = clamp(L - float(i), 0.0, 1.0); if (w <= 0.0) break; r += a * w * n3(p, s); p = p * 2.03 + vec3(17.1, 9.2, 3.7); a *= 0.5; } return r; }
float ridgedL(vec3 p, float L, uint s) { float a = 0.5, r = 0.0, pr = 1.0; for (int i = 0; i < 9; i++) { float w = clamp(L - float(i), 0.0, 1.0); if (w <= 0.0) { r += a * pr * 0.32; break; } float q = 1.0 - abs(n3(p, s)); q = q * q * q; q = mix(0.36, q, w); r += a * q * pr; pr = min(1.0, q * 1.6); p = p * 2.07 + vec3(11.3, 5.9, 7.7); a *= 0.5; } return r; }
`;
