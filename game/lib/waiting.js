// Waiting for a while, for a quiet moment, or for the next picture on the screen.

/** Goes on after so many milliseconds. */
export const wait = ms => new Promise(done => setTimeout(done, ms));

/** What the promise gives, or undefined when that takes longer than `ms`. The work itself goes on. */
export const within = (promise, ms) => Promise.race([promise, wait(ms)]);

/**
 * Runs `work` when the page has nothing else to do, so that it isn't in the way of a finger.
 * latest: after so many milliseconds it runs anyway. otherwise: how long to wait in Safari, which can't tell when it is idle.
 * Both are measured for each place that waits, so there is no usual value. Gives a number that isn't 0, as setTimeout does.
 */
export const whenIdle = (work, latest, otherwise) =>
  window.requestIdleCallback ? requestIdleCallback(work, { timeout: latest }) : setTimeout(work, otherwise);

const HIDDEN = 60; // a hidden page shows no frames: then it goes on after so many milliseconds

/** The start of the next frame, before it is drawn. */
export const nextFrame = () =>
  new Promise(done => {
    const timer = setTimeout(done, HIDDEN);
    requestAnimationFrame(() => {
      clearTimeout(timer);
      done();
    });
  });

/** Right after the next frame was drawn. */
export const afterFrame = () =>
  new Promise(done => {
    const timer = setTimeout(done, HIDDEN);
    requestAnimationFrame(() =>
      setTimeout(() => {
        clearTimeout(timer);
        done();
      }),
    );
  });
