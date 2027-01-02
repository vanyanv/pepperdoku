// Every sound of an opening, and of cards in the hand. They are made on the spot: live-engine.js has the single tones and rustles,
// held-sounds.js those that follow a finger, and recorded-sounds.js the few that are files.
import { randomBetween } from '../lib/random.js';
import { chord, noise, setLiveVolume, tone } from './live-engine.js';
import { endRecording } from './recorded-sounds.js';

/** The little tune of a pack's five cards, in Hz. */
const CARD_TUNE = [523, 659, 784, 880, 1047, 1175, 1319],
  /** the root of a rare card's chord, for each rarity from 0 to 9 */
  RARE_ROOT = [392, 440, 494, 523, 587, 587, 659, 587, 523, 523];
const times = (root, factors) => factors.map(factor => root * factor);
/** High little tones all over the place, somewhere between two moments. */
const sparkle = (count, [low, high], seconds, volume, [first, last]) => {
  for (let i = 0; i < count; i++) tone(randomBetween(low, high), seconds, volume, { at: randomBetween(first, last) });
};

export const handSounds = {
  /** One tooth of the seam gives way. along: 0 to 1 */
  tooth(along) {
    noise(0.035, 2600 + along * 2600, 0.42, { sharpness: 1.4 });
    tone(150 + along * 260, 0.05, 0.12, { type: 'triangle' });
  },
  /** The seam is open. */
  rip() {
    noise(0.26, 1500, 0.55, { sharpness: 0.7, to: 5200 });
    noise(0.16, 420, 0.3);
    tone(170, 0.2, 0.5, { to: 55 });
  },
  /** The cards come out. brightness: a little louder with every step */
  open(brightness) {
    chord(times(392, [1, 1.25, 1.5, 2]), 1.1, 0.07 + brightness * 0.008, 0.05);
    noise(0.7, 3600, 0.1, { rise: 0.05, to: 7000 });
  },
  /** Lightning strikes, near by. strength: about 0.5 to 1.2 */
  thunder(strength) {
    noise(0.09, 2600, 0.5 * strength, { type: 'highpass' });
    noise(1 + strength, 900, 0.95 * strength, { type: 'lowpass', to: 60 });
    tone(70, 1.1, 0.6 * strength, { to: 28 });
  },
  /** Foil and light in a hundred pieces */
  shatter() {
    sparkle(14, [1400, 5000], 0.25, 0.05, [0, 0.4]);
    noise(0.6, 3000, 0.3, { type: 'highpass' });
  },
  /** The engines count down. */
  count() {
    tone(392, 0.2, 0.18, { type: 'square' });
    tone(98, 0.3, 0.3, { to: 60 });
  },
  /** Something starts, and a black hole swallows it after so many seconds. */
  launch(seconds) {
    tone(784, 0.5, 0.2, { type: 'square' });
    noise(seconds + 0.2, 200, 0.6, { to: 4200, rise: seconds * 0.7 });
    noise(seconds, 300, 0.7, { type: 'lowpass', to: 90 });
    tone(60, seconds, 0.3, { to: 520, type: 'triangle' });
  },
  slide() {
    noise(0.16, 1500, 0.2, { to: 3600, sharpness: 0.8 });
  },
  /** A card lands. Which one: the five of a pack play a little tune. */
  land(which) {
    noise(0.05, 700, 0.3, { type: 'lowpass' });
    tone(CARD_TUNE[which % CARD_TUNE.length], 0.5, 0.1, { type: 'triangle' });
  },
  thud() {
    tone(120, 0.22, 0.45, { to: 46 });
    noise(0.09, 340, 0.3, { type: 'lowpass' });
  },
  /** The edge of a card under the finger. along: 0 to 1 */
  edge(along) {
    tone(880 + along * 660, 0.07, 0.05);
    noise(0.02, 5200, 0.1, { sharpness: 4 });
  },
  /** A good card. rarity: 0 to 9 */
  rare(rarity) {
    chord(times(RARE_ROOT[rarity], [1, 1.25, 1.5, 2, 2.5]), 0.8, 0.07, 0.055);
    sparkle(6, [2600, 5200], 0.25, 0.025, [0.05, 0.4]);
  },
  /** One of the best cards. rarity: 0 to 9, and from 8 on it is the longest of all */
  best(rarity) {
    const isTop = rarity > 7,
      root = isTop ? 262 : rarity === 5 ? 294 : 330,
      factors = isTop ? [1, 1.25, 1.5, 2, 2.5, 3, 4, 5] : [1, 1.25, 1.5, 2, 2.5, 3];
    tone(65, 0.9, 0.55, { to: 40 });
    noise(1, 900, 0.3, { to: 6500, rise: 0.03 });
    chord(times(root, factors), isTop ? 2.4 : 1.5, 0.12, isTop ? 0.11 : 0.06);
    sparkle(14, [2400, 6000], 0.3, 0.022, [0.2, 1.2]);
  },
  /** The lights go out. */
  dark() {
    tone(70, 1.1, 0.5, { to: 38 });
    noise(0.7, 900, 0.2, { to: 180, rise: 0.02 });
  },
  /** A heartbeat. */
  lub() {
    tone(62, 0.13, 0.5, { to: 44 });
    tone(54, 0.16, 0.36, { to: 38, at: 0.17 });
  },
  /** height: 1 is her usual voice */
  mew(height = 1) {
    for (const [overtone, volume] of [
      [1, 0.16],
      [2, 0.06],
    ]) {
      const factor = height * overtone;
      tone(620 * factor, 0.12, volume, { to: 980 * factor, type: 'triangle' });
      tone(980 * factor, 0.24, volume, { at: 0.1, to: 560 * factor, type: 'triangle' });
    }
  },
};

/** Sound on or off. */
export function setOpeningSound(isOn) {
  setLiveVolume(isOn);
  if (!isOn) endRecording();
}
