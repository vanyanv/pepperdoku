// Puts the player's settings to work: sound, colors, size of the letters, movement. At the start, and whenever a setting or the whole save changes.
import { E } from '../state/game.js';
import { audio } from '../sound/game-sounds.js';
import { setNight } from '../ui/night-mode.js';
import { applyTextSize } from '../ui/text-size.js';
import { applyCalm } from '../ui/display-mode.js';
import { fitScreen } from '../ui/text-fit.js';
import { goHome } from '../ui/open-screen.js';

function applySound() {
  audio.setSound(E.S.set.sound);
  audio.setMusic(E.S.set.music);
}

/** Everything, before the first screen is drawn. */
export function applySettings() {
  setNight(E.S.set.night, true);
  applyTextSize();
  applyCalm();
  applySound();
}

/** Listens for changes from now on. */
export function followSettings() {
  E.on('set', name => {
    if (name === 'sound' || name === 'music') applySound();
  });
  // one of several choices, like the size of the letters
  E.on('chosen', () => {
    setNight(E.S.set.night);
    applyTextSize();
    fitScreen();
    applyCalm();
  });
  // the whole save was replaced: another tab, another player, or a fresh start
  E.on('adopt', () => {
    applySound();
    setNight(E.S.set.night);
    applyTextSize();
    goHome(0);
    applyCalm();
  });
}
