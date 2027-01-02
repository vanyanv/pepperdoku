// Sums over sheets of numbers, one or more for each dot of a small picture: filling gaps, growing and shrinking what is there. Works in a worker, too.
import { clamp } from '../lib/math.js';

/**
 * Fills what is not known from its surroundings, softly: halves the sheet until nothing is empty, then goes back up.
 * px: n numbers for each dot, ok: 1 where they are known, 0 where not
 */
export function fillGaps(px, n, ok, w, h) {
  const L = [{ c: Float32Array.from(px, (v, i) => v * ok[(i / n) | 0]), k: Float32Array.from(ok), w, h }];
  while (L.at(-1).w > 4 && L.at(-1).h > 4) {
    const a = L.at(-1),
      W = a.w >> 1,
      H = a.h >> 1,
      c = new Float32Array(W * H * n),
      k = new Float32Array(W * H);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        for (const j of [
          2 * y * a.w + 2 * x,
          2 * y * a.w + 2 * x + 1,
          (2 * y + 1) * a.w + 2 * x,
          (2 * y + 1) * a.w + 2 * x + 1,
        ]) {
          k[i] += a.k[j] / 4;
          for (let q = 0; q < n; q++) c[i * n + q] += a.c[j * n + q] / 4;
        }
      }
    L.push({ c, k, w: W, h: H });
  }
  let up = null;
  for (const a of L.reverse()) {
    const o = new Float32Array(a.w * a.h * n);
    for (let y = 0; y < a.h; y++)
      for (let x = 0; x < a.w; x++) {
        const i = y * a.w + x,
          k = a.k[i],
          t = up ? Math.min(1, k * 4) : 1;
        let x0, y0, fx, fy;
        if (t < 1) {
          const X = clamp((x + 0.5) / 2 - 0.5, 0, up.w - 1.001),
            Y = clamp((y + 0.5) / 2 - 0.5, 0, up.h - 1.001);
          x0 = X | 0;
          y0 = Y | 0;
          fx = X - x0;
          fy = Y - y0;
        }
        for (let q = 0; q < n; q++) {
          let v = k > 1e-4 ? a.c[i * n + q] / k : 0;
          if (t < 1) {
            const b = (y0 * up.w + x0) * n + q,
              d = up.w * n,
              u =
                (up.o[b] * (1 - fx) + up.o[b + n] * fx) * (1 - fy) +
                (up.o[b + d] * (1 - fx) + up.o[b + d + n] * fx) * fy;
            v = v * t + u * (1 - t);
          }
          o[i * n + q] = v;
        }
      }
    up = { o, w: a.w, h: a.h };
  }
  return up.o;
}

/** Each dot takes the largest (or the smallest) value within r dots. What is there grows, or shrinks. */
export function spread(values, [w, h], r, largest) {
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let best = values[y * w + x];
      for (let j = -r; j <= r; j++)
        for (let i = -r; i <= r; i++) {
          const value = values[clamp(y + j, 0, h - 1) * w + clamp(x + i, 0, w - 1)];
          best = largest ? Math.max(best, value) : Math.min(best, value);
        }
      out[y * w + x] = best;
    }
  return out;
}

/** Blurs a sheet twice, with a square of 2r + 1 dots. */
export function blur(values, [w, h], r) {
  let from = values;
  for (let round = 0; round < 2; round++)
    for (const [lines, length, toLine, toNext] of [
      [h, w, w, 1],
      [w, h, 1, w],
    ]) {
      const out = new Float32Array(w * h);
      for (let line = 0; line < lines; line++) {
        let sum = 0;
        for (let j = -r; j < length; j++) {
          if (j + r < length) sum += from[line * toLine + (j + r) * toNext];
          if (j - r - 1 >= 0) sum -= from[line * toLine + (j - r - 1) * toNext];
          if (j >= 0) out[line * toLine + j * toNext] = sum / (2 * r + 1);
        }
      }
      from = out;
    }
  return from;
}
