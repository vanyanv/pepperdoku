// What is written on a card: her name, the story, and the line at the bottom. All of them find the width of the font that fits.
// p: a pen of print-pen.js, c: the card.
import { drawEye } from './print-eyes.js';
import { BLACK, LIME } from '../data/inks.js';
import { WHITE } from './print-shapes.js';

/** A name in one or two even lines. max: this many letters still fit in one */
export const splitName = (n, max = 13) => {
  const w = n.split(' ');
  return w.length < 2 || n.length <= max
    ? [n]
    : w
        .slice(1)
        .map((_, i) => [w.slice(0, i + 1).join(' '), w.slice(i + 1).join(' ')])
        .sort((a, b) => Math.abs(a[0].length - a[1].length) - Math.abs(b[0].length - b[1].length))[0];
};
/** Her name, each line as wide as w. lines: from splitName; base: where the last one stands; under: what hangs below it may not reach this far. o: outline */
export function drawName(p, lines, x, w, base, size, ink, foil, o = 24, h = 0.95, a = 'left', under = 9e3) {
  let y = base;
  const r = [];
  for (const t of [...lines].reverse()) {
    const f = p.fit(t, w, size);
    if (!r.length && /[gjpqyQ,;]/.test(t)) y = Math.min(y, under - f.size * 0.25);
    r.push([t, y, f]);
    y -= f.size * 0.84;
  }
  if (o) for (const [t, yy, f] of r) p.text(t, x, yy, f, 900, null, { o, oh: h * 0.55, a });
  for (const [t, yy, f] of r) p.text(t, x, yy, f, 900, ink, { foil, h, a });
}

/** What she says about it, in one or two lines */
export function drawStory(p, t, x, w, base, size, ink, gap = 1.1, a = 'left') {
  if (!t) return;
  const wt = 750,
    W = (s, k = 'condensed') => p.wide(s, size, k, wt),
    put = (s, y, f) => p.text(s, x, y, f, wt, ink, { h: 0.3, a });
  if (W(t) <= w) {
    const f = p.fit(t, w, size, wt, 62, 87);
    return put(t, base, { ...f, sx: Math.min(1, f.sx) });
  }
  const ws = t.split(' ');
  let b = null;
  for (let i = 1; i < ws.length; i++) {
    const u = ws.slice(0, i).join(' '),
      v = ws.slice(i).join(' '),
      m = Math.max(W(u), W(v)) - (/[.,!?]$/.test(u) ? 60 : 0);
    if (!b || m < b.m) b = { m, u, v };
  }
  const f = p.fit(W(b.u) > W(b.v) ? b.u : b.v, w, size, wt, 50, 87),
    g = { ...f, sx: Math.min(1, f.sx) };
  put(b.u, base - f.size * gap, g);
  put(b.v, base, g);
}

/** The pack on the left, the number on the right. X: where the number ends */
export const drawFoot = (p, c, x, X, y, ink, s = 33, h = 0.3) => {
  p.text(c.from, x, y, { k: 'semi-condensed', size: s }, 850, ink, { h });
  if (c.no && c.no !== 'Secret') p.text(c.no, X, y, { k: 'normal', size: s }, 900, ink, { h, a: 'right' });
};

/** A label with her ears on it: the card looks at you. r: how wide awake she is, see drawEye */
export function drawLabel(p, c, r, bg, ink, { x = 66, w = 868, b = 1312, o = BLACK, foil = 0.12, f = 0 } = {}) {
  const isLong = !!c.line && p.wide(c.line, 41, 'condensed', 750) > w - 62,
    y = b - (isLong ? 194 : c.line ? 160 : 104),
    e = `M${x} ${b}V${y}L${x + 16} ${y - 74}Q${x + 60} ${y - 52} ${x + 84} ${y}H${x + 132}Q${x + 156} ${y - 52} ${x + 200} ${y - 74}L${x + 216} ${y}H${x + w}V${b}Z`;
  p.shape(e, bg, foil, 0.6, 13, 0.4);
  if (o !== BLACK) p.line(e, o, 9, 1, 0.9);
  for (const k of [-1, 1])
    drawEye(
      p,
      r,
      x + 108 + k * 48,
      y + 48,
      96,
      r > 2 && bg !== BLACK ? WHITE : bg === BLACK ? LIME : WHITE,
      r > 1 && bg !== BLACK,
    );
  const g = p.fit(c.name, w - 264, 92, 900, 50, 122);
  p.text(c.name, x + 236, y + 73, g, 900, ink, { h: 0.9, foil: f });
  drawStory(p, c.line, x + 26, w - 52, b - 20, 41, bg === BLACK ? WHITE : BLACK);
}
