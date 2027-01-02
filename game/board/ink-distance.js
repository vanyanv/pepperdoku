// How light an ink is, and how different two of them look to any kind of eyes. For choosePrints() in board-prints.js.
import { rgbOf } from '../lib/colors.js';

/** Normal sight, no red, no green, no blue, no color at all: what each makes of red, green and blue light. */
const EYES = [
  [1, 0, 0, 0, 1, 0, 0, 0, 1],
  [0.1523, 1.0526, -0.2049, 0.1145, 0.7863, 0.0992, -0.0039, -0.0481, 1.052],
  [0.3673, 0.8606, -0.228, 0.2801, 0.6725, 0.0474, -0.0118, 0.0429, 0.9689],
  [1.2555, -0.0767, -0.1788, -0.0784, 0.9308, 0.1476, 0.0047, 0.6914, 0.3039],
  [0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722],
];
/** #hex as red, green and blue light, 0 to 1. */
const light = h =>
  rgbOf(h).map(v => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
const times = (m, v) => [0, 3, 6].map(i => Math.max(0, m[i] * v[0] + m[i + 1] * v[1] + m[i + 2] * v[2]));
/** Light as Oklab, where the same distance looks the same to the eye. */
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
/** How different two inks look, in the worst case of five kinds of eyes. */
export const gap = (a, b) => {
  const d = EYES.map(m => {
    const x = lab(times(m, light(a))),
      y = lab(times(m, light(b)));
    return 100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
  });
  return Math.min(d[0], d[1], d[2], d[3], d[4] * 1.6 + 5);
};
