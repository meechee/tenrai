// The bar and the page of building: nine slots at the foot of the glass, and a page with every shape, size and material.
// The pictures of blocks and pieces are drawn here, from the same lists and colours as the real ones
import { WATER, OF, MATS } from './blocks.js'; import { SHAPES } from './hands.js'; import { MOST } from './site.js'; import { bodies } from './world.js'; import { comma } from './util.js';
const FIRST = [6, 7, 4, 11, 16, 9, 17, 19, WATER], INK = '#14111f', $ = (s, e) => e.querySelector(s);
const NAME = (id) => id === WATER ? 'Water' : OF[id]?.name || '';

// ---- Pictures ----------------------------------------------------------------------------------------------------------
// Seen from the front, a little from the right and from above: x to the right, y up, z away
const C = 0.866, S = 0.5, SH = [0.95, 0.70, 1.08], px = (x, z) => (x + z) * C, py = (x, y, z) => (x - z) * S - y;
const rgb = ([r, g, b], k) => { const cold = k < 0.8 ? 1.12 : 1, q = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255); return `rgb(${q(r * k)},${q(g * k)},${q(b * k * cold)})`; };
const line = (c, w, s, ...L) => { c.lineWidth = w; c.strokeStyle = s; c.beginPath(); for (const p of L) { c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); } c.stroke(); };
const spots = (c, s, ...L) => { c.fillStyle = s; for (const [x, y, r, q = r] of L) { c.beginPath(); c.ellipse(x, y, r, q, 0, 0, 7); c.fill(); } };
// One side of a block in a square from 0 to 1, by pattern. f: 0 front, 1 right, 2 top
const DRAW = {
  1: (c, b) => line(c, 0.05, b, [0, 0.38, 0.34, 0.46, 0.52, 0.2, 1, 0.3], [0.34, 0.46, 0.42, 1], [0.38, 0.74, 1, 0.66]),
  2: (c, b) => line(c, 0.065, b, [0, 0.25, 1, 0.25], [0, 0.5, 1, 0.5], [0, 0.75, 1, 0.75], [0.5, 0, 0.5, 0.25], [0.25, 0.25, 0.25, 0.5], [0.75, 0.25, 0.75, 0.5], [0.5, 0.5, 0.5, 0.75], [0.25, 0.75, 0.25, 1], [0.75, 0.75, 0.75, 1]),
  3: (c, b) => spots(c, b, [0.2, 0.2, 0.05], [0.8, 0.2, 0.05], [0.2, 0.8, 0.05], [0.8, 0.8, 0.05]),
  4: (c, b) => line(c, 0.05, b, [0, 0.33, 1, 0.33], [0, 0.67, 1, 0.67], [0.62, 0, 0.62, 0.33], [0.28, 0.33, 0.28, 0.67], [0.74, 0.67, 0.74, 1]),
  5: (c, b, f) => (f === 2 ? line(c, 0.06, b, [0.3, 0.3, 0.7, 0.3, 0.7, 0.7, 0.3, 0.7, 0.3, 0.26]) : line(c, 0.06, b, [0.3, 0, 0.3, 1], [0.68, 0, 0.68, 1])),
  6: (c, b) => { c.lineWidth = 0.055; c.strokeStyle = b; for (let r = 0; r < 3; r++) for (let i = -1; i < 4; i++) { c.beginPath(); c.arc((i + (r & 1 ? 0.5 : 0)) / 3 + 1 / 6, r / 3, 1 / 6, 0, Math.PI); c.stroke(); } },
  7: (c, b) => line(c, 0.05, b, [0, 0.25, 1, 0.25], [0, 0.5, 1, 0.5], [0, 0.75, 1, 0.75], [0.25, 0, 0.25, 1], [0.5, 0, 0.5, 1], [0.75, 0, 0.75, 1]),
  8: (c, b) => line(c, 0.035, b, [0, 0.62, 0.3, 0.44, 0.5, 0.52, 1, 0.12], [0.3, 0.44, 0.42, 0], [0.5, 0.52, 0.66, 1]),
  9: (c, b) => { line(c, 0.05, b, [0.1, 0.1, 0.9, 0.1, 0.9, 0.9, 0.1, 0.9, 0.1, 0.06]); c.fillStyle = 'rgba(255,255,255,.34)'; c.beginPath(); c.moveTo(0.42, 0.1); c.lineTo(0.68, 0.1); c.lineTo(0.3, 0.9); c.lineTo(0.1, 0.9); c.lineTo(0.1, 0.78); c.fill(); },
  10: (c, b) => { spots(c, '#fffbe8', [0.5, 0.5, 0.3]); line(c, 0.09, b, [0.04, 0.04, 0.96, 0.04, 0.96, 0.96, 0.04, 0.96, 0.04, 0]); line(c, 0.05, b, [0.5, 0, 0.5, 1], [0, 0.5, 1, 0.5]); },
  11: (c, b, f, a) => { c.fillStyle = b; c.fillRect(0, 0, 1, 1); line(c, 0.14, a, [0.24, 0.17, 0.83, 0.17, 0.83, 0.83, 0.17, 0.83, 0.17, 0.10]); },
  12: (c, b, f, a) => { if (f === 2) { spots(c, 'rgba(255,255,255,.22)', [0.3, 0.3, 0.12, 0.06], [0.7, 0.62, 0.12, 0.06]); return; } c.fillStyle = b; c.fillRect(0, 0.3, 1, 0.7); c.fillStyle = a; c.beginPath(); c.moveTo(0, 0); c.lineTo(1, 0); c.lineTo(1, 0.34); for (let i = 5; i >= 0; i--) c.lineTo(i / 5, i & 1 ? 0.44 : 0.30); c.fill(); },
  13: (c, b) => spots(c, b, [0.28, 0.28, 0.13, 0.09], [0.72, 0.5, 0.15, 0.1], [0.34, 0.76, 0.12, 0.08]),
  14: (c, b) => line(c, 0.05, b, [0, 0.3, 0.25, 0.22, 0.5, 0.32, 0.75, 0.24, 1, 0.3], [0, 0.66, 0.25, 0.74, 0.5, 0.64, 0.75, 0.72, 1, 0.66]),
  15: (c, b) => spots(c, b, [0.34, 0.36, 0.17, 0.13], [0.74, 0.7, 0.12, 0.09], [0.24, 0.8, 0.07, 0.05]),
  16: (c, b) => spots(c, b, [0.22, 0.24, 0.11], [0.6, 0.2, 0.09], [0.82, 0.5, 0.1], [0.4, 0.56, 0.12], [0.18, 0.84, 0.09], [0.68, 0.84, 0.12]),
  17: (c, b) => line(c, 0.05, b, [0.03, 0.97, 0.97, 0.97, 0.97, 0.03]),
};
function side(c, id, f, fine) {
  if (id === WATER) { c.fillStyle = f === 2 ? 'rgb(124,222,238)' : f ? 'rgb(38,132,190)' : 'rgb(58,166,214)'; c.fillRect(0, 0, 1, 1); if (fine && f === 2) line(c, 0.06, '#fff', [0.16, 0.36, 0.3, 0.28, 0.44, 0.36], [0.52, 0.7, 0.66, 0.62, 0.82, 0.7]); return; }
  const m = OF[id], k = m.glow ? 0.94 + 0.06 * SH[f] : SH[f], a = rgb(m.a, k), b = rgb(m.b, k);
  if (m.glass) { c.fillStyle = f === 2 ? '#d8f3ff' : f ? '#86c4e8' : '#abdffa'; c.fillRect(0, 0, 1, 1); c.fillStyle = 'rgba(255,255,255,.65)'; c.beginPath(); c.moveTo(0.5, 0); c.lineTo(0.76, 0); c.lineTo(0.26, 1); c.lineTo(0, 1); c.fill(); if (fine) { const w = rgb([0.98, 0.96, 0.92], SH[f]); if (id === 16) line(c, 0.15, w, [0.06, 0.06, 0.94, 0.06, 0.94, 0.94, 0.06, 0.94, 0.06, 0], [0.5, 0, 0.5, 1], [0, 0.5, 1, 0.5]); else line(c, 0.06, '#fff', [0.03, 0.03, 0.97, 0.03, 0.97, 0.97, 0.03, 0.97, 0.03, 0]); } return; }
  c.fillStyle = a; c.fillRect(0, 0, 1, 1); if (fine) DRAW[m.pat]?.(c, b, f, a);
}
// A list of [x, y, z, what] on a canvas w wide and h high. Whatever is hidden by its neighbours is left out
export function picture(L, w, h, pad = 0.07) {
  const e = document.createElement('canvas'), k = Math.min(3, Math.max(2, devicePixelRatio || 1)), c = e.getContext('2d'), at = new Map(), id = (x, y, z) => ((x + 64) * 512 + y + 100) * 512 + z + 64; e.width = w * k; e.height = h * k; const A = L.filter((q) => q[3] > 1); if (!A.length) return e; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [x, y, z, v] of A) { at.set(id(x, y, z), v); x0 = Math.min(x0, px(x, z)); x1 = Math.max(x1, px(x + 1, z + 1)); y0 = Math.min(y0, py(x, y + 1, z + 1)); y1 = Math.max(y1, py(x + 1, y, z)); }
  const s = Math.min(w * (1 - pad * 2) / (x1 - x0), h * (1 - pad * 2) / (y1 - y0)) * k, ox = (w * k - (x1 + x0) * s) / 2, oy = (h * k - (y1 + y0) * s) / 2, fine = s > 13 * k; A.sort((a, b) => a[0] - a[2] + a[1] - (b[0] - b[2] + b[1])); c.lineJoin = c.lineCap = 'round';
  const F = [], hid = (v, x, y, z) => { const q = at.get(id(x, y, z)); return !!q && (q === v || !(q === WATER || OF[q]?.glass)); };
  for (const [x, y, z, v] of A) { if (!hid(v, x, y, z - 1)) F.push([0, v, x, y + 1, z, C * s, S * s, 0, s]); if (!hid(v, x + 1, y, z)) F.push([1, v, x + 1, y + 1, z, C * s, -S * s, 0, s]); if (!hid(v, x, y + 1, z)) F.push([2, v, x, y + 1, z, C * s, S * s, C * s, -S * s]); }
  // first the ink that will stand out round the whole of it, then the paint
  for (const paint of [false, true]) for (const [f, v, x, y, z, a, b, d, g] of F) {
    c.setTransform(a, b, d, g, ox + px(x, z) * s, oy + py(x, y, z) * s); c.beginPath(); c.rect(0, 0, 1, 1); if (!paint) { c.setTransform(1, 0, 0, 1, 0, 0); c.lineWidth = (fine ? 3.4 : 2.6) * k; c.strokeStyle = INK; c.stroke(); continue; }
    c.save(); c.beginPath(); c.rect(-0.012, -0.012, 1.024, 1.024); c.clip(); side(c, v, f, fine); c.restore(); if (fine) { c.beginPath(); c.rect(0, 0, 1, 1); c.setTransform(1, 0, 0, 1, 0, 0); c.lineWidth = 0.9 * k; c.strokeStyle = 'rgba(20,17,31,.55)'; c.stroke(); }
  }
  return e;
}
const seen = new Map(); // pictures that were drawn already, as addresses
export const block = (id, w = 44) => { const k = `${id}|${w}`; if (!seen.has(k)) seen.set(k, picture([[0, 0, 0, id]], w, w).toDataURL()); return seen.get(k); };

export class BuildUi {
  constructor(b) {
    this.b = b; this.g = b.g; this.stale = false; this.on = false; this.slot = 0; const g = this.g, L = Array.isArray(g.save?.bar) ? g.save.bar : []; g.note ??= (t) => g.ui?.toast(t); this.bar = FIRST.map((v, i) => (L[i] === WATER || OF[L[i]] ? L[i] : v));
    const e = this.el = document.createElement('div'); e.className = 'bld'; e.hidden = true; e.innerHTML = '<div class="bl-t" aria-live="polite"><b></b><span></span></div><div class="bl-s"></div><div class="bl-k"></div>'; document.getElementById('hud').after(e); this.n = { t: $('.bl-t b', e), s: $('.bl-t span', e), bar: $('.bl-s', e), k: $('.bl-k', e) };
    this.n.bar.addEventListener('pointerdown', (q) => { const n = q.target.closest('button'); if (!n || !this.on || g.paused) return; q.preventDefault(); q.stopPropagation(); this.take(+n.dataset.v); }); for (const k of ['touchstart', 'touchmove', 'touchend']) this.n.bar.addEventListener(k, (q) => { if (q.cancelable) q.preventDefault(); }, { passive: false });
    this.n.k.innerHTML = [['Right click', 'place'], ['Left click', 'dig'], ['1–9', 'pick'], ['E', 'everything'], ['F', 'shape'], ['R', 'turn'], ['+ −', 'size'], ['Z', 'undo'], ['B', 'done']].map(([k, t]) => `<span><kbd>${k}</kbd>${t}</span>`).join(''); this.fill();
  }
  // The nine slots
  fill() { this.n.bar.innerHTML = this.bar.map((v, i) => `<button type="button" tabindex="-1" data-v="${i}" aria-label="${NAME(v)}"><img src="${block(v)}" alt="" draggable="false"><i>${i + 1}</i></button>`).join(''); this.stale = true; }
  take(i) { const H = this.b.hands; if (i < 0 || i > 8) return; this.slot = i; H.pick(this.bar[i]); this.g.say('tick', null, { k: 0.8 }); }
  step(d) { this.take((this.slot + (this.b.hands.tool === 'dig' ? 0 : d) + 9) % 9); }
  // A material from the page: its own slot if it has one, otherwise the one that was in the hand
  choose(m) { let i = this.bar.indexOf(m); if (i < 0) { i = this.slot; this.bar[i] = m; this.fill(); this.g.save.bar = [...this.bar]; this.g.persist(); } this.slot = i; this.b.hands.pick(m); }
  show(on) { this.on = on; const g = this.g; document.body.classList.toggle('bld-on', on); this.el.hidden = !on; g.thumbs?.build(on); this.stale = true; if (g.hud) g.hud.stale = true; if (on) { document.querySelector('.act')?.remove(); this.told = 0; this.hello(); } else if (g.hud?.tipT > 0) g.hud.tip(''); }
  // Said until the first few blocks are down
  hello() { const g = this.g; g.hud.tip(''); if (g.save.seen.build) return; g.hud.hint(g.input.fingers ? 'Tap <kbd>Place</kbd>, or tap the ground itself. <kbd>Shapes</kbd> has a house, a tower and a pool' : 'Point at the ground. <kbd>Right click</kbd> places, <kbd>left click</kbd> digs, <kbd>E</kbd> has a house, a tower and a pool', 12); }
  did() { const s = this.g.save.seen; if (!s.build && ++this.told > 3) { s.build = true; this.g.persist(); this.g.hud.tip(''); } }
  // What the bar and the buttons say now
  update() {
    if (!this.stale || !this.on) return; this.stale = false; const H = this.b.hands, sh = SHAPES[H.shape], dig = H.tool === 'dig', wet = !dig && H.mat === WATER, two = !sh.piece && H.shape !== 'block', c = H.corner, n = H.much; let t, s = '';
    if (dig) { t = 'Dig'; s = two ? c ? 'Now the opposite corner' : `${n.replace('high', 'deep')}. Pick the first corner` : H.shape === 'block' && H.size.block > 1 ? n : ''; } else if (wet) { t = 'Water'; s = 'Point into a hole'; } else if (two) { t = sh.name; s = c ? 'Now the opposite corner' : `${n}. Pick the first corner`; } else if (sh.piece) { t = sh.name; s = n; } else { t = NAME(H.mat); s = H.size.block > 1 ? n : ''; }
    this.n.t.textContent = t; this.n.s.textContent = s; for (const e of this.n.bar.children) e.classList.toggle('on', !dig && +e.dataset.v === this.slot && this.bar[this.slot] === H.mat && (wet || !sh.piece || H.mine));
    this.g.thumbs?.words({ place: wet ? 'Pour' : two ? c ? 'Build' : 'Corner' : sh.piece ? 'Build' : 'Place', dig: dig && two ? c ? 'Dig out' : 'Corner' : 'Dig' }, dig ? 'dig' : 'place', { turn: !dig && !wet && !!sh.piece, size: !wet && !(dig && sh.piece) });
  }
  // ---- The page ------------------------------------------------------------------------------------------------------------
  bag() { const g = this.g; if (g.paused || !g.playing) return; g.play.pause('bag'); }
  // How a shape looks at its present size, in the present material
  sample(k) {
    const H = this.b.hands, P = SHAPES[k].piece, moon = this.g.hero.near !== bodies.earth, m = OF[H.mat] ? H.mat : 6, n = H.size[k], own = P ? (H.mine && k === H.shape ? m : P.mat) : m, key = `${k}|${n}|${own}|${moon}`; if (seen.has(key)) return seen.get(key); let L = [];
    if (P) L = P.make(P.floors ? Math.min(n, 14) : n, own, moon).list; else if (k === 'block') { const q = Math.min(n, 4); for (let x = 0; x < q; x++) for (let y = 0; y < q; y++) for (let z = 0; z < q; z++) L.push([x, y, z, m]); } else for (let x = 0; x < 6; x++) for (let z = 0; z < 5; z++) for (let y = 0; y < Math.min(n, 6); y++) if (k === 'box' || !x || !z || x === 5 || z === 4) L.push([x, y, z, m]);
    const u = picture(L, 84, 72).toDataURL(); if (seen.size > 160) seen.clear(); seen.set(key, u); return u;
  }
  page() {
    const g = this.g, B = this.b, H = B.hands, here = this.here(), n = B.n, back = () => { this.stale = true; g.play.resume(); }, much = () => H.much || '1 × 1 × 1'; let sure = false;
    const shapes = () => Object.keys(SHAPES).map((k) => `<button class="shape${H.shape === k ? ' on' : ''}" data-a="form" data-v="${k}"><img src="${this.sample(k)}" alt=""><b>${SHAPES[k].name}</b></button>`).join(''), mats = () => [WATER, ...MATS.map((m) => m.id)].map((v) => `<button class="mat${(v === WATER || !SHAPES[H.shape].piece || H.mine) && H.mat === v ? ' on' : ''}" data-a="mat" data-v="${v}"><img src="${block(v)}" alt=""><span>${NAME(v)}</span></button>`).join('');
    H.tool = 'put'; const draw = () => { $('.shapes', g.ui.el).innerHTML = shapes(); $('.mats', g.ui.el).innerHTML = mats(); $('.bag-n span', g.ui.el).textContent = much(); };
    g.ui.sheet('Build', `<div class="shapes">${shapes()}</div><div class="row"><span class="lab">Size</span><div class="step bag-n"><button data-a="size" data-v="-1" aria-label="Smaller">‹</button><span aria-live="polite">${much()}</span><button data-a="size" data-v="1" aria-label="Larger">›</button></div></div><div class="mats">${mats()}</div><p class="used">${n ? `${comma(n)} of ${comma(MOST)} blocks used` : 'Whatever you build is kept on this device'}</p>${here?.n ? '<button class="b pale" data-a="clear">Take it all down</button>' : ''}`,
      (a, v, e) => { if (a === 'go') back(); if (a === 'form') { if (H.shape === v) { back(); return; } H.form(v); draw(); } if (a === 'mat') { if (H.mat === +v && e.classList.contains('on')) { back(); return; } this.choose(+v); draw(); } if (a === 'size') { if (H.mat === WATER) H.mat = 6; H.grow(+v); draw(); } if (a === 'clear') { if (!sure) { sure = true; e.textContent = 'Sure? Everything here goes'; return; } back(); H.clear(here); g.note('Taken down. Undo brings it back'); } }, back, `<button class="b main" data-a="go" data-first>Carry on building</button>`); g.ui.el.querySelector('.sheet').classList.add('bag');
  }
  // The place the hero is at
  here() { const h = this.g.hero, B = this.b; return B.hands.hit?.S || (h.near === bodies.earth && Math.abs(h.p.x) < 5000 && Math.abs(h.p.z) < 5000 ? B.city : B.sites.find((S) => !S.city && S.b === h.near && S.o.distanceTo(h.p) < 400)); }
}
