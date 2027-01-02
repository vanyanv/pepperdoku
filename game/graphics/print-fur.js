// Fur along a line: small tufts that stand off it. For Pepper from behind, see print-back.js.
import { clamp } from '../lib/math.js';

/**
 * A path of M, C, S, Q and Z that knows its points: { getTotalLength, getPointAtLength }.
 * The browser's own getPointAtLength starts from zero every time: 400 ms on a slow phone, in the middle of a card's way out of the collection.
 */
export function measurePath(d) {
  const P = [],
    at = [0];
  let x = 0,
    y = 0,
    X = 0,
    Y = 0,
    px,
    py;
  const to = (a, b) => {
    if (P.length) at.push(at.at(-1) + Math.hypot(a - x, b - y));
    else {
      X = a;
      Y = b;
    }
    P.push([(x = a), (y = b)]);
  };
  const curve = (a, b, c, e, f, g) => {
    const x0 = x,
      y0 = y;
    for (let i = 1; i <= 64; i++) {
      const t = i / 64,
        u = 1 - t,
        k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      to(k[0] * x0 + k[1] * a + k[2] * c + k[3] * f, k[0] * y0 + k[1] * b + k[2] * e + k[3] * g);
    }
    px = 2 * f - c;
    py = 2 * g - e;
  };
  for (const [, c, l] of d.matchAll(/([MCSQZ])([^MCSQZ]*)/g)) {
    const n = l.match(/-?[\d.]+/g)?.map(Number) || [];
    if (c === 'M') to(...n);
    if (c === 'Z') to(X, Y);
    if (c === 'C') for (let i = 0; i < n.length; i += 6) curve(...n.slice(i, i + 6));
    if (c === 'S') for (let i = 0; i < n.length; i += 4) curve(px, py, ...n.slice(i, i + 4));
    if (c === 'Q')
      for (let i = 0; i < n.length; i += 4) {
        const [a, b, f, g] = n.slice(i, i + 4);
        curve(x + ((a - x) * 2) / 3, y + ((b - y) * 2) / 3, f + ((a - f) * 2) / 3, g + ((b - g) * 2) / 3, f, g);
      }
  }
  return {
    getTotalLength: () => at.at(-1),
    getPointAtLength(l) {
      let a = 0,
        z = at.length - 1;
      while (z - a > 1) {
        const m = (a + z) >> 1;
        if (at[m] <= l) a = m;
        else z = m;
      }
      const t = clamp((l - at[a]) / (at[z] - at[a] || 1), 0, 1);
      return { x: P[a][0] + (P[z][0] - P[a][0]) * t, y: P[a][1] + (P[z][1] - P[a][1]) * t };
    },
  };
}

/**
 * n tufts along a path of measurePath, from r to about R away from it. oneSide: only on the left, and all the way; otherwise on both, but not at its start.
 */
export function furAlong(e, r, R, n, oneSide) {
  const L = e.getTotalLength();
  let s = '';
  for (let i = 0; i < n; i++) {
    const u = L * (oneSide ? i / n : 0.1 + (0.9 * i) / n),
      a = e.getPointAtLength(u),
      b = e.getPointAtLength(Math.min(L, u + 4)),
      m = Math.hypot(b.x - a.x, b.y - a.y);
    if (m < 1) continue;
    const tx = (b.x - a.x) / m,
      ty = (b.y - a.y) / m;
    for (const q of oneSide ? [1] : [-1, 1]) {
      const rn = v => {
          const w = Math.sin(v * 127.1 + q * 31.7) * 43758.5;
          return w - Math.floor(w);
        },
        f = r + (R - r) * (0.35 + 1.1 * rn(i + 1)),
        k = oneSide ? -1 : 1;
      s += `M${a.x - tx * 22 - q * k * ty * r} ${a.y - ty * 22 + q * k * tx * r}L${a.x + tx * (26 + 34 * rn(i + 9)) - q * k * ty * f} ${a.y + ty * (26 + 34 * rn(i + 9)) + q * k * tx * f}L${a.x + tx * 22 - q * k * ty * r} ${a.y + ty * 22 + q * k * tx * r}Z`;
    }
  }
  return s;
}
