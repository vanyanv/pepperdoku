// The first screen of a new player.
import { people } from '../../state/account/account.js';
import { E } from '../../state/game.js';
import * as ui from '../../ui/screens.js';
import { join } from '../account/sign-in-steps.js';
const { VIEW, each, go, home, pep } = ui;

let isStarting = false;
/** The very first board. shared-link.js starts it as well. */
export async function start() {
  if (isStarting) return;
  isStarting = true;
  if (!E.S.lvl && !people.on()) {
    E.S.intro = true;
    E.S.set.fill = true;
    E.save();
  }
  try {
    await E.play(0);
  } finally {
    isStarting = false;
  }
}
const signIn = () =>
  join(
    () => home(0),
    () => go('hello'),
  );

VIEW.hello = () => ({
  ink: 'tomato',
  cls: 'hello',
  title: 'PepperDoku',
  note: 'Find where Pepper naps. A logic puzzle with no ads, real players only, and levels that never repeat.',
  back: null,
  body: `<button class="poster" aria-label="Play"><span class="fit"><span>Hello</span></span>${pep('none')}</button>`,
  acts: [['Play', start, 'go'], ...(people.api && !people.young() && !people.on() ? [['Sign in', signIn]] : [])],
  wire: screen => each(screen, '.poster', start),
});
