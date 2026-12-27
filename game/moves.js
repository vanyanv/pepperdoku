// What all motion is made of: springs, and one canvas for whatever flies. Only transforms and opacity are moved, so the browser runs it by itself.
// The rule for everything in here: what a tap asked for is on the screen first. Motion plays on top of it, takes no taps, and the next tap ends it.
import { moves } from './ui.js';
export const $ = s => document.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], app = $('#app'), html = document.documentElement;
export const box = e => { const a = app.getBoundingClientRect(), r = e.getBoundingClientRect(); return { x: r.left - a.left, y: r.top - a.top, w: r.width, h: r.height, cx: r.left - a.left + r.width / 2, cy: r.top - a.top + r.height / 2 }; };
export const later = (fn, ms) => setTimeout(fn, ms), rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;

/* ---------- springs, written out as CSS easings, so the browser runs them by itself ---------- */
const spring = (z, w = 1) => { const p = []; for (let i = 0; i <= 32; i++) { const t = i / 32 * 5.2 * w, d = Math.sqrt(1 - z * z); p.push(i === 32 ? 1 : +(1 - Math.exp(-z * t * 1.6) * (Math.cos(d * t * 1.6) + z / d * Math.sin(d * t * 1.6))).toFixed(4)); } return `linear(${p.join(',')})`; };
export const OK = CSS.supports('transition-timing-function', 'linear(0,1)'), SOFT = OK ? spring(.72) : 'cubic-bezier(.2,1.3,.4,1)', BOUNCY = OK ? spring(.46, 1.15) : 'cubic-bezier(.2,1.7,.4,1)', OUT = 'cubic-bezier(.2,.8,.2,1)';
html.style.setProperty('--soft', SOFT); html.style.setProperty('--bouncy', BOUNCY);
export const go = (e, frames, duration, easing = SOFT, delay = 0, o = {}) => e?.animate(frames, { duration, easing, delay, fill: 'backwards', ...o });

/* ---------- one canvas for everything that flies ---------- */
export const fx = (() => {
  const c = Object.assign(document.createElement('canvas'), { id: 'fx' }), g = c.getContext('2d'); let live = [], raf = 0, W = 0, H = 0, d = 1; c.hidden = true; app.append(c);
  const tick = now => { g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); live = live.filter(p => { const k = (now - p.t) / p.ms; if (k >= 1) { p.end?.(); return false; } if (k >= 0) { g.save(); p.draw(g, k, now); g.restore(); } return true; }); if (live.length) raf = requestAnimationFrame(tick); else { raf = 0; c.hidden = true; } };
  return { add(ms, draw, delay = 0, end) { if (!moves.on) return; if (!raf) { W = app.clientWidth; H = app.clientHeight; d = Math.min(1.5, devicePixelRatio || 1); c.width = W * d; c.height = H * d; c.hidden = false; raf = requestAnimationFrame(tick); } live.push({ t: performance.now() + delay, ms, draw, end }); }, clear() { live = []; } };
})();
export const FISH = new Path2D('M2 11L10 3h9l5 5 5-5v16l-5-5-5 5h-9z'), HEART = new Path2D('M14 25L3 13V7l4-4h4l3 3 3-3h4l4 4v6z'), STAR = new Path2D('M10 0l3 7h7l-5 5 2 8-7-5-7 5 2-8-5-5h7z');
const INKC = ['#ff5a36', '#4f7dff', '#ffbe14', '#ff8cbe', '#2fbf6b', '#a578ff', '#8fc7ff'];
/** Little shapes thrown out of a point. */
export function burst(x, y, { n = 10, colors = ['#fff'], size = 9, far = 70, shape, up = 0, ms = 520, fall = 0 } = {}) {
  for (let i = 0; i < n; i++) { const a = (i + rnd(-.3, .3)) / n * 6.283, r = far * rnd(.6, 1.1), s = size * rnd(.7, 1.25), col = colors[i % colors.length], spin = rnd(-5, 5), vx = Math.cos(a) * r, vy = Math.sin(a) * r - up * rnd(.5, 1);
    fx.add(ms * rnd(.8, 1.15), (g, k) => { const o = 1 - (1 - k) ** 3; g.translate(x + vx * o, y + vy * o + fall * k * k); g.rotate(spin * k); const z = s * (k < .15 ? k / .15 : k > .65 ? (1 - k) / .35 : 1); g.fillStyle = col; g.strokeStyle = '#0f0d0e'; if (shape) { g.scale(z / 10, z / 10); g.translate(-10, -10); g.lineWidth = 3; g.stroke(shape); g.fill(shape); } else { g.lineWidth = 2.5; g.fillRect(-z / 2, -z / 2, z, z); g.strokeRect(-z / 2, -z / 2, z, z); } }); }
}
