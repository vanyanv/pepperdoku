// How many dots a card is drawn with: fewer when the frames come late, more again when there is time.
import { mix } from '../lib/math.js';

const LEAST = 0.55,
  LATE = 21, // milliseconds between two frames
  LATE_FRAMES = 14,
  QUICK_FRAMES = 240,
  PAUSE = 200; // a longer gap is no slow frame: nothing was drawn

/**
 * A phone that saves power gives 30 frames a second whatever we draw. Then fewer dots don't help, and it goes back to all of them for good.
 * @returns {{ frame: (gap: number) => number }} gap: milliseconds since the last frame. Gives the part of the full size, 0.55 to 1
 */
export function createSharpness() {
  let part = 1,
    late = 0,
    quick = 0,
    average = 16,
    before = 0, // the average when it began to draw less
    helpless = false;
  function less() {
    if (!before) before = average;
    part = Math.max(LEAST, part - 0.12);
    late = 0;
    if (part >= 0.7) return;
    if (average > before * 0.88) {
      part = 1;
      helpless = true;
    }
    before = 0;
  }
  return {
    frame(gap) {
      if (gap <= 4 || gap >= PAUSE) return part;
      average = mix(average, gap, 0.06);
      if (gap > LATE) {
        quick = 0;
        if (++late > LATE_FRAMES && part > LEAST && !helpless) less();
      } else {
        late = Math.max(0, late - 0.5);
        if (++quick > QUICK_FRAMES && part < 1) {
          part = Math.min(1, part + 0.08);
          quick = 0;
        }
      }
      return part;
    },
  };
}
