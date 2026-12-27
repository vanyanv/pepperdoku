// After a board, in the wardrobe and in a sheet.
import * as ui from './ui.js';
import { rig } from './alive.js';
import { $, $$, BOUNCY, FISH, SOFT, STAR, box, burst, clamp, fx, go, later, mix, rnd } from './moves.js';
const { moves } = ui;
/* ---------- after a board ---------- */
let rest = null; // puts a poster that is still arriving at rest: the true time, every treat in its slot
/** Where the middle of something will be, whatever is still moving. */
const place = (e, s) => { let x = e.offsetWidth / 2, y = e.offsetHeight / 2; for (let p = e; p && p !== s; p = p.offsetParent) { x += p.offsetLeft + (p === e ? 0 : p.clientLeft); y += p.offsetTop + (p === e ? 0 : p.clientTop); } const o = box(s); return { cx: o.x + x, cy: o.y + y }; };
/** Moves a copy of a row of buttons in, while the row itself is in place from the first moment and takes the taps. */
export function rowIn(e, frames, ms, easing, delay, step) {
  if (!e?.childElementCount) return []; const c = e.cloneNode(true), n = e.childElementCount - 1; c.inert = true; c.setAttribute('aria-hidden', 'true'); c.style.pointerEvents = 'none'; e.after(c);
  const hide = go(e, [{ opacity: 0 }, { opacity: 0 }], ms + delay + n * step, 'linear'); hide.onfinish = hide.oncancel = () => c.remove(); return [hide, ...[...c.children].map((b, i) => go(b, frames, ms, easing, delay + i * step))];
}
export function ended(s) {
  rest?.(); if (!moves.on) return; s.classList.remove('slam'); const cat = s.querySelector('.cat'), f = s.querySelector('.fit'), sp = f?.firstElementChild, text = sp?.textContent || '', pep = s.querySelector('.pep'), bar = s.querySelector('.earn'), slots = $$('.earn u .b', s), paw = $$('.earn .seven .on svg', s).at(-1), gap = Math.min(110, 700 / slots.length); if (pep) rig.mount(pep);
  const up = [{ translate: '0 110%' }, { translate: '0 0' }], all = [
    go(cat, [{ translate: '0 75%', scale: '.86 1.22' }, { translate: '0 -7%', scale: '.95 1.07', offset: .42, easing: 'ease-in' }, { translate: '0 1%', scale: '1.05 .94', offset: .66, easing: 'ease-out' }, { translate: '0 0', scale: '1 1' }], 560, 'cubic-bezier(.2,.8,.3,1)', 60),
    go(f, [{ translate: '0 -120%', scale: '.9 1.3' }, { translate: '0 0', scale: '1 1' }], 520, BOUNCY, 40), go(s.querySelector('.slab b'), up, 360, SOFT, 110), go(bar, [{ translate: '0 200%' }, { translate: '0 0' }], 380, SOFT, 150),
    go(paw, [{ scale: '0', rotate: '-40deg' }, { scale: '1', rotate: '0deg' }], 420, BOUNCY, 430), // today's nap is stamped into its place
    ...rowIn(s.querySelector(':scope>.acts'), up, 360, BOUNCY, 160, 45), ...rowIn(s.querySelector('.extras'), [{ translate: '-110% 0' }, { translate: '0 0' }], 420, SOFT, 220, 60)];
  let frame = 0, fly = 0; if (slots.length) bar.classList.add('due');
  /** The end, whatever brings it: time, a tap, a key, another screen, a turned phone, or the game going to the background. */
  const over = early => {
    if (rest !== done) return; rest = null; cancelAnimationFrame(frame); clearTimeout(fly); clearTimeout(end); if (sp && sp.textContent !== text) sp.textContent = text; bar?.classList.remove('due');
    s.removeEventListener('pointerdown', done); s.removeEventListener('click', done, true); removeEventListener('resize', done); document.removeEventListener('visibilitychange', done); if (early) { if (slots.length) fx.clear(); all.forEach(a => a?.finish()); }
  }, done = () => over(true), end = later(() => over(ui.cur !== s), slots.length ? 920 + slots.length * gap : 900);
  rest = done; s.addEventListener('pointerdown', done); s.addEventListener('click', done, true); addEventListener('resize', done); document.addEventListener('visibilitychange', done);
  if (/^\d+:\d\d$/.test(text)) { // the time runs up to what it was, with as many digits from the start. It is written twelve times, not in every frame
    const to = text.split(':').reduce((m, v) => m * 60 + +v, 0), from = text.length > 4 ? 60 * 10 ** (text.length - 4) : 0, t0 = performance.now() + 160; let at = -1;
    (function run() {
      const k = clamp((performance.now() - t0) / 480, 0, 1), step = k * 12 | 0; if (step !== at) { at = step; const v = Math.round(mix(from, to, 1 - (1 - step / 12) ** 2)); sp.textContent = k < 1 ? `${v / 60 | 0}:${String(v % 60).padStart(2, '0')}` : text; }
      if (k < 1) frame = requestAnimationFrame(run); else all.push(go(f, [{ scale: '1.09 .93' }, { scale: '1' }], 340, BOUNCY));
    })();
  }
  if (slots.length) fly = later(() => {
    if (ui.cur !== s) return done(); const p = s.querySelector('.poster'), o = place(p, s), x0 = o.cx, y0 = o.cy - p.offsetHeight * .04, full = !bar.querySelector('u i:not(.a,.b)');
    slots.map(e => place(e, s)).forEach((q, i) => { const e = slots[i], bend = rnd(-120, 120); fx.add(430, (g, k) => { const o = k * k * (3 - 2 * k), x = mix(mix(x0, x0 + bend, o), mix(x0 + bend, q.cx, o), o), y = mix(mix(y0, y0 - 190, o), mix(y0 - 190, q.cy, o), o), z = mix(2.6, 1, o); g.translate(x, y); g.rotate(Math.sin(k * 9) * .5); g.scale(z, z); g.translate(-15, -11); g.fillStyle = '#ffbe14'; g.strokeStyle = '#0f0d0e'; g.lineWidth = 2.5; g.fill(FISH); g.stroke(FISH); g.fillStyle = '#0f0d0e'; g.fillRect(8, 8, 4, 4); }, i * gap, () => {
      e.classList.add('got'); go(e, [{ scale: '1.7 1.9' }, { scale: '1' }], 360, BOUNCY); go(bar.querySelector('.fish'), [{ scale: '1.35' }, { scale: '1' }], 260, BOUNCY); burst(q.cx, q.cy, { n: 5, far: 26, size: 6, colors: ['#ffbe14', '#fff'], ms: 300 }); if (full && i === slots.length - 1) go(bar.querySelector('small'), [{ scale: '1.3' }, { scale: '1' }], 420, BOUNCY); // the last one for a pack
    }); });
  }, 430);
}
/** A new outfit: her plain picture is on in the same frame, with nothing measured or drawn for it. Then she shows it off. Somebody who taps through them fast sees only outfits; the one they stop at gets the rest. */
let dressT = 0, dressAt = -1e4, dressN = 0; export function dress(e) {
  if (!moves.on) return; const my = ++dressN, now = performance.now(), fast = now - dressAt < 750, still = () => my === dressN && moves.on && e.isConnected && ui.cur.contains(e); dressAt = now; clearTimeout(dressT); rig.stop(); fx.clear();
  go(e, [{ scale: '1.1 .84', translate: '0 3%' }, { scale: '.95 1.07', translate: '0 -3%', offset: .35 }, { scale: '1.02 .98', translate: '0 .5%', offset: .7 }, { scale: '1 1', translate: '0 0' }], fast ? 260 : 420, 'ease-out'); go($('#wardrobe .fit'), [{ scale: '1.12 .7' }, { scale: '1' }], 380, BOUNCY);
  const alive = n => { if (!still()) return; if (!('sharp' in e.dataset)) { if (n) dressT = later(() => alive(n - 1), 300); return; } rig.mount(e); rig.flick(.18); rig.squeeze(170); }; dressT = later(() => alive(30), 620); // never from the small picture that is there first
  if (fast) return; // unpacking a picture for the graphics chip takes a slow phone a frame or two: never between two swipes
  ui.after(() => { if (!still()) return; const r = box(e); burst(r.x + r.w * .5, r.y + r.h * .44, { n: 10, shape: STAR, colors: ['#fff', '#ffbe14', '#ff8cbe', '#8fc7ff'], size: 19, far: r.w * .4, ms: 560 }); });
}
/** The rows of a sheet catch up with it from further and further below. After 200 ms all of them are where they stay, so none moves away under a finger. */
export function sheet(p) { if (!moves.on) return; if (p.scrollHeight <= p.clientHeight) { p.classList.add('rising'); later(() => p.classList.remove('rising'), 320); } $$('h2,p,.row,.looks button', p).slice(0, 12).forEach((e, i) => go(e, [{ translate: `0 ${50 + i * 12}px` }, { translate: '0 0' }], 300, SOFT)); }
