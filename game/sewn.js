// The board: the quilt comes together, a cross is stitched in, Pepper lands, a slip hurts, and a win runs through all of them.
import { E } from './engine.js';
import * as ui from './ui.js';
import { rig } from './alive.js';
import { $, $$, BOUNCY, HEART, SOFT, box, burst, fx, go, later, mix, rnd } from './moves.js';
const { app, moves } = ui;
/* ---------- the board ---------- */
let sewing = null, spot = null; // spot: where the board is, read once a board and never in the middle of a move
/** The patches as things of their own: exactly what #art and #lines show, without the prints. Read from the drawing, so every board style has its own. */
function pieces(n) {
  const [thin, over] = $$('#lines>path'), fills = $$('#art>path').slice(0, n), own = new Int8Array(n * n), N = n * 40, soft = !over.getAttribute('stroke'), num = (e, a) => +e.getAttribute(a);
  const L = fills.map((p, k) => { const d = p.getAttribute('d'); let x = 0, y = 0, s = 0; for (const [, a, b, w] of d.matchAll(/M(\d+) (\d+)h(\d+)/g)) { x += (+a + w / 2) * w; y += (+b + 20) * w; s += +w; for (let i = 0; i < w / 40; i++) own[b / 40 * n + a / 40 + i] = k; } x /= s; y /= s;
    return { all: new Path2D(d), fill: p.getAttribute('fill'), cloth: soft ? '' : d, in: '', out: '', x, y, at: Math.hypot(x - N / 2, y - N) / N, r: (k % 2 ? 1 : -1) * rnd(.2, .5) }; });
  for (let i = 0; i < n * n; i++) { const q = L[own[i]], x = i % n, y = i / n | 0, X = x * 40, Y = y * 40, same = (dx, dy) => x + dx >= 0 && y + dy >= 0 && x + dx < n && y + dy < n && own[i + dx + dy * n] === own[i];
    if (same(1, 0)) q.in += `M${X + 40} ${Y}v40`; else q.out += `M${X + 40} ${Y}v40`; if (same(0, 1)) q.in += `M${X} ${Y + 40}h40`; else q.out += `M${X} ${Y + 40}h40`; if (!same(-1, 0)) q.out += `M${X} ${Y}v40`; if (!same(0, -1)) q.out += `M${X} ${Y}h40`; }
  if (soft) { const g = document.createElement('canvas').getContext('2d'); for (const d of over.getAttribute('d').split('z').slice(1)) { const m = /M([\d.]+) ([\d.]+)/.exec(d); if (m) { const q = L.find(q => g.isPointInPath(q.all, +m[1], +m[2])); if (q) q.cloth += d + 'z'; } } } // a sewn patch: its own round outline, which starts just inside it
  for (const q of L) for (const k of ['cloth', 'in', 'out']) q[k] = new Path2D(q[k]);
  return { L, N, thin: [thin.getAttribute('stroke'), num(thin, 'stroke-opacity'), num(thin, 'stroke-width')], thick: soft ? null : [over.getAttribute('stroke'), num(over, 'stroke-width')] };
}
/** The quilt is sewn together: every patch drops into place, under the marks that are already there. A finger on the board ends it at once.
    quick: between two boards of a rush, where it is done as soon as the wipe is gone. */
export function sew(wait = 0, quick) {
  sewing?.(0); if (!moves.on || !E.G) return; spot = null; const board = $('#board'), n = E.G.n, W = board.clientWidth, d = Math.min(2, devicePixelRatio || 1, 1400 / W), c = document.createElement('canvas'), g = c.getContext('2d'), { L, N, thin, thick } = pieces(n); c.className = 'sew'; c.width = c.height = Math.round(W * d); $('#art').after(c);
  const ground = getComputedStyle(board).backgroundColor, t0 = performance.now() + wait, over = quick ? 80 : 120, ms = quick ? 170 : 260, s = c.width / N, lines = $('#lines').animate([{ opacity: 0 }, { opacity: 0 }], { duration: 3000 }); let raf = 0; // the pieces bring their own lines
  const done = sewing = (fade = 160) => { sewing = null; cancelAnimationFrame(raf); lines.cancel(); if (!fade) return c.remove(); c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: fade, fill: 'forwards' }); later(() => c.remove(), fade + 20); };
  const sp = k => k <= 0 ? 0 : k >= 1 ? 1 : 1 - Math.exp(-6.2 * k) * Math.cos(9.5 * k);
  (function draw(now = performance.now()) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = ground; g.fillRect(0, 0, c.width, c.height); g.lineCap = 'square'; let all = true;
    for (const q of L) { const k = (now - t0 - q.at * over) / ms; if (k < 1) all = false; if (k <= 0) continue; const z = sp(k), u = 1 - z; g.setTransform(s, 0, 0, s, q.x * s, q.y * s); g.rotate(q.r * u); g.scale(mix(.25, 1, z), mix(.25, 1, z)); g.translate(-q.x, -q.y - u * 40);
      g.fillStyle = q.fill; g.fill(q.cloth, 'evenodd'); [g.strokeStyle, g.globalAlpha, g.lineWidth] = thin; g.stroke(q.in); g.globalAlpha = 1; if (thick) { [g.strokeStyle, g.lineWidth] = thick; g.stroke(q.out); } }
    if (all || !board.offsetWidth) return done(); raf = requestAnimationFrame(draw); })();
}
app.addEventListener('pointerdown', e => { if (e.target.closest('#board')) sewing?.(90); }, true);
/** The middle of a square. From the layout, so a board that is just shaking doesn't change it. */
const cell = i => { const n = E.G?.n || 8; if (!spot) { let e = $('#board'), x = e.clientLeft, y = e.clientTop, w = e.clientWidth; while (e && e !== app) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } spot = { x, y, w }; } const w = spot.w / n; return { x: spot.x + (i % n + .5) * w, y: spot.y + ((i / n | 0) + .5) * w, w }; };
ui.onResize(() => { spot = null; });
const here = g => moves.on && E.G === g && ui.cur.id === 'play';
let seen = -1; /** She looks at what happened, in the next picture: asking where she is in the middle of a move makes the browser lay it out twice. */
const look = i => { if (seen < 0) requestAnimationFrame(() => { const c = E.G && ui.cur.id === 'play' && seen < E.G.st.length ? cell(seen) : null; seen = -1; if (c) rig.look(c.x, c.y, 1600); }); seen = i; };
/** Something she does with her whole body, around a point low in it. */
const body = (frames, ms, from = '50% 80%') => { const w = rig.host; if (!w || ui.cur.id !== 'play') return; w.style.transformOrigin = from; const a = go(w, frames, ms, 'ease-in-out'); a.onfinish = a.oncancel = () => { if (w.style.transformOrigin === from) w.style.transformOrigin = ''; }; };
/** What is landing: the spare square that moves, and the real one, which waits under it when it is Pepper. */
let flight = null;
/** The real square is what counts again. */
function settle() { const f = flight; flight = null; if (!f) return; f.an.cancel(); f.hid?.cancel(); }
/** The mark that just landed. */
export function land(i, pepper, pop, at) {
  settle(); const s = E.G, was = s.st[i]; look(i);
  const fly = (an, hid) => { const f = flight = { i, was, an, hid, till: performance.now() + 430 }; an.onfinish = () => { if (flight === f) flight = null; }; return an; };
  if (!pepper) { if (was === 1) threads([i]); return fly(pop.animate([{ transform: `${at} scale(1.7) rotate(-28deg)`, opacity: 1 }, { transform: `${at} scale(1)`, opacity: 1 }], { duration: 260, easing: BOUNCY })); }
  const n = s.n;
  later(() => { if (!here(s) || s.st[i] !== 2) return; go($('#play .spot'), [{ translate: '0 0' }, { translate: '0 5px' }, { translate: '0 -2px' }, { translate: '0 0' }], 200, 'ease-out');
    ripple(i, s); spray(i, n);
    if (!s.won) { body([{ translate: '0 0', scale: '1 1' }, { translate: '0 3%', scale: '1.04 .95', offset: .18 }, { translate: '0 -5%', scale: '.97 1.05', offset: .5 }, { translate: '0 1%', scale: '1.02 .98', offset: .8 }, { translate: '0 0', scale: '1 1' }], 460); rig.squeeze(300); rig.flick(.14); } go($('#found'), [{ scale: '1.18 1.14' }, { scale: '1' }], 420, BOUNCY);
  }, 125);
  const hid = $$('#cells .c')[i]?.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 415 });
  return fly(pop.animate([{ transform: `${at} translateY(-150%) scale(1.5,1.7) rotate(-9deg)`, opacity: 1, easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: `${at} translateY(8%) scale(1.42,.66)`, opacity: 1, offset: .3, easing: 'ease-out' }, { transform: `${at} translateY(-13%) scale(.9,1.2)`, opacity: 1, offset: .55, easing: 'ease-in-out' }, { transform: `${at} translateY(2%) scale(1.08,.94)`, opacity: 1, offset: .78 }, { transform: at, opacity: 1 }], { duration: 430 }), hid);
}
/** Spare things that lie on the board, made at the first use and used again. They are drawn at most once a time, and the browser moves them by itself. */
const spare = {}; const some = (name, many, tag = 'i') => spare[name] ??= Array.from({ length: many }, () => { const e = document.createElement(tag); e.className = name; $('#pop').before(e); return e; });
const run = (e, frames, o) => { e.getAnimations().forEach(a => a.cancel()); e.animate(frames, o); };
/** What she rules out lights up, from her outwards: three rings, each drawn once. */
function ripple(i, s) {
  const n = s.n, x = i % n, y = i / n | 0, S = 32; some('ring', 3, 'canvas').forEach((c, k) => {
    c.width = c.height = n * S; const g = c.getContext('2d'); g.fillStyle = '#fff';
    for (let j = 0; j < n * n; j++) { const X = j % n, Y = j / n | 0, d = Math.hypot(X - x, Y - y); if (j === i || s.st[j] === 2 || (d < 2.3 ? 0 : d < 4.3 ? 1 : 2) !== k) continue; const ruled = X === x || Y === y || s.r[j] === s.r[i]; if (!ruled && k) continue; g.globalAlpha = ruled ? .72 : .34; g.beginPath(); g.roundRect((X + .08) * S, (Y + .08) * S, S * .84, S * .84, S * .16); g.fill(); }
    c.style.transformOrigin = `${(x + .5) / n * 100}% ${(y + .5) / n * 100}%`; run(c, [{ opacity: 0, transform: 'scale(.82)' }, { opacity: 1, transform: 'scale(1)', offset: .3 }, { opacity: 0, transform: 'none' }], { duration: 320, delay: k * 75 });
  });
}
/** Crumbs of light where she lands. */
function spray(i, n) { some('crumb', 9).forEach((e, k) => { const a = (k + rnd(-.3, .3)) / 9 * 6.283, r = 115 * rnd(.6, 1.1), at = (o, z, q) => `translate(${i % n * 100 + Math.cos(a) * r * o}%,${(i / n | 0) * 100 + 30 + Math.sin(a) * r * o}%) scale(${z}) rotate(${q}deg)`, z = rnd(.7, 1.25), q = rnd(-280, 280); run(e, [{ transform: at(0, .1, 0), opacity: 1 }, { transform: at(.6, z, q * .3), opacity: 1, offset: .25 }, { transform: at(.95, z, q * .7), opacity: 1, offset: .65 }, { transform: at(1, .05, q), opacity: 1 }], { duration: 420, easing: 'linear' }); }); }
/** Loose threads where stitches go in. A finger that slides over the whole board costs no drawing. */
let turn = 0; function threads(list) { const n = E.G.n, l = some('loose', 16); list.slice(-16).forEach((i, k) => { const at = `translate(${i % n * 100}%,${(i / n | 0) * 100}%)`; run(l[turn++ % 16], [{ transform: `${at} scale(.62)`, opacity: 1 }, { transform: `${at} scale(1.05)`, opacity: .4, offset: .62 }, { transform: `${at} scale(1.12)`, opacity: 0 }], { duration: 230, delay: k * 14, easing: 'ease-out' }); }); }
/** Nothing of the last board stays on the next one. */
const sweep = () => { settle(); for (const k in spare) for (const e of spare[k]) e.getAnimations().forEach(a => a.cancel()); };
E.on('cells', ({ list, why }) => {
  if (flight && (why === 'slip' || E.G?.st[flight.i] !== flight.was)) settle(); // taken back, or something more important: nothing may hang over the board that isn't there
  if (!moves.on || ui.cur.id !== 'play' || !list.length) return; look(list.at(-1)); if (list.length < 2 || why === 'undo') return;
  const l = why === 'fill' ? [] : list.filter(i => E.G.st[i] === 1); if (l.length) threads(l); // around a found Pepper the ripple says it
});
E.on('start', () => { spot = null; sweep(); waves.forEach(a => a.cancel()); waves = []; if (moves.on && E.R?.n && ui.cur.id === 'play') { fx.clear(); sew(0, true); } });
E.on('quit', () => { sewing?.(0); sweep(); });
E.on('slip', i => { if (!here(E.G)) return; const g = E.G; go($('#play .spot'), [0, -9, 8, -6, 4, -2, 0].map(x => ({ translate: `${x}px 0` })), 300, 'linear'); rig.squeeze(420); rig.flick(-.2); body([{ rotate: '0deg' }, { rotate: '-3deg', translate: '-2% 4%' }, { rotate: '2.4deg', translate: '2% 4%' }, { rotate: '-1.4deg', translate: '0 3%' }, { rotate: '0deg', translate: '0 0' }], 520, '50% 70%');
  later(() => { const h = here(g) && $$('#lives svg')[Math.max(0, g.treats)]; if (!h) return; const r = box(h), red = /tomato|ff5a36/.test($('#play').style.getPropertyValue('--ink')) ? '#fff' : '#ff5a36'; for (const s of [-1, 1]) fx.add(760, (g, k) => { g.translate(r.cx + s * 26 * k, r.cy - 34 * k + 170 * k * k); g.rotate(s * .8 * k); g.globalAlpha = k > .8 ? (1 - k) * 5 : 1; const z = r.w / 28 * 1.35; g.scale(z, z); g.translate(-14, -14); g.beginPath(); if (s < 0) { g.moveTo(-2, -2); g.lineTo(14, -2); g.lineTo(11, 9); g.lineTo(17, 14); g.lineTo(12, 20); g.lineTo(14, 30); g.lineTo(-2, 30); } else { g.moveTo(30, -2); g.lineTo(14, -2); g.lineTo(11, 9); g.lineTo(17, 14); g.lineTo(12, 20); g.lineTo(14, 30); g.lineTo(30, 30); } g.clip(); g.fillStyle = red; g.strokeStyle = '#0f0d0e'; g.lineWidth = 3; g.fill(HEART); g.stroke(HEART); }); }, 20); });
/** The heads on the board aren't stickers: now and then one of them moves. */
setInterval(() => { if (!moves.on || ui.cur.id !== 'play' || document.hidden || !E.G || E.over || flight || !$('#sheet').hidden) return; const l = $$('#cells .c.p'); if (l.length) waves = [go(l[Math.random() * l.length | 0], [{ transform: 'none' }, { transform: 'translateY(-7%) rotate(-7deg)' }, { transform: 'translateY(-7%) rotate(7deg)' }, { transform: 'none' }], 620, 'ease-in-out')]; }, 1700);
let waves = []; // what moves on the squares themselves: they are used again for the next board
/** All found: once the last one has landed a wave runs from her through all the others, and the scraps of this very quilt fly. She jumps last. */
export function hop(cells) {
  const g = E.G; if (!g) return; const n = g.n, quick = !!E.R, l = [...cells.keys()].filter(i => g.st[i] === 2), last = flight?.was === 2 ? flight.i : -1, o = last < 0 ? 0 : last, col = $$('#art>path').slice(0, n).map(p => p.getAttribute('fill'));
  waves.forEach(a => a.cancel()); waves = []; for (const i of l) { const mine = i === last, at = mine ? 415 : (quick ? 40 : 125) + Math.hypot(i % n - o % n, (i / n | 0) - (o / n | 0)) * (quick ? 8 : 16), ms = quick ? 280 : mine ? 420 : 460, c = cell(i);
    if (!mine || !quick) waves.push(go(cells[i], [{ transform: 'none' }, { transform: 'translateY(8%) scale(1.15,.8)', offset: .16 }, { transform: 'translateY(-70%) scale(.92,1.16) rotate(-6deg)', offset: .46 }, { transform: 'translateY(4%) scale(1.14,.86)', offset: .76 }, { transform: 'none' }], ms, 'ease-in-out', at));
    later(() => { if (here(g)) burst(c.x, c.y, { n: n > 8 ? 5 : 7, colors: col, size: 13, far: 95, up: 90, fall: 260, ms: quick ? 420 : 950 }); }, quick ? 60 : at + 90); }
  rig.st.happy = true; later(() => { rig.st.happy = false; }, 900); body([{ translate: '0 0' }, { translate: '0 -5.5%', scale: '.97 1.05' }, { translate: '0 0' }, { translate: '0 -3.5%' }, { translate: '0 0' }], 700);
}
