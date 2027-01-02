// The drawing of a board: patches, seams and lines as svg, and the colors of its squares.
import { hexOf, rgbOf } from '../lib/colors.js';
import { BLACK, LINES_ON_DARK, PLUM, inks, isNight, sewn } from './board-inks.js';
import { PRINT, TEX } from './board-prints.js';
import { shade } from './ink-distance.js';

/** At night: crossed squares on Clear, the mark on them, and the square of a Pepper who was found. */
const CLOTH = '#17131a',
  CREAM = '#e6ddd2',
  WINDOW = '#ffd27a';

/** Two colors mixed, `k` of the first. Not mixColors(): counted the other way round, a few prints would come out a shade different. */
const mix = (a, b, k) => {
  const other = rgbOf(b);
  return hexOf(rgbOf(a).map((v, i) => v * k + other[i] * (1 - k)));
};

/** The colors a square of this ink needs: itself, and the ground and the mark once it is crossed off. */
export function tints(look, ink) {
  const c = inks(look)[ink];
  if (isNight()) {
    // a Pepper who was found lights up her square, like a window
    const [ground, mark] = {
      d: [CLOTH, CREAM],
      c: [BLACK, c],
      b: [mix(c, BLACK, 0.3), mix(c, '#ffffff', 0.6)],
      a: [c, shade(c) < 0.16 ? mix(c, '#ffffff', 0.4) : mix(c, BLACK, 0.3)],
    }[look] || ['rgba(13,11,16,.22)', '#ffffff'];
    return { c, ground, mark, home: WINDOW, faint: mix(c, BLACK, 0.3) };
  }
  // the fabric shows through a crossed square
  if (sewn(look))
    return {
      c,
      ground: 'rgba(42,21,36,.16)',
      mark: '#ffffff',
      home: mix(c, '#ffffff', 0.4),
      faint: mix(c, '#ffffff', 0.3),
    };
  const [ground, mark] = {
    d: ['#ffffff', BLACK],
    c: [BLACK, c],
    b: [mix(c, '#ffffff', 0.22), mix(c, BLACK, 0.72)],
    a: [c, mix(c, BLACK, 0.45)],
  }[look];
  return { c, ground, mark, home: look === 'd' ? mix(c, '#ffffff', 0.55) : c, faint: mix(c, '#ffffff', 0.14) };
}

/** Is an ink so dark that its texture has to be light? */
const isDark = hex => shade(hex) < (isNight() ? 0.16 : 0.3);

/** The outlines of all patches on a board of w by h, each walked with its inside on the right: round corners, and `inset` in from the edge on every side. */
function seams(w, h, patch, S, inset, round) {
  const start = new Map(),
    key = (x, y) => y * 64 + x,
    at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : patch[y * w + x]),
    add = (p, x, y, dx, dy) => {
      const k = key(x, y) * 16 + p;
      (start.get(k) || start.set(k, []).get(k)).push([dx, dy]);
    };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = at(x, y);
      if (at(x, y - 1) !== p) add(p, x, y, 1, 0);
      if (at(x + 1, y) !== p) add(p, x + 1, y, 0, 1);
      if (at(x, y + 1) !== p) add(p, x + 1, y + 1, -1, 0);
      if (at(x - 1, y) !== p) add(p, x, y + 1, 0, -1);
    }
  let d = '';
  const f = v => +v.toFixed(2);
  for (const [k0, first] of start)
    while (first.length) {
      const p = k0 % 16,
        x0 = (k0 >> 4) % 64,
        y0 = ((k0 >> 4) / 64) | 0;
      let x = x0,
        y = y0,
        dx = 0,
        dy = 0;
      const turns = [];
      do {
        const l = start.get(key(x, y) * 16 + p),
          j =
            l.length > 1 && (dx || dy)
              ? Math.max(
                  0,
                  l.findIndex(([a, b]) => a === -dy && b === dx),
                )
              : 0,
          [a, b] = l.splice(j, 1)[0];
        if (a !== dx || b !== dy) turns.push([x, y, dx, dy, a, b]);
        dx = a;
        dy = b;
        x += a;
        y += b;
      } while (x !== x0 || y !== y0 || (start.get(k0).length && turns.length < 4));
      if (turns[0][4] === dx && turns[0][5] === dy) turns.shift();
      else {
        turns[0][2] = dx;
        turns[0][3] = dy;
      }
      // a corner: up to where the curve starts, then around it
      turns.forEach(([x, y, a, b, c, e], i) => {
        const X = x * S + inset * (-b - e),
          Y = y * S + inset * (a + c);
        d += `${i ? 'L' : 'M'}${f(X - a * round)} ${f(Y - b * round)}Q${f(X)} ${f(Y)} ${f(X + c * round)} ${f(Y + e * round)}`;
      });
      d += 'z';
    }
  return d;
}

/** The board as two drawings: the printed patches, and the lines on top. Drawn once when a board starts or its style changes. */
export function printed(n, patch, look, prints, pattern) {
  const S = 40,
    N = n * S,
    by = Array.from({ length: n }, () => ''),
    P = inks(look),
    dark = k => isDark(P[k]);
  let thick = '',
    thin = '';
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n;) {
      const p = patch[y * n + x];
      let w = 1;
      while (x + w < n && patch[y * n + x + w] === p) w++;
      by[p] += `M${x * S} ${y * S}h${w * S}v${S}h-${w * S}z`;
      x += w;
    } // runs, so there is less to draw
  for (let i = 0; i < n * n; i++) {
    const x = i % n,
      y = (i / n) | 0;
    if (x < n - 1) {
      const s = `M${(x + 1) * S} ${y * S}v${S}`;
      patch[i + 1] !== patch[i] ? (thick += s) : (thin += s);
    }
    if (y < n - 1) {
      const s = `M${x * S} ${(y + 1) * S}h${S}`;
      patch[i + n] !== patch[i] ? (thick += s) : (thin += s);
    }
  }
  const soft = sewn(look),
    defs = pattern
      ? prints
          .map(([k, t], p) => {
            if (t === 'none') return '';
            const f = soft && !(isNight() && dark(k)) ? PLUM : dark(k) ? '#fff' : BLACK;
            return `<pattern id="t${p}" width="20" height="20" patternUnits="userSpaceOnUse"><g fill="${t === 'ring' ? 'none' : f}" stroke="${f}" stroke-width="0">${TEX[t]}</g></pattern>`;
          })
          .join('')
      : '';
  const art =
    `<defs>${defs}</defs>` +
    by
      .map((d, p) => `<path d="${d}" fill="${P[prints[p][0]]}" stroke="${P[prints[p][0]]}" stroke-width=".6"/>`)
      .join('') +
    (pattern
      ? by
          .map((d, p) =>
            prints[p][1] === 'none'
              ? ''
              : `<path d="${d}" fill="url(#t${p})" opacity="${soft ? 0.24 : dark(prints[p][0]) ? 0.675 : 0.5}"/>`,
          )
          .join('')
      : '');
  if (soft)
    return {
      box: `0 0 ${N} ${N}`,
      art,
      lines: `<path d="${thin}" stroke="${PLUM}" stroke-opacity=".34" stroke-width="${n > 9 ? 1.1 : 0.8}"/><path d="M0 0h${N}v${N}h-${N}z${seams(n, n, patch, S, n > 8 ? 2.3 : 1.9, 6.5)}" fill="${PLUM}" fill-rule="evenodd"/>`,
    }; // one shape: everything that isn't fabric
  const key = (n > 9 ? 5 : n > 7 ? 4.6 : 3.8) * (look === 'd' ? 1.7 : 1),
    ink = look === 'c' ? LINES_ON_DARK : BLACK;
  const lines = `<path d="${thin}" stroke="${BLACK}" stroke-opacity=".38" stroke-width="${n > 9 ? 1.1 : 0.8}"/><path d="${thick}M0 0h${N}v${N}h-${N}z" fill="none" stroke="${ink}" stroke-width="${key}" stroke-linecap="square"/>`;
  return { box: `0 0 ${N} ${N}`, art, lines };
}

/** Counts the samples: every texture on the page needs a name of its own. */
let made = 0;

/** A corner of a board in one of the styles, for the picker. `face` is the picture of a found Pepper. */
export function sample(look, pattern, face) {
  const P = inks(look),
    R = 'aabbacbbdccc',
    M = 'x.x.xpx..x.x',
    C = { a: 'marigold', b: 'cobalt', c: 'pink', d: 'leaf' },
    id = `q${++made}`;
  let o = '',
    l = '',
    t = '';
  const soft = sewn(look);
  for (let i = 0; i < 12; i++) {
    const x = (i % 4) * 40,
      y = (i >> 2) * 40,
      k = tints(look, C[R[i]]),
      v = M[i];
    o += `<rect x="${x}" y="${y}" width="40.5" height="40.5" fill="${v === 'x' && !soft ? k.ground : k.c}"/>`;
    if (pattern && (soft || v !== 'x'))
      o += `<rect x="${x}" y="${y}" width="40" height="40" fill="url(#${id}${R[i]})" opacity="${soft ? 0.24 : 0.5}"/>`;
    if (v === 'x')
      o += soft
        ? `<path d="M${x + 12} ${y + 12}l16 16m0-16l-16 16" stroke="${PLUM}" stroke-width="10" stroke-linecap="round"/><path d="M${x + 12} ${y + 12}l16 16m0-16l-16 16" stroke="#fff" stroke-width="5.5" stroke-linecap="round"/>`
        : look === 'c'
          ? `<rect x="${x + 14}" y="${y + 14}" width="12" height="12" fill="${k.mark}"/>`
          : `<path d="M${x + 11} ${y + 11}l18 18m0-18l-18 18" stroke="${k.mark}" stroke-width="${look === 'd' ? 6.5 : 4}"/>`;
    if (v === 'p') o += `<image href="${face}" x="${x + 1}" y="${y + 1}" width="38" height="38"/>`;
    if (i % 4 < 3 && R[i] !== R[i + 1]) l += `M${x + 40} ${y}v40`;
    if (i < 8 && R[i] !== R[i + 4]) l += `M${x} ${y + 40}h40`;
  }
  if (pattern)
    for (const r of 'abcd') {
      const [n, x] = PRINT.find(q => q[0] === C[r]),
        light = !isDark(P[n]),
        f = soft && !(isNight() && !light) ? PLUM : !light ? '#fff' : BLACK;
      t += `<pattern id="${id}${r}" width="20" height="20" patternUnits="userSpaceOnUse"><g fill="${f}" stroke="${f}" stroke-width="0">${TEX[x]}</g></pattern>`;
    }
  return `<svg viewBox="0 0 160 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>${t}</defs><rect width="160" height="120" fill="${BLACK}"/>${o}${
    soft
      ? `<path d="M0 0h160v120H0z${seams(
          4,
          3,
          [...R].map(c => 'abcd'.indexOf(c)),
          40,
          2.2,
          7,
        )}" fill="${PLUM}" fill-rule="evenodd"/>`
      : `<path d="${l}M0 0h160v120H0z" fill="none" stroke="${look === 'c' ? LINES_ON_DARK : BLACK}" stroke-width="${look === 'd' ? 6 : 4}"/>`
  }</svg>`;
}
