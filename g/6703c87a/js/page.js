// How much of the glass the game draws on. Whoever needs the size of the page asks here and not the window, because on the iPhone Duo the two differ.
//
// Along one side of the Duo iOS keeps a column of 84 points for the clock. In Safari a page never meets it on the big display. An app on the Home Screen does: its window ends
// where the column begins (867 of 951 points), and the rest of the glass shows a plain colour. A page that was laid out as usual first, and then asks for the whole width
// in numbers, is drawn under the clock as well. The window goes on naming the smaller size, and for a finger on the column iOS finds no element and gives it to the
// document itself (thumbs.js takes it from there). Found and measured by others:
// https://github.com/get-bb/bb/issues/8903 https://github.com/dexedrne/iphone-duo-pwa-fix https://github.com/coder/xum/pull/7976
const COLUMN = 84, SIZES = [[951, 669, 120], [678, 466, 466], [466, 678, 172]]; // the displays, held so that they have the column: width, height, how far down the clock and the camera reach in it (folded and lying, the camera can be in the lower corner as well)
const root = document.documentElement, meta = document.querySelector('meta[name="viewport"]'), usual = meta?.content || '', KEY = 'tenrai.side', wait = (ms) => new Promise((r) => setTimeout(r, ms));
const is = (m) => matchMedia(`(display-mode: ${m})`).matches, duo = /iPhone/.test(navigator.userAgent) && ['466,678', '669,951'].includes([screen.width, screen.height].sort((a, b) => a - b).join());
export const framed = (() => { try { return window.top !== window; } catch { return true; } })(), app = () => !framed && (navigator.standalone === true || is('standalone') || is('fullscreen'));
export const page = {
  duo, app: duo && !!meta && app(), wide: null /* what was asked for in numbers: width, height, how far down the clock reaches */, under: '' /* l or r: on that side the picture runs under the clock */, top: 0, mid: 0 /* folded, what stands in the middle at the top moves over by this much, away from the camera */, lost: false /* a strip has to stay empty */,
  get w() { return this.wide ? this.wide[0] : innerWidth; }, get h() { return this.wide ? this.wide[1] : innerHeight; },
  start(o, busy) { on = o; edges(); if (!duo) return; tell(true); addEventListener('resize', (e) => { if (e.isTrusted) tell(true); }, true); if (this.app) watch(busy); },
  use(o) { if (o === on) return; on = o; if (this.app) fill(0); },
};
let on = true, turn = 0, at = false, seen = '', odd = 0, runs = [], probe = null;
const angle = () => screen.orientation?.angle ?? window.orientation ?? 0, sign = () => [innerWidth, innerHeight, screen.width, angle()].join(), typing = () => { const e = document.activeElement; return !!e && /INPUT|TEXTAREA|SELECT/.test(e.tagName) && e.type !== 'range'; };
const sides = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
function inset() { if (!probe) { probe = document.createElement('div'); probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:0 env(safe-area-inset-right,0px) 0 env(safe-area-inset-left,0px)'; document.body.append(probe); } const s = getComputedStyle(probe); return { l: parseFloat(s.paddingLeft) || 0, r: parseFloat(s.paddingRight) || 0 }; }
// A turned phone names its new size first and at times its new edges (safe-area-inset) a moment later, and no event tells of those. Two boxes as large as the edges do
function edges() {
  const box = [['l', 't'], ['r', 'b']].map(([w, h]) => { const e = document.createElement('i'); e.style.cssText = `position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;width:var(--${w});height:var(--${h})`; document.body.append(e); return e; }), now = () => box.map((e) => e.offsetWidth + ',' + e.offsetHeight).join(); let was = now(); addEventListener('resize', () => { was = now(); });
  const see = new ResizeObserver(() => { if (now() === was) return; if (duo) tell(true); dispatchEvent(new Event('resize')); }); for (const e of box) see.observe(e);
}
// The rest of the game hears of it the way it hears of a turned phone. --l and --r keep menus and the upper corners clear of the column; the thumbs use it (page.under)
function tell(quiet) {
  const i = inset(), put = { l: '', r: '' }, full = [466, 678, 951].find((w) => w >= innerWidth - 2) || 0; let under = page.wide ? 'r' : '';
  if (page.wide) put.r = COLUMN + 'px'; else for (const k in put) if (i[k] > 80) { if (framed && innerWidth <= full - i[k] + 2) put[k] = '0px'; /* a frame that ends before the column hears of it all the same */ else under = k; }
  page.under = under; page.top = page.wide ? page.wide[2] : under ? (innerWidth > 900 ? 120 : innerWidth > innerHeight ? 466 : 172) : 0; page.mid = under && page.w < 700 ? (under === 'l' ? COLUMN : -COLUMN) / 2 : 0; for (const k in put) root.style.setProperty('--' + k, put[k]);
  root.classList.toggle('wide', !!page.wide); root.classList.toggle('corner', !!page.mid); root.style.setProperty('--pw', page.w + 'px'); root.style.setProperty('--ph', page.h + 'px'); if (!quiet) dispatchEvent(new Event('resize'));
}
// Back to the page that iOS gives, until it stands still, and from there to the whole width. Letting go of viewport-fit in between makes iOS look at the edges anew
async function fill(ms) {
  const me = ++turn, gone = () => me !== turn; at = true; page.wide = null; page.lost = false; if (meta.content !== usual) meta.content = usual; tell(); await wait(ms); for (let a = ''; a !== sign();) { if (gone()) return; a = sign(); await wait(90); } if (gone()) return;
  const i = inset(), w = root.clientWidth, h = root.clientHeight, s = on && i.l < 80 && i.r < 80 && SIZES.find((q) => h <= q[1] + 1 && h > q[1] - 130 && Math.min(Math.abs(w + COLUMN - q[0]), Math.abs(w - q[0])) < 2);
  if (s && sides()[angle()] === 'l') page.lost = true; /* the page starts beside the column, so there is no way under it on the left */
  else if (s) { meta.content = 'width=device-width,initial-scale=1'; await wait(250); if (gone()) return; meta.content = `width=${s[0]},height=${h},initial-scale=1,minimum-scale=1,maximum-scale=1,viewport-fit=cover`; await wait(70); if (gone()) return; if (Math.abs(root.clientWidth - s[0]) < 3) page.wide = [s[0], h, s[2]]; else meta.content = usual; }
  at = false; seen = sign(); tell();
}
function again(ms) { const t = performance.now(); runs = runs.filter((q) => t - q < 15000); if (runs.length > 5) { seen = sign(); return; } /* iOS keeps changing its mind: leave it as it is */ runs.push(t); fill(ms); }
function watch(busy) {
  fill(550).then(() => wait(1300)).then(() => { if (page.wide && !at && !busy()) fill(0); }); // right after a start iOS sometimes draws the empty strip over the page all the same. Asking once more helps
  document.addEventListener('visibilitychange', () => { if (!document.hidden) again(600); }); addEventListener('pageshow', (e) => { if (e.persisted) again(600); }); addEventListener('orientationchange', () => again(500));
  setInterval(() => { if (document.hidden || at || typing() || sign() === seen) { odd = 0; return; } if (++odd > 1) { odd = 0; again(400); } }, 300); // folding ends without any event
  // The page is wider than its window now, so it could be pushed sideways
  for (const t of [window, window.visualViewport]) t?.addEventListener('scroll', () => { if (page.wide && !typing() && (scrollX || scrollY)) scrollTo(0, 0); }, { passive: true });
  // On which side the column is, iOS does not say. A finger does: it knows its place on the glass and its place on the page
  addEventListener('touchstart', (e) => { if (at || scrollX || (!page.wide && !page.lost)) return; const t = e.changedTouches[0], left = Math.abs(t.screenX - t.clientX - COLUMN) < 6; if (left !== !!page.wide) return; const k = sides(); if (left) k[angle()] = 'l'; else delete k[angle()]; try { localStorage.setItem(KEY, JSON.stringify(k)); } catch {} if (left || !sides()[angle()]) fill(0); }, { capture: true, passive: true });
}
