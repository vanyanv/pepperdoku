// How every short sound of the game is made. audio.play(name) plays them; what a name means to the player is decided where it is played.
// loudness: how loud the busiest 60 ms come out in the end, see render-sound.js. render(variant) gives the samples. Only `place`, `star` and `ball` have variants.
// The name is the seed of a sound's noise: give a sound another name and it sounds a little different.
import { berry, room, thud, thumb, wood } from './instruments.js';
import { air, bump, mix, pitchOf, random, ring, sampleRate, silence, snap, throat } from './synth.js';
import { BEAT } from './tempo.js';

const TURN = Math.PI * 2;
/** C pentatonic, climbing home to C6: one key for each Pepper found. */
export const PENTATONIC = [60, 62, 64, 67, 69, 72, 74, 76, 79, 84];

/** One flutter of a purr, about 25 of them make a second. Gives how long it is until the next one. */
function flutter(out, at, loudness, exhales) {
  ring(out, at, exhales ? 92 : 104, loudness * 0.4, 0.06, 0.004);
  ring(out, at, (exhales ? 265 : 300) * (0.97 + random() * 0.06), loudness * 0.4, 0.045, 0.003);
  ring(out, at, (exhales ? 480 : 545) * (0.96 + random() * 0.08), loudness * 0.22, 0.032, 0.002);
  air(out, at, 0.034, exhales ? 780 : 950, 520, 1.2, loudness * 0.42, snap);
  return (exhales ? 0.0415 : 0.037) * (0.96 + random() * 0.08);
}

export const EFFECTS = {
  tap: {
    loudness: 0.05,
    render: () => {
      const out = silence(0.06);
      ring(out, 0, 640, 0.5, 0.045, 0.0012);
      ring(out, 0, 1010, 0.18, 0.028, 0.001);
      air(out, 0, 0.022, 1500, 800, 0.8, 0.35, snap);
      return out;
    },
  },
  off: {
    loudness: 0.045,
    render: () => {
      // nothing happens here
      const out = silence(0.09);
      ring(out, 0, 190, 0.5, 0.05, 0.002);
      ring(out, 0, 383, 0.2, 0.03, 0.002);
      return out;
    },
  },
  untap: {
    loudness: 0.05,
    render: () => {
      const out = silence(0.09);
      ring(out, 0, 560, 0.35, 0.035, 0.0012);
      ring(out, 0.026, 415, 0.5, 0.05, 0.002);
      air(out, 0, 0.05, 700, 1500, 0.8, 0.22);
      return out;
    },
  },
  place: {
    loudness: 0.125,
    render: i => {
      const last = i === 9,
        out = silence(last ? 1.1 : 0.72);
      thud(out, 0, 0.55);
      thumb(out, 0.012, PENTATONIC[i], 0.6, last ? 0.95 : 0.65);
      if (last) {
        // home: the tonic opens into a chord
        thumb(out, 0.07, 72, 0.32, 0.9);
        thumb(out, 0.12, 76, 0.28, 0.9);
        thumb(out, 0.17, 79, 0.24, 0.9);
      }
      room(out, 0.45);
      return out;
    },
  },
  ripple: {
    loudness: 0.06,
    render: () => {
      const out = silence(0.42);
      air(out, 0, 0.4, 900, 3800, 0.7, 0.16);
      for (let i = 0; i < 11; i++) {
        // needle through cloth, eleven quick stitches
        const t = 0.012 + i * 0.029 + random() * 0.006,
          a = 0.32 * bump((i + 1.5) / 13.5);
        air(out, t, 0.022, 2100 + i * 130, 1500 + i * 110, 1.4, a * 1.1, snap);
        ring(out, t, pitchOf(PENTATONIC[i % 5] + 24), a * 0.35, 0.05, 0.002);
      }
      return out;
    },
  },
  wrong: {
    loudness: 0.1,
    render: () => {
      // "mrrp?"
      const out = silence(0.46);
      thud(out, 0, 0.12, 105);
      throat(out, 0.01, 0.42, 0.6, {
        pitch: x => 205 - 22 * bump(x * 1.6) + 135 * x ** 2.4,
        shape: x => Math.min(1, x * 9) * (1 - x) ** 0.7 * (1 - 0.25 * bump(x * 1.8)),
        mouth: [
          [x => mix(360, 720, x), 3, 1],
          [x => mix(900, 1350, x), 4, 0.5],
        ],
        roll: 25,
        depth: 0.62,
        breath: 0.12,
      });
      return out;
    },
  },
  treat: {
    loudness: 0.095,
    render: () => {
      const out = silence(0.62);
      for (let i = 0; i < 15; i++) {
        // biscuit
        const t = i < 6 ? random() * 0.05 : 0.09 + random() * 0.12;
        const f = 900 + random() * 1700;
        air(out, t, 0.012 + random() * 0.022, f, f * 0.7, 1.6, 0.3 + random() * 0.35, snap);
      }
      wood(out, 0, 520, 0.22);
      wood(out, 0.09, 430, 0.16);
      thumb(out, 0.2, 67, 0.13, 0.35); // ...and it is gone
      thumb(out, 0.3, 64, 0.13, 0.42);
      return out;
    },
  },
  hint: {
    loudness: 0.09,
    render: () => {
      const out = silence(1.0);
      [
        [0, 79],
        [0.075, 84],
        [0.15, 81],
        [0.24, 88],
      ].forEach(([t, m], i) => {
        berry(out, t, m, i === 3 ? 0.42 : 0.34, i === 3 ? 0.85 : 0.5);
        air(out, t, 0.05, 3600, 3000, 2, 0.04, snap);
      });
      room(out, 0.5);
      return out;
    },
  },
  ball: {
    loudness: 0.1,
    render: v => {
      // v: 'y' | 'n' | '?'
      const out = silence(1.9);
      air(out, 0, 0.66, 420, 210, 1.1, 0.5, x => bump(x ** 0.6) * (0.55 + 0.45 * Math.sin(TURN * 9 * x ** 0.7)));
      for (let i = 0, t = 0.02; i < 7; i++) {
        wood(out, t, 330 - i * 14, 0.2 * (1 - i * 0.09));
        t += 0.05 + i * 0.016;
      }
      const chord = { y: [60, 67, 71, 74, 76], n: [57, 65, 68, 71, 74], '?': [62, 67, 69, 74, 79] }[v];
      chord.forEach((m, i) => {
        thumb(out, 0.62 + i * 0.055, m, 0.3, 1.0);
        ring(out, 0.62 + i * 0.03, pitchOf(m) * 1.003, 0.07, 1.2, 0.12); // hazy halo behind the tines
      });
      room(out, 0.6);
      return out;
    },
  },
  win: {
    loudness: 0.15,
    render: () => {
      const out = silence(1.6);
      [60, 64, 67, 69, 72, 76].forEach((m, i) => thumb(out, i * 0.072, m, 0.36, 0.5)); // scamper up
      thud(out, 0.46, 0.4);
      [60, 67, 72, 76, 79, 84].forEach((m, i) => thumb(out, 0.47 + i * 0.016, m, 0.27, 1.1)); // and flop
      [
        [0.66, 88],
        [0.76, 91],
        [0.88, 86],
        [1.0, 96],
      ].forEach(([t, m]) => berry(out, t, m, 0.085, 0.55));
      air(out, 0.35, 0.8, 1800, 4200, 0.8, 0.05);
      room(out, 0.55);
      return out;
    },
  },
  finale: {
    loudness: 0.15,
    render: () => {
      // the song's last phrase: up to the dominant in four quick steps, then home
      const out = silence(2.4),
        s = BEAT / 4;
      [67, 69, 72, 74].forEach((m, i) => {
        thumb(out, i * s, m, 0.36, 0.5);
        thumb(out, i * s, m - 5, 0.13, 0.4);
      });
      thud(out, 4 * s, 0.4);
      [60, 64, 67, 72, 76, 84].forEach((m, i) => thumb(out, 4 * s + i * 0.018, m, 0.27, 1.3));
      [
        [5, 79],
        [6, 84],
        [6.5, 88],
        [7, 91],
        [8, 96],
      ].forEach(([k, m]) => berry(out, k * s, m, 0.1, 0.6));
      room(out, 0.55);
      return out;
    },
  },
  lose: {
    loudness: 0.095,
    render: () => {
      const out = silence(1.5);
      [
        [0, 69],
        [0.19, 67],
        [0.4, 64],
        [0.64, 62],
        [0.92, 60],
      ].forEach(([t, m], i) => {
        thumb(out, t, m, 0.4 - i * 0.025, 0.6);
        ring(out, t, pitchOf(m - 12), 0.12, 0.6, 0.03);
      });
      air(out, 0.75, 0.7, 700, 320, 0.8, 0.12); // a sigh
      room(out, 0.5);
      return out;
    },
  },
  purr: {
    loudness: 0.075,
    render: () => {
      // breathing in, then out
      const out = silence(1.2);
      const breath = t =>
        (t < 0.55 ? bump(t / 0.62) : 0.12 + 0.85 * bump((t - 0.5) / 0.7)) * Math.min(1, (1.2 - t) * 12);
      for (let t = 0.02; t < 1.13;) {
        t += flutter(out, t, breath(t) * (0.8 + random() * 0.35), t > 0.55);
      }
      return out;
    },
  },
  purring: {
    loudness: 0.07,
    render: () => {
      // the same flutters as `purr`, but 2.4 s that join up end to end, for as long as she is stroked
      const out = silence(2.7),
        n = Math.round(2.4 * sampleRate);
      for (let t = 0; t < 2.37;) {
        const exhales = t > 1.15,
          breath = 0.45 + 0.55 * (exhales ? bump((t - 1.1) / 1.3) : bump((t + 0.05) / 1.2));
        t += flutter(out, t, breath * (0.8 + random() * 0.35), exhales);
      }
      for (let i = n; i < out.length; i++) out[i - n] += out[i]; // what rings past the end belongs to the start
      out.copyWithin(n, 0, out.length - n);
      return out;
    },
  },
  meow: {
    loudness: 0.105,
    render: () => {
      // "prrt-ip!"
      const out = silence(0.46);
      throat(out, 0, 0.43, 0.5, {
        pitch: x => 430 + 250 * bump(x * 0.78 + 0.02) + 70 * x + 9 * Math.sin(TURN * 7 * x),
        shape: x => Math.min(1, x * 11) * (1 - x) ** 0.8,
        mouth: [
          [x => 720 + 620 * bump(x * 0.95), 3, 1],
          [x => 1750 + 500 * bump(x), 5, 0.4],
        ],
        roll: 27,
        depth: 0,
        breath: 0.1,
      });
      for (let i = 0, n = Math.round(0.17 * sampleRate); i < n; i++) {
        // the roll lives only in the first part
        out[i] *= 1 - 0.7 * (1 - i / n) * (0.5 + 0.5 * Math.cos((TURN * 29 * i) / sampleRate));
      }
      return out;
    },
  },
  zoom: {
    loudness: 0.09,
    render: () => {
      const out = silence(0.8);
      let t = 0.005;
      for (let s = 0; s < 5; s++) {
        // five bounding strides, louder then away
        const a = [0.6, 0.85, 1, 0.75, 0.42][s];
        [0, 0.027, 0.066, 0.09].forEach((d, k) => {
          const u = t + d + random() * 0.004,
            f = [205, 230, 165, 182][k] * (1 + s * 0.03);
          ring(out, u, f, a * 0.42, 0.06, 0.002);
          ring(out, u, f * 2.6, a * 0.25, 0.035, 0.0015);
          air(out, u, 0.02, 1500, 900, 1, a * 0.24, snap);
        });
        t += 0.152 - s * 0.004;
      }
      air(out, 0.05, 0.72, 500, 1500, 0.8, 0.14);
      return out;
    },
  },
  unlock: {
    loudness: 0.09,
    render: () => {
      const out = silence(1.15);
      air(out, 0, 0.24, 700, 3200, 0.9, 0.42, x => bump(x ** 0.8) * (0.75 + 0.25 * Math.sin(38 * x)));
      air(out, 0.2, 0.07, 1500, 600, 0.9, 0.5, snap); // the page lands
      ring(out, 0.2, 190, 0.2, 0.08, 0.003);
      [84, 88, 91, 93, 96].forEach((m, i) => berry(out, 0.27 + i * 0.055, m, 0.2 - i * 0.014, 0.6));
      thumb(out, 0.27, 72, 0.22, 0.8);
      room(out, 0.5);
      return out;
    },
  },
  star: {
    loudness: 0.105,
    render: i => {
      const out = silence(i === 2 ? 1.0 : 0.65),
        m = [79, 81, 84][i];
      thumb(out, 0, m - 12, 0.3, 0.55);
      berry(out, 0.004, m, 0.4, i === 2 ? 0.85 : 0.55);
      if (i === 2) {
        berry(out, 0.07, 88, 0.2, 0.75);
        berry(out, 0.14, 91, 0.15, 0.7);
      }
      air(out, 0, 0.09, 2600, 4200, 1.2, 0.05);
      room(out, 0.5);
      return out;
    },
  },
};
