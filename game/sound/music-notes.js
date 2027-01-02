// The single notes the music is played with. music.js plays each of them faster or slower for all the keys around it.
// The same form as in game-effects.js, and the names count there, too: a name is the seed of a sound's noise.
import { thumb } from './instruments.js';
import { air, bump, pitchOf, ring, silence } from './synth.js';

/** One key of the thumb piano, loud enough to be played softer. */
const tine = (key, seconds) => ({
  loudness: 0.1,
  render: () => {
    const out = silence(seconds);
    thumb(out, 0, key, 0.6, 1.1);
    return out;
  },
});

export const MUSIC_NOTES = {
  t60: tine(60, 1.5),
  t67: tine(67, 1.4),
  t74: tine(74, 1.2),
  t81: tine(81, 1.1),
  bass: {
    loudness: 0,
    render: () => {
      // C2, rounded, with just enough 2nd and 3rd harmonic for small speakers
      const out = silence(1.5),
        f = pitchOf(36);
      ring(out, 0, f, 0.42, 1.7, 0.012);
      ring(out, 0, f * 2, 0.2, 1.1, 0.009);
      ring(out, 0, f * 3, 0.07, 0.6, 0.008);
      return out;
    },
  },
  brush: {
    loudness: 0.05,
    render: () => {
      const out = silence(0.3);
      air(out, 0, 0.28, 2600, 1700, 0.6, 0.4, x => bump(x ** 0.55));
      return out;
    },
  },
  shake: {
    loudness: 0.03,
    render: () => {
      const out = silence(0.07);
      air(out, 0, 0.06, 3600, 2900, 0.8, 0.4, x => bump(x ** 0.7));
      return out;
    },
  },
};
