// What cards are made of, as the numbers that card-shader.js works with.

/** The kinds of foil. In the shader: `kind`. */
export const FOIL = {
  none: 0,
  etch: 1,
  ice: 2,
  leaf: 3,
  stars: 4,
  oil: 5,
  varnish: 6,
  lathe: 7,
  steel: 9,
  gold: 10,
};
/** In the shader: uKind. */
export const CARD_KIND = { paper: 0, etched: 1, life: 2, outfit: 3, box: 4, own: 5 };
/** Die-cut outlines. In the shader: uShape. The same outlines are drawn in print-outlines.js. */
export const SHAPE = { tag: 1, pillow: 2, ears: 3, plaque: 4, crown: 5 };
/** How much of the painting is seen, so that it still covers the card when it moves behind it. */
export const ZOOM = { etched: 0.975, box: 0.97, own: 1 };
export const USUAL_ZOOM = 0.955;
/**
 * Thickness, depth of the painting, how far the window is sunk, foil of the print, paper grain, where the window is (x, y, width, height).
 * A card may bring its own as `body`.
 */
export const BODY = {
  paper: [0.01, 0.05, 0.022, 'lathe', 1, [0.072, 0.042, 0.856, 0.645]],
  etched: [0.013, 0.075, 0, 'etch', 0, [0.034, 0.0243, 0.932, 0.9286]],
  life: [0.019, 0.115, 0, 'etch', 0],
  outfit: [0.012, 0.08, 0, 'etch', 0],
  box: [0.085, 0.16, 0.17, 'etch', 0, [0.08, 0.049, 0.84, 0.678]],
  back: [0.013, 0, 0, 'lathe', 0],
};
