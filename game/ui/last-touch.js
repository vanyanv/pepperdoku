// When somebody last touched the screen: a game that lies open unused needn't ask the server for anything.
let touchedAt = performance.now();
addEventListener(
  'pointerdown',
  () => {
    touchedAt = performance.now();
  },
  { capture: true, passive: true },
);
/** How many milliseconds ago the last finger came down. */
export const sinceTouch = () => performance.now() - touchedAt;
