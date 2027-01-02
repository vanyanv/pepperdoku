// Shapes that are printed on cards, as path texts. A card is 1000 x 1400 units.
import { clamp } from '../lib/math.js';

/** The inks that all cards share. */
export const BLACK = '#0f0d0e',
  WHITE = '#fff',
  LIME = '#dcec3a';

export const rectangle = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}Z`;
export const circle = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

/** Pepper's head from the front, in a circle of 100 around 0, 0. */
export const PEPPER_HEAD =
  'M-70 6C-72 -14 -68 -28 -66 -36L-62 -82L-22 -56Q0 -61 22 -56L62 -82L66 -36C68 -28 72 -14 70 6C66 48 36 66 0 66S-66 48 -70 6Z';

/** Everything but the window. Fill it with the rule 'evenodd'. */
export const aroundWindow = window => rectangle(-5, -5, 1010, 1410) + window;

/** A window with her ears on top. e: how high they are */
export const earsWindow = (x, y, w, h, e = 96) =>
  `M${x} ${y + h}V${y}L${x + 26} ${y - e}Q${x + 120} ${y - e * 0.72} ${x + 210} ${y}H${x + w - 210}Q${x + w - 120} ${y - e * 0.72} ${x + w - 26} ${y - e}L${x + w} ${y}V${y + h}Z`;

/** n rays from one point, over the whole card. */
export const rays = (x, y, n) => {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832,
      b = a + 3.1416 / n;
    d += `M${x} ${y}L${x + Math.sin(a) * 1700} ${y - Math.cos(a) * 1700}L${x + Math.sin(b) * 1700} ${y - Math.cos(b) * 1700}Z`;
  }
  return d;
};

/** A cut stone, s: half its width or so. */
export const gem = (x, y, s) =>
  `M${x} ${y - s * 1.35}Q${x + s * 1.3} ${y - s * 0.2} ${x} ${y + s * 1.35}Q${x - s * 1.3} ${y - s * 0.2} ${x} ${y - s * 1.35}Z`;

/** The die-cut top edge of ears and crown, in card widths from the middle: the same two lines as topOf in card-shader.js. */
const topOf = (s, a) => {
  if (s === 'ears')
    return a < 0.405 ? 0.575 + 0.115 * clamp((a - 0.2) / 0.205, 0, 1) ** 1.22 : 0.69 - (a - 0.405) * 1.55;
  const c = a < 0.1175 ? 0 : a < 0.3525 ? 0.235 : 0.47,
    k = a < 0.1175 ? 0.685 : a < 0.3525 ? 0.65 : 0.685;
  return 0.56 + (k - 0.56) * clamp(1 - Math.abs(a - c) / 0.1175, 0, 1) ** 1.35;
};
/** The outline of a card, moved inwards by i. shape: see SHAPE in card-materials.js, '' for the usual one */
export function outline(shape, i = 0) {
  if (shape === 'pillow') {
    const r = 110 - i,
      x = 100 + i,
      y = 140 + i,
      X = 900 - i,
      Y = 1260 - i;
    return `M${x + r} ${y}H${X - r}A${r} ${r} 0 0 1 ${X} ${y + r}V${Y - r}A${r} ${r} 0 0 1 ${X - r} ${Y}H${x + r}A${r} ${r} 0 0 1 ${x} ${Y - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
  }
  if (shape === 'plaque') {
    const r = 62 + i * 0.55,
      a = i,
      b = 1000 - i,
      c = 1400 - i;
    return `M${r + a * 0.45} ${a}H${b - r * 1 - a * 0.45 + a * 0.0}A${r} ${r} 0 0 0 ${b} ${r + a * 0.45}V${c - r - a * 0.45}A${r} ${r} 0 0 0 ${b - r - a * 0.45} ${c}H${r + a * 1.45}A${r} ${r} 0 0 0 ${a} ${c - r - a * 0.45}V${r + a * 1.45}A${r} ${r} 0 0 0 ${r + a * 1.45} ${a}Z`;
  }
  if (shape === 'tag')
    return `M${157 + i * 0.42} ${i}H${843 - i * 0.42}L${1000 - i} ${157 + i * 0.42}V${1400 - i}H${i}V${157 + i * 0.42}Z`;
  if (shape === 'ears' || shape === 'crown') {
    const T = [];
    for (let k = 0; k <= 200; k++) T.push(700 - topOf(shape, Math.abs(k / 200 - 0.5)) * 1000);
    let d = `M${i} 1366`;
    for (let k = 0; k <= 200; k++) {
      const X = k * 5;
      if (X < i || X > 1000 - i) continue;
      let y = T[k] + i;
      for (let j = Math.ceil((X - i) / 5); j * 5 <= X + i; j++)
        if (T[j] !== undefined) y = Math.max(y, T[j] + Math.sqrt(Math.max(0, i * i - (j * 5 - X) ** 2)));
      d += `L${X} ${y.toFixed(1)}`;
    }
    return (
      d +
      `L${1000 - i} 1366Q${1000 - i} ${1400 - i} ${966 - i * 0.3} ${1400 - i}H${34 + i * 0.3}Q${i} ${1400 - i} ${i} 1366Z`
    );
  }
  const r = Math.max(4, 34 - i),
    a = i,
    b = 1000 - i,
    c = 1400 - i;
  return `M${a + r} ${a}H${b - r}Q${b} ${a} ${b} ${a + r}V${c - r}Q${b} ${c} ${b - r} ${c}H${a + r}Q${a} ${c} ${a} ${c - r}V${a + r}Q${a} ${a} ${a + r} ${a}Z`;
}
