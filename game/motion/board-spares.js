// Spare things that lie on the board unseen: rings of light, crumbs, threads, halves of a heart. They are made at the first use and used again.
// Each is drawn at most once a time, and the browser moves it by itself.
import { $ } from '../lib/dom.js';

const made = new Map();
/** The spare things of this class, `count` of them. dress(element, index) finishes each when it is made; `host` gets them, otherwise they lie under the marks. */
export function spares(className, count, dress, host) {
  if (!made.has(className))
    made.set(
      className,
      Array.from({ length: count }, (_, i) => {
        const element = document.createElement('i');
        element.className = className;
        dress?.(element, i);
        if (host) host.append(element);
        else $('#pop').before(element);
        return element;
      }),
    );
  return made.get(className);
}

// Remembered here: asking an element for its animations makes the browser work out the style of the whole page, once for every stitch.
const running = new Map();
/** Moves one of them. What it did before is over. */
export function runSpare(element, frames, options) {
  running.get(element)?.cancel();
  running.set(element, element.animate(frames, options));
}
/** Nothing of the last board stays on the next one. */
export function clearSpares() {
  running.forEach(animation => animation.cancel());
  running.clear();
}
