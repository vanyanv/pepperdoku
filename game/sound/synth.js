// The workbench of the game's sounds: small generators that each ADD something to a row of samples (a Float32Array). Nothing here knows the page,
// because the sounds are worked out in a worker. Times are in seconds, frequencies in Hz, loudness 1 is the loudest a speaker can do.
//
// game-sounds.js starts itself as a worker, so neither it nor what it imports may be imported by anything else, and they import nothing from
// outside this folder: that is why `mix` and the dice are here once more. The build checks it.

const TURN = Math.PI * 2;

/** How many samples make a second. The phone decides: see setSampleRate. */
export let sampleRate = 48000;
export const setSampleRate = rate => {
  sampleRate = rate;
};

/* ---------- chance that is the same on every visit, so a sound is, too ---------- */
let seed = 1;
/** Every sound starts from a seed of its own, made of its name: a sound with another name has other noise. */
export function seedRandom(name) {
  seed = 7;
  for (let i = 0; i < name.length; i++) seed = Math.imul(seed, 31) + name.charCodeAt(i);
}
/** From 0 up to 1. */
export const random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/* ---------- shapes ---------- */
/** So many seconds of nothing, to add sounds to. */
export const silence = seconds => new Float32Array(Math.ceil(seconds * sampleRate));
/** Up and down again between 0 and 1, nothing outside. */
export const bump = x => (x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x) ** 2);
/** There at once, then quickly gone. */
export const snap = x => Math.min(1, x * 25) * (1 - x) ** 4;
export const mix = (from, to, part) => from + (to - from) * part;
/** The frequency of a key on the piano: 60 is the middle C. */
export const pitchOf = key => 440 * 2 ** ((key - 69) / 12);

/* ---------- generators ---------- */
/** A tone that dies away. decay: how long it takes to get a thousand times quieter (60 dB). A sine made with two multiplications for each sample. */
export function ring(out, at, frequency, loudness, decay, attack = 0.002) {
  if (frequency > sampleRate * 0.4) return;
  const shrink = Math.exp(-6.91 / (decay * sampleRate)),
    angle = (TURN * frequency) / sampleRate,
    a = 2 * shrink * Math.cos(angle),
    b = shrink * shrink,
    opening = Math.exp(-1 / (attack * sampleRate)),
    start = Math.max(0, Math.round(at * sampleRate)),
    end = Math.min(out.length, start + Math.ceil(decay * 1.3 * sampleRate));
  let before = 0,
    last = loudness * shrink * Math.sin(angle),
    closed = 1;
  for (let i = start; i < end; i++) {
    const sample = a * last - b * before;
    before = last;
    last = sample;
    closed *= opening;
    out[i] += sample * (1 - closed);
  }
}

/** Noise of one color, like breath or cloth. Its middle glides from one frequency to the other; shape: how loud it is on the way, for 0 to 1. */
export function air(out, at, duration, from, to, sharpness, loudness, shape = bump) {
  const start = Math.max(0, Math.round(at * sampleRate)),
    length = Math.round(duration * sampleRate);
  let low = 0,
    band = 0,
    tuning = 0,
    level = shape(0),
    step = 0;
  for (let i = 0; i < length && start + i < out.length; i++) {
    if ((i & 15) === 0) {
      const x = i / length;
      tuning = 2 * Math.sin((Math.PI * Math.min(sampleRate / 7, from * (to / from) ** x)) / sampleRate);
      step = (shape(Math.min(1, x + 16 / length)) - level) / 16;
    }
    level += step;
    low += tuning * band;
    band += tuning * (random() * 2 - 1 - low - band / sharpness);
    out[start + i] += band * level * loudness;
  }
}

/**
 * A little cat's throat: a buzz with a rolled "rr" in it, through a mouth that moves.
 * @param {object} voice
 * @param {(x: number) => number} voice.pitch      Hz, for 0 to 1 of the way
 * @param {(x: number) => number} voice.shape      how loud
 * @param {[(x: number) => number, number, number][]} voice.mouth   what the mouth lets through: [where in Hz, how sharp, how loud]
 * @param {number} voice.roll     how many "r" a second
 * @param {number} voice.depth    how strong they are
 * @param {number} voice.breath   how much air is in it
 */
export function throat(out, at, duration, loudness, { pitch, shape, mouth, roll, depth, breath }) {
  const start = Math.round(at * sampleRate),
    length = Math.round(duration * sampleRate),
    filters = mouth.map(() => ({ low: 0, band: 0, tuning: 0 }));
  let phase = 0,
    rolled = 0,
    soft = 0,
    speed = 0,
    level = 0,
    step = 0;
  for (let i = 0; i < length && start + i < out.length; i++) {
    if ((i & 31) === 0) {
      const x = i / length;
      speed = pitch(x) / sampleRate;
      step = (shape(Math.min(1, x + 32 / length)) - level) / 32;
      mouth.forEach(([frequency], j) => {
        filters[j].tuning = 2 * Math.sin((Math.PI * Math.min(sampleRate / 7, frequency(x))) / sampleRate);
      });
    }
    level += step;
    phase += speed;
    if (phase >= 1) phase -= 1;
    // a saw, rounded where it jumps (polyBLEP), or it would sound digital
    let buzz = 2 * phase - 1;
    if (phase < speed) {
      const t = phase / speed;
      buzz -= t + t - t * t - 1;
    } else if (phase > 1 - speed) {
      const t = (phase - 1) / speed;
      buzz -= t * t + t + t + 1;
    }
    soft += 0.25 * (buzz + (random() * 2 - 1) * breath - soft);
    rolled += (roll * (0.94 + 0.12 * (i / length))) / sampleRate;
    const roar = 1 - depth * (0.5 + 0.5 * Math.cos(TURN * rolled)) ** 1.5;
    let sample = soft * 0.15;
    for (let j = 0; j < filters.length; j++) {
      const filter = filters[j],
        [, sharpness, volume] = mouth[j];
      filter.low += filter.tuning * filter.band;
      filter.band += filter.tuning * (soft - filter.low - filter.band / sharpness);
      sample += (filter.band / sharpness) * volume;
    }
    out[start + i] += sample * level * roar * loudness;
  }
}
