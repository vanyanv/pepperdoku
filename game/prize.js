// After a board, in the wardrobe and in a sheet.
import * as ui from './ui.js';
import { rig } from './alive.js';
import { opening, treats } from './moment.js';
import { $, $$, BOUNCY, SOFT, STAR, box, burst, fx, go, hold, later } from './moves.js';
const { moves } = ui;
/* ---------- after a board ---------- */
let rest = null; // puts a poster that is still arriving at rest: the true time, every treat in its slot
/** Moves a copy of a row of buttons in, while the row itself is in place from the first moment and takes the taps. */
export function rowIn(e, frames, ms, easing, delay, step) {
  if (!e?.childElementCount) return []; const c = e.cloneNode(true), n = e.childElementCount - 1; c.inert = true; c.setAttribute('aria-hidden', 'true'); c.style.pointerEvents = 'none'; e.after(c);
  const hide = go(e, [{ opacity: 0 }, { opacity: 0 }], ms + delay + n * step, 'linear'); hide.onfinish = hide.oncancel = () => c.remove(); return [hide, ...[...c.children].map((b, i) => go(b, frames, ms, easing, delay + i * step))];
}
/** Everything that moves on this poster, standing at its first frame. off() puts it at rest. */
function ready(s) {
  s.classList.remove('slam', 'rest'); const cat = s.querySelector('.cat'), f = s.querySelector('.fit'), bar = s.querySelector('.earn,.treats'), paw = $$('.seven .on svg', s).at(-1), T = Math.max(paw ? 1000 : 720, 640 + $$('.extras>*', s).length * 60), all = [], undo = [];
  const move = (e, frames, ms, easing, at) => { if (e) all.push(hold(e, T, [{ ...frames[0], at, easing }, { ...frames[1], at: at + ms }])); }, up = [{ translate: '0 110%' }, { translate: '0 0' }];
  /** A copy of a row of buttons moves in, while the row itself is in place from the first moment and takes the taps. */
  const row = (e, frames, ms, easing, at, step) => { if (!e?.childElementCount) return; const c = e.cloneNode(true); c.inert = true; c.setAttribute('aria-hidden', 'true'); c.style.pointerEvents = 'none'; e.after(c); e.style.opacity = 0; undo.push(() => { c.remove(); e.style.opacity = ''; }); [...c.children].forEach((b, i) => move(b, frames, ms, easing, at + i * step)); };
  if (cat) all.push(hold(cat, T, [{ translate: '0 75%', scale: '.86 1.22', at: 60, easing: 'cubic-bezier(.2,.8,.4,1)' }, { translate: '0 -7%', scale: '.95 1.07', at: 175, easing: 'ease-in-out' }, { translate: '0 1%', scale: '1.05 .94', at: 300, easing: 'ease-in-out' }, { translate: '0 0', scale: '1 1', at: 620 }]));
  if (f) all.push(hold(f, T, [{ translate: '0 -120%', scale: '.9 1.3', at: 40, easing: BOUNCY }, { translate: '0 0', scale: '1 1', at: 560 }]));
  move(s.querySelector('.slab b'), up, 360, SOFT, 110); move(bar, [{ translate: '0 200%' }, { translate: '0 0' }], 380, SOFT, 150); move(paw, [{ scale: '0', rotate: '-40deg' }, { scale: '1', rotate: '0deg' }], 420, BOUNCY, 430); // today's nap is stamped into its place
  row(s.querySelector('.extras'), [{ translate: '-110% 0' }, { translate: '0 0' }], 420, SOFT, 220, 60);
  return { all, T, off() { undo.splice(0).forEach(f => f()); all.forEach(a => a.cancel()); } };
}
/** The poster is there: it arrives, all at once and by itself, until everything rests or somebody taps. */
export function ended(s) {
  if (opening() === s || !moves.on) return; rest?.(); const b = box(s), m = box(s.querySelector('.cat') || s.querySelector('.poster')), fish = treats(s, { x: m.cx - b.x, y: m.cy - b.y }, 460), o = ready(s), /* it asks where things lie before anything is moved */ two = fish.list.map(([e, f]) => hold(e, fish.end + 40, f));
  /** The end, whatever brings it: time, a tap, a key, another screen, a turned phone, or the game going to the background. */
  const done = () => { if (rest !== done) return; rest = null; clearTimeout(end); s.removeEventListener('pointerdown', done); s.removeEventListener('click', done, true); removeEventListener('resize', done); document.removeEventListener('visibilitychange', done); two.forEach(a => a.cancel()); later(fish.off, 260); o.off(); s.classList.add('rest'); if (ui.cur === s) { const pep = s.querySelector('.pep'); if (pep) rig.mount(pep); } }, end = later(done, Math.max(o.T, fish.end) + 500);
  rest = done; s.addEventListener('pointerdown', done); s.addEventListener('click', done, true); addEventListener('resize', done); document.addEventListener('visibilitychange', done); [...o.all, ...two].forEach(a => a.play()); (fish.end > o.T ? two : o.all)[0].onfinish = done;
}
/** A new outfit: her plain picture is on in the same frame, with nothing measured or drawn for it. Then she shows it off. Somebody who taps through them fast sees only outfits; the one they stop at gets the rest. */
let dressT = 0, dressAt = -1e4, dressN = 0; export function dress(e) {
  if (!moves.on) return; const my = ++dressN, now = performance.now(), fast = now - dressAt < 750, still = () => my === dressN && moves.on && e.isConnected && ui.cur.contains(e); dressAt = now; clearTimeout(dressT); rig.stop(); fx.clear();
  go(e, [{ scale: '1.1 .84', translate: '0 3%' }, { scale: '.95 1.07', translate: '0 -3%', offset: .35 }, { scale: '1.02 .98', translate: '0 .5%', offset: .7 }, { scale: '1 1', translate: '0 0' }], fast ? 260 : 420, 'ease-out'); go($('#wardrobe .fit'), [{ scale: '1.12 .7' }, { scale: '1' }], 380, BOUNCY);
  const alive = n => { if (!still()) return; if (!('sharp' in e.dataset)) { if (n) dressT = later(() => alive(n - 1), 300); return; } rig.mount(e); rig.flick(.18); rig.squeeze(170); }; dressT = later(() => alive(30), 620); // never from the small picture that is there first
  if (fast) return; // unpacking a picture for the graphics chip takes a slow phone a frame or two: never between two swipes
  ui.after(() => { if (!still()) return; const r = box(e); burst(r.x + r.w * .5, r.y + r.h * .44, { n: 10, d: STAR, colors: ['#fff', '#ffbe14', '#ff8cbe', '#8fc7ff'], size: 19, far: r.w * .4, ms: 560 }); });
}
/** The rows of a sheet catch up with it from further and further below. After 200 ms all of them are where they stay, so none moves away under a finger. */
export function sheet(p) { if (!moves.on) return; if (p.scrollHeight <= p.clientHeight) { p.classList.add('rising'); later(() => p.classList.remove('rising'), 320); } $$('h2,p,.row,.looks button', p).slice(0, 12).forEach((e, i) => go(e, [{ translate: `0 ${50 + i * 12}px` }, { translate: '0 0' }], 300, SOFT)); }
