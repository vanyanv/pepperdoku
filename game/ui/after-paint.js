// Work that a tap doesn't have to wait for.

const HIDDEN_PAGE = 150; // ms after which it runs without a picture, for a page that isn't drawn

/** Runs `work` after the next picture is on the glass. */
export const afterPaint = work => {
  let done = false;
  const run = () => {
    if (done) return;
    done = true;
    work();
  };
  requestAnimationFrame(() => setTimeout(run));
  setTimeout(run, HIDDEN_PAGE);
};
