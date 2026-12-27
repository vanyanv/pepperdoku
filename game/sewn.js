// The board: the quilt comes together, a cross is stitched in, Pepper lands, a slip hurts, and a win runs through all of them.
import { E } from './engine.js';
import * as ui from './ui.js';
import { rig } from './alive.js';
import { $, $$, BOUNCY, HEART, SOFT, box, burst, fx, go, later, mix, rnd } from './moves.js';
const { app, moves } = ui;
/* ---------- the board ---------- */
let sewing = null;
/** The quilt is sewn together: every patch drops into place. A finger on the board ends it at once. */
export function sew(wait = 0) {
  sewing?.(); if (!moves.on) return; const board = $('#board'), svg = $('#art'), N = +svg.getAttribute('viewBox').split(' ')[2], n = N / 40, W = board.clientWidth, d = Math.min(2, devicePixelRatio || 1), c = document.createElement('canvas'), g = c.getContext('2d'); c.className = 'sew'; c.width = c.height = W * d; board.append(c);
  const L = $$('#art>path').slice(0, n).map((p, i) => { const m = [...p.getAttribute('d').matchAll(/M(\d+) (\d+)h(\d+)/g)]; let x = 0, y = 0, s = 0; for (const [, a, b, w] of m) { x += (+a + w / 2) * w; y += (+b + 20) * w; s += +w; } x /= s; y /= s; return { p: new Path2D(p.getAttribute('d')), fill: p.getAttribute('fill'), x, y, at: Math.hypot(x - N / 2, y - N) / N * 170, r: (i % 2 ? 1 : -1) * rnd(.2, .5) }; });
  const ground = getComputedStyle(board).backgroundColor, t0 = performance.now() + wait; let raf = 0; const done = sewing = () => { sewing = null; cancelAnimationFrame(raf); c.style.pointerEvents = 'none'; const a = c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110 }); a.onfinish = () => c.remove(); };
  const sp = k => k <= 0 ? 0 : k >= 1 ? 1 : 1 - Math.exp(-6.2 * k) * Math.cos(9.5 * k);
  (function draw(now = performance.now()) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = ground; g.fillRect(0, 0, c.width, c.height); let all = true; const s = c.width / N; for (const q of L) { const k = (now - t0 - q.at) / 300; if (k < 1) all = false; if (k <= 0) continue; const z = sp(k), u = 1 - z; g.setTransform(s, 0, 0, s, q.x * s, q.y * s); g.rotate(q.r * u); g.scale(mix(.25, .965, z), mix(.25, .965, z)); g.translate(-q.x, -q.y - u * 40); g.fillStyle = q.fill; g.fill(q.p); } if (all) return done(); raf = requestAnimationFrame(draw); })();
}
app.addEventListener('pointerdown', e => { if (e.target.closest('#board')) sewing?.(); }, true);
const cell = i => { const b = $('#board'), r = box(b), n = E.G?.n || 8, w = r.w / n; return { x: r.x + (i % n + .5) * w, y: r.y + ((i / n | 0) + .5) * w, w, n }; };
/** The mark that just landed. */
export function land(i, pepper, pop, at) {
  const c = cell(i); rig.look(c.x, c.y, 1600);
  if (!pepper) { const an = pop.animate([{ transform: `${at} scale(1.7) rotate(-28deg)`, opacity: 1 }, { transform: `${at} scale(1)`, opacity: 1 }], { duration: 260, easing: BOUNCY }); if (E.G?.st[i] === 1) threads(i); return an; }
  const s = E.G, n = s.n, x = i % n, y = i / n | 0;
  const an = pop.animate([{ transform: `${at} translateY(-150%) scale(1.5,1.7) rotate(-9deg)`, opacity: 1, easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: `${at} translateY(8%) scale(1.42,.66)`, opacity: 1, offset: .3, easing: 'ease-out' }, { transform: `${at} translateY(-13%) scale(.9,1.2)`, opacity: 1, offset: .55, easing: 'ease-in-out' }, { transform: `${at} translateY(2%) scale(1.08,.94)`, opacity: 1, offset: .78 }, { transform: at, opacity: 1 }], { duration: 430 });
  $$('#cells .c')[i]?.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 390 });
  later(() => { go($('#play .spot'), [{ translate: '0 0' }, { translate: '0 5px' }, { translate: '0 -2px' }, { translate: '0 0' }], 200, 'ease-out');
    for (let j = 0; j < n * n; j++) { const X = j % n, Y = j / n | 0, d = Math.hypot(X - x, Y - y); if (j === i || s.st[j] === 2) continue; const ruled = X === x || Y === y || s.r[j] === s.r[i], q = cell(j); if (!ruled && d > 2.3) continue; const most = ruled ? .72 : .34; fx.add(300, (g, k) => { const z = q.w * (k < .35 ? k / .35 : 1) * .84; g.globalAlpha = most * (1 - k); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(q.x - z / 2, q.y - z / 2, z, z, q.w * .16); g.fill(); }, d * 30); }
    burst(c.x, c.y + c.w * .3, { n: 9, far: c.w * 1.15, size: c.w * .2, colors: ['#fff', '#ffbe14'], ms: 420 });
    const w = rig.host; if (w && ui.cur.id === 'play') { go(w, [{ translate: '0 0', scale: '1 1' }, { translate: '0 3%', scale: '1.04 .95', offset: .18 }, { translate: '0 -9%', scale: '.97 1.05', offset: .5 }, { translate: '0 1%', scale: '1.02 .98', offset: .8 }, { translate: '0 0', scale: '1 1' }], 460, 'ease-in-out'); rig.squeeze(300); rig.flick(.14); } go($('#found'), [{ scale: '1.5 1.2' }, { scale: '1' }], 420, BOUNCY); $('#found').style.transformOrigin = '0 60%';
  }, 125); return an;
}
/** Four loose threads where a stitch goes in. */
function threads(i) { const c = cell(i); for (let k = 0; k < 4; k++) { const a = .785 + k * 1.571; fx.add(230, (g, t) => { const r0 = c.w * (.3 + .2 * t), r1 = c.w * (.3 + .42 * Math.min(1, t * 1.6)); g.globalAlpha = 1 - t; g.strokeStyle = '#fff'; g.lineWidth = c.w * .07; g.lineCap = 'round'; g.beginPath(); g.moveTo(c.x + Math.cos(a) * r0, c.y + Math.sin(a) * r0); g.lineTo(c.x + Math.cos(a) * r1, c.y + Math.sin(a) * r1); g.stroke(); }); } }
E.on('cells', ({ list, why }) => { if (!moves.on || ui.cur.id !== 'play') return; const c = cell(list.at(-1)); rig.look(c.x, c.y, 1600); if (list.length > 1 && why !== 'undo') list.forEach((i, k) => later(() => E.G && threads(i), k * 18)); });
E.on('slip', i => { if (!moves.on) return; go($('#play .spot'), [0, -9, 8, -6, 4, -2, 0].map(x => ({ translate: `${x}px 0` })), 300, 'linear'); rig.squeeze(420); rig.flick(-.2); const w = rig.host; if (w) go(w, [{ rotate: '0deg' }, { rotate: '-3deg', translate: '-2% 4%' }, { rotate: '2.4deg', translate: '2% 4%' }, { rotate: '-1.4deg', translate: '0 3%' }, { rotate: '0deg', translate: '0 0' }], 520, 'ease-in-out'); w && (w.style.transformOrigin = '50% 70%');
  later(() => { const h = $$('#lives svg')[E.G?.treats ?? 0]; if (!h) return; const r = box(h); for (const s of [-1, 1]) fx.add(760, (g, k) => { g.translate(r.cx + s * 26 * k, r.cy - 34 * k + 170 * k * k); g.rotate(s * .8 * k); g.globalAlpha = k > .8 ? (1 - k) * 5 : 1; const z = r.w / 28 * 1.35; g.scale(z, z); g.translate(-14, -14); g.beginPath(); if (s < 0) { g.moveTo(-2, -2); g.lineTo(14, -2); g.lineTo(11, 9); g.lineTo(17, 14); g.lineTo(12, 20); g.lineTo(14, 30); g.lineTo(-2, 30); } else { g.moveTo(30, -2); g.lineTo(14, -2); g.lineTo(11, 9); g.lineTo(17, 14); g.lineTo(12, 20); g.lineTo(14, 30); g.lineTo(30, 30); } g.clip(); g.fillStyle = '#ff5a36'; g.strokeStyle = '#0f0d0e'; g.lineWidth = 3; g.fill(HEART); g.stroke(HEART); }); }, 20); });
/** The heads on the board aren't stickers: now and then one of them moves. */
setInterval(() => { if (!moves.on || ui.cur.id !== 'play' || document.hidden || !E.G || E.G.won) return; const l = $$('#cells .c.p'); if (l.length) go(l[Math.random() * l.length | 0], [{ transform: 'none' }, { transform: 'translateY(-7%) rotate(-7deg)' }, { transform: 'translateY(-7%) rotate(7deg)' }, { transform: 'none' }], 620, 'ease-in-out'); }, 1700);
/** All found: a wave through the Peppers, and the scraps of this very quilt fly. */
export function hop(cells) {
  const l = cells.filter(e => e.classList.contains('p')), col = $$('#art>path').slice(0, E.G?.n || 8).map(p => p.getAttribute('fill')); l.forEach((e, k) => { go(e, [{ transform: 'none' }, { transform: 'translateY(8%) scale(1.15,.8)', offset: .16 }, { transform: 'translateY(-70%) scale(.92,1.16) rotate(-6deg)', offset: .46 }, { transform: 'translateY(4%) scale(1.14,.86)', offset: .76 }, { transform: 'none' }], 520, 'ease-in-out', k * 42); const r = box(e); later(() => burst(r.cx, r.cy, { n: 7, colors: col, size: 13, far: 95, up: 90, fall: 260, ms: 950 }), 120 + k * 42); });
  rig.st.happy = true; later(() => { rig.st.happy = false; }, 900); const w = rig.host; if (w) go(w, [{ translate: '0 0' }, { translate: '0 -12%', scale: '.96 1.06' }, { translate: '0 0' }, { translate: '0 -8%' }, { translate: '0 0' }], 700, 'ease-in-out');
}
