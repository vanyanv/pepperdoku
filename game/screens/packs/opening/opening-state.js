// What the opening remembers from one frame to the next, and where things are on the screen.
import { pacer } from '../../../graphics/draw-pace.js';
import { elements, page } from './opening-page.js';

/** What the phone covers, in CSS pixels, and text: how large the player wants to read (1 = usual). pack-shop.js sends them. */
export const insets = { top: 0, bottom: 0, text: 1 };

/** Where the cards lie: width, height, isSideways, centerX, centerY, cardWidth, cardHeight, in CSS pixels. See place. */
export const view = { cardWidth: 0 };

/**
 * This one opening. startOpening empties it, so whatever is missing here is simply not there yet:
 * pack, hand     the pack (opening-packs.js) and the five cards as pack-shop.js sent them, the best one last
 * phase, time    'pack', 'out', 'burst', 'wake', 'deck', 'dark' or 'shown' ('' = nothing moves), and the seconds since it began
 * way            how this pack is opened, see wayOf in opening.js. strikes, bolts, autoStrike: struck-pack.js. charge, hole, stars, autoLaunch: launched-pack.js. skipWaking: woken-world.js
 * bag            the foil bag, see draw in pack-bag.js. Also turn, tx, ty, up, face, want: what its springs pull at. null once it is gone
 * deck, at       the cards on the table, see opening-cards.js, and which one is on top
 * prints         a promise for each card, as it lies on the table
 * pictures       the same for its picture, for when the print comes late
 * best           the one that lies face down in the dark
 * pointer        the finger that is down, see opening-fingers.js
 * darkness, lamp, rays, shaking          how strong they should be. darknessNow, lampNow and raysNow run after them
 * idle, hint, hintStrength               seconds without a finger, and where the paw that shows the way is
 * paper, hum, purr                       sounds that go on, see held in opening-sounds.js
 */
export const opening = {};

/** How sharp to draw, and how long a frame takes: one for the cards, one for the canvas above them. */
export const pace = pacer('card', 'fx');

/** Works out the places again. A frame that is not on the screen has no size of its own, so pack-shop.js says how large it will be. */
export function place(width = innerWidth, height = innerHeight) {
  if (!width) return;
  const isSideways = height < 540 && width > height,
    top = insets.top + 34 + 30 * insets.text,
    bottom = insets.bottom + 78 + 6 * insets.text;
  view.width = width;
  view.height = height;
  view.isSideways = isSideways;
  view.centerX = width / 2;
  view.cardWidth = Math.round(
    isSideways
      ? Math.min(width * 0.34, (height - insets.top - insets.bottom - 30) / 1.44)
      : Math.min(width * 0.8, (height - top - bottom - 26) / 1.42, 460),
  );
  view.centerY = isSideways ? height / 2 : top + (height - top - bottom) / 2;
  view.cardHeight = view.cardWidth * 1.4;
  for (const [name, value] of [
    ['--w', view.cardWidth],
    ['--cx', view.centerX],
    ['--cy', view.centerY],
  ])
    elements.root.style.setProperty(name, value + 'px');
  // On its side: one eye left of the card, one right.
  elements.face.style.setProperty('--s', isSideways ? view.cardWidth * 5.4 + 'px' : '');
  page.effects?.size(width, height);
}

/** Where the bag hangs. shape: its width for its height. hangs: { height, y } in parts of the screen, where it isn't on its side */
export function bagPlace(shape, { height: most = 0.62, y = 0.475 } = {}) {
  const height = Math.min(view.isSideways ? view.height * 0.82 : view.height * most, (view.width * 0.74) / shape, 660);
  return {
    h: height,
    w: height * shape,
    x: view.centerX,
    y: view.isSideways ? view.height * 0.52 : view.height * y,
  };
}
