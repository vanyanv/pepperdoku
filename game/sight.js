/**
 * How a board looks: four styles, eleven prints and the inks behind them. No game rules, no DOM.
 * The Clear board has its own, deeper inks. Neighbouring patches get the pair of inks that stays furthest apart
 * with red, green, blue or no color vision, and every patch also has a print of its own, so color is never the only clue.
 */
const CLEAR = { marigold: '#ffc21a', cobalt: '#2f56e0', pink: '#ff8cc4', leaf: '#1c9a55', tomato: '#e8431f', sky: '#8fd0ff', lilac: '#a873f5', mint: '#cdf7a6', peach: '#ffc9a3', teal: '#0b6f78', clay: '#8a5230' };
const HEX = { clay: '#c08a5c', sky: '#a8d3ff', lilac: '#b78bff', mint: '#b9efb0', peach: '#ffc49b', teal: '#12b3a8', marigold: '#ffbe14', pink: '#ff8cbe', leaf: '#2fbf6b', tomato: '#ff5a36', cobalt: '#4f7dff' };
export const BLACK = '#0f0d0e';
export const LOOKS = [
  ['d', 'Clear', 'Strong colors, a print on every patch, thick lines and big crosses. The easiest to see, also if you’re color-blind.'],
  ['c', 'Lights out', 'A crossed square goes dark, so only what’s left is lit.'],
  ['b', 'Soft', 'A crossed square turns pale.'],
  ['a', 'Bright', 'Every square keeps its color.'],
];
export const inks = look => look === 'd' ? CLEAR : HEX;
// Eleven prints: an ink, and a texture that no other patch on the sheet has.
export const PRINT = [['marigold', 'dots'], ['cobalt', 'up'], ['pink', 'check'], ['leaf', 'across'], ['tomato', 'spots'], ['sky', 'down'], ['lilac', 'grid'], ['mint', 'ring'], ['peach', 'tall'], ['teal', 'plus'], ['clay', 'none']];
const TEX = { // one 20 unit tile, half a square
  dots: '<circle cx="5" cy="5" r="2"/><circle cx="15" cy="15" r="2"/>', up: '<path d="M-2 12L12-2M-2 22L22-2M8 22L22 8" stroke-width="2.4"/>', check: '<path d="M0 0h10v10H0zM10 10h10v10H10z"/>', across: '<path d="M0 5h20M0 15h20" stroke-width="3"/>',
  spots: '<circle cx="10" cy="10" r="5.5"/>', down: '<path d="M-2 8L12 22M-2-2L22 22M8-2L22 12" stroke-width="2.4"/>', grid: '<path d="M0 10h20M10 0v20" stroke-width="2.2"/>', ring: '<circle cx="10" cy="10" r="5.5" fill="none" stroke-width="2.6"/>', tall: '<path d="M5 0v20M15 0v20" stroke-width="3"/>', plus: '<path d="M10 5v10M5 10h10" stroke-width="2.8"/>',
};

/* ---------- how different two inks look, in the worst case of five kinds of eyes ---------- */
const EYES = [[1, 0, 0, 0, 1, 0, 0, 0, 1], [.1523, 1.0526, -.2049, .1145, .7863, .0992, -.0039, -.0481, 1.052], [.3673, .8606, -.228, .2801, .6725, .0474, -.0118, .0429, .9689], [1.2555, -.0767, -.1788, -.0784, .9308, .1476, .0047, .6914, .3039], [.2126, .7152, .0722, .2126, .7152, .0722, .2126, .7152, .0722]];
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const light = h => rgb(h).map(v => { const c = v / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
const times = (m, v) => [0, 3, 6].map(i => Math.max(0, m[i] * v[0] + m[i + 1] * v[1] + m[i + 2] * v[2]));
const lab = v => { const c = times([.4122, .5363, .0515, .2119, .6807, .1074, .0883, .2817, .63], v).map(Math.cbrt); return [[.2105, .7936, -.0041], [1.978, -2.4286, .4506], [.0259, .7828, -.8087]].map(r => r[0] * c[0] + r[1] * c[1] + r[2] * c[2]); };
/** How light an ink is, 0 to 1. */
export const shade = h => { const [r, g, b] = light(h); return .2126 * r + .7152 * g + .0722 * b; };
export const gap = (a, b) => {
  const d = EYES.map(m => { const x = lab(times(m, light(a))), y = lab(times(m, light(b))); return 100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); });
  return Math.min(d[0], d[1], d[2], d[3], d[4] * 1.6 + 5);
};
/** Two colors mixed, `k` of the first. Worked out here because older iPhones have no color-mix(). */
const mix = (a, b, k) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v * k + y[i] * (1 - k)).toString(16).padStart(2, '0')).join(''); };

const costs = {}; // per set of inks: what it costs to put two prints side by side, once for all boards
const costOf = look => costs[look === 'd' ? 'd' : 'x'] ??= PRINT.map(([a]) => Float64Array.from(PRINT, ([b]) => a === b ? 1e6 : (10 / gap(inks(look)[a], inks(look)[b])) ** 4));

/** Number of the patch each square belongs to, 0 to n-1. */
export const patchesOf = r => { const ids = [...new Set(r)].sort(), at = Object.fromEntries(ids.map((c, i) => [c, i])); return Uint8Array.from(r, c => at[c]); };

/** Picks a print for every patch, so that neighbours look as different as they can. */
export function choosePrints(n, patch, look) {
  const pair = new Set(), W = costOf(look);
  for (let i = 0; i < n * n; i++) { const a = patch[i], r = i % n < n - 1 ? patch[i + 1] : a, d = i < n * n - n ? patch[i + n] : a; if (r !== a) pair.add(Math.min(a, r) * 16 + Math.max(a, r)); if (d !== a) pair.add(Math.min(a, d) * 16 + Math.max(a, d)); }
  const near = Array.from({ length: 11 }, () => []); for (const p of pair) { near[p >> 4].push(p & 15); near[p & 15].push(p >> 4); }
  const part = (q, a, b) => { let c = 0; for (const k of near[a]) c += W[q[a]][q[k]]; for (const k of near[b]) if (k !== a) c += W[q[b]][q[k]]; return c; }; // only what a swap of a and b can change
  let best = null, low = Infinity;
  for (const [k, o] of [[1, 0], [3, 1], [7, 2]]) {
    const q = PRINT.map((_, i) => (i * k + o) % 11);
    for (let go = true, turns = 0; go && turns < 12; turns++) { go = false; for (let a = 0; a < n; a++) for (let b = a + 1; b < 11; b++) { const was = part(q, a, b); [q[a], q[b]] = [q[b], q[a]]; if (part(q, a, b) < was - 1e-9) go = true; else [q[a], q[b]] = [q[b], q[a]]; } }
    let c = 0; for (const p of pair) c += W[q[p >> 4]][q[p & 15]]; if (c < low) { low = c; best = q.slice(0, n); }
  }
  return best.map(k => PRINT[k]);
}

/** The colors a square of this ink needs: itself, and the ground and the mark once it is crossed off. */
export function tints(look, ink) {
  const c = inks(look)[ink]; const [ground, mark] = { d: ['#ffffff', BLACK], c: [BLACK, c], b: [mix(c, '#ffffff', .22), mix(c, BLACK, .72)], a: [c, mix(c, BLACK, .45)] }[look];
  return { c, ground, mark, home: look === 'd' ? mix(c, '#ffffff', .55) : c, faint: mix(c, '#ffffff', .14) };
}

/** The board as two drawings: the printed patches, and the lines on top. Drawn once when a board starts or its style changes. */
export function printed(n, patch, look, prints, pattern) {
  const S = 40, N = n * S, by = Array.from({ length: n }, () => ''), P = inks(look), dark = k => shade(P[k]) < .3; let thick = '', thin = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n;) { const p = patch[y * n + x]; let w = 1; while (x + w < n && patch[y * n + x + w] === p) w++; by[p] += `M${x * S} ${y * S}h${w * S}v${S}h-${w * S}z`; x += w; } // runs, so there is less to draw
  for (let i = 0; i < n * n; i++) { const x = i % n, y = i / n | 0;
    if (x < n - 1) { const s = `M${(x + 1) * S} ${y * S}v${S}`; patch[i + 1] !== patch[i] ? thick += s : thin += s; } if (y < n - 1) { const s = `M${x * S} ${(y + 1) * S}h${S}`; patch[i + n] !== patch[i] ? thick += s : thin += s; } }
  const defs = pattern ? prints.map(([k, t], p) => { if (t === 'none') return ''; const f = dark(k) ? '#fff' : BLACK; return `<pattern id="t${p}" width="20" height="20" patternUnits="userSpaceOnUse"><g fill="${t === 'ring' ? 'none' : f}" stroke="${f}" stroke-width="0">${TEX[t]}</g></pattern>`; }).join('') : '';
  const art = `<defs>${defs}</defs>` + by.map((d, p) => `<path d="${d}" fill="${P[prints[p][0]]}" stroke="${P[prints[p][0]]}" stroke-width=".6"/>`).join('')
    + (pattern ? by.map((d, p) => prints[p][1] === 'none' ? '' : `<path d="${d}" fill="url(#t${p})" opacity="${dark(prints[p][0]) ? .675 : .5}"/>`).join('') : '');
  const key = (n > 9 ? 5 : n > 7 ? 4.6 : 3.8) * (look === 'd' ? 1.7 : 1), ink = look === 'c' ? '#8f898b' : BLACK; // on the dark board black lines would vanish
  const lines = `<path d="${thin}" stroke="${BLACK}" stroke-opacity=".38" stroke-width="${n > 9 ? 1.1 : .8}"/><path d="${thick}M0 0h${N}v${N}h-${N}z" fill="none" stroke="${ink}" stroke-width="${key}" stroke-linecap="square"/>`;
  return { box: `0 0 ${N} ${N}`, art, lines };
}

let made = 0;
/** A corner of a board in one of the styles, for the picker. `face` is the picture of a found Pepper. */
export function sample(look, pattern, face) {
  const P = inks(look), R = 'aabbacbbdccc', M = 'x.x.xpx..x.x', C = { a: 'marigold', b: 'cobalt', c: 'pink', d: 'leaf' }, id = `q${++made}`; let o = '', l = '', t = '';
  for (let i = 0; i < 12; i++) {
    const x = i % 4 * 40, y = (i >> 2) * 40, k = tints(look, C[R[i]]), v = M[i];
    o += `<rect x="${x}" y="${y}" width="40.5" height="40.5" fill="${v === 'x' ? k.ground : k.c}"/>`; if (pattern && v !== 'x') o += `<rect x="${x}" y="${y}" width="40" height="40" fill="url(#${id}${R[i]})" opacity=".5"/>`;
    if (v === 'x') o += look === 'c' ? `<rect x="${x + 14}" y="${y + 14}" width="12" height="12" fill="${k.mark}"/>` : `<path d="M${x + 11} ${y + 11}l18 18m0-18l-18 18" stroke="${k.mark}" stroke-width="${look === 'd' ? 6.5 : 4}"/>`; if (v === 'p') o += `<image href="${face}" x="${x + 1}" y="${y + 1}" width="38" height="38"/>`;
    if (i % 4 < 3 && R[i] !== R[i + 1]) l += `M${x + 40} ${y}v40`; if (i < 8 && R[i] !== R[i + 4]) l += `M${x} ${y + 40}h40`;
  }
  if (pattern) for (const r of 'abcd') { const [n, x] = PRINT.find(q => q[0] === C[r]), f = shade(P[n]) < .3 ? '#fff' : BLACK; t += `<pattern id="${id}${r}" width="20" height="20" patternUnits="userSpaceOnUse"><g fill="${f}" stroke="${f}" stroke-width="0">${TEX[x]}</g></pattern>`; }
  return `<svg viewBox="0 0 160 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>${t}</defs><rect width="160" height="120" fill="${BLACK}"/>${o}<path d="${l}M0 0h160v120H0z" fill="none" stroke="${look === 'c' ? '#8f898b' : BLACK}" stroke-width="${look === 'd' ? 6 : 4}"/></svg>`;
}
