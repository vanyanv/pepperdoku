// Turns a recipe into the finished samples of a sound: made, cleaned, and as loud as it should be.
import { EFFECTS, PENTATONIC } from './game-effects.js';
import { MUSIC_NOTES } from './music-notes.js';
import { sampleRate, seedRandom } from './synth.js';

const TURN = Math.PI * 2,
  LOUDEST = 0.66; // no sample goes over this

/** Every sound beyond the first tap, the most likely ones first. */
export const RENDER_ORDER = [
  ['untap', ''],
  ...PENTATONIC.map((_, i) => ['place', i]),
  ['ripple', ''],
  ['wrong', ''],
  ['off', ''],
  ['treat', ''],
  ...Object.keys(MUSIC_NOTES).map(name => [name, '']),
  ['purr', ''],
  ['purring', ''],
  ['meow', ''],
  ['zoom', ''],
  ['hint', ''],
  ['win', ''],
  ['finale', ''],
  ['star', 0],
  ['star', 1],
  ['star', 2],
  ['lose', ''],
  ['unlock', ''],
  ['ball', 'y'],
  ['ball', 'n'],
  ['ball', '?'],
];

/** The samples of a sound, at synth.js's sample rate. */
export function renderSound(name, variant) {
  const { loudness, render } = EFFECTS[name] || MUSIC_NOTES[name],
    leansIn = name === 'place' ? 0.88 + variant * 0.045 : 1; // the melody gets a little louder as it climbs
  seedRandom(name + variant);
  return finish(render(variant), loudness * leansIn);
}

function finish(samples, loudness) {
  fadeOut(samples);
  if (!loudness) return samples;
  const isLong = samples.length > sampleRate * 0.3;
  if (isLong) removeRumble(samples);
  const { busiest, peak } = measure(samples),
    factor = Math.min(loudness / (busiest || 1), LOUDEST / (peak || 1));
  for (let i = 0; i < samples.length; i++) samples[i] *= factor;
  return samples;
}

/** The end must be silent, or it clicks. */
function fadeOut(samples) {
  const length = samples.length,
    seconds = length > sampleRate * 0.3 ? 0.06 : 0.01,
    tail = Math.min(length >> 2, Math.round(seconds * sampleRate));
  for (let i = 0; i < tail; i++) samples[length - 1 - i] *= i / tail;
}

/** Takes out what is too low to hear: a phone could only waste power on it. */
function removeRumble(samples) {
  const keep = Math.exp((-TURN * 30) / sampleRate);
  let before = 0,
    result = 0;
  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i];
    result = keep * result + sample - before;
    before = sample;
    samples[i] = result;
  }
}

/** How loud the busiest 60 ms are, without what lies under 250 Hz: so sounds match on the speaker of a phone, not only on headphones. And the highest sample. */
function measure(samples) {
  const length = samples.length,
    span = Math.round(0.06 * sampleRate),
    keep = Math.exp((-TURN * 250) / sampleRate),
    power = new Float32Array(length);
  let high = 0,
    before = 0,
    sum = 0,
    most = 0,
    peak = 0;
  for (let i = 0; i < length; i++) {
    const sample = samples[i];
    high = keep * (high + sample - before);
    before = sample;
    power[i] = high * high;
    sum += power[i];
    if (i >= span) sum -= power[i - span];
    if (sum > most) most = sum;
    peak = Math.max(peak, Math.abs(sample));
  }
  return { busiest: Math.sqrt(most / span), peak };
}
