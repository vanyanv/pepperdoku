// What a change of screen has put on the page only for a moment, and how each of it comes off: when its motion ends, or at once when the next change begins
// before that.
import { afterPaint } from '../ui/after-paint.js';
import { currentScreen } from '../ui/current-screen.js';
import { moves } from '../ui/motion-slot.js';

const passing = new Set();
/** Everything comes off now. */
export const settle = () => [...passing].forEach(end => end());

/** Runs `work` exactly once: when somebody calls what this gives back, or by settle(). */
export function untilSettled(work) {
  const end = () => {
    if (passing.delete(end)) work();
  };
  passing.add(end);
  return end;
}
/** Runs `work` exactly once: when the animation is over, or by settle(). Gives the animation. */
export function whenOver(animation, work) {
  const end = untilSettled(work);
  animation.addEventListener('finish', end);
  animation.addEventListener('cancel', end);
  return animation;
}

/**
 * The tap itself only sends the page on its way, which the browser then does alone. Everything that wants to know where something is waits for the picture
 * after it: then asking costs nothing, and in the tap it made the browser lay the page out twice.
 * @param {HTMLElement} screen
 * @param {Iterable<Element>} unseen   stay hidden until then, so that nothing shows in its place before it comes from somewhere else. The page is still
 *                                     below the edge in that picture, so nobody misses them
 * @param {() => void} work
 */
export function onceOnItsWay(screen, unseen, work) {
  let isOver = false;
  const hiding = [...unseen].map(element => element.animate([{ opacity: 0 }, { opacity: 0 }], 1000)),
    end = untilSettled(() => {
      isOver = true;
      hiding.forEach(animation => animation.cancel());
    });
  afterPaint(() => {
    if (isOver) return;
    try {
      if (currentScreen === screen && moves.on) work();
    } finally {
      end();
    }
  });
}
