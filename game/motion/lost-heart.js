// A slip costs a heart: it falls down in two halves, and is gone before it comes to the words under it.
import { $ } from '../lib/dom.js';
import { clamp } from '../lib/math.js';
import { HEART } from '../ui/screens.js';
import { runSpare, spares } from './board-spares.js';
import { boxOf } from './places.js';

const FALL = 136, // px, when there is nothing in the way
  TEAR = '40.6% 34.4%,59.4% 50%,43.8% 68.8%,50% 100%',
  HALVES = [`0 0,50% 0,${TEAR},0 100%`, `100% 0,50% 0,${TEAR},100% 100%`];

/** The two halves. Made while the board lies still, see board-motion.js. */
export const heartHalves = () =>
  spares(
    'torn',
    2,
    (element, i) => {
      element.innerHTML = HEART.replace('28 28"', '28 28" overflow="visible"');
      element.style.clipPath = `polygon(${HALVES[i]})`;
    },
    $('#play'),
  );

/** heart: where it was, a box of boxOf(). */
export function tearHeart(heart, color) {
  const words = boxOf($('#say')),
    isInTheWay = words.w && words.x < heart.cx + 45 && words.x + words.w > heart.cx - 45 && words.y > heart.cy,
    fall = isInTheWay ? clamp(words.y - heart.cy - 24, 0, FALL) : FALL;
  heartHalves().forEach((element, i) => {
    const side = i ? 1 : -1,
      frames = Array.from({ length: 11 }, (_, step) => {
        const part = step / 10,
          x = heart.cx - 16 + side * 26 * part,
          y = heart.cy - 16 - 34 * part + (34 + fall) * part * part;
        return {
          transform: `translate(${x}px,${y}px) rotate(${side * 0.8 * part}rad) scale(${(heart.w / 28) * 1.35})`,
          opacity: Math.min(1, (1 - part) * 5),
        };
      });
    element.style.color = color;
    runSpare(element, frames, { duration: 760 });
  });
}
