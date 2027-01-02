// How the cards of the game are printed, one design for each kind. The rarer, the more is foil and the less is paper. Outfits: print-tag.js, the back: print-back.js.
// p: a pen of print-pen.js, c: the card, see data/prints-painted.js. Order matters: what comes later lies on top.
import { mixColors } from '../lib/colors.js';
import { GOLD, GOLD_RAYS, GOLD_SHINE, drawCrownBalls, drawStone } from './print-crown.js';
import { drawBigEyes, drawPeek } from './print-eyes.js';
import { BLACK, LIME } from '../data/inks.js';
import { WHITE, aroundWindow, earsWindow, outline, rays, rectangle } from './print-shapes.js';
import { drawSeal, drawSign } from './print-signs.js';
import { drawFoot, drawLabel, drawName, drawStory, splitName } from './print-words.js';

/** Colored paper, a window with her ears, and she is asleep. */
function regular(p, c) {
  const w = earsWindow(78, 158, 844, 800),
    l = splitName(c.name);
  p.shape(aroundWindow(w), c.ink, 0, 0.5, 0, 0.5, 'evenodd');
  p.line(w, BLACK, 13, 0, 0.22);
  p.line(outline('', 7), BLACK, 14, 0, 0.3);
  drawSeal(p, c, 868, 884, 82, WHITE, BLACK);
  drawName(p, l, 74, 852, l.length > 1 ? 1176 : 1160, l.length > 1 ? 120 : 158, BLACK, 0, 0, 0.1, 'left', 1198);
  drawStory(p, c.line, 76, 690, 1300, 43, BLACK);
  drawFoot(p, c, 76, 760, 1352, BLACK);
  drawPeek(p, 1, 878, 1404, 86);
}

/** The picture fills the card, inside a rim of foil. */
function rare(p, c) {
  const w = rectangle(34, 34, 932, 1300);
  p.shape(aroundWindow(w), c.ink, 1, 0.5, 0, 0.5, 'evenodd');
  p.line(w, BLACK, 9, 0, 0.2);
  drawFoot(p, c, 40, 960, 1379, BLACK, 33, 0.9);
  drawLabel(p, c, 2, c.ink, BLACK);
}

/** Black lacquer and a foil line. What is near comes out over it. */
function superRare(p, c) {
  const w = earsWindow(38, 104, 924, 1226, 60);
  p.shape(aroundWindow(w), BLACK, 0, 0.5, 0, 0.5, 'evenodd');
  p.inside(aroundWindow(w), () => p.shape(rays(500, 700, 90), mixColors(c.ink, BLACK, 0.3), 1, 0.75), 'evenodd');
  p.line(w, BLACK, 26, 0, 0.3);
  p.line(w, c.ink, 13, 1, 0.95);
  p.line(outline('', 6), BLACK, 12, 0, 0.3);
  p.line(outline('', 15), WHITE, 6, 1, 0.9);
  p.shape(rectangle(-5, 1336, 1010, 80), BLACK, 0, 0.4);
  drawFoot(p, c, 44, 956, 1379, c.ink, 33, 0.9);
  p.step(rectangle(12, 12, 976, 1090));
  drawLabel(p, c, 3, BLACK, c.ink, { o: c.ink, foil: 0, f: 1 });
}

/** The picture is the card. Only her name is on it. */
function full(p, c) {
  const l = splitName(c.name);
  if (!c.join) p.line(outline('', 5), BLACK, 10, 0, 0.3);
  drawName(p, l, 48, 904, 1330, l.length > 1 ? 112 : 128, WHITE, 0.8, 24, 0.95, 'left', 1346);
}

/** A frame of her own: metal, lacquer, and her ears in all of it. */
function legendary(p, c) {
  const w = earsWindow(46, 112, 908, 1300, 66),
    l = splitName(c.name),
    y = 1214;
  p.shape(aroundWindow(w), BLACK, 0, 0.5, 0, 0.5, 'evenodd');
  p.inside(aroundWindow(w), () => p.shape(rays(500, 640, 110), mixColors(c.ink, BLACK, 0.3), 1, 0.8), 'evenodd');
  p.line(w, BLACK, 40, 0, 0.3);
  p.line(w, c.ink, 20, 1, 0.95);
  p.line(w, BLACK, 6, 0, 0.3);
  p.line(outline('', 7), BLACK, 14, 0, 0.3);
  p.line(outline('', 19), c.ink, 11, 1, 0.95);
  p.shape(rectangle(-5, y, 1010, 180), BLACK, 0, 0.5);
  p.line(`M-5 ${y}H1005`, c.ink, 12, 1, 0.95);
  p.step(rectangle(16, 16, 968, 1010));
  drawName(p, l, 56, 888, 1190, l.length > 1 ? 118 : 140, c.ink, 1, 28, 1, 'left', 1206);
  drawStory(p, c.line, 60, 690, 1310, 40, WHITE);
  drawFoot(p, c, 60, 750, 1358, c.ink);
  drawPeek(p, 4, 872, 1404, 96, LIME, c.ink);
  p.line(outline('', 7), BLACK, 14, 0, 0.3);
}

/** One piece of gold. */
function gold(p, c) {
  const G = '#eab63c',
    D = '#8a5a06',
    H = '#fff0b4',
    w = outline('plaque', 62);
  p.shape(aroundWindow(w), G, 1, 0.5, 0, 0.5, 'evenodd');
  p.inside(aroundWindow(w), () => p.shape(rays(500, 700, 120), '#d79f25', 1, 0.8), 'evenodd');
  p.line(outline('plaque', 5), D, 10, 1, 0.3);
  p.line(outline('plaque', 24), H, 13, 1, 1);
  p.line(w, D, 24, 1, 0.2);
  p.line(outline('plaque', 52), H, 9, 1, 1);
  drawLabel(p, c, 4, G, BLACK, { x: 112, w: 776, b: 1322, o: H, foil: 1 });
}

/** Small, round, soft. Nobody knew it was in there. */
function baby(p, c) {
  const PK = '#ffc2dc',
    w =
      'M196 560C178 440 184 380 206 342C206 280 214 226 232 196C288 206 336 236 364 264Q500 238 636 264C664 236 712 206 768 196C786 226 794 280 794 342C816 380 822 440 804 560C800 730 690 830 500 830S200 730 196 560Z',
    l = splitName(c.name, 12);
  p.shape(aroundWindow(w), PK, 0.22, 0.5, 0, 0.5, 'evenodd');
  p.line(w, BLACK, 40, 0, 0.3);
  p.line(w, WHITE, 22, 1, 0.9);
  p.line(outline('pillow', 6), BLACK, 12, 0, 0.2);
  p.line(outline('pillow', 34), WHITE, 8, 0, 1, [22, 17]);
  drawName(p, l, 500, 610, l.length > 1 ? 1034 : 1006, l.length > 1 ? 104 : 124, BLACK, 0, 0, 0.1, 'center', 1056);
  drawStory(p, c.line, 500, 620, l.length > 1 ? 1134 : 1122, 38, BLACK, 1.08, 'center');
  drawSign(p, c.pack, 220, 1192, 34, BLACK, PK);
  drawPeek(p, 0, 740, 1258, 62);
}

/** The card is a cat. */
function ultra(p, c) {
  const o = outline('ears', 0),
    l = splitName(c.name, 14),
    y = 1222;
  p.shape(aroundWindow(outline('ears', 40)), c.ink, 1, 0.5, 0, 0.5, 'evenodd');
  p.line(outline('ears', 41), BLACK, 13, 0, 0.3);
  p.shape(`M28 1372V${y}H972V1372Z`, BLACK, 0, 0.5);
  p.line(`M40 ${y}H960`, c.ink, 11, 1, 0.9);
  p.step(`M10 120V${y - 180}H990V120L960 20L760 110H240L40 20Z`);
  drawName(p, l, 500, 850, 1198, l.length > 1 ? 118 : 146, c.ink, 1, 30, 1, 'center', 1214);
  drawStory(p, c.line, 500, 820, 1300, 37, WHITE, 1.08, 'center');
  drawFoot(p, c, 78, 922, 1346, c.ink, 29);
  p.shape(o + outline('ears', 26), c.ink, 1, 0.6, 0, 0.6, 'evenodd');
  p.line(outline('ears', 6), BLACK, 13, 0, 0.25);
}

/** The card is a crown. */
function mega(p, c) {
  const w = `M54 1405V236Q500 150 946 236V1405Z`;
  p.shape(aroundWindow(w), GOLD, 1, 0.5, 0, 0.5, 'evenodd');
  p.inside(aroundWindow(w), () => p.shape(rays(500, 700, 110), GOLD_RAYS, 1, 0.7), 'evenodd');
  p.line(w, BLACK, 34, 0, 0.3);
  p.line(w, GOLD_SHINE, 14, 1, 1);
  p.line(outline('crown', 7), BLACK, 14, 0, 0.3);
  p.line(outline('crown', 22), GOLD_SHINE, 8, 1, 1);
  drawCrownBalls(p, GOLD_SHINE);
  for (const [x, y, s, i] of [
    [500, 118, 30, LIME],
    [265, 138, 24, c.ink],
    [735, 138, 24, c.ink],
    [58, 124, 19, LIME],
    [942, 124, 19, LIME],
  ]) {
    drawStone(p, x, y, s, i);
  }
  p.shape('M-5 1405V1160Q500 1104 1005 1160V1405Z', BLACK, 0, 0.5);
  p.line('M-5 1160Q500 1104 1005 1160', GOLD_SHINE, 16, 1, 1);
  p.line('M-5 1182Q500 1126 1005 1182', c.ink, 5, 1, 0.9);
  drawName(p, [c.name], 500, 760, 1218, 184, GOLD, 1, 30, 1, 'center', 1250);
  drawStory(p, c.line, 500, 860, 1312, 36, WHITE, 1.08, 'center');
  p.text(c.from, 60, 1366, { k: 'semi-condensed', size: 30 }, 850, GOLD, { h: 0.8, foil: 1 });
  drawBigEyes(p, LIME, 500, 1354, 62);
  p.line(outline('crown', 7), BLACK, 14, 0, 0.3);
}

/** By `print` in data/prints-painted.js. */
export const DESIGNS = { regular, rare, super: superRare, full, legendary, gold, baby, ultra, mega };
