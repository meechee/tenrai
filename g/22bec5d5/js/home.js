// The game as an app on a phone's Home Screen, and taking what you did along to another phone, computer or address
const IPHONE = /iPhone/.test(navigator.userAgent), is = (m) => matchMedia(`(display-mode: ${m})`).matches, KEPT = ['tenrai.1', 'tenrai.build'], SIGN = 'TENRAI-';
const framed = () => { try { return window.top !== window; } catch { return true; } }, app = () => navigator.standalone === true || is('standalone') || is('fullscreen');
// An app that iOS 27 starts while the phone lies on its side lacks the strip that the clock takes when it is upright.
// Turning it upright and back once gives the strip back: https://bugs.webkit.org/show_bug.cgi?id=336512
const short = () => innerWidth > innerHeight && Math.min(screen.width, screen.height) - innerHeight >= 40;
const advice = () => !IPHONE || framed() ? '' : app() ? short() ? 'Turn the phone upright and back once, then the game fills the whole screen' : '' : 'Whole screen: Share, then Add to Home Screen';

// Everything this device remembers, as one line of text
const flow = async (bytes, s) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(s)).arrayBuffer());
export async function code() { const d = {}; for (const k of KEPT) { const v = localStorage.getItem(k); if (v) d[k] = JSON.parse(v); } const a = await flow(JSON.stringify(d), new CompressionStream('deflate-raw')); let t = ''; for (let i = 0; i < a.length; i += 8192) t += String.fromCharCode(...a.subarray(i, i + 8192)); return SIGN + btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
// null when it is not such a line, or a part of it is missing
export async function read(t) { t = t.replace(/\s+/g, ''); if (!t.startsWith(SIGN)) return null; try { const b = atob(t.slice(SIGN.length).replace(/-/g, '+').replace(/_/g, '/')), d = JSON.parse(new TextDecoder().decode(await flow(Uint8Array.from(b, (c) => c.charCodeAt(0)), new DecompressionStream('deflate-raw')))); return d && typeof d[KEPT[0]] === 'object' ? d : null; } catch { return null; } }

export function install(g) {
  const e = document.createElement('p'), look = () => { const t = advice(), s = g.ui.el.querySelector('.scr:is(.title, .side)'); if (!t || !s) { e.remove(); return; } e.textContent = t; if (e.parentNode !== s) s.querySelector('.logo, h2').after(e); }; e.className = 'whole'; for (const k of ['title', 'pause']) { const f = g.ui[k]; g.ui[k] = function (...a) { f.apply(this, a); look(); }; } for (const k of ['resize', 'pageshow']) addEventListener(k, look); document.addEventListener('visibilitychange', () => setTimeout(look, 400));
  g.ui.carry = async (back) => {
    g.persist(); g.build?.keep?.(); let mine = ''; try { mine = await code(); } catch {} let sure = null;
    g.ui.sheet('Move your save', `<p>Copy this code, open Tenrai where you want to go on, and paste it there on this same page.</p><div class="code"><input type="text" readonly value="${mine}" aria-label="Your code"><button class="b main" data-a="copy" data-first ${mine ? '' : 'disabled'}>Copy the code</button></div><p class="sub">Bring one here</p><div class="code"><input type="text" placeholder="Paste a code" aria-label="A code from elsewhere" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="b" data-a="use">Use this code</button></div><p class="used">It replaces what is saved on this device: story, heroes, settings and what you built</p>`, async (a, v, b) => {
      const [own, other] = g.ui.el.querySelectorAll('.code input'); if (a === 'copy') { let ok = false; try { await navigator.clipboard.writeText(mine); ok = true; } catch { own.focus(); own.select(); own.setSelectionRange(0, mine.length); try { ok = document.execCommand('copy'); } catch {} } b.textContent = ok ? 'Copied' : 'Press long on the code to copy it'; }
      if (a === 'use') { const d = await read(other.value); if (!d) { b.textContent = other.value.trim() ? 'Part of that code is missing' : 'Paste a code first'; sure = null; return; } if (sure !== other.value) { sure = other.value; b.textContent = 'Sure? Replace the save here'; return; } g.persist = () => {}; if (g.build?.keep) g.build.keep = () => true; try { for (const k of KEPT) if (d[k]) localStorage.setItem(k, JSON.stringify(d[k])); location.reload(); } catch { b.textContent = 'This browser does not keep saves'; } }
    }, back);
  };
}
