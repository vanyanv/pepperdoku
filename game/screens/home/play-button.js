// Play carries its own wait: the button says "Getting it", and "Try again" when the board didn't come. The tabs still work meanwhile.
import { loadModule } from '../../ui/screen-loader.js';
import { currentScreen } from '../../ui/current-screen.js';
import { afterPaint } from '../../ui/after-paint.js';
import { front, posterElements, setText } from './poster-elements.js';
import { POSTERS } from './posters.js';

const WAITING = 'Getting it',
  FAILED = 'Try again',
  SAY_AFTER_MS = 200; // most boards are there before
/** By poster: what its button says instead of its usual words. */
const says = {};

/** The words on a poster's button. */
export const wordsOnButton = poster => says[poster.id] || poster.press();

/** Another poster is in front: "Try again" on the others has had its time. True when there was one. */
export function forgetFailures(posterInFront) {
  const old = Object.keys(says).filter(id => says[id] !== WAITING && id !== posterInFront);
  old.forEach(id => delete says[id]);
  return old.length > 0;
}

/** Starts a board from a poster. i: its place. start: one of the play functions of the game, false when there was no board. */
export async function playFrom(i, start) {
  const poster = POSTERS[i],
    { hit, press } = posterElements[i],
    label = hit.getAttribute('aria-label');
  const say = words => {
    if (words) says[poster.id] = words;
    else delete says[poster.id];
    setText(press, words || poster.press());
    press.classList.toggle('busy', words === WAITING);
    hit.setAttribute('aria-label', words ? `${words}. ${label}` : label);
  };
  delete says[poster.id];
  const timer = setTimeout(() => say(WAITING), SAY_AFTER_MS);
  const hasBoard =
    (await start()) !== false &&
    (await loadModule('play').then(
      () => true,
      () => false,
    ));
  clearTimeout(timer);
  if (hasBoard || currentScreen.id !== 'home' || front.at !== i) afterPaint(() => say(''));
  else say(FAILED);
}
