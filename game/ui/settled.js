// When a new screen lies still. What a server answers waits for that: new rows in a page that still slides make it stutter.
import { moves } from './motion-slot.js';
import { onShow } from './show-screen.js';

const SLIDES_MS = 660, // how long a screen takes to come in, and the one before it to go
  CUTS_MS = 280; // the same for players who want less motion, or while the springs aren't loaded yet

let shownAt = -1e9;
onShow(() => {
  shownAt = performance.now();
}, true);

/** Resolves after `count` more pictures have been drawn, and at the start of the one after them. */
export const frames = count =>
  new Promise(done => {
    const next = () => {
      if (count-- > 0) requestAnimationFrame(next);
      else done();
    };
    next();
  });

/**
 * Resolves when the screen and everything on it lies still, and the one under it is away.
 * It goes by the clock: to ask what still moves would make the browser style the page while it does.
 */
export async function settled() {
  let left,
    hasWaited = false;
  while ((left = shownAt + (moves.on ? SLIDES_MS : CUTS_MS) - performance.now()) > 0) {
    hasWaited = true;
    await new Promise(done => setTimeout(done, left));
  }
  if (hasWaited) await frames(1);
}
