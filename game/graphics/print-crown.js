// What a card that is a crown, and an outfit that is as rare, have in common: gold, balls on the tips, and stones.
import { BLACK } from '../data/inks.js';
import { circle, gem } from './print-shapes.js';

/** What a crown is made of. */
export const GOLD = '#efb233',
  GOLD_RAYS = '#dd9716',
  GOLD_SHINE = '#fff3c2';
/** The balls on its tips: x, y, radius. */
const CROWN_BALLS = [
  [500, 20, 20],
  [265, 55, 18],
  [735, 55, 18],
  [28, 24, 20],
  [972, 24, 20],
];
export function drawCrownBalls(p, ink) {
  for (const [x, y, r] of CROWN_BALLS) {
    p.shape(circle(x, y, r), ink, 1, 1);
    p.line(circle(x, y, r - 4), BLACK, 8, 0, 0.3);
  }
}
/** A cut stone with a line in it, like the eye of a cat. */
export function drawStone(p, x, y, s, ink) {
  p.shape(gem(x, y, s), ink, 1, 1, 9, 0.3);
  p.line(`M${x} ${y - s * 0.8}V${y + s * 0.8}`, BLACK, s * 0.22, 0, 0.7);
}
