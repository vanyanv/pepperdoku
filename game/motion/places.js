// Where things are in the app. Asking costs the browser a layout when something has just changed: ask for everything first, then change things.
import { $ } from '../lib/dom.js';

export const app = $('#app');

/** The box of an element, seen from the corner of the app. cx, cy: its middle. */
export function boxOf(element) {
  const outer = app.getBoundingClientRect(),
    { left, top, width: w, height: h } = element.getBoundingClientRect(),
    x = left - outer.left,
    y = top - outer.top;
  return { x, y, w, h, cx: x + w / 2, cy: y + h / 2 };
}

/**
 * Which of these are on the screen once the page is in its place, as [element, its box in the window]. The page itself may still be one height below,
 * so everything is measured from its own top.
 */
export function inView(elements, page, most = 24) {
  const { top } = page.getBoundingClientRect(),
    height = page.clientHeight,
    found = [];
  for (const element of elements) {
    const rect = element.getBoundingClientRect(),
      y = rect.top - top;
    if (rect.bottom > top && y < height) found.push([element, rect]);
    if (found.length >= most || y > height * 1.2) break;
  }
  return found;
}
