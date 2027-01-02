// What every poster after a board has, whichever way it was played.
import { capitalize } from '../lib/text.js';
import { people } from '../state/account/account.js';
import { page } from '../state/first-steps.js';
import { E } from '../state/game.js';
import { treatRow } from '../parts/treat-row.js';

/** The row of treats on the poster after a board, once the cards are there: see treat-row.js. */
export const earned = paid => (page('cards') ? treatRow({ paid }) : '');

/** The line on a picture that is shared: with the nickname, when there is one. */
export const signed = t => {
  const name = people.on() && E.S.me.name;
  return name ? `${name}, ${t}` : capitalize(t);
};

/** The picture is drawn as soon as a finger is on Share, and never before. It is the last button but one. */
export const offer = (s, picture) =>
  s.querySelector('.acts button:nth-last-child(2)').addEventListener(
    'pointerdown',
    () => {
      picture().picture();
    },
    { passive: true },
  );
