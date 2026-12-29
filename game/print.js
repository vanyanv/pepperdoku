// Prints a card the player owns, on the phone: draws its inks and its plate (red = foil, green = height, blue = where she may step over the print)
// in two canvases. 1000 x 1400 units, the same drawing language as tools/plates.js. Nothing is loaded but the font (Anybody).
const K = '#0f0d0e', W = '#fff', LIME = '#dcec3a';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), box = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}Z`, P2 = d => new Path2D(d);
const EARS = (x, y, w, h, e = 96) => `M${x} ${y + h}V${y}L${x + 26} ${y - e}Q${x + 120} ${y - e * .72} ${x + 210} ${y}H${x + w - 210}Q${x + w - 120} ${y - e * .72} ${x + w - 26} ${y - e}L${x + w} ${y}V${y + h}Z`;
export const mixInk = (a, b, t) => { const c = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = c(a), y = c(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
/** the die-cut top edge, in card widths from the middle: the same two lines as topOf in card.js */
const topOf = (s, a) => { if (s === 'ears') return a < .405 ? .575 + .115 * clamp((a - .2) / .205, 0, 1) ** 1.22 : .69 - (a - .405) * 1.55; const c = a < .1175 ? 0 : a < .3525 ? .235 : .47, k = a < .1175 ? .685 : a < .3525 ? .65 : .685; return .56 + (k - .56) * clamp(1 - Math.abs(a - c) / .1175, 0, 1) ** 1.35; };
/** the outline of a card, moved inwards by i */
export function outline(shape, i = 0) {
  if (shape === 'pillow') { const r = 110 - i, x = 100 + i, y = 140 + i, X = 900 - i, Y = 1260 - i; return `M${x + r} ${y}H${X - r}A${r} ${r} 0 0 1 ${X} ${y + r}V${Y - r}A${r} ${r} 0 0 1 ${X - r} ${Y}H${x + r}A${r} ${r} 0 0 1 ${x} ${Y - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`; }
  if (shape === 'plaque') { const r = 62 + i * .55, a = i, b = 1000 - i, c = 1400 - i; return `M${r + a * .45} ${a}H${b - r * 1 - a * .45 + a * .0}A${r} ${r} 0 0 0 ${b} ${r + a * .45}V${c - r - a * .45}A${r} ${r} 0 0 0 ${b - r - a * .45} ${c}H${r + a * 1.45}A${r} ${r} 0 0 0 ${a} ${c - r - a * .45}V${r + a * 1.45}A${r} ${r} 0 0 0 ${r + a * 1.45} ${a}Z`; }
  if (shape === 'tag') return `M${157 + i * .42} ${i}H${843 - i * .42}L${1000 - i} ${157 + i * .42}V${1400 - i}H${i}V${157 + i * .42}Z`;
  if (shape === 'ears' || shape === 'crown') { const T = []; for (let k = 0; k <= 200; k++) T.push(700 - topOf(shape, Math.abs(k / 200 - .5)) * 1000); let d = `M${i} 1366`; for (let k = 0; k <= 200; k++) { const X = k * 5; if (X < i || X > 1000 - i) continue; let y = T[k] + i; for (let j = Math.ceil((X - i) / 5); j * 5 <= X + i; j++) if (T[j] !== undefined) y = Math.max(y, T[j] + Math.sqrt(Math.max(0, i * i - (j * 5 - X) ** 2))); d += `L${X} ${y.toFixed(1)}`; } return d + `L${1000 - i} 1366Q${1000 - i} ${1400 - i} ${966 - i * .3} ${1400 - i}H${34 + i * .3}Q${i} ${1400 - i} ${i} 1366Z`; }
  const r = Math.max(4, 34 - i), a = i, b = 1000 - i, c = 1400 - i; return `M${a + r} ${a}H${b - r}Q${b} ${a} ${b} ${a + r}V${c - r}Q${b} ${c} ${b - r} ${c}H${a + r}Q${a} ${c} ${a} ${c - r}V${a + r}Q${a} ${a} ${a + r} ${a}Z`;
}
const WD = [['ultra-condensed', 50], ['extra-condensed', 62.5], ['condensed', 75], ['semi-condensed', 87.5], ['normal', 100], ['semi-expanded', 112.5], ['expanded', 125], ['extra-expanded', 150]];

function pen(I, M) {
  const col = (f, h) => `rgb(${Math.round(f * 255)},${Math.round(h * 255)},0)`, both = f => { f(I, 0); f(M, 1); };
  const p = {
    shape(d, ink, foil = 0, h = .5, o = 0, oh = h, rule = 'nonzero') { const q = P2(d); both((c, m) => { c.fillStyle = m ? col(foil, h) : ink; c.fill(q, rule); if (o) { c.lineWidth = o; c.lineJoin = 'miter'; c.miterLimit = 3; c.strokeStyle = m ? col(0, oh) : K; c.stroke(q); } }); },
    line(d, ink, w, foil = 0, h = 0, dash) { const q = P2(d); both((c, m) => { c.lineWidth = w; c.lineJoin = 'round'; c.lineCap = dash ? 'round' : 'butt'; c.setLineDash(dash || []); c.strokeStyle = m ? col(foil, h) : ink; c.stroke(q); c.setLineDash([]); }); },
    /** where she may step over the print */
    step(d) { M.globalCompositeOperation = 'lighter'; M.fillStyle = '#00f'; M.fill(P2(d)); M.globalCompositeOperation = 'source-over'; },
    inside(d, f, rule = 'nonzero') { both(c => { c.save(); c.clip(P2(d), rule); }); f(); both(c => c.restore()); },
    move(x, y, r, s, f) { both(c => { c.save(); c.translate(x, y); c.rotate(r); c.scale(s, s); }); f(); both(c => c.restore()); },
    /** the steps of the width axis a canvas knows; what is missing is a stretch of a few percent */
    wide(t, size, wd, wt) { I.font = `${wt} ${wd} 100px Anybody`; return I.measureText(t).width * size / 100; },
    fit(t, w, size, wt = 900, lo = 50, hi = 150) { const l = WD.filter(a => a[1] >= lo - 6 && a[1] <= hi + 6); let b = null; for (const [k, v] of l) { const n = p.wide(t, size, k, wt); if (!b || Math.abs(Math.log(w / n)) < Math.abs(Math.log(w / b.n))) b = { k, n, v }; } const s = w / b.n; if (s < .93) return { k: b.k, size: size * s, sx: 1 }; return { k: b.k, size, sx: Math.min(s, 1.09) }; },
    text(t, x, y, f, wt, ink, { foil = 0, h = 0, o = 0, oh = h, a = 'left' } = {}) { both((c, m) => { c.save(); c.translate(x, y); c.scale(f.sx || 1, 1); c.font = `${wt} ${f.k} ${f.size}px Anybody`; c.textAlign = a; if (o) { c.lineWidth = o; c.lineJoin = 'miter'; c.miterLimit = 3; c.strokeStyle = m ? col(0, oh) : K; c.strokeText(t, 0, 0); } if (ink) { c.fillStyle = m ? col(foil, h) : ink; c.fillText(t, 0, 0); } c.restore(); }); }
  };
  return p;
}
/** a name in one or two even lines */
export const two = (n, max = 13) => { const w = n.split(' '); return w.length < 2 || n.length <= max ? [n] : w.slice(1).map((_, i) => [w.slice(0, i + 1).join(' '), w.slice(i + 1).join(' ')]).sort((a, b) => Math.abs(a[0].length - a[1].length) - Math.abs(b[0].length - b[1].length))[0]; };
function name(p, l, x, w, base, size, ink, foil, o = 24, h = .95, a = 'left', under = 9e3) { let y = base; const r = []; for (const t of [...l].reverse()) { const f = p.fit(t, w, size); if (!r.length && /[gjpqyQ,;]/.test(t)) y = Math.min(y, under - f.size * .25); r.push([t, y, f]); y -= f.size * .84; } if (o) for (const [t, yy, f] of r) p.text(t, x, yy, f, 900, null, { o, oh: h * .55, a }); for (const [t, yy, f] of r) p.text(t, x, yy, f, 900, ink, { foil, h, a }); return y; }
function story(p, t, x, w, base, size, ink, gap = 1.1, a = 'left') {
  if (!t) return; const wt = 750, W = (s, k = 'condensed') => p.wide(s, size, k, wt), put = (s, y, f) => p.text(s, x, y, f, wt, ink, { h: .3, a }); if (W(t) <= w) { const f = p.fit(t, w, size, wt, 62, 87); return put(t, base, { ...f, sx: Math.min(1, f.sx) }); }
  const ws = t.split(' '); let b = null; for (let i = 1; i < ws.length; i++) { const u = ws.slice(0, i).join(' '), v = ws.slice(i).join(' '), m = Math.max(W(u), W(v)) - (/[.,!?]$/.test(u) ? 60 : 0); if (!b || m < b.m) b = { m, u, v }; }
  const f = p.fit(W(b.u) > W(b.v) ? b.u : b.v, w, size, wt, 50, 87), g = { ...f, sx: Math.min(1, f.sx) }; put(b.u, base - f.size * gap, g); put(b.v, base, g);
}
/** Pepper looks over an edge: the wider her eyes, the rarer */
function peek(p, r, x, y, s, eye = LIME, rim) {
  const q = (a, b) => `${x + a * s} ${y - b * s}`, head = `M${q(-1.02, 0)}C${q(-1.1, .5)} ${q(-.98, .8)} ${q(-.93, 1.02)}L${q(-.86, 1.72)}L${q(-.74, 1.58)}Q${q(-.5, 1.42)} ${q(-.34, 1.2)}Q${q(0, 1.1)} ${q(.34, 1.2)}Q${q(.5, 1.42)} ${q(.74, 1.58)}L${q(.86, 1.72)}L${q(.93, 1.02)}C${q(.98, .8)} ${q(1.1, .5)} ${q(1.02, 0)}Z`;
  if (rim) p.line(head, rim, 14, .9, .5); p.shape(head, K, 0, .75); for (const k of [-1, 1]) lid(p, r, x + k * .47 * s, y - .62 * s, s, eye);
}
function lid(p, r, x, y, s, eye) {
  const e = (a, b) => `${x + a * s} ${y - b * s}`; if (r === 0) { for (const [X, Y, R, c, f] of [[0, 0, .25, eye, .8], [0, 0, .185, K, 0], [-.07, .08, .07, W, 0]]) p.shape(ring(x + X * s, y - Y * s, R * s), c, f, 1); return; }
  if (r === 1) { p.line(`M${e(-.26, .02)}Q${e(0, -.22)} ${e(.26, .06)}`, eye, s * .1, .8, 1, [9999]); return; }
  const H = r === 2 ? .16 : r === 3 ? .27 : .36; p.shape(`M${e(-.33, -.06)}Q${e(-.05, H * 1.5)} ${e(.34, .1)}Q${e(.12, -H * 1.25)} ${e(-.33, -.06)}Z`, eye, r > 2 ? 1 : .8, 1);
  if (r === 5) { let d = ''; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, R = i % 2 ? .07 : .24; d += (i ? 'L' : 'M') + e(Math.sin(a) * R + .01, Math.cos(a) * R + .02); } p.shape(d + 'Z', K, 0, .6); }
  else { const rx = s * (r === 2 ? .07 : r === 3 ? .09 : .1), ry = s * H * .62; p.shape(`M${x - rx} ${y - .02 * s}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`, K, 0, .6); }
}
const CROWN = [[500, 20, 20], [265, 55, 18], [735, 55, 18], [28, 24, 20], [972, 24, 20]], ring = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
/** big eyes, wide open. The pupils are drawn by card.js: they follow the light */
export const BIG = { x: 500, y: 1096, s: 206 };
function bigEyes(p, ink, { x, y, s } = BIG, star) { for (const k of [-1, 1]) { const X = x + k * .52 * s, e = (a, b) => `${X + a * s * k} ${y - b * s}`, d = `M${e(-.40, -.10)}C${e(-.26, .18)} ${e(.02, .36)} ${e(.24, .30)}C${e(.40, .25)} ${e(.44, .10)} ${e(.40, -.02)}C${e(.30, -.26)} ${e(-.12, -.30)} ${e(-.40, -.10)}Z`; p.shape(d, ink, .75, 1); p.step(d); if (star) { let q = ''; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, R = i % 2 ? .07 : .25; q += (i ? 'L' : 'M') + `${X + Math.sin(a) * R * s} ${y - Math.cos(a) * R * s}`; } p.shape(q + 'Z', K, 0, .6); } } }

// One small sign for each pack. All of them wear her ears. Drawn in a circle of 100 around 0,0: the sign, then what is cut out of it.
const HEAD = 'M-70 6C-72 -14 -68 -28 -66 -36L-62 -82L-22 -56Q0 -61 22 -56L62 -82L66 -36C68 -28 72 -14 70 6C66 48 36 66 0 66S-66 48 -70 6Z', cutl = (d, w) => [d, w];
const flake = [0, 60, 120].map(a => { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180), q = (x, y) => `${(x * c - y * s).toFixed(1)} ${(x * s + y * c + 4).toFixed(1)}`; return `M${q(0, -44)}L${q(0, 44)}` + [-1, 1].map(k => `M${q(-14, k * 40)}L${q(0, k * 25)}L${q(14, k * 40)}`).join(''); }).join('');
export const SIGNS = [
  { d: HEAD, cut: [[flake, 9]] },                                                                                                  // Snowed In: a snowflake in her head
  { d: 'M-12 -62H12V-48A62 62 0 1 1 -12 -48ZM-56 -18L-54 -74L-18 -48ZM56 -18L54 -74L18 -48Z', cut: [['M-60 6L-36 24L-12 6L12 24L36 6L60 24', 11]], ring: 'M-9 -66a9 11 0 1 1 18 0' }, // Christmas: a bauble
  { d: 'M0 -80L40 36H-40ZM-78 66C-78 40 -62 30 -40 36H40C62 30 78 40 78 66ZM-76 60L-74 4L-36 34ZM76 60L74 4L36 34ZM-15 -76a15 15 0 1 0 30 0a15 15 0 1 0 -30 0Z', cut: [['M-19 -20L24 0M-32 14L34 30', 10]] }, // The Day After: a party hat
  { d: 'M-60 8a60 60 0 1 0 120 0a60 60 0 1 0 -120 0ZM-56 -12L-54 -76L-14 -48ZM56 -12L54 -76L14 -48Z', cut: [['M-50 -14Q0 -34 48 34M-58 14Q-14 -8 26 60M-28 -40Q34 -30 58 8', 9]], ring: 'M30 60Q60 84 88 62' }, // Classic: a ball of yarn
  { d: 'M-46 -26C-48 -42 -46 -54 -45 -60L-42 -90L-15 -72Q0 -75 15 -72L42 -90L45 -60C46 -54 48 -42 46 -26C44 -6 30 8 12 12V34H40V54H12V64H32V82H-12V12C-30 8 -44 -6 -46 -26Z', cut: [['M0 -44V-20', 17]] }, // Deluxe: a key
  { d: 'M-60 -20C-60 22 -26 34 -20 46H20C26 34 60 22 60 -20A60 56 0 0 0 -60 -20ZM-58 -26L-54 -86L-16 -64ZM58 -26L54 -86L16 -64ZM-19 58H19L15 86H-15Z', cut: [['M-22 -72Q-38 -14 -10 44M22 -72Q38 -14 10 44', 9]] }, // World Tour: a balloon
  { d: 'M0 -88L21 -28H84L34 10L52 70L0 34L-52 70L-34 10L-84 -28H-21Z', cut: [['M-17 -8V6M17 -8V6', 11]] },                          // Make Believe: a star that looks back
  { d: 'M-46 -44L-44 -84L-16 -60H16L44 -84L46 -44V-18C46 12 26 28 10 34V52H34V72H-34V52H-10V34C-26 28 -46 12 -46 -18Z', cut: [], ring: 'M-46 -38H-76C-76 -6 -60 8 -40 8M46 -38H76C76 -6 60 8 40 8' } // Won by playing: a cup
];
/** pack -1 (won by playing) has the last sign */
export function sign(p, pack, x, y, s, ink, bg, foil = 0, h = .5, bfoil = 0) { const g = SIGNS.at(pack); p.move(x, y, 0, s / 100, () => { if (g.ring) p.line(g.ring, ink, 12, foil, h); p.shape(g.d, ink, foil, h); for (const [d, w] of g.cut) p.line(d, bg, w, bfoil, h * .4); }); }
function seal(p, c, x, y, r, face, ink, foil = 0) { let d = ''; for (let i = 0; i < 40; i++) { const a = i / 40 * 6.2832, R = i % 2 ? r * .9 : r; d += (i ? 'L' : 'M') + (x + Math.sin(a) * R).toFixed(1) + ' ' + (y + Math.cos(a) * R).toFixed(1); } p.shape(d + 'Z', face, foil, .15, 9, .5); sign(p, c.pack, x, y + 3, r * .68, ink, face, 0, .5, foil); }
const rays = (x, y, n, turn = 0) => { let d = ''; for (let i = 0; i < n; i++) { const a = (i + turn) / n * 6.2832, b = a + 3.1416 / n; d += `M${x} ${y}L${x + Math.sin(a) * 1700} ${y - Math.cos(a) * 1700}L${x + Math.sin(b) * 1700} ${y - Math.cos(b) * 1700}Z`; } return d; };
const frame = d => box(-5, -5, 1010, 1410) + d; // everything but the window
/** which pack it is from, and its number */
const from = (p, c, X, y, ink, s = 31, left = 0) => { const t = [c.from, c.rank === 'Mega rare' ? '' : c.no].filter(Boolean).join(' '), w = Math.min(300, X - left - 18); p.text(t, X, y, { ...p.fit(t, w, s, 850, 50, 87), sx: 1 }, 850, ink, { h: .3, a: 'right' }); };
const lines = c => two(c.name, 13);

/** How rare it is, in the same corner of every card: one to three paws, one to three stars, one or two crowns, and the word. [mark, how many] */
const OVAL = (x, y, a, b) => `M${x - a} ${y}a${a} ${b} 0 1 0 ${2 * a} 0a${a} ${b} 0 1 0 ${-2 * a} 0Z`, STAR = 'M' + Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5, r = i % 2 ? 23 : 50; return `${(Math.sin(a) * r).toFixed(1)} ${(4 - Math.cos(a) * r).toFixed(1)}`; }).join('L') + 'Z';
const MARK = {
  paw: ['M0 -8C-18 -8 -34 12 -34 27C-34 38 -26 43 -16 43C-9 43 -6 40 0 40S9 43 16 43C26 43 34 38 34 27C34 12 18 -8 0 -8Z' + OVAL(-39, -5, 11, 15) + OVAL(-15, -29, 12, 17) + OVAL(15, -29, 12, 17) + OVAL(39, -5, 11, 15), '#fff', 0],
  star: [STAR, '#ffd02e', .9], crown: ['M-48 38V-26L-22 0L0 -42L22 0L48 -26V38Z', '#ffd02e', 1], heart: ['M0 42C-62 -2 -46 -44 -20 -40C-8 -38 -2 -30 0 -22C2 -30 8 -38 20 -40C46 -44 62 -2 0 42Z', '#ff8cbe', .6]
}, RANK = { Regular: ['paw', 1], Rare: ['paw', 2], 'Super rare': ['paw', 3], 'Full art': ['star', 1], Legendary: ['star', 2], Gold: ['star', 3], 'Ultra rare': ['crown', 1], 'Mega rare': ['crown', 2], Baby: ['heart', 1] };
/** x: its left side, y: its middle, h: how high. rim: a line around it, on dark ground */
function rarity(p, c, x, y, h = 70, rim) {
  const [m, n] = RANK[c.rank], [d, ink, foil] = MARK[m], word = c.rank === 'Baby' ? 'Secret baby' : c.rank, f = { k: 'normal', size: h * .56 }, step = h * .74, w = h * .3 + n * step + h * .12 + p.wide(word, f.size, f.k, 900) + h * .38;
  p.shape(`M${x + h / 2} ${y - h / 2}H${x + w - h / 2}a${h / 2} ${h / 2} 0 0 1 0 ${h}H${x + h / 2}a${h / 2} ${h / 2} 0 0 1 0 ${-h}Z`, K, 0, .8); if (rim) p.line(`M${x + h / 2} ${y - h / 2}H${x + w - h / 2}a${h / 2} ${h / 2} 0 0 1 0 ${h}H${x + h / 2}a${h / 2} ${h / 2} 0 0 1 0 ${-h}Z`, rim, 5, .8, .8);
  for (let i = 0; i < n; i++) p.move(x + h * .3 + step * (i + .5), y, 0, h * .0066, () => p.shape(d, ink, foil, 1)); p.text(word, x + h * .3 + n * step + h * .12, y + f.size * .35, f, 900, W, { h: 1 }); return x + w;
}
const KINDS = {
  regular(p, c) { // colored paper, a window with her ears, and she is asleep
    const w = EARS(78, 158, 844, 800), l = lines(c); p.shape(frame(w), c.ink, 0, .5, 0, .5, 'evenodd'); p.line(w, K, 13, 0, .22); p.line(outline('', 7), K, 14, 0, .3);
    seal(p, c, 868, 884, 82, W, K); name(p, l, 74, 852, l.length > 1 ? 1176 : 1160, l.length > 1 ? 120 : 158, K, 0, 0, .1, 'left', 1198); story(p, c.line, 76, 690, 1284, 43, K); { const e = rarity(p, c, 70, 1337); from(p, c, 768, 1348, K, 31, e); } peek(p, 1, 878, 1404, 86);
  },
  rare(p, c) { // the same, struck in metal
    const w = EARS(82, 162, 836, 792), l = lines(c); p.shape(frame(w), c.ink, .95, .4, 0, .4, 'evenodd'); p.inside(frame(EARS(58, 144, 884, 834, 106)), () => p.shape(rays(500, 560, 30), mixInk(c.ink, W, .32), .95, .62), 'evenodd');
    p.line(EARS(64, 148, 872, 824, 104), W, 13, 1, .85); p.line(EARS(52, 138, 896, 846, 110), K, 5, 0, .3); p.line(w, K, 14, 0, .22); p.line(outline('', 7), K, 14, 0, .3); p.line(outline('', 24), W, 13, 1, .9); p.line(outline('', 34), K, 5, 0, .4);
    p.shape(box(36, 1014, 928, 350), c.ink, .55, .4); seal(p, c, 862, 880, 82, W, K, 1); name(p, l, 74, 852, l.length > 1 ? 1166 : 1152, l.length > 1 ? 118 : 158, W, .75, 26, .95, 'left', 1184); story(p, c.line, 76, 690, 1272, 42, K); { const e = rarity(p, c, 70, 1322, 66); from(p, c, 766, 1333, K, 31, e); } peek(p, 2, 872, 1370, 84);
  },
  super(p, c) { // she climbs out
    const w = EARS(92, 196, 816, 760), l = lines(c); p.shape(frame(w), c.ink, .7, .4, 0, .4, 'evenodd'); p.inside(frame(w), () => p.shape(rays(500, 620, 18, .25), W, 1, .4), 'evenodd');
    p.line(w, K, 34, 0, .22); p.line(w, c.ink, 12, 1, .4); p.line(outline('', 7), K, 14, 0, .3); p.shape(`M-5 1405V1050L1005 1010V1405Z`, K, 0, .4); p.line('M-5 1050L1005 1010', c.ink, 13, 1, .4);
    p.step(box(16, 16, 968, 1090)); name(p, l, 60, 880, l.length > 1 ? 1176 : 1160, l.length > 1 ? 128 : 168, W, .7, 28, 1, 'left', 1196); story(p, c.line, 62, 690, 1286, 43, W); { const e = rarity(p, c, 54, 1339, 70, c.ink); from(p, c, 762, 1350, c.ink, 31, e); } peek(p, 3, 878, 1404, 92, LIME, c.ink); p.line(outline('', 7), K, 14, 0, .3);
  },
  full(p, c) { // no frame at all: the picture is the card
    const y = 1142, l = lines(c); p.shape(box(-5, y, 1010, 260), c.ink, .3, .4); p.shape(box(-5, y - 7, 1010, 14), K, 0, .4); p.line(`M-5 ${y + 17}H1005`, W, 6, 1, .6); if (!c.join) p.line(outline('', 5), K, 10, 0, .3);
    name(p, l, 46, 880, y + 34, l.length > 1 ? 118 : 138, W, .6, 26, .95, 'left', c.line ? 1202 : 1290); story(p, c.line, 48, 690, 1294, 41, K); { const e = rarity(p, c, 42, 1342, 70); from(p, c, 762, 1353, K, 31, e); } peek(p, 3, 880, 1404, 92);
  },
  legendary(p, c) { // a frame of her own: metal, lacquer, and her ears in all of it
    const w = EARS(50, 134, 900, 1300, 92), l = lines(c); p.shape(frame(w), K, 0, .5, 0, .5, 'evenodd');
    p.inside(frame(w), () => p.shape(rays(500, 640, 110), mixInk(c.ink, K, .35), 1, .8), 'evenodd'); p.line(w, K, 50, 0, .3); p.line(w, c.ink, 26, 1, .95); p.line(w, K, 9, 0, .3); p.line(outline('', 7), K, 14, 0, .3); p.line(outline('', 19), c.ink, 11, 1, .95); p.line(outline('', 29), K, 9, 0, .3);
    const g = 'M338 66L372 38H628L662 66L628 94H372Z'; p.shape(g, c.ink, 1, .9, 9, .3); { const f = p.fit('Legendary', 200, 40, 900, 75, 112); p.text('Legendary', 500, 80, { ...f, sx: 1 }, 900, K, { h: .3, a: 'center' }); }
    p.shape('M-5 1405V1186Q500 1204 1005 1186V1405Z', K, 0, .5); p.line('M-5 1186Q500 1204 1005 1186', c.ink, 12, 1, .95);
    name(p, l, 56, 888, 1172, l.length > 1 ? 118 : 150, c.ink, 1, 28, 1, 'left', 1190); story(p, c.line, 58, 690, 1292, 40, W); { const e = rarity(p, c, 50, 1342, 70, c.ink); from(p, c, 756, 1353, c.ink, 31, e); } peek(p, 4, 872, 1404, 96, LIME, c.ink); p.line(outline('', 7), K, 14, 0, .3);
  },
  gold(p, c) { // one piece of gold
    const w = EARS(98, 178, 804, 800, 88), l = lines(c), G = '#eab63c', D = '#8a5a06', H = '#fff0b4'; p.shape(frame(w), G, 1, .45, 0, .45, 'evenodd');
    p.inside(frame(EARS(74, 162, 852, 840, 98)), () => { p.shape(rays(500, 590, 72), '#d79f25', 1, .62); }, 'evenodd');
    p.shape(outline('plaque', 0) + outline('plaque', 34), G, 1, .9, 0, .9, 'evenodd'); p.line(outline('plaque', 5), D, 10, 1, .3); p.line(outline('plaque', 38), D, 6, 1, .1); p.line(EARS(82, 168, 836, 824, 95), H, 20, 1, 1); p.line(EARS(68, 158, 864, 844, 101), D, 5, 1, .1); p.line(w, D, 13, 1, .05);
    p.shape(box(70, 1016, 860, 312), G, 1, .5); p.line(box(70, 1016, 860, 312), D, 6, 1, .1); seal(p, c, 850, 896, 84, H, D, 1);
    name(p, l, 104, 792, l.length > 1 ? 1164 : 1146, l.length > 1 ? 92 : 140, K, 0, 0, 1, 'left', 1166); story(p, c.line, 106, 640, 1242, 36, K); { const e = rarity(p, c, 98, 1288, 58); from(p, c, 736, 1298, K, 27, e); } peek(p, 4, 836, 1326, 78, LIME);
  },
  baby(p, c) { // small, round, soft. Nobody knew it was in there
    const PK = '#ffc2dc', w = 'M196 560C178 440 184 380 206 342C206 280 214 226 232 196C288 206 336 236 364 264Q500 238 636 264C664 236 712 206 768 196C786 226 794 280 794 342C816 380 822 440 804 560C800 730 690 830 500 830S200 730 196 560Z', l = two(c.name, 12); p.shape(frame(w), PK, .22, .5, 0, .5, 'evenodd');
    p.line(w, K, 40, 0, .3); p.line(w, W, 22, 1, .9); p.line(outline('pillow', 6), K, 12, 0, .2); p.line(outline('pillow', 34), W, 8, 0, 1, [22, 17]);
    name(p, l, 500, 610, l.length > 1 ? 1034 : 1006, l.length > 1 ? 104 : 124, K, 0, 0, .1, 'center', 1056); story(p, c.line, 500, 620, l.length > 1 ? 1134 : 1122, 38, K, 1.08, 'center');
    rarity(p, c, 172, 1194, 58); sign(p, c.pack, 540, 1194, 28, K, PK); peek(p, 0, 740, 1258, 62);
  },
  ultra(p, c) { // the card is a cat. She looks at the light
    const o = outline('ears', 0), l = two(c.name, 20), Y = 990; p.shape(frame(outline('ears', 40)), c.ink, 1, .5, 0, .5, 'evenodd'); p.line(outline('ears', 41), K, 13, 0, .3); p.line(outline('ears', 6), K, 13, 0, .25);
    const b = `M28 1372V${Y + 10}C180 ${Y - 26} 330 ${Y - 14} 500 ${Y + 6}C670 ${Y - 14} 820 ${Y - 26} 972 ${Y + 10}V1372Z`; p.shape(b, K, 0, .5); p.line(`M40 ${Y + 10}C180 ${Y - 26} 330 ${Y - 14} 500 ${Y + 6}C670 ${Y - 14} 820 ${Y - 26} 960 ${Y + 10}`, c.ink, 11, 1, .9);
    p.step(`M10 120V${Y - 40}H990V120L960 20L760 110H240L40 20Z`); bigEyes(p, LIME); for (const k of [-1, 1]) for (const [a, q] of [[1070, 1058], [1100, 1104], [1130, 1150]]) p.line(`M${500 + k * 258} ${a}L${500 + k * 420} ${q}`, c.ink, 6, 1, .8);
    name(p, l, 500, 850, 1222, 88, c.ink, 1, 0, 1, 'center', 1230); story(p, c.line, 500, 850, 1294, 33, W, 1.06, 'center'); { const e = rarity(p, c, 62, 1334, 58, c.ink); from(p, c, 924, 1344, W, 27, e); } p.shape(o + outline('ears', 26), c.ink, 1, .6, 0, .6, 'evenodd'); p.line(outline('ears', 6), K, 13, 0, .25);
  },
  mega(p, c) { // a crown
    const w = `M54 1405V236Q500 150 946 236V1405Z`, G = '#efb233', D = '#9a6408', H = '#fff3c2'; p.shape(frame(w), G, 1, .5, 0, .5, 'evenodd'); p.inside(frame(w), () => p.shape(rays(500, 700, 110), '#dd9716', 1, .7), 'evenodd');
    p.line(w, K, 34, 0, .3); p.line(w, H, 14, 1, 1); p.line(outline('crown', 7), K, 14, 0, .3); p.line(outline('crown', 22), H, 8, 1, 1);
    for (const [x, y, q] of CROWN) { p.shape(ring(x, y, q), H, 1, 1); p.line(ring(x, y, q - 4), K, 8, 0, .3); }
    for (const [x, y, s, i] of [[500, 118, 30, LIME], [265, 138, 24, c.ink], [735, 138, 24, c.ink], [58, 124, 19, LIME], [942, 124, 19, LIME]]) { const d = `M${x} ${y - s * 1.35}Q${x + s * 1.3} ${y - s * .2} ${x} ${y + s * 1.35}Q${x - s * 1.3} ${y - s * .2} ${x} ${y - s * 1.35}Z`; p.shape(d, i, 1, 1, 9, .3); p.line(`M${x} ${y - s * .8}V${y + s * .8}`, K, s * .22, 0, .7); }
    p.shape('M-5 1405V1160Q500 1104 1005 1160V1405Z', K, 0, .5); p.line('M-5 1160Q500 1104 1005 1160', H, 16, 1, 1); p.line('M-5 1182Q500 1126 1005 1182', c.ink, 5, 1, .9);
    name(p, [c.name], 500, 760, 1218, 184, G, 1, 30, 1, 'center', 1250); story(p, c.line, 500, 860, 1312, 36, W, 1.08, 'center'); { const e = rarity(p, c, 40, 1350, 64, G); from(p, c, 940, 1361, G, 31, e); } { const s = { x: 500, y: 1354, s: 58 }; bigEyes(p, LIME, s, true); }
    p.line(outline('crown', 7), K, 14, 0, .3);
  },
  tag(p, c) { // the clothes tag: paper, then metal, then a room, then lacquer, then ears, then a crown
    const r = c.step, sh = c.shape, o = outline(sh, 0), low = K, lab = r > 2 ? K : r ? c.ink : W, ink = r > 2 ? c.ink : K, y = 1078, x = 62, w = 876, h = 262, G = r === 5 ? '#efb233' : c.ink;
    if (r === 5) { const w = 'M40 1360V268Q500 206 960 268V1360Z'; p.shape(frame(w), G, 1, .5, 0, .5, 'evenodd'); p.inside(frame(w), () => p.shape(rays(500, 700, 110), '#dd9716', 1, .7), 'evenodd'); p.line(w, K, 28, 0, .3); p.line(w, '#fff3c2', 11, 1, 1); p.line(outline(sh, 22), '#fff3c2', 7, 1, 1); for (const [x, y, q] of CROWN) { p.shape(ring(x, y, q), '#fff3c2', 1, 1); p.line(ring(x, y, q - 4), K, 8, 0, .3); } }
    else if (r > 2) { const i = r > 3 ? 36 : 30; p.shape(frame(outline(sh, i)), G, 1, .5, 0, .5, 'evenodd'); if (r === 3) p.inside(frame(outline(sh, i)), () => p.shape(rays(500, 700, 100), mixInk(G, K, .2), 1, .75), 'evenodd'); p.line(outline(sh, i), K, 12, 0, .3); p.line(outline(sh, i + 11), W, 7, 1, .9); }
    else if (r) p.line(outline(sh, 24), r === 2 ? W : c.ink, r === 2 ? 11 : 9, 1, .8); else p.line(outline(sh, 28), W, 7, 0, .8, [20, 15]);
    p.line(outline(sh, 7), low, 14, 0, .3); if (r > 1) p.step(box(16, 16, 968, 1070));
    if (r === 5) for (const [X, Y, s, i] of [[265, 146, 24, LIME], [735, 146, 24, LIME], [60, 128, 18, c.ink], [940, 128, 18, c.ink]]) { p.shape(`M${X} ${Y - s * 1.35}Q${X + s * 1.3} ${Y - s * .2} ${X} ${Y + s * 1.35}Q${X - s * 1.3} ${Y - s * .2} ${X} ${Y - s * 1.35}Z`, i, 1, 1, 9, .3); p.line(`M${X} ${Y - s * .8}V${Y + s * .8}`, K, s * .22, 0, .7); }
    p.shape(box(x, y, w, h), lab, r === 1 || r === 2 ? .7 : 0, .62, 11, .3); if (r > 2) p.line(box(x + 3, y + 3, w - 6, h - 6), G, 8, 1, .9); p.line(box(x + 15, y + 15, w - 30, h - 30), r > 2 ? G : r ? W : c.ink, 6, r ? 1 : 0, 1, [20, 12]);
    const f = p.fit(c.name, 790, 94, 900, 50, 128); p.text(c.name, x + 42, y + (/[gjpqy]/.test(c.name) ? 88 : 96), f, 900, r > 2 ? G : K, { h: .9, foil: r > 2 ? 1 : 0 }); story(p, c.line, x + 42, 640, y + 176, 34, r > 2 ? W : K, 1.04); { const e = rarity(p, c, x + 32, y + 215, 54, r > 2 ? G : null); from(p, c, x + 690, y + 225, r > 2 ? G : K, 26, e); } peek(p, [1, 2, 3, 4, 4, 5][r], x + w - 104, y + h - 16, 62, LIME, r > 2 ? G : null);
  },
  back(p, c) { // Pepper from behind. Her tail asks the question
    const Q = 'http://www.w3.org/2000/svg', path = d => { const e = document.createElementNS(Q, 'path'); e.setAttribute('d', d); return e; };
    p.shape(box(-5, -5, 1010, 1410), LIME, .3, .3); p.shape(rays(640, 420, 44), '#c6d81c', .85, .5); const cat = () => {
    const T = 'M470 1235C700 1230 800 1130 800 990C800 850 700 760 720 620C735 520 830 470 830 350C830 230 740 170 640 170C545 170 490 235 490 318', B = 'M330 640C330 640 322 520 268 470C250 560 246 600 236 640C196 690 184 750 200 810C170 860 176 900 190 930C120 1010 104 1160 140 1250C160 1290 220 1304 380 1304S600 1290 620 1250C656 1160 640 1010 570 930C584 900 590 860 560 810C576 750 564 690 524 640C514 600 510 560 492 470C438 520 430 640 430 640Q380 618 330 640Z';
    const thick = (n = 0) => p.line(T, K, 190, 0, .5, n ? [n, 9999] : [9999]); thick(); p.shape(fur(path(T), 78, 128, 120), K, 0, .5); p.shape(B, LIME, .3, .3); p.line(B, LIME, 40, .3, .3); thick(250); p.shape(B, K, 0, .85); p.shape(fur(path(B), 0, 30, 150, 1), K, 0, .5);
    for (const d of ['M236 905Q380 968 524 905', 'M196 1240C170 1140 196 1040 250 985', 'M564 1240C590 1140 564 1040 510 985', 'M286 520Q300 560 306 610', 'M474 520Q460 560 454 610']) p.line(d, LIME, 9, 1, 1, [9999]);
    const t = path(T), L = t.getTotalLength(), a = L * .3, s = (L - a) / 9; for (let k = 0; k < 9; k++) { let d = ''; for (let i = 0; i <= 12; i++) { const q = t.getPointAtLength(a + k * s + (s - 52) * i / 12); d += (i ? 'L' : 'M') + q.x.toFixed(1) + ' ' + q.y.toFixed(1); } p.line(d, LIME, 17, 1, 1, [9999]); } };
    c.shape ? p.move(500, 740, 0, c.shape === 'pillow' ? .72 : .86, () => p.move(-500, -700, 0, 1, cat)) : cat(); p.line(outline(c.shape, 7), K, 14, 0, .3); p.line(outline(c.shape, 24), W, 7, 1, .9);
  }
};
function fur(e, r, R, n, one) { const L = e.getTotalLength(); let s = ''; for (let i = 0; i < n; i++) { const u = L * (one ? i / n : .1 + .9 * i / n), a = e.getPointAtLength(u), b = e.getPointAtLength(Math.min(L, u + 4)), m = Math.hypot(b.x - a.x, b.y - a.y); if (m < 1) continue; const tx = (b.x - a.x) / m, ty = (b.y - a.y) / m; for (const q of one ? [1] : [-1, 1]) { const rn = v => { const w = Math.sin(v * 127.1 + q * 31.7) * 43758.5; return w - Math.floor(w); }, f = r + (R - r) * (.35 + 1.1 * rn(i + 1)), k = one ? -1 : 1; s += `M${a.x - tx * 22 - q * k * ty * r} ${a.y - ty * 22 + q * k * tx * r}L${a.x + tx * (26 + 34 * rn(i + 9)) - q * k * ty * f} ${a.y + ty * (26 + 34 * rn(i + 9)) + q * k * tx * f}L${a.x + tx * 22 - q * k * ty * r} ${a.y + ty * 22 + q * k * tx * r}Z`; } } return s; }

const FONT = "900 40px Anybody"; let ready = null;
/** the font has to be there first: the game has it already, a page on its own gives its address */
export const font = url => ready ||= (async () => { try { if (url && ![...document.fonts].some(f => /anybody/i.test(f.family))) document.fonts.add(new FontFace('Anybody', `url(${url}) format('woff2')`, { weight: '100 900', stretch: '50% 150%' })); await Promise.all(WD.map(w => document.fonts.load(`900 ${w[0]} 40px Anybody`, 'Pepper'))); } catch { } })();
/** both plates of a card. k = dots for each unit */
export function print(c, k = 1) {
  const mk = s => { const e = document.createElement('canvas'); e.width = Math.round(1000 * s); e.height = Math.round(1400 * s); const x = e.getContext('2d'); x.scale(s, s); x.lineJoin = 'round'; return [e, x]; }, [ink, I] = mk(k), [mask, M] = mk(k * .72); M.fillStyle = '#000'; M.fillRect(0, 0, 1000, 1400); KINDS[c.print](pen(I, M), c); return { ink, mask };
}
