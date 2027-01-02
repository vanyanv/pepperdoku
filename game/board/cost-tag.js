// Where the tag goes that says what a mistake cost.
import { scaled } from '../ui/text-size.js';
import { textWidth } from '../ui/letter-widths.js';

/** What the tag has around its words, across. */
const PAD = 30;
/** How far a frame reaches over its squares. */
const EDGE = 7;

/** Where the tag goes: the place nearest to square i that lies on the board and covers neither that square nor `off` (what is framed), and if it can be, not `soft` either. In one line, or in two where that is nearer or the only way; beside a frame in the middle of the smallest phone its letters are narrow, too. Nothing is measured: how wide the words are is known.
    The places tried are the ones along the lines of the board. { x, y, size, two, over }, over: how much of `off` it had to cover after all. */
export function beside(n, i, [a, b], heart, off, soft, B) {
  const u = B / n,
    sq = k => [(k % n) * u, ((k / n) | 0) * u, ((k % n) + 1) * u, (((k / n) | 0) + 1) * u],
    me = sq(i),
    full = Math.min(scaled(17), 24, B * 0.065),
    hard = off.map(sq),
    rest = soft.filter(k => !off.includes(k)).map(sq),
    over = (l, x, y, w, h, m) =>
      l.reduce(
        (s, r) =>
          s +
          Math.max(0, Math.min(x + w, r[2] + m) - Math.max(x, r[0] - m)) *
            Math.max(0, Math.min(y + h, r[3] + m) - Math.max(y, r[1] - m)),
        0,
      );
  let best = null;
  for (const [two, size, st = 84] of [
    [0, full],
    [1, full],
    [1, Math.min(full, 15)],
    [1, Math.min(full, 15), 58],
  ]) {
    const mark = heart ? size * 1.15 + 7 : 0,
      w =
        PAD -
        (st < 84 ? 10 : 0) +
        (two
          ? Math.max(textWidth(a, st), textWidth(b, st) + mark / size)
          : textWidth(a, 84) + textWidth(b, 84) + 0.27 + mark / size) *
          size,
      h = 26 + (two ? size * 2 + 4 : size),
      W = B - w,
      H = B - h,
      xs = [0, W],
      ys = [0, H];
    if (W < 0) continue;
    for (let k = 0; k <= n; k++)
      for (const m of [0, EDGE]) {
        xs.push(k * u + m, k * u - w - m);
        ys.push(k * u + m, k * u - h - m);
      }
    for (const y of ys)
      if (y >= 0 && y <= H)
        for (const x of xs)
          if (x >= 0 && x <= W) {
            const dx = Math.max(0, x - me[2], me[0] - x - w),
              dy = Math.max(0, y - me[3], me[1] - y - h),
              v = over(hard, x, y, w, h, EDGE),
              s =
                v * 1e4 +
                over([me], x, y, w, h, 0) * 1e3 +
                (over(rest, x, y, w, h, 0) ? u * 3 : 0) +
                Math.hypot(dx, dy) +
                (two ? u * 0.8 : 0) +
                (y < me[1] ? u * 0.1 : 0) +
                Math.abs(x - me[0]) * 0.05;
            if (!best || s < best.s) best = { s, x, y, size, two, thin: st < 84, over: v };
          }
    if (two && best && !best.over) break;
  }
  return best;
}
