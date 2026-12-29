// After a board, in the wardrobe and in a sheet.
import * as ui from './ui.js';
import { rig } from './alive.js';
import { flourish } from './feel.js';
import { $, $$, BOUNCY, SOFT, STAR, box, burst, fx, go, hold, later, mix, rnd } from './moves.js';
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
/** Digits that roll up to where they belong: every one that changes becomes a strip, and the number itself is only seen again when they stand. What is written in it, and how it was fitted, stays as it is. */
function reels(sp, text) {
  const to = text.split(':').reduce((m, v) => m * 60 + +v, 0), was = text.length > 4 ? 60 * 10 ** (text.length - 4) : 0, out = [], b = []; let at = 0; // with as many digits from the start
  for (const [j, c] of [...text].entries()) { const k = text.length - 1 - j; if (c === ':') continue; const unit = [1, 10, 0, 60, 600, 6000][k], base = k === 1 ? 6 : 10, n = Math.min(Math.floor(to / unit) - Math.floor(was / unit), [6, 4, 0, 3, 2, 1][k]); if (!(n > 0)) continue;
    const e = document.createElement('b'), i = document.createElement('i'), v = document.createElement('s'); e.className = 'reel'; v.textContent = c; i.dataset.d = Array.from({ length: n + 1 }, (_, q) => ((+c - n + q) % base + base) % base).join('\n'); e.append(v, i); b.push(document.createTextNode(text.slice(at, j)), e); at = j + 1; out.push([i, n / (n + 1)]); }
  if (out.length) sp.replaceChildren(...b, document.createTextNode(text.slice(at))); return out;
}
/** Everything that moves on this poster, standing at its first frame. off() puts it at rest. */
function ready(s) {
  rest?.(); if (!moves.on) return; s.classList.remove('slam', 'rest'); const cat = s.querySelector('.cat'), f = s.querySelector('.fit'), sp = f?.firstElementChild, text = sp?.textContent || '', bar = s.querySelector('.earn'), slots = $$('.earn u .b', s), paw = $$('.earn .seven .on svg', s).at(-1), runs = /^\d+:\d\d$/.test(text), T = Math.max(runs || paw ? 1000 : 720, 640 + $$('.extras>*', s).length * 60), all = [], undo = [];
  const move = (e, frames, ms, easing, at) => { if (e) all.push(hold(e, T, [{ ...frames[0], at, easing }, { ...frames[1], at: at + ms }])); }, up = [{ translate: '0 110%' }, { translate: '0 0' }];
  /** A copy of a row of buttons moves in, while the row itself is in place from the first moment and takes the taps. */
  const row = (e, frames, ms, easing, at, step) => { if (!e?.childElementCount) return; const c = e.cloneNode(true); c.inert = true; c.setAttribute('aria-hidden', 'true'); c.style.pointerEvents = 'none'; e.after(c); e.style.opacity = 0; undo.push(() => { c.remove(); e.style.opacity = ''; }); [...c.children].forEach((b, i) => move(b, frames, ms, easing, at + i * step)); };
  const strips = runs ? reels(sp, text) : []; if (strips.length) { f.classList.add('runs'); undo.push(() => { sp.textContent = text; f.classList.remove('runs'); }); }
  if (slots.length) { bar.classList.add('due'); }
  if (cat) all.push(hold(cat, T, [{ translate: '0 75%', scale: '.86 1.22', at: 60, easing: 'cubic-bezier(.2,.8,.4,1)' }, { translate: '0 -7%', scale: '.95 1.07', at: 175, easing: 'ease-in-out' }, { translate: '0 1%', scale: '1.05 .94', at: 300, easing: 'ease-in-out' }, { translate: '0 0', scale: '1 1', at: 620 }]));
  if (f) all.push(hold(f, T, [{ translate: '0 -120%', scale: '.9 1.3', at: 40, easing: BOUNCY }, { translate: '0 0', scale: '1 1', at: 560 }, ...strips.length ? [{ translate: '0 0', scale: '1 1', at: 640 }, { translate: '0 0', scale: '1.09 .93', at: 656, easing: BOUNCY }, { translate: '0 0', scale: '1 1', at: 980 }] : []]));
  for (const [e, y] of strips) move(e, [{ transform: 'none' }, { transform: `translateY(${-y * 100}%)` }], 480, 'cubic-bezier(.2,.6,.3,1)', 160);
  move(s.querySelector('.slab b'), up, 360, SOFT, 110); move(bar, [{ translate: '0 200%' }, { translate: '0 0' }], 380, SOFT, 150); move(paw, [{ scale: '0', rotate: '-40deg' }, { scale: '1', rotate: '0deg' }], 420, BOUNCY, 430); // today's nap is stamped into its place
  row(s.querySelector(':scope>.acts'), up, 360, BOUNCY, 160, 45); row(s.querySelector('.extras'), [{ translate: '-110% 0' }, { translate: '0 0' }], 420, SOFT, 220, 60);
  return { all, T, bar, slots, off() { undo.splice(0).forEach(f => f()); all.forEach(a => a.cancel()); } };
}
/** The treats fly into their slots, once the poster stands: by then where they go costs nothing to ask. Every path is known from the start, so they too go off all at once. */
const treats = (s, { bar, slots }) => {
  const gap = Math.min(110, 700 / slots.length), wait = 70, T = wait + (slots.length - 1) * gap + 860, all = [], o = place(s.querySelector('.poster'), s), y0 = o.cy - s.clientHeight * .04, ends = slots.map(e => place(e, s)), box = document.createElement('div'), more = [box]; box.className = 'fishes'; box.inert = true;
  slots.forEach((e, n) => {
    const g = document.createElement('b'), k = document.createElement('em'), i = document.createElement('i'); e.append(g, k); box.append(i); more.push(g, k);
    const at = wait + n * gap, land = at + 430, q = ends[n], bend = rnd(-120, 120), way = k => { const m = k * k * (3 - 2 * k), x = mix(mix(o.cx, o.cx + bend, m), mix(o.cx + bend, q.cx, m), m), y = mix(mix(y0, y0 - 190, m), mix(y0 - 190, q.cy, m), m); return `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${(Math.sin(k * 9) * .5).toFixed(2)}rad) scale(${mix(2.6, 1, m).toFixed(3)})`; };
    all.push(hold(i, T, [{ transform: way(0), opacity: 0, at: at - 1 }, ...[0, .12, .25, .38, .5, .62, .75, .88, 1].map(k => ({ transform: way(k), opacity: 1, at: at + k * 430 })), { transform: way(1), opacity: 0, at: land + 1 }]),
      hold(g, T, [{ transform: 'scale(1.7,1.9)', opacity: 0, at: land - 1 }, { transform: 'scale(1.7,1.9)', opacity: 1, at: land, easing: BOUNCY }, { transform: 'none', opacity: 1, at: land + 360 }]),
      hold(k, T, [{ transform: 'scale(.2)', opacity: 0, at: land - 1 }, { transform: 'scale(.2)', opacity: 1, at: land, easing: 'cubic-bezier(.2,.8,.4,1)' }, { transform: 'scale(1) rotate(50deg)', opacity: 1, at: land + 190 }, { transform: 'scale(1.05) rotate(70deg)', opacity: 0, at: land + 300 }]));
  });
  const step = Math.min(260, Math.max(40, gap - 6)), l = slots.map((_, i) => wait + i * gap + 430); all.push(hold(bar.querySelector('.fish'), T, l.flatMap((at, i) => [{ scale: '1', at: at - 1 }, { scale: '1.35', at, easing: 'ease-out' }, { scale: '1', at: at + (i < l.length - 1 ? step : 260) - 2 }])));
  if (!bar.querySelector('u i:not(.a,.b)')) all.push(hold(bar.querySelector('small'), T, [{ scale: '1', at: l.at(-1) - 1 }, { scale: '1.3', at: l.at(-1), easing: BOUNCY }, { scale: '1', at: l.at(-1) + 420 }])); // the last one for a pack
  s.append(box); return { all, T, off() { more.forEach(e => e.remove()); all.forEach(a => a.cancel()); } };
};
/** The poster is there: it arrives, all at once and by itself, until everything rests or somebody taps. */
export function ended(s) {
  const o = ready(s); if (!o) return; let two = null, fly = 0;
  /** The end, whatever brings it: time, a tap, a key, another screen, a turned phone, or the game going to the background. */
  const done = () => { if (rest !== done) return; rest = null; clearTimeout(end); clearTimeout(fly); s.removeEventListener('pointerdown', done); s.removeEventListener('click', done, true); removeEventListener('resize', done); document.removeEventListener('visibilitychange', done); two?.off(); o.off(); o.bar?.classList.remove('due'); s.classList.add('rest'); if (ui.cur === s) { const pep = s.querySelector('.pep'); if (pep) rig.mount(pep); } }, end = later(done, Math.max(o.T, o.slots.length ? 2100 : 0) + 500);
  rest = done; s.addEventListener('pointerdown', done); s.addEventListener('click', done, true); addEventListener('resize', done); document.addEventListener('visibilitychange', done); o.all.forEach(a => a.play()); o.all[0].onfinish = o.slots.length ? () => o.off() : done; if (o.slots.length) fly = later(() => { if (ui.cur !== s) return done(); two = treats(s, o); two.all.forEach(a => a.play()); two.all[0].onfinish = done; }, 360);
}
/** A new outfit: her plain picture is on in the same frame, with nothing measured or drawn for it. Then she shows it off. Somebody who taps through them fast sees only outfits; the one they stop at gets the rest. */
let dressT = 0, dressAt = -1e4, dressN = 0; export function dress(e, id) {
  if (!moves.on) return; const my = ++dressN, now = performance.now(), fast = now - dressAt < 750, still = () => my === dressN && moves.on && e.isConnected && ui.cur.contains(e); dressAt = now; clearTimeout(dressT); rig.stop(); fx.clear();
  go(e, [{ scale: '1.1 .84', translate: '0 3%' }, { scale: '.95 1.07', translate: '0 -3%', offset: .35 }, { scale: '1.02 .98', translate: '0 .5%', offset: .7 }, { scale: '1 1', translate: '0 0' }], fast ? 260 : 420, 'ease-out'); go($('#wardrobe .fit'), [{ scale: '1.12 .7' }, { scale: '1' }], 380, BOUNCY);
  const alive = n => { if (!still()) return; if (!('sharp' in e.dataset)) { if (n) dressT = later(() => alive(n - 1), 300); return; } rig.mount(e); rig.flick(.18); rig.squeeze(170); }; dressT = later(() => alive(30), 620); // never from the small picture that is there first
  if (fast) return; // unpacking a picture for the graphics chip takes a slow phone a frame or two: never between two swipes
  ui.after(() => { if (!still()) return; if (id) return flourish(e, id); const r = box(e); burst(r.x + r.w * .5, r.y + r.h * .44, { n: 10, d: STAR, colors: ['#fff', '#ffbe14', '#ff8cbe', '#8fc7ff'], size: 19, far: r.w * .4, ms: 560 }); });
}
/** The rows of a sheet catch up with it from further and further below. After 200 ms all of them are where they stay, so none moves away under a finger. */
export function sheet(p) { if (!moves.on) return; if (p.scrollHeight <= p.clientHeight) { p.classList.add('rising'); later(() => p.classList.remove('rising'), 320); } $$('h2,p,.row,.looks button', p).slice(0, 12).forEach((e, i) => go(e, [{ translate: `0 ${50 + i * 12}px` }, { translate: '0 0' }], 300, SOFT)); }
