// What you feel and hear when you press something.
import { native } from '../platform/iphone.js';
import { audio } from '../sound/game-sounds.js';
import { E } from '../state/game.js';

/** As navigator.vibrate() takes them: on, off, on, in ms */
const BUZZES = { selection: 5, light: 10, success: [20, 50, 40], error: [30, 40, 50], warning: 60 },
  OTHER_BUZZ = 8;
const SOUNDS = { selection: 'tap', light: 'button', success: 'star', error: 'wrong' };

/** kind: selection (one of several), light (a button), success, error or warning. heard: with its sound, too. */
export function feel(kind, heard) {
  if (E.S.set.buzz !== false) {
    const buzz = BUZZES[kind] || OTHER_BUZZ;
    if (native.app) native.buzz(buzz);
    else
      try {
        navigator.vibrate?.(buzz);
      } catch {}
  }
  if (heard && SOUNDS[kind]) audio.play(SOUNDS[kind]);
}
