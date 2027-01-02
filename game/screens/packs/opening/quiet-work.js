// Work done ahead: in small steps, each in a quiet moment, so the screen behind never stops under a finger.
import { wait } from '../../../lib/waiting.js';
import { page } from './opening-page.js';

const STEP_MS = 3, // so long may be worked before it is somebody else's turn again
  STILL_MS = 300; // so long nothing may have moved outside
let lastMove = -1e3,
  workUntil = 0,
  queue = Promise.resolve();

/** Something moves on the page outside: pack-shop.js says so with 'hold'. */
export function noteMove() {
  lastMove = performance.now();
}

async function waitForQuiet() {
  if (performance.now() < workUntil) return;
  for (;;) {
    if (page.isOpen || innerWidth) await wait(8);
    else {
      await wait(50);
      await new Promise(done =>
        self.requestIdleCallback ? requestIdleCallback(done, { timeout: 120 }) : setTimeout(done, 24),
      );
      if (performance.now() - lastMove < STILL_MS) {
        await wait(60);
        continue;
      }
    }
    workUntil = performance.now() + STEP_MS;
    return;
  }
}

/** Wait for this between two steps. Whoever asked first goes on first. */
export const rest = () => (queue = queue.then(waitForQuiet));

/** What the promise gives. Fails when that takes longer than so many milliseconds. */
export const inTime = (promise, ms) =>
  Promise.race([promise, new Promise((_, fail) => setTimeout(fail, ms, Error('late')))]);
