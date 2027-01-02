// Things you feel in the iPhone app. iPhones have no navigator.vibrate, so its patterns are played with iOS's own taps.
import { callQuietly } from './capacitor.js';

/** Wrong, time's up, and the big wins have a feel of their own on iPhone. Patterns as the game gives them, see ui/touch-feel.js. */
const SPECIAL = {
  '30,40,50': 'ERROR',
  '30,40,30': 'ERROR',
  60: 'WARNING',
  '20,50,20,50,60': 'SUCCESS',
  '20,50,40': 'SUCCESS',
  '20,40,20,40,60': 'SUCCESS',
};

function strengthOf(ms) {
  if (ms < 15) return 'LIGHT';
  return ms < 40 ? 'MEDIUM' : 'HEAVY';
}

/** pattern: as in navigator.vibrate, a number or [on, off, on …] in ms. One tap for each "on", as firm as it is long. */
export function buzz(pattern) {
  const steps = [pattern].flat(),
    type = SPECIAL[steps];
  if (type) {
    callQuietly('Haptics', 'notification', { type });
    return;
  }
  let at = 0;
  steps.forEach((ms, i) => {
    if (i % 2 === 0) {
      const tap = () => callQuietly('Haptics', 'impact', { style: strengthOf(ms) });
      if (at) setTimeout(tap, at);
      else tap();
    }
    at += ms;
  });
}
