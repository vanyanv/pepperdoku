// Bigger text: the phone's own setting, or the switch in Settings.
import { E } from '../state/game.js';
import { clamp } from '../lib/math.js';
import { app } from './app-element.js';

const LARGE = 1.3, // the switch in Settings
  MOST = 2;

/** How large the phone wants text to be, 1 for the usual size. An iPhone only tells through a font of its own. */
function sizeOnPhone() {
  const probe = document.createElement('i');
  probe.style.cssText = 'position:absolute;visibility:hidden;font:-apple-system-body;height:1em;width:0';
  document.body.append(probe);
  const apple = CSS.supports('font', '-apple-system-body') ? parseFloat(getComputedStyle(probe).fontSize) / 17 : 0;
  probe.remove();
  return Math.max(apple, parseFloat(getComputedStyle(document.documentElement).fontSize) / 16);
}

/** Looks at both again. Every size of text that is read is written calc(17px * var(--tx)) in the style sheets. Returns that number, 1 to 2. */
export function applyTextSize() {
  const size = clamp(Math.max(sizeOnPhone(), E.S.set.large ? LARGE : 1), 1, MOST);
  app.style.setProperty('--tx', Math.round(size * 100) / 100);
  app.classList.toggle('large', size > 1.15);
  app.classList.toggle('huge', size > 1.5);
  return size;
}

/** The number set above, without asking the page. */
export const textSize = () => +app.style.getPropertyValue('--tx') || 1;
/** A length that grows with the text. */
export const scaled = length => length * textSize();
