// How a layered card comes awake (layered-card.js): she sleeps in the back, in the dark, until wakeUp. Then the light goes on and she steps out of the frame,
// each kind of card in its own way: a bound, a wave that rises, one line of gold light after the other, thunder.
import { clamp, easeInOut } from '../lib/math.js';

/** How far a step is that runs from one second to another, 0 to 1 */
const step = (seconds, from, to) => clamp((seconds - from) / (to - from), 0, 1),
  slowing = part => 1 - (1 - part) ** 3,
  /** A little too far, and back */
  springy = part => 1 + 2.9 * (part - 1) ** 3 + 1.9 * (part - 1) ** 2,
  smooth = (seconds, from, to) => easeInOut(step(seconds, from, to)),
  /** A flash that is brightest at a moment and then dies down */
  flash = (seconds, from, at, fading) => step(seconds, from, at) * Math.exp(-Math.max(0, seconds - at) * fading),
  strike = (seconds, at) => (seconds > at ? Math.exp(-(seconds - at) * 9) : 0);

const SWEPT = 1.2, // the line of light has left the card at the top
  LONGEST = 9, // seconds. By then every entrance is over
  ASLEEP = { out: 0, rise: 0, light: 0, sweep: 0, flash: 0, inner: 0 },
  AWAKE = { out: 1, rise: 1, light: 1, sweep: SWEPT, flash: 0, inner: 1 };

/** By kind, what differs from AWAKE so many seconds after she woke. A kind that is not here has no entrance. */
const ENTRANCES = {
  superRare: t => ({
    out: springy(step(t, 0.18, 0.75)),
    light: slowing(step(t, 0, 0.45)),
    sweep: SWEPT * step(t, 0.1, 1),
    flash: flash(t, 0.2, 0.3, 5),
  }),
  fullArt: t => ({
    out: springy(step(t, 0.45, 1.1)),
    rise: springy(step(t, 0.1, 1)),
    light: smooth(t, 0, 0.8),
  }),
  legendary: t => ({
    out: smooth(t, 0.9, 1.9),
    light: smooth(t, 1, 2),
    sweep: SWEPT * step(t, 0.15, 1.7),
    flash: 0.8 * flash(t, 0.95, 1.05, 3),
    inner: smooth(t, 0.5, 1.3),
  }),
  special: t => ({
    sweep: smooth(t, 0.1, 1.7) + 0.2 * step(t, 1.7, 1.9),
    flash: 1.4 * flash(t, 1.2, 1.35, 2),
  }),
  movie: t => ({
    out: springy(step(t, 0.5, 1.05)),
    light: slowing(step(t, 0.1, 0.7)) * (t < 0.5 ? 0.5 : 1),
    flash: Math.min(1.3, strike(t, 0.02) + strike(t, 0.26) * 0.8 + strike(t, 0.5) * 1.3),
  }),
};
ENTRANCES.outfit = ENTRANCES.superRare;

/** kind: of the card, see data/prints-cat-gods.js. She is awake until somebody lets her sleep. */
export function createEntrance(kind) {
  const entrance = ENTRANCES[kind];
  let seconds = LONGEST; // since she woke, below 0: asleep
  return {
    sleep() {
      if (entrance) seconds = -1;
    },
    /** slowly: false for no show at all */
    wakeUp(slowly = true) {
      if (seconds < 0) seconds = slowly ? 0 : LONGEST;
    },
    move(passed) {
      if (seconds >= 0 && seconds < LONGEST) seconds += passed;
    },
    /** { out: how far she has come out of the frame, rise: the wave before her, light, sweep: a line of light that goes up, flash, inner: the light inside her } */
    now() {
      if (seconds < 0) return ASLEEP;
      return seconds >= LONGEST ? AWAKE : { ...AWAKE, ...entrance(seconds) };
    },
  };
}
