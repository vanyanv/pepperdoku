// How an outfit is printed: as the tag on new clothes. The more precious, the less it is paper: metal, a room, lacquer, ears, and at last a crown.
import { mixColors } from '../lib/colors.js';
import { GOLD, GOLD_RAYS, GOLD_SHINE, drawCrownBalls, drawStone } from './print-crown.js';
import { drawPeek } from './print-eyes.js';
import { BLACK, LIME } from '../data/inks.js';
import { WHITE, aroundWindow, outline, rays, rectangle } from './print-shapes.js';
import { drawSign } from './print-signs.js';
import { drawStory } from './print-words.js';

/** p: a pen of print-pen.js, c: the card. c.step: how rare, 0 to 5 */
export function printTag(p, c) {
  const r = c.step,
    sh = c.shape,
    lab = r > 2 ? BLACK : r ? c.ink : WHITE,
    y = 1078,
    x = 62,
    w = 876,
    h = 262,
    G = r === 5 ? GOLD : c.ink;
  if (r === 5) {
    const w = 'M40 1360V268Q500 206 960 268V1360Z';
    p.shape(aroundWindow(w), G, 1, 0.5, 0, 0.5, 'evenodd');
    p.inside(aroundWindow(w), () => p.shape(rays(500, 700, 110), GOLD_RAYS, 1, 0.7), 'evenodd');
    p.line(w, BLACK, 28, 0, 0.3);
    p.line(w, GOLD_SHINE, 11, 1, 1);
    p.line(outline(sh, 22), GOLD_SHINE, 7, 1, 1);
    drawCrownBalls(p, GOLD_SHINE);
  } else if (r > 2) {
    const i = r > 3 ? 36 : 30;
    p.shape(aroundWindow(outline(sh, i)), G, 1, 0.5, 0, 0.5, 'evenodd');
    if (r === 3)
      p.inside(
        aroundWindow(outline(sh, i)),
        () => p.shape(rays(500, 700, 100), mixColors(G, BLACK, 0.2), 1, 0.75),
        'evenodd',
      );
    p.line(outline(sh, i), BLACK, 12, 0, 0.3);
    p.line(outline(sh, i + 11), WHITE, 7, 1, 0.9);
  } else if (r) p.line(outline(sh, 24), r === 2 ? WHITE : c.ink, r === 2 ? 11 : 9, 1, 0.8);
  else p.line(outline(sh, 28), WHITE, 7, 0, 0.8, [20, 15]);
  p.line(outline(sh, 7), BLACK, 14, 0, 0.3);
  if (r > 1) p.step(rectangle(16, 16, 968, 1070));
  if (r === 5)
    for (const [X, Y, s, i] of [
      [265, 146, 24, LIME],
      [735, 146, 24, LIME],
      [60, 128, 18, c.ink],
      [940, 128, 18, c.ink],
    ])
      drawStone(p, X, Y, s, i);
  p.shape(rectangle(x, y, w, h), lab, r === 1 || r === 2 ? 0.7 : 0, 0.62, 11, 0.3);
  if (r > 2) p.line(rectangle(x + 3, y + 3, w - 6, h - 6), G, 8, 1, 0.9);
  p.line(rectangle(x + 15, y + 15, w - 30, h - 30), r > 2 ? G : r ? WHITE : c.ink, 6, r ? 1 : 0, 1, [20, 12]);
  const f = p.fit(c.name, 790, 94, 900, 50, 128);
  p.text(c.name, x + 42, y + (/[gjpqy]/.test(c.name) ? 88 : 96), f, 900, r > 2 ? G : BLACK, {
    h: 0.9,
    foil: r > 2 ? 1 : 0,
  });
  drawStory(p, c.line, x + 42, 640, y + 176, 34, r > 2 ? WHITE : BLACK, 1.04);
  p.text(c.from, x + 92, y + 230, { k: 'semi-condensed', size: 30 }, 850, r > 2 ? G : BLACK, { h: 0.3 });
  drawSign(p, c.pack, x + 60, y + 219, 24, r > 2 ? G : BLACK, lab, r > 2 ? 1 : 0);
  drawPeek(p, [1, 2, 3, 4, 4, 5][r], x + w - 104, y + h - 16, 62, LIME, r > 2 ? G : null);
}
