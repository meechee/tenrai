// Fingers: a stick that appears under the left thumb, the rest of the glass to look round, and buttons fanned out where the right thumb already is
const P = {
  punch: '<path d="M5 10.500c0-1.400 1-2.300 2.200-2.300V7c0-1.200.9-2 2-2s1.900.7 2 1.700c.3-.6 1-1 1.700-1 1 0 1.800.7 1.900 1.700.3-.4.9-.7 1.500-.7 1.100 0 1.900.8 1.900 1.900v5.400c0 3-2.200 5-5.200 5h-2C7.400 19 5 16.800 5 13.700z"/><path d="M9.200 8v3M12.900 8v3M16.400 9v2.500M5.500 13h5.800" fill="none" stroke="var(--ink)" stroke-width="1.300"/>',
  laser: '<path d="M2.500 8.500C5 5.500 9 5.500 11 8.500 9 11 5 11 2.500 8.500z"/><circle cx="6.900" cy="8.400" r="1.300" fill="var(--ink)" stroke="none"/><path d="M10 10l11 9M12.500 8.500L22 14" fill="none" stroke-width="2.200"/>',
  blast: '<circle cx="16" cy="8" r="5"/><circle cx="7.500" cy="15.500" r="3.400"/><path d="M2 9l4.500-1.800M9 21l4-3.200M3 12.500l-1.500.6" fill="none" stroke-width="2.200"/>',
  beam: '<circle cx="5.500" cy="18.500" r="4"/><path d="M8 14.500L19.500 2.500M10.500 17L22 6.500" fill="none" stroke-width="2.400"/><path d="M9.300 15.800L21 4.300" fill="none" stroke-width="3.400"/>',
  boost: '<path d="M3 5l7 7-7 7M12 5l7 7-7 7" fill="none" stroke-width="3.200"/>', dodge: '<path d="M14 5l6 7-6 7" fill="none" stroke-width="3"/><path d="M3 8h8M2 12h12M3 16h8" fill="none" stroke-width="2.200"/>',
  clap: '<path d="M12 3v3M5 5l2 2.500M19 5l-2 2.500" fill="none" stroke-width="2.200"/><path d="M4 12a11 11 0 0 1 16 0M6.500 16a7.500 7.500 0 0 1 11 0M9.500 20a4 4 0 0 1 5 0" fill="none" stroke-width="2.600"/>',
  slam: '<path d="M12 2v10M7.500 8L12 12.500 16.500 8" fill="none" stroke-width="3"/><path d="M3 20l4-4 2.500 2.500L12 15l2.500 3.500L17 16l4 4z"/>', grab: '<path d="M7 20c-2-2-3.500-5-3-7l2-.5 1.500 2.500V6.500a1.300 1.300 0 0 1 2.600 0V11V4.500a1.300 1.300 0 0 1 2.600 0V11V5.500a1.300 1.300 0 0 1 2.600 0V12V8a1.300 1.300 0 0 1 2.600 0v6c0 3-1.500 6-4 6z"/>',
  lock: '<circle cx="12" cy="12" r="6.500" fill="none" stroke-width="2.400"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5" fill="none" stroke-width="2.400"/>', over: '<path d="M13.500 1.500L4 13.500h6l-1.500 9L19 9.500h-6.500z"/>',
  up: '<path d="M12 20V5M5.500 11L12 4.500 18.500 11" fill="none" stroke-width="3.200"/>', down: '<path d="M12 4v15M5.500 13l6.500 6.500L18.500 13" fill="none" stroke-width="3.200"/>', pause: '<path d="M8 5v14M16 5v14" stroke-width="4"/>', map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14" fill="none" stroke-width="2.200"/>' };
const NAMES = { punch: 'Punch', laser: 'Laser', blast: 'Blast', beam: 'Beam', boost: 'Boost', dodge: 'Dodge', clap: 'Clap', slam: 'Slam', grab: 'Grab', lock: 'Lock', over: 'Raiko', up: 'Up', down: 'Down', pause: 'Pause', map: 'Map' };
export const icon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round">${P[k]}</svg>`;
// Where each sits round the punch button: ring, angle (180 is left of it, 90 above it) and half its width
const FAN = { boost: [1, 112, 34], blast: [1, 158, 37], laser: [1, 203, 32], grab: [1, 70, 28], over: [2, 88, 31], lock: [2, 108, 25], dodge: [2, 127, 28], beam: [2, 150, 34], slam: [2, 173.5, 28], clap: [2, 191, 25] };
export class Thumbs {
  constructor(host) {
    this.held = {}; this.hit = {}; this.x = this.y = this.lx = this.ly = 0; this.size = 1; this.left = false; this.tap = null; this.push = false; this.looking = false; const b = this.box = document.createElement('div'); b.className = 'thumbs'; b.hidden = true; b.innerHTML = '<div class="pad"></div><div class="stick"><u></u><b></b><i></i></div>' + Object.keys(NAMES).map((k) => `<button type="button" class="t t-${k}" data-k="${k}" aria-label="${NAMES[k]}">${icon(k)}<span>${NAMES[k]}</span></button>`).join(''); host.append(b); this.stick = b.querySelector('.stick'); this.nub = this.stick.querySelector('i'); this.el = {};
    for (const e of b.querySelectorAll('button')) this.el[e.dataset.k] = e;
    // Who holds what: finger to { n: a button's name, stick or look }. Touch events rather than pointer events, because each of them lists every finger on the glass: iOS hands some touches to its own gestures (a swipe at the edge,
    // a long press) and then sends no pointerup and no pointercancel for them, and the hero would fly on with nobody at the stick
    this.hands = new Map(); const key = (t) => t.closest?.('button.t')?.dataset.k, all = (L, f) => { for (const t of L) f(t.identifier, t.clientX, t.clientY, t); }, sync = (e) => { if (!this.hands.size) return; const on = new Set([...e.touches].map((t) => t.identifier)); for (const id of [...this.hands.keys()]) if (!on.has(id)) this.lift(id); };
    if ('ontouchstart' in window) {
      b.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); sync(e); all(e.changedTouches, (id, x, y, t) => this.touch(id, key(t.target), x, y)); }, { passive: false }); b.addEventListener('touchmove', (e) => { if (e.cancelable) e.preventDefault(); all(e.changedTouches, (id, x, y) => this.drag(id, x, y)); sync(e); }, { passive: false });
      for (const k of ['touchend', 'touchcancel']) b.addEventListener(k, (e) => { if (e.cancelable) e.preventDefault(); all(e.changedTouches, (id, x, y) => this.lift(id, x, y, k === 'touchend')); sync(e); }, { passive: false }); for (const k of ['touchstart', 'touchend', 'touchcancel']) addEventListener(k, (e) => { if (!b.contains(e.target)) sync(e); }, { passive: true, capture: true }); // for the glass itself the lines above do that, after they have seen whether it was a tap
    } else {
      b.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; e.preventDefault(); try { e.target.setPointerCapture(e.pointerId); } catch {} this.touch(e.pointerId, key(e.target), e.clientX, e.clientY); }); b.addEventListener('pointermove', (e) => this.drag(e.pointerId, e.clientX, e.clientY)); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(k, (e) => this.lift(e.pointerId, e.clientX, e.clientY, k === 'pointerup'));
    }
    addEventListener('resize', () => this.layout()); this.layout();
  }
  has(n) { for (const h of this.hands.values()) if (h.n === n) return true; return false; }
  // A finger that lands beside a button means that button: on a phone the small ones are smaller than a fingertip
  beside(x, y) { let best = null, d = Math.max(9, 24 - 20 * this.k); for (const n in this.at) { const [X, Y, r] = this.at[n], q = Math.hypot(x - X, y - Y) - r; if (q < d) { d = q; best = n; } } return best; }
  touch(id, n, x, y) {
    n ||= this.beside(x, y);
    if (n) { this.hands.set(id, { n, x, y, slide: !!FAN[n] || n === 'punch' }); this.held[n] = this.hit[n] = true; this.el[n].classList.add('on'); return; }
    if ((this.left ? x > innerWidth * 0.55 : x < innerWidth * 0.45) && !this.has('stick')) { const h = { n: 'stick', o: [x, y] }; this.hands.set(id, h); this.stick.classList.add('on'); this.place(h.o, 0, 0); } else if (!this.has('look')) { this.hands.set(id, { n: 'look', x, y, at: [x, y], t: performance.now() }); this.looking = true; }
  }
  drag(id, x, y) {
    const h = this.hands.get(id); if (!h) return;
    if (h.n === 'stick') { const o = h.o, R = 50 * this.k, far = R * 2.1; let dx = x - o[0], dy = y - o[1], L = Math.hypot(dx, dy); if (L > far) { o[0] += dx * (1 - far / L); o[1] += dy * (1 - far / L); dx *= far / L; dy *= far / L; L = far; } const go = L > R * (this.push ? 1.35 : 1.62); if (go !== this.push) { this.push = go; this.held.boost2 = go; if (go) this.hit.boost = true; this.stick.classList.toggle('fast', go); } this.place(o, dx, dy); const f = L < 6 ? 0 : Math.min(1, L / R) ** 0.7; this.x = L ? dx / L * f : 0; this.y = L ? dy / L * f : 0; }
    else if (h.n === 'look' || h.slide) { this.lx += x - h.x; this.ly += y - h.y; h.x = x; h.y = y; }
  }
  // A finger leaves, or is gone without having said so
  lift(id, x, y, real) {
    const h = this.hands.get(id); if (!h) return; this.hands.delete(id);
    if (h.n === 'stick') { this.x = this.y = 0; this.push = false; this.held.boost2 = false; this.stick.classList.remove('on', 'fast'); this.rest(); } else if (h.n === 'look') { this.looking = false; if (real && performance.now() - h.t < 230 && Math.hypot(x - h.at[0], y - h.at[1]) < 12) this.tap = [x, y]; } else if (!this.has(h.n)) { this.held[h.n] = false; this.el[h.n].classList.remove('on'); }
  }
  drop() { this.hands.clear(); this.x = this.y = 0; this.push = this.looking = false; this.held.boost2 = false; this.stick.classList.remove('on', 'fast'); this.rest(); }
  // Sizes follow the shorter side of the page, places follow the corners, so the same fan fits the open screen, the folded one and either way up
  layout() {
    const W = innerWidth, H = innerHeight, cs = getComputedStyle(document.getElementById('safe') || document.body), px = (k) => parseFloat(cs.getPropertyValue(k)) || 0, S = this.safe = { l: px('padding-left'), r: px('padding-right'), t: px('padding-top'), b: px('padding-bottom') }, k = this.k = Math.max(0.66, Math.min(1.1, Math.min(W, H) / 545)) * this.size, m = this.left; const put = (n, x, y, r) => { const e = this.el[n]; e.style.width = e.style.height = `${(r * 2).toFixed(1)}px`; e.style.left = `${((m ? W - x : x) - r).toFixed(1)}px`; e.style.top = `${(y - r).toFixed(1)}px`; (this.at ??= {})[n] = [m ? W - x : x, y, r]; }; const cr = m ? S.l : S.r, cl = m ? S.r : S.l;
    const cx = W - cr - 72 * k, cy = H - S.b - 78 * k; put('punch', cx, cy, 45 * k); for (const n in FAN) { const [ring, a, r] = FAN[n], R = (ring === 1 ? 103 : 185) * k, t = a * Math.PI / 180; put(n, cx + Math.cos(t) * R, cy - Math.sin(t) * R, r * k); }
    const lx = cl + 40 * k; put('up', lx, H - S.b - 282 * k, 28 * k); put('down', lx, H - S.b - 216 * k, 28 * k); const q = 21 * Math.max(0.9, Math.min(1, k)); for (const [n, d] of [['pause', 30], ['map', 80]]) put(n, m ? S.r + d : W - S.r - d, S.t + 32, q); /* always top right, the life bar has the other corner */ this.home = [m ? W - cl - 112 * k : cl + 112 * k, H - S.b - 104 * k]; this.box.style.setProperty('--k', k.toFixed(3)); { const B = document.body, side = W / 2 + 108 > cx - 215 * k; B.classList.toggle('spdside', side); B.classList.toggle('mirror', m); B.style.setProperty('--spdb', `${(S.b + 318 * k).toFixed(0)}px`); } this.rest(); // the speed stands beside the arrows where the fan reaches the middle
  }
  rest() { if (!this.stick.classList.contains('on')) this.place(this.home, 0, 0); }
  place(o, x, y) { this.stick.style.transform = `translate(${o[0]}px,${o[1]}px)`; const L = Math.hypot(x, y), R = 82 * this.k, f = L > R ? R / L : 1; this.nub.style.transform = `translate(${x * f}px,${y * f}px)`; }
  show(v) { if (this.box.hidden === !v) return; this.box.hidden = !v; if (!v) this.clear(); else this.layout(); }
  clear() { this.held = {}; this.hit = {}; this.lx = this.ly = 0; this.tap = null; this.drop(); for (const e of this.box.querySelectorAll('button.on')) e.classList.remove('on'); }
  // What can be done now: some buttons change their word, one only shows when it is ready
  state(s) { for (const k in s) if (this.was?.[k] !== s[k]) { (this.was ??= {})[k] = s[k]; const v = s[k]; if (k === 'over') this.el.over.classList.toggle('ready', !!v); else if (k === 'lock') this.el.lock.classList.toggle('lit', !!v); else if (k === 'tap') this.el.beam.classList.toggle('ready', !!v); else if (k === 'hit') this.el.punch.classList.toggle('ready', !!v); else { const e = this.el[k]; e.lastChild.textContent = v; e.setAttribute('aria-label', v); if (k === 'down') e.classList.toggle('home', v !== 'Down'); } } }
}
