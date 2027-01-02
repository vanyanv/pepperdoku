// Her eyes: they say how rare a card is. The wider awake she is, the rarer.
import { BLACK, LIME } from '../data/inks.js';
import { WHITE, circle } from './print-shapes.js';

/** A pupil that is a star. place: (a, b) => a point, in parts of the eye */
function star(place, outer) {
  let d = '';
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4,
      r = i % 2 ? 0.07 : outer;
    d += (i ? 'L' : 'M') + place(Math.sin(angle) * r, Math.cos(angle) * r);
  }
  return d + 'Z';
}

/** Pepper looks over an edge. r: how wide awake she is, see drawEye; rim: the color of a line around her head */
export function drawPeek(p, r, x, y, s, eye = LIME, rim) {
  const q = (a, b) => `${x + a * s} ${y - b * s}`,
    head = `M${q(-1.02, 0)}C${q(-1.1, 0.5)} ${q(-0.98, 0.8)} ${q(-0.93, 1.02)}L${q(-0.86, 1.72)}L${q(-0.74, 1.58)}Q${q(-0.5, 1.42)} ${q(-0.34, 1.2)}Q${q(0, 1.1)} ${q(0.34, 1.2)}Q${q(0.5, 1.42)} ${q(0.74, 1.58)}L${q(0.86, 1.72)}L${q(0.93, 1.02)}C${q(0.98, 0.8)} ${q(1.1, 0.5)} ${q(1.02, 0)}Z`;
  if (rim) p.line(head, rim, 14, 0.9, 0.5);
  p.shape(head, BLACK, 0, 0.75);
  for (const k of [-1, 1]) drawEye(p, r, x + k * 0.47 * s, y - 0.62 * s, s, eye);
}

/**
 * One eye. r: 0 round, like a kitten, 1 asleep, 2 to 4 wider and wider, 5 with a star in it. o: with an outline
 */
export function drawEye(p, r, x, y, s, eye, o) {
  const e = (a, b) => `${x + a * s} ${y - b * s}`;
  if (r === 0) {
    for (const [X, Y, R, c, f] of [
      [0, 0, 0.25, eye, 0.8],
      [0, 0, 0.185, BLACK, 0],
      [-0.07, 0.08, 0.07, WHITE, 0],
    ])
      p.shape(circle(x + X * s, y - Y * s, R * s), c, f, 1);
    return;
  }
  if (r === 1) {
    p.line(`M${e(-0.26, 0.02)}Q${e(0, -0.22)} ${e(0.26, 0.06)}`, eye, s * 0.1, 0.8, 1, [9999]);
    return;
  }
  const H = r === 2 ? 0.16 : r === 3 ? 0.27 : 0.36;
  p.shape(
    `M${e(-0.33, -0.06)}Q${e(-0.05, H * 1.5)} ${e(0.34, 0.1)}Q${e(0.12, -H * 1.25)} ${e(-0.33, -0.06)}Z`,
    eye,
    r > 2 ? 1 : 0.8,
    1,
    o ? 9 : 0,
    0.7,
  );
  if (r === 5)
    p.shape(
      star((a, b) => e(a + 0.01, b + 0.02), 0.24),
      BLACK,
      0,
      0.6,
    );
  else {
    const rx = s * (r === 2 ? 0.07 : r === 3 ? 0.09 : 0.1),
      ry = s * H * 0.62;
    p.shape(`M${x - rx} ${y - 0.02 * s}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`, BLACK, 0, 0.6);
  }
}

/** Big eyes with stars in them, wide open: for a card that is a crown. */
export function drawBigEyes(p, ink, x, y, s) {
  for (const k of [-1, 1]) {
    const X = x + k * 0.52 * s,
      e = (a, b) => `${X + a * s * k} ${y - b * s}`,
      d = `M${e(-0.4, -0.1)}C${e(-0.26, 0.18)} ${e(0.02, 0.36)} ${e(0.24, 0.3)}C${e(0.4, 0.25)} ${e(0.44, 0.1)} ${e(0.4, -0.02)}C${e(0.3, -0.26)} ${e(-0.12, -0.3)} ${e(-0.4, -0.1)}Z`;
    p.shape(d, ink, 0.75, 1);
    p.step(d);
    p.shape(
      star((a, b) => `${X + a * s} ${y - b * s}`, 0.25),
      BLACK,
      0,
      0.6,
    );
  }
}
