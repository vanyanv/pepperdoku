// What the game's sounds and its music are played on. Keys count like on a piano (60 is the middle C). See synth.js for the rest.
import { air, pitchOf, ring, sampleRate, snap } from './synth.js';

/** One tongue of a thumb piano. */
export function thumb(out, at, key, loudness, length = 0.7) {
  const pitch = pitchOf(key),
    decay = length * (1.25 - (key - 60) * 0.012);
  ring(out, at, pitch, loudness, decay, 0.0025);
  ring(out, at, pitch * 2.003, loudness * 0.16, decay * 0.5, 0.002);
  ring(out, at, pitch * 3.01, loudness * 0.05, decay * 0.3, 0.002);
  if (pitch * 5.42 < 7000) ring(out, at, pitch * 5.42, loudness * 0.07, 0.07, 0.001);
  ring(out, at, 310, loudness * 0.18, 0.045, 0.001); // the thumb on the wooden box
}

/** A round little bell. */
export function berry(out, at, key, loudness, length = 0.6) {
  const pitch = pitchOf(key);
  ring(out, at, pitch, loudness, length, 0.003);
  ring(out, at, pitch * 2.0, loudness * 0.22, length * 0.6, 0.003);
  ring(out, at, pitch * 2.74, loudness * 0.1, length * 0.3, 0.002);
}

/** A plump body lands on a quilt. */
export function thud(out, at, loudness, pitch = 118) {
  ring(out, at, pitch, loudness, 0.17, 0.004);
  ring(out, at, pitch * 1.62, loudness * 0.5, 0.1, 0.003);
  ring(out, at, pitch * 2.9, loudness * 0.22, 0.05, 0.002);
  air(out, at, 0.09, 520, 220, 0.8, loudness * 0.5, snap);
}

/** A knock on wood. */
export function wood(out, at, pitch, loudness) {
  ring(out, at, pitch, loudness, 0.075, 0.0008);
  ring(out, at, pitch * 2.71, loudness * 0.3, 0.035, 0.0006);
  air(out, at, 0.018, pitch * 3, pitch * 2, 1, loudness * 0.25, snap);
}

/** Three soft reflections over all that is there by now, just enough to feel like a bedroom. */
export function room(out, amount) {
  const reflections = [
      [0.031, 0.5],
      [0.067, 0.34],
      [0.109, 0.22],
    ].map(([seconds, loudness]) => [Math.round(seconds * sampleRate), loudness * amount]),
    dry = out.slice();
  let soft = 0;
  for (let i = 0; i < out.length; i++) {
    let sum = 0;
    for (const [delay, loudness] of reflections) if (i >= delay) sum += dry[i - delay] * loudness;
    soft += 0.35 * (sum - soft);
    out[i] += soft;
  }
}
