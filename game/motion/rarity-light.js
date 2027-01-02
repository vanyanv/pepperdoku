// How rare a card or an outfit is, as light, and small helpers for everything that shows what you own: album-motion.js, card-motion.js, wardrobe-motion.js.
// Only motion and light. What a tap asked for is there without it, and nothing of it runs for somebody who asked for less motion.
import { setOpeningSound } from '../sound/opening-sounds.js';
import { E } from '../state/game.js';
import { wakeLiveEngine } from '../sound/live-engine.js';
import { currentScreen } from '../ui/current-screen.js';
import { moves } from '../ui/motion-slot.js';

const OUTFIT_RARITY = [0, 1, 2, 4, 8, 9]; // outfits are of the kinds 10 to 15
/** 0 to 9 like the cards, also for an outfit. */
export const rarityOf = piece => (piece.outfit ? OUTFIT_RARITY[piece.kind - 10] : piece.kind);
/** The light that goes with each. The same as in an opening. */
export const LIGHT = [
  '#dfe8ff',
  '#5b8bff',
  '#ff6a3c',
  '#3dff8f',
  '#ffd02e',
  '#ffb21a',
  '#ff86c8',
  '#ffffff',
  '#a878ff',
  '#ffe9a8',
];

/** Plays the sounds of an opening outside of one. */
export function withSound(play) {
  if (!E.S.set.sound) return;
  setOpeningSound(true);
  wakeLiveEngine();
  try {
    play();
  } catch {
    // a sound that can't be played is no reason to stop anything
  }
}

/** Something that is only to be seen, put into `host`. */
export function addDecoration(host, className, css, html = '') {
  const element = document.createElement('i');
  element.className = className;
  element.style.cssText = css;
  element.setAttribute('aria-hidden', 'true');
  element.innerHTML = html;
  host.append(element);
  return element;
}
/** It goes when its motion ends, or when somebody ends that. */
export function removeAfter(animation, element) {
  animation.onfinish = animation.oncancel = () => element.remove();
}

/** Is this screen in front, for somebody who wants motion? Asked again after every wait. */
export const isInFront = screen => currentScreen === screen && moves.on;
