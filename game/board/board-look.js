/**
 * How a board looks: six styles, eleven prints and the inks behind them. No game rules, no DOM.
 * Quilt, the standard one, is the patchwork of version 1: its fabrics (moved a little, so that they are as far apart for color-blind eyes as Clear's inks),
 * round patches, plum seams and white crosses. Candy is sewn the same way in louder colors. Clear has deeper inks of its own. Neighbouring patches get the pair of inks that stays furthest apart
 * with red, green, blue or no color vision, and every patch also has a print of its own, so color is never the only clue.
 */
const CLEAR = {
  marigold: '#ffc21a',
  cobalt: '#2f56e0',
  pink: '#ff8cc4',
  leaf: '#1c9a55',
  tomato: '#e8431f',
  sky: '#8fd0ff',
  lilac: '#a873f5',
  mint: '#cdf7a6',
  peach: '#ffc9a3',
  teal: '#0b6f78',
  clay: '#8a5230',
  olive: '#33bb77',
};
const HEX = {
  clay: '#c08a5c',
  sky: '#a8d3ff',
  lilac: '#b78bff',
  mint: '#b9efb0',
  peach: '#ffc49b',
  teal: '#12b3a8',
  marigold: '#ffbe14',
  pink: '#ff8cbe',
  leaf: '#2fbf6b',
  tomato: '#ff5a36',
  cobalt: '#4f7dff',
  olive: '#775500',
};
const QUILT = {
  marigold: '#f2ab2c',
  cobalt: '#6282d7',
  pink: '#fac4c2',
  leaf: '#54b6a9',
  tomato: '#ff737e',
  sky: '#83d4fe',
  lilac: '#a2a6ff',
  mint: '#bff24b',
  peach: '#fef0b8',
  teal: '#c84f94',
  clay: '#b78b48',
  olive: '#6939ef',
};
const CANDY = {
  marigold: '#ffbc00',
  cobalt: '#496eee',
  pink: '#de7ec9',
  leaf: '#17cc8a',
  tomato: '#fa3534',
  sky: '#5de9ff',
  lilac: '#a27dff',
  mint: '#cbff40',
  peach: '#fee0af',
  teal: '#cf2b90',
  clay: '#ff881c',
  olive: '#ac20b6',
};
// The same fabrics at night: darker cloth, and each set still as far apart for every kind of eyes as it is by day.
const NIGHT = {
  q: {
    marigold: '#b77700',
    cobalt: '#3f5188',
    pink: '#9d8988',
    leaf: '#017670',
    tomato: '#ae3a44',
    sky: '#5aa5cd',
    lilac: '#756fbf',
    mint: '#9ab926',
    peach: '#bfa679',
    teal: '#7b074d',
    clay: '#5e3f02',
    olive: '#3a2588',
  },
  e: {
    marigold: '#b88100',
    cobalt: '#223295',
    pink: '#855684',
    leaf: '#578d74',
    tomato: '#9c1d16',
    sky: '#1eabcb',
    lilac: '#624bb6',
    mint: '#88bd40',
    peach: '#b6a58d',
    teal: '#792e52',
    clay: '#ab5a02',
    olive: '#5a1d66',
  },
  d: {
    marigold: '#dba509',
    cobalt: '#2a3c9f',
    pink: '#9b5380',
    leaf: '#006e47',
    tomato: '#a43409',
    sky: '#67a5d0',
    lilac: '#865fc8',
    mint: '#98af7a',
    peach: '#9b8d84',
    teal: '#153e43',
    clay: '#632f0c',
    olive: '#309345',
  },
  x: {
    clay: '#af7d46',
    sky: '#709bc4',
    lilac: '#8261cc',
    mint: '#a0b398',
    peach: '#988d86',
    teal: '#184440',
    marigold: '#d79801',
    pink: '#985480',
    leaf: '#006f49',
    tomato: '#a33709',
    cobalt: '#2c3ea2',
    olive: '#4c3400',
  },
};
const PLUM = '#2a1524',
  CLOTH = '#17131a',
  CREAM = '#e6ddd2',
  WINDOW = '#ffd27a';
let night = false;
/** Night mode: from now on every board is in the darker fabrics. See night-mode.js. */
export const dim = on => {
  night = on;
};
export const BLACK = '#0f0d0e';
export const LOOKS = [
  ['q', 'Quilt', 'The normal board. Every color has its own pattern.'],
  ['e', 'Candy', 'The normal board in brighter colors.'],
  [
    'd',
    'Clear',
    'Strong colors, a pattern on every color, thick lines and big crosses. The easiest to see, also if you’re color-blind.',
  ],
  ['c', 'Dark', 'A crossed square goes dark, so you see what is left.'],
  ['b', 'Soft', 'A crossed square turns pale.'],
  ['a', 'Bright', 'Every square keeps its color.'],
];
export const inks = look => (night ? NIGHT[look] || NIGHT.x : { q: QUILT, e: CANDY, d: CLEAR }[look] || HEX);
/** Patches with round corners and a seam between them, and crosses that lie on the fabric. */
export const sewn = look => look === 'q' || look === 'e';
// Eleven prints: an ink, and a texture that no other patch on the sheet has.
export const PRINT = [
  ['marigold', 'dots'],
  ['cobalt', 'up'],
  ['pink', 'check'],
  ['leaf', 'across'],
  ['tomato', 'spots'],
  ['sky', 'down'],
  ['lilac', 'grid'],
  ['mint', 'ring'],
  ['peach', 'tall'],
  ['teal', 'plus'],
  ['clay', 'none'],
  ['olive', 'dots'],
];
const TEX = {
  // one 20 unit tile, half a square
  dots: '<circle cx="5" cy="5" r="2"/><circle cx="15" cy="15" r="2"/>',
  up: '<path d="M-2 12L12-2M-2 22L22-2M8 22L22 8" stroke-width="2.4"/>',
  check: '<path d="M0 0h10v10H0zM10 10h10v10H10z"/>',
  across: '<path d="M0 5h20M0 15h20" stroke-width="3"/>',
  spots: '<circle cx="10" cy="10" r="5.5"/>',
  down: '<path d="M-2 8L12 22M-2-2L22 22M8-2L22 12" stroke-width="2.4"/>',
  grid: '<path d="M0 10h20M10 0v20" stroke-width="2.2"/>',
  ring: '<circle cx="10" cy="10" r="5.5" fill="none" stroke-width="2.6"/>',
  tall: '<path d="M5 0v20M15 0v20" stroke-width="3"/>',
  plus: '<path d="M10 5v10M5 10h10" stroke-width="2.8"/>',
};

/* ---------- how different two inks look, in the worst case of five kinds of eyes ---------- */
const EYES = [
  [1, 0, 0, 0, 1, 0, 0, 0, 1],
  [0.1523, 1.0526, -0.2049, 0.1145, 0.7863, 0.0992, -0.0039, -0.0481, 1.052],
  [0.3673, 0.8606, -0.228, 0.2801, 0.6725, 0.0474, -0.0118, 0.0429, 0.9689],
  [1.2555, -0.0767, -0.1788, -0.0784, 0.9308, 0.1476, 0.0047, 0.6914, 0.3039],
  [0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722],
];
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const light = h =>
  rgb(h).map(v => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
const times = (m, v) => [0, 3, 6].map(i => Math.max(0, m[i] * v[0] + m[i + 1] * v[1] + m[i + 2] * v[2]));
const lab = v => {
  const c = times([0.4122, 0.5363, 0.0515, 0.2119, 0.6807, 0.1074, 0.0883, 0.2817, 0.63], v).map(Math.cbrt);
  return [
    [0.2105, 0.7936, -0.0041],
    [1.978, -2.4286, 0.4506],
    [0.0259, 0.7828, -0.8087],
  ].map(r => r[0] * c[0] + r[1] * c[1] + r[2] * c[2]);
};
/** How light an ink is, 0 to 1. */
export const shade = h => {
  const [r, g, b] = light(h);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const gap = (a, b) => {
  const d = EYES.map(m => {
    const x = lab(times(m, light(a))),
      y = lab(times(m, light(b)));
    return 100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
  });
  return Math.min(d[0], d[1], d[2], d[3], d[4] * 1.6 + 5);
};
/** Two colors mixed, `k` of the first. Worked out here because older iPhones have no color-mix(). */
const mix = (a, b, k) => {
  const x = rgb(a),
    y = rgb(b);
  return (
    '#' +
    x
      .map((v, i) =>
        Math.round(v * k + y[i] * (1 - k))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
};

const costs = {}; // per set of inks: what it costs to put two prints side by side, once for all boards
const costOf = look =>
  (costs[('qed'.includes(look) ? look : 'x') + night] ??= PRINT.map(([a]) =>
    Float64Array.from(PRINT, ([b]) => (a === b ? 1e6 : (10 / gap(inks(look)[a], inks(look)[b])) ** 4)),
  ));

/** Number of the patch each square belongs to, 0 to n-1. */
export const patchesOf = r => {
  const ids = [...new Set(r)].sort(),
    at = Object.fromEntries(ids.map((c, i) => [c, i]));
  return Uint8Array.from(r, c => at[c]);
};

/** Picks a print for every patch, so that neighbours look as different as they can. */
export function choosePrints(n, patch, look) {
  const pair = new Set(),
    W = costOf(look);
  for (let i = 0; i < n * n; i++) {
    const a = patch[i],
      r = i % n < n - 1 ? patch[i + 1] : a,
      d = i < n * n - n ? patch[i + n] : a;
    if (r !== a) pair.add(Math.min(a, r) * 16 + Math.max(a, r));
    if (d !== a) pair.add(Math.min(a, d) * 16 + Math.max(a, d));
  }
  const near = Array.from({ length: PRINT.length }, () => []);
  for (const p of pair) {
    near[p >> 4].push(p & 15);
    near[p & 15].push(p >> 4);
  }
  const part = (q, a, b) => {
    let c = 0;
    for (const k of near[a]) c += W[q[a]][q[k]];
    for (const k of near[b]) if (k !== a) c += W[q[b]][q[k]];
    return c;
  }; // only what a swap of a and b can change
  let best = null,
    low = Infinity;
  const M = Math.max(11, n); // the twelfth print is only for a Big quilt
  for (const [k, o] of n > 11
    ? [
        [1, 0],
        [5, 1],
        [11, 2],
      ]
    : [
        [1, 0],
        [3, 1],
        [7, 2],
      ]) {
    const q = Array.from({ length: M }, (_, i) => (i * k + o) % M);
    for (let go = true, turns = 0; go && turns < 12; turns++) {
      go = false;
      for (let a = 0; a < n; a++)
        for (let b = a + 1; b < M; b++) {
          const was = part(q, a, b);
          [q[a], q[b]] = [q[b], q[a]];
          if (part(q, a, b) < was - 1e-9) go = true;
          else [q[a], q[b]] = [q[b], q[a]];
        }
    }
    let c = 0;
    for (const p of pair) c += W[q[p >> 4]][q[p & 15]];
    if (c < low) {
      low = c;
      best = q.slice(0, n);
    }
  }
  return best.map(k => PRINT[k]);
}

/** The colors a square of this ink needs: itself, and the ground and the mark once it is crossed off. */
export function tints(look, ink) {
  const c = inks(look)[ink];
  if (night) {
    // a Pepper who was found lights up her square, like a window
    const [ground, mark] = {
      d: [CLOTH, CREAM],
      c: [BLACK, c],
      b: [mix(c, BLACK, 0.3), mix(c, '#ffffff', 0.6)],
      a: [c, shade(c) < 0.16 ? mix(c, '#ffffff', 0.4) : mix(c, BLACK, 0.3)],
    }[look] || ['rgba(13,11,16,.22)', '#ffffff'];
    return { c, ground, mark, home: WINDOW, faint: mix(c, BLACK, 0.3) };
  }
  if (sewn(look))
    return {
      c,
      ground: 'rgba(42,21,36,.16)',
      mark: '#ffffff',
      home: mix(c, '#ffffff', 0.4),
      faint: mix(c, '#ffffff', 0.3),
    }; // the fabric shows through a crossed square
  const [ground, mark] = {
    d: ['#ffffff', BLACK],
    c: [BLACK, c],
    b: [mix(c, '#ffffff', 0.22), mix(c, BLACK, 0.72)],
    a: [c, mix(c, BLACK, 0.45)],
  }[look];
  return { c, ground, mark, home: look === 'd' ? mix(c, '#ffffff', 0.55) : c, faint: mix(c, '#ffffff', 0.14) };
}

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
    dark = k => shade(P[k]) < (night ? 0.16 : 0.3);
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
            const f = soft && !(night && dark(k)) ? PLUM : dark(k) ? '#fff' : BLACK;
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
    ink = look === 'c' ? '#8f898b' : BLACK; // on the dark board black lines would vanish
  const lines = `<path d="${thin}" stroke="${BLACK}" stroke-opacity=".38" stroke-width="${n > 9 ? 1.1 : 0.8}"/><path d="${thick}M0 0h${N}v${N}h-${N}z" fill="none" stroke="${ink}" stroke-width="${key}" stroke-linecap="square"/>`;
  return { box: `0 0 ${N} ${N}`, art, lines };
}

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
        light = shade(P[n]) >= (night ? 0.16 : 0.3),
        f = soft && !(night && !light) ? PLUM : !light ? '#fff' : BLACK;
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
      : `<path d="${l}M0 0h160v120H0z" fill="none" stroke="${look === 'c' ? '#8f898b' : BLACK}" stroke-width="${look === 'd' ? 6 : 4}"/>`
  }</svg>`;
}
