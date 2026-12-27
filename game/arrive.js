// From screen to screen: how a page arrives, and how home, the board and a card open out of what was tapped.
import { E } from './engine.js';
import * as ui from './ui.js';
import { awake, mine, rig } from './alive.js';
import { sew } from './sewn.js';
import { $, $$, BOUNCY, OUT, SOFT, box, clamp, fx, go, later, rnd } from './moves.js';
const { app, moves } = ui;
/* ---------- from screen to screen ---------- */
let pressed = null; app.addEventListener('click', e => { pressed = e.target.closest('.kard,[data-p],button'); }, true);
/** The next color rises from below; what stands on it is moved by somebody else. */
function rise(b, ms = 200) { const i = document.createElement('div'); i.className = 'inkin'; b.style.background = 'transparent'; b.prepend(i); const a = i.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: ms, easing: OUT }); a.addEventListener('finish', () => { b.style.background = ''; i.remove(); }); a.addEventListener('cancel', () => { b.style.background = ''; i.remove(); }); return a; }
const inView = (l, most = 24) => { const H = innerHeight, o = []; for (const e of l) { const r = e.getBoundingClientRect(); if (r.bottom > 0 && r.top < H) o.push([e, r]); if (o.length >= most || r.top > H * 1.2) break; } return o; };
/** What is on a new page comes one after the other, the last piece within a third of a second. Taps work the whole time. */
function parts(b) {
  if (!moves.on || ui.cur !== b) return; const word = b.querySelector('.in .fit'), her = b.querySelector('.in .pep,.in .who,.in .cat,.in .poster>img'), id = b.id, top = 60;
  if (id === 'play' || id === 'end' || id === 'open' || id === 'haul') return;
  if (word && !$('#packs .ghost')) go(word, [{ translate: '0 -60%', scale: '1.05 .6' }, { translate: '0 0', scale: '1 1' }], 420, BOUNCY, top);
  if (her && id !== 'one' && id !== 'packs') go(her, [{ translate: '0 34%', scale: '.94 1.1' }, { translate: '0 0', scale: '1 1' }], 460, BOUNCY, top + 20);
  const t = b.querySelector(':scope>.slab b'), acts = $$(':scope>.acts button', b); if (t) go(t, [{ translate: '0 110%' }, { translate: '0 0' }], 340, SOFT, 70); acts.forEach((e, i) => go(e, [{ translate: '0 110%' }, { translate: '0 0' }], 320, SOFT, 90 + i * 35));
  if (id === 'packs') { inView($$('.pick>[data-p] .art img', b)).forEach(([e], i) => go(e, [{ translate: '0 105%', rotate: '14deg' }, { translate: '0 0', rotate: '0deg' }], 480, BOUNCY, 70 + i * 34)); return; }
  if (id === 'month') { const c = $$('.cal>button', b), n = c.findIndex(e => e.classList.contains('t')); c.forEach((e, i) => { const d = Math.hypot((i - n) % 7, (i - n) / 7 | 0); go(e.classList.contains('t') ? e : e.firstElementChild || e, [{ scale: '.2' }, { scale: '1' }], 320, BOUNCY, 60 + d * 22); }); return; }
  if (id === 'levels') { const c = b.querySelector('.cur'), r = c?.getBoundingClientRect(); inView($$('.nums button', b), 80).forEach(([e, q]) => { if (e !== c) go(e.querySelector('span') || e, [{ scale: '.1' }, { scale: '1' }], 300, BOUNCY, 50 + (r ? Math.hypot(q.left - r.left, q.top - r.top) * .28 : 0)); }); if (c) { go(c.querySelector('img'), [{ translate: '0 80%' }, { translate: '0 0' }], 520, BOUNCY, 260); go(c.querySelector('span'), [{ scale: '2' }, { scale: '1' }], 380, BOUNCY, 200); } return; }
  if (id === 'album') { inView(inView($$('.batch', b), 4).flatMap(([e]) => [...e.children]), 15).forEach(([e], i) => go(e, [{ translate: `${(1 - i % 3) * 70}% 130%`, rotate: `${rnd(-16, 16)}deg` }, { translate: '0 0', rotate: '0deg' }], 460, SOFT, 50 + i * 24)); return; }
  if (id === 'wardrobe') { $$('.rail button', b).slice(0, 8).forEach((e, i) => go(e, [{ translate: '0 110%' }, { translate: '0 0' }], 360, BOUNCY, 90 + i * 28)); return; }
  inView($$('.line,.set+*,.wish,.three .kard,.seg button,.ask,.table li,.pics>*,.fine,.cap', b), 16).forEach(([e], i) => go(e, [{ translate: '60% 0' }, { translate: '0 0' }], 380, SOFT, 40 + i * 20));
}
/** From the poster to the board: she stays, everything around her changes. */
function carry(b, a) {
  const from = $('.poster.on .pep'), to = b.querySelector('#watch .pep'), num = $('.poster.on .fit span'), name = $('#name'), an = rise(b, 190); b.classList.add('coming'); later(() => b.classList.remove('coming'), 520);
  if (from && to) { const p = box(from), q = box(to), k = p.w / q.w; rig.mount(to); from.style.visibility = 'hidden'; go(to, [{ transform: `translate(${p.x - q.x}px,${p.y - q.y}px) scale(${k})` }, { transform: 'none' }], 430, SOFT).onfinish = () => { from.style.visibility = ''; }; to.style.transformOrigin = '0 0'; }
  else if (to) { rig.mount(to); go(to, [{ translate: '0 60%' }, { translate: '0 0' }], 420, BOUNCY, 60); }
  if (num) { const p = box(num.parentNode), q = box(name), c = num.parentNode.cloneNode(true); c.className = 'fit flown'; c.style.cssText = `left:${p.x}px;top:${p.y}px;width:${p.w}px;height:${p.h}px;right:auto;bottom:auto`; app.append(c); const k = q.h / p.h; c.animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: .75 }, { transform: `translate(${q.x + 14 - p.x}px,${q.y - p.y}px) scale(${k})`, opacity: 0 }], { duration: 300, easing: OUT }).onfinish = () => c.remove(); go(name, [{ scale: '1.35 .8', opacity: 0 }, { opacity: 0, offset: .3 }, { scale: '1', opacity: 1 }], 420, BOUNCY, 90); name.style.transformOrigin = '0 50%'; }
  go($('#play .bar'), [{ translate: '0 -140%' }, { translate: '0 0' }], 320, SOFT, 40); go($('#play .spot'), [{ translate: '0 105%' }, { translate: '0 0' }], 330, OUT); $$('#mode button').forEach((e, i) => go(e, [{ translate: '0 260%' }, { translate: '0 0' }], 360, SOFT, 60 + i * 34)); go($('#play .under'), [{ translate: '0 120%' }, { translate: '0 0' }], 340, SOFT, 70); go($('#play .talk'), [{ scale: '0' }, { scale: '1' }], 360, BOUNCY, 200);
  sew(140); return an;
}
let lastNum = ''; /** The number on the level poster now, to see later whether it changed. */
export const home = () => { lastNum = $('.p-level .fit span').textContent; };
let tile = null; /** The tapped card leaves its place, turns over once in the air and lies down large: what was tapped is what lands. One that nobody has yet lies face down, and stays so. */
function turn(b, from) {
  const r = box(from), w = from.offsetWidth, h = from.offsetHeight, m = new DOMMatrix(getComputedStyle(from).transform), z = Math.atan2(m.b, m.a) * 57.3; tile = from; pressed = null; go(from, [{ opacity: 0 }, { opacity: 0 }], 240, 'linear');
  queueMicrotask(() => {
    const k = b.querySelector('.deal .kard'); if (!k) return; k.classList.add('came'); const q = box(k), no = k.matches('.no'), at = (x, y, s, t, o, u) => `translate(${x}px,${y}px) rotate(${o}deg) scale(${s},${t}) rotateY(${u}deg)`;
    go(k, [{ transform: at(r.cx - q.cx, r.cy - q.cy, w / k.offsetWidth, h / k.offsetHeight, z, no ? 0 : -360) }, { transform: at(0, 0, 1, 1, 0, 0) }], 520, SOFT); if (no) return;
    const e = document.createElement('i'), half = (v, o) => [{ opacity: v }, { opacity: v, offset: .25 }, { opacity: o, offset: .25 }, { opacity: o, offset: .75 }, { opacity: v, offset: .75 }, { opacity: v }]; e.className = 'over'; const back = (from.closest('section') || document).querySelector('.turned'); if (back?.naturalWidth) { const c = back.cloneNode(); c.loading = 'eager'; e.append(c); } k.append(e); // the same easing on all three, so the sides change when it stands on edge
    const an = go(e, half(0, 1), 520, SOFT); an.onfinish = an.oncancel = () => e.remove(); go(k.querySelector('.pic'), half(1, 0), 520, SOFT);
  });
  return rise(b, 180);
}
/** Back in the album: the page falls away, everything lies where it was, and the card drops into its place. */
function lay(b, a) {
  a.style.zIndex = 6; b.style.zIndex = 1; const an = a.animate([{ transform: 'none' }, { transform: 'translateY(100%)' }], { duration: 210, easing: 'cubic-bezier(.5,0,.8,.5)', fill: 'forwards' }); an.addEventListener('finish', () => { if (ui.cur !== a) a.style.zIndex = 0; an.cancel(); });
  if (tile?.isConnected && b.contains(tile)) go(tile, [{ scale: '1.22' }, { scale: '1' }], 420, BOUNCY, 60); tile = null; return an;
}
export function enter(b, a, back) {
  fx.clear(); if (b.id === 'open' || b.id === 'haul') { rig.stop(); return b.animate([{ transform: `translateY(${back ? -100 : 100}%)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.3,.7,.1,1)' }); } // an opening moves by itself, and so does what was in it: nothing of ours comes near them
  queueMicrotask(() => { const m = mine(); if (m) rig.mount(m); else rig.stop(); if (!back) parts(b); awake(); });
  if (b.id === 'play' && a.id === 'home') return carry(b, a);
  if (b.id === 'play') { sew(150); go($('#watch .pep'), [{ translate: '0 60%' }, { translate: '0 0' }], 420, BOUNCY, 90); return slide(b, a); }
  if (b.id === 'one') { b.getAnimations().forEach(x => x.cancel()); tile = null; if (pressed?.matches('.kard') && pressed.isConnected && pressed.offsetWidth) return turn(b, pressed); }
  if (b.id === 'album' && a.id === 'one' && back) return lay(b, a);
  if (b.id === 'home') { // the page falls away, and home comes a step closer
    const n = $('.p-level .fit span'), was = lastNum; a.style.zIndex = 6; b.style.zIndex = 1; const an = a.animate([{ transform: 'none' }, { transform: 'translateY(100%)' }], { duration: 210, easing: 'cubic-bezier(.5,0,.8,.5)', fill: 'forwards' }); an.addEventListener('finish', () => { later(() => { an.cancel(); a.style.zIndex = 1; }, 60); }); go($('#pager'), [{ scale: '.93' }, { scale: '1' }], 360, SOFT);
    if (was && n.textContent !== was && $('.p-level.on')) { const f = n.parentNode, c = f.cloneNode(true); c.firstElementChild.textContent = was; f.after(c); go(c, [{ transform: 'none' }, { transform: 'translateY(-22%) rotate(-3deg)', offset: .25 }, { transform: 'translateY(170%) rotate(16deg)' }], 560, 'cubic-bezier(.4,0,.8,.6)', 260, { fill: 'both' }).onfinish = () => c.remove(); go(f, [{ translate: '0 -140%', scale: '.9 1.2' }, { translate: '0 0', scale: '1 1' }], 620, BOUNCY, 480); later(() => { rig.flick(.2); rig.squeeze(260); }, 640); }
    lastNum = n.textContent; return an;
  }
  return slide(b, a);
}
const slide = (b, a) => { go(a, [{ transform: 'none' }, { transform: 'translateY(-16%) scale(.95)' }], 240, OUT, 0, { fill: 'none' }); return b.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' }); };

/** The picture on a tab does what it stands for. */
const ACT = [e => go(e, [{ scale: '.5' }, { scale: '1' }], 420, BOUNCY), e => go(e, [{ translate: '0 -9px' }, { translate: '0 0' }], 460, BOUNCY), e => go(e, [{ rotate: '0deg' }, { rotate: '-22deg' }, { rotate: '18deg' }, { rotate: '-10deg' }, { rotate: '0deg' }], 420, 'ease-in-out'), e => go(e, [{ rotate: '-38deg' }, { rotate: '0deg' }], 520, BOUNCY), e => go(e, [{ scale: '1.45 .7' }, { scale: '.7 1.3' }, { scale: '1.15 .9' }, { scale: '1' }], 420, 'ease-in-out'), e => go(e, [{ translate: '0 8px', scale: '1.2 .7' }, { translate: '0 -5px', scale: '.9 1.15' }, { translate: '0 0', scale: '1' }], 420, 'ease-out')];
let tabAt = 0; new MutationObserver(() => { const l = $$('#index button'), i = l.findIndex(b => b.getAttribute('aria-current') === 'page'); if (i < 0 || i === tabAt) return; tabAt = i; if (!moves.on) return; ACT[i](l[i].querySelector('svg')); if (ui.cur.id === 'home') { rig.stop(); rig.mount(mine()); } }).observe($('#index'), { subtree: true, attributes: true, attributeFilter: ['aria-current'] });

// Browsers without scroll-driven animations get the same depth from a scroll listener.
if (!CSS.supports('animation-timeline', 'view()')) { const p = $('#pager'); let due = 0; p.addEventListener('scroll', () => { due ||= requestAnimationFrame(() => { due = 0; if (!moves.on) return; const w = p.clientWidth; $$('.poster', p).forEach((e, i) => { const k = clamp(i - p.scrollLeft / w, -1, 1); e.querySelector('.fit').style.translate = `${k * 46}% 0`; const c = e.querySelector('.pep,.cat'); if (c) c.style.translate = `${k * -9}% 0`; }); }); }, { passive: true }); }
