// PepperDoku sound world: felt, thumb-piano, wood and purrs.
// Everything is computed here at runtime. No files, no network, no dependencies.
//
//   import { audio } from './game-sounds.js';
//   addEventListener('pointerdown', () => audio.unlock());   // cheap to call every time
//   audio.setMusic(true); audio.play('place', { step: 2, of: 8 });
//
// Latency: each sound is a ready-made AudioBuffer, so play() only starts a source. Effects
// skip the DynamicsCompressor (it adds about 6 ms of look-ahead) and meet the music at a
// zero-latency soft limiter whose curve tops out at 0.92.

const TAU = Math.PI * 2;
const hz = midi => 440 * 2 ** ((midi - 69) / 12);
const PENTA = [60, 62, 64, 67, 69, 72, 74, 76, 79, 84]; // C pentatonic, climbing home to C6

/* ---------- small DSP kit: every helper adds into a Float32Array ---------- */

let sr = 48000;
let seed = 1;
const rnd = () => {
  // deterministic, so a sound renders the same each visit
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const secs = s => new Float32Array(Math.ceil(s * sr));
const bump = x => (x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x) ** 2);
const lerp = (a, b, x) => a + (b - a) * x;

// Decaying sine as a two-multiply resonator. `decay` is the time to fall by 60 dB.
function ring(o, at, f, amp, decay, attack = 0.002) {
  if (f > sr * 0.4) return;
  const r = Math.exp(-6.91 / (decay * sr));
  const w = (TAU * f) / sr;
  const a = 2 * r * Math.cos(w),
    b = r * r;
  const k = Math.exp(-1 / (attack * sr));
  let y2 = 0,
    y1 = amp * r * Math.sin(w),
    m = 1;
  const i0 = Math.max(0, Math.round(at * sr));
  const end = Math.min(o.length, i0 + Math.ceil(decay * 1.3 * sr));
  for (let i = i0; i < end; i++) {
    const y = a * y1 - b * y2;
    y2 = y1;
    y1 = y;
    m *= k;
    o[i] += y * (1 - m);
  }
}

// Band-passed noise; the centre glides f0 -> f1, env maps 0..1 to loudness.
function air(o, at, dur, f0, f1, q, amp, env = bump) {
  const i0 = Math.max(0, Math.round(at * sr)),
    n = Math.round(dur * sr);
  let lo = 0,
    ba = 0,
    f = 0,
    e = env(0),
    de = 0;
  for (let i = 0; i < n && i0 + i < o.length; i++) {
    if ((i & 15) === 0) {
      const x = i / n;
      f = 2 * Math.sin((Math.PI * Math.min(sr / 7, f0 * (f1 / f0) ** x)) / sr);
      de = (env(Math.min(1, x + 16 / n)) - e) / 16;
    }
    e += de;
    lo += f * ba;
    ba += f * (rnd() * 2 - 1 - lo - ba / q);
    o[i0 + i] += ba * e * amp;
  }
}
const snap = x => Math.min(1, x * 25) * (1 - x) ** 4;

// Little cat throat: a saw-ish buzz with a rolled "rr", through moving formants.
function throat(o, at, dur, pitch, env, formants, roll, depth, breath, amp) {
  const i0 = Math.round(at * sr),
    n = Math.round(dur * sr);
  const st = formants.map(() => [0, 0, 0]);
  let ph = 0,
    rp = 0,
    lp = 0,
    p = 0,
    e = 0,
    de = 0;
  for (let i = 0; i < n && i0 + i < o.length; i++) {
    if ((i & 31) === 0) {
      const x = i / n;
      p = pitch(x) / sr;
      de = (env(Math.min(1, x + 32 / n)) - e) / 32;
      formants.forEach((fm, j) => {
        st[j][2] = 2 * Math.sin((Math.PI * Math.min(sr / 7, fm[0](x))) / sr);
      });
    }
    e += de;
    ph += p;
    if (ph >= 1) ph -= 1;
    let s = 2 * ph - 1; // polyBLEP keeps it from sounding digital
    if (ph < p) {
      const t = ph / p;
      s -= t + t - t * t - 1;
    } else if (ph > 1 - p) {
      const t = (ph - 1) / p;
      s -= t * t + t + t + 1;
    }
    lp += 0.25 * (s + (rnd() * 2 - 1) * breath - lp);
    rp += (roll * (0.94 + 0.12 * (i / n))) / sr;
    const rr = 1 - depth * (0.5 + 0.5 * Math.cos(TAU * rp)) ** 1.5;
    let y = lp * 0.15;
    for (let j = 0; j < st.length; j++) {
      const z = st[j];
      z[0] += z[2] * z[1];
      z[1] += z[2] * (lp - z[0] - z[1] / formants[j][1]);
      y += (z[1] / formants[j][1]) * formants[j][2];
    }
    o[i0 + i] += y * e * rr * amp;
  }
}

// Instruments
function thumb(o, at, midi, amp, len = 0.7) {
  // thumb-piano tine
  const f = hz(midi),
    d = len * (1.25 - (midi - 60) * 0.012);
  ring(o, at, f, amp, d, 0.0025);
  ring(o, at, f * 2.003, amp * 0.16, d * 0.5, 0.002);
  ring(o, at, f * 3.01, amp * 0.05, d * 0.3, 0.002);
  if (f * 5.42 < 7000) ring(o, at, f * 5.42, amp * 0.07, 0.07, 0.001);
  ring(o, at, 310, amp * 0.18, 0.045, 0.001); // thumb on the wooden box
}
function berry(o, at, midi, amp, len = 0.6) {
  // round little bell
  const f = hz(midi);
  ring(o, at, f, amp, len, 0.003);
  ring(o, at, f * 2.0, amp * 0.22, len * 0.6, 0.003);
  ring(o, at, f * 2.74, amp * 0.1, len * 0.3, 0.002);
}
function thud(o, at, amp, f = 118) {
  // plump body on quilt
  ring(o, at, f, amp, 0.17, 0.004);
  ring(o, at, f * 1.62, amp * 0.5, 0.1, 0.003);
  ring(o, at, f * 2.9, amp * 0.22, 0.05, 0.002);
  air(o, at, 0.09, 520, 220, 0.8, amp * 0.5, snap);
}
function wood(o, at, f, amp) {
  ring(o, at, f, amp, 0.075, 0.0008);
  ring(o, at, f * 2.71, amp * 0.3, 0.035, 0.0006);
  air(o, at, 0.018, f * 3, f * 2, 1, amp * 0.25, snap);
}
function room(o, amt) {
  // three soft reflections, just enough to feel like a bedroom
  const taps = [
    [0.031, 0.5],
    [0.067, 0.34],
    [0.109, 0.22],
  ].map(([t, g]) => [Math.round(t * sr), g * amt]);
  const dry = o.slice();
  let lp = 0;
  for (let i = 0; i < o.length; i++) {
    let s = 0;
    for (const [d, g] of taps) if (i >= d) s += dry[i - d] * g;
    lp += 0.35 * (s - lp);
    o[i] += lp;
  }
}

/* ---------- recipes: [level, render(variant)] ---------- */
// level is the target loudness of the busiest 60 ms (after a 250 Hz high-pass, so that
// sounds match on phone speakers, not just on headphones).

const SFX = {
  tap: [
    0.05,
    () => {
      const o = secs(0.06);
      ring(o, 0, 640, 0.5, 0.045, 0.0012);
      ring(o, 0, 1010, 0.18, 0.028, 0.001);
      air(o, 0, 0.022, 1500, 800, 0.8, 0.35, snap);
      return o;
    },
  ],
  off: [
    0.045,
    () => {
      // nothing happens here
      const o = secs(0.09);
      ring(o, 0, 190, 0.5, 0.05, 0.002);
      ring(o, 0, 383, 0.2, 0.03, 0.002);
      return o;
    },
  ],
  untap: [
    0.05,
    () => {
      const o = secs(0.09);
      ring(o, 0, 560, 0.35, 0.035, 0.0012);
      ring(o, 0.026, 415, 0.5, 0.05, 0.002);
      air(o, 0, 0.05, 700, 1500, 0.8, 0.22);
      return o;
    },
  ],
  place: [
    0.125,
    i => {
      const last = i === 9,
        o = secs(last ? 1.1 : 0.72);
      thud(o, 0, 0.55);
      thumb(o, 0.012, PENTA[i], 0.6, last ? 0.95 : 0.65);
      if (last) {
        // home: the tonic opens into a chord
        thumb(o, 0.07, 72, 0.32, 0.9);
        thumb(o, 0.12, 76, 0.28, 0.9);
        thumb(o, 0.17, 79, 0.24, 0.9);
      }
      room(o, 0.45);
      return o;
    },
  ],
  ripple: [
    0.06,
    () => {
      const o = secs(0.42);
      air(o, 0, 0.4, 900, 3800, 0.7, 0.16);
      for (let i = 0; i < 11; i++) {
        // needle through cloth, eleven quick stitches
        const t = 0.012 + i * 0.029 + rnd() * 0.006,
          a = 0.32 * bump((i + 1.5) / 13.5);
        air(o, t, 0.022, 2100 + i * 130, 1500 + i * 110, 1.4, a * 1.1, snap);
        ring(o, t, hz(PENTA[i % 5] + 24), a * 0.35, 0.05, 0.002);
      }
      return o;
    },
  ],
  wrong: [
    0.1,
    () => {
      // "mrrp?"
      const o = secs(0.46);
      thud(o, 0, 0.12, 105);
      throat(
        o,
        0.01,
        0.42,
        x => 205 - 22 * bump(x * 1.6) + 135 * x ** 2.4,
        x => Math.min(1, x * 9) * (1 - x) ** 0.7 * (1 - 0.25 * bump(x * 1.8)),
        [
          [x => lerp(360, 720, x), 3, 1],
          [x => lerp(900, 1350, x), 4, 0.5],
        ],
        25,
        0.62,
        0.12,
        0.6,
      );
      return o;
    },
  ],
  treat: [
    0.095,
    () => {
      const o = secs(0.62);
      for (let i = 0; i < 15; i++) {
        // biscuit
        const t = i < 6 ? rnd() * 0.05 : 0.09 + rnd() * 0.12;
        const f = 900 + rnd() * 1700;
        air(o, t, 0.012 + rnd() * 0.022, f, f * 0.7, 1.6, 0.3 + rnd() * 0.35, snap);
      }
      wood(o, 0, 520, 0.22);
      wood(o, 0.09, 430, 0.16);
      thumb(o, 0.2, 67, 0.13, 0.35); // ...and it is gone
      thumb(o, 0.3, 64, 0.13, 0.42);
      return o;
    },
  ],
  hint: [
    0.09,
    () => {
      const o = secs(1.0);
      [
        [0, 79],
        [0.075, 84],
        [0.15, 81],
        [0.24, 88],
      ].forEach(([t, m], i) => {
        berry(o, t, m, i === 3 ? 0.42 : 0.34, i === 3 ? 0.85 : 0.5);
        air(o, t, 0.05, 3600, 3000, 2, 0.04, snap);
      });
      room(o, 0.5);
      return o;
    },
  ],
  ball: [
    0.1,
    v => {
      // v: 'y' | 'n' | '?'
      const o = secs(1.9);
      air(o, 0, 0.66, 420, 210, 1.1, 0.5, x => bump(x ** 0.6) * (0.55 + 0.45 * Math.sin(TAU * 9 * x ** 0.7)));
      for (let i = 0, t = 0.02; i < 7; i++) {
        wood(o, t, 330 - i * 14, 0.2 * (1 - i * 0.09));
        t += 0.05 + i * 0.016;
      }
      const chord = { y: [60, 67, 71, 74, 76], n: [57, 65, 68, 71, 74], '?': [62, 67, 69, 74, 79] }[v];
      chord.forEach((m, i) => {
        thumb(o, 0.62 + i * 0.055, m, 0.3, 1.0);
        ring(o, 0.62 + i * 0.03, hz(m) * 1.003, 0.07, 1.2, 0.12); // hazy halo behind the tines
      });
      room(o, 0.6);
      return o;
    },
  ],
  win: [
    0.15,
    () => {
      const o = secs(1.6);
      [60, 64, 67, 69, 72, 76].forEach((m, i) => thumb(o, i * 0.072, m, 0.36, 0.5)); // scamper up
      thud(o, 0.46, 0.4);
      [60, 67, 72, 76, 79, 84].forEach((m, i) => thumb(o, 0.47 + i * 0.016, m, 0.27, 1.1)); // and flop
      [
        [0.66, 88],
        [0.76, 91],
        [0.88, 86],
        [1.0, 96],
      ].forEach(([t, m]) => berry(o, t, m, 0.085, 0.55));
      air(o, 0.35, 0.8, 1800, 4200, 0.8, 0.05);
      room(o, 0.55);
      return o;
    },
  ],
  finale: [
    0.15,
    () => {
      // the song's last phrase: up to the dominant in four quick steps, then home
      const o = secs(2.4),
        s = 60 / 76 / 4;
      [67, 69, 72, 74].forEach((m, i) => {
        thumb(o, i * s, m, 0.36, 0.5);
        thumb(o, i * s, m - 5, 0.13, 0.4);
      });
      thud(o, 4 * s, 0.4);
      [60, 64, 67, 72, 76, 84].forEach((m, i) => thumb(o, 4 * s + i * 0.018, m, 0.27, 1.3));
      [
        [5, 79],
        [6, 84],
        [6.5, 88],
        [7, 91],
        [8, 96],
      ].forEach(([k, m]) => berry(o, k * s, m, 0.1, 0.6));
      room(o, 0.55);
      return o;
    },
  ],
  lose: [
    0.095,
    () => {
      const o = secs(1.5);
      [
        [0, 69],
        [0.19, 67],
        [0.4, 64],
        [0.64, 62],
        [0.92, 60],
      ].forEach(([t, m], i) => {
        thumb(o, t, m, 0.4 - i * 0.025, 0.6);
        ring(o, t, hz(m - 12), 0.12, 0.6, 0.03);
      });
      air(o, 0.75, 0.7, 700, 320, 0.8, 0.12); // a sigh
      room(o, 0.5);
      return o;
    },
  ],
  button: [
    0.07,
    () => {
      const o = secs(0.1);
      wood(o, 0, 470, 0.5);
      ring(o, 0, 236, 0.2, 0.06, 0.002);
      return o;
    },
  ],
  purr: [
    0.075,
    () => {
      const o = secs(1.2);
      const breath = t =>
        (t < 0.55 ? bump(t / 0.62) : 0.12 + 0.85 * bump((t - 0.5) / 0.7)) * Math.min(1, (1.2 - t) * 12);
      for (let t = 0.02; t < 1.13;) {
        // about 25 soft flutters a second, breathing in then out
        const out = t > 0.55,
          a = breath(t) * (0.8 + rnd() * 0.35);
        ring(o, t, out ? 92 : 104, a * 0.4, 0.06, 0.004);
        ring(o, t, (out ? 265 : 300) * (0.97 + rnd() * 0.06), a * 0.4, 0.045, 0.003);
        ring(o, t, (out ? 480 : 545) * (0.96 + rnd() * 0.08), a * 0.22, 0.032, 0.002);
        air(o, t, 0.034, out ? 780 : 950, 520, 1.2, a * 0.42, snap);
        t += (out ? 0.0415 : 0.037) * (0.96 + rnd() * 0.08);
      }
      return o;
    },
  ],
  purring: [
    0.07,
    () => {
      // the same flutters as `purr`, but 2.4 s that join up end to end, for as long as she is stroked
      const o = secs(2.7),
        n = Math.round(2.4 * sr);
      for (let t = 0; t < 2.37;) {
        const out = t > 1.15,
          a = (0.45 + 0.55 * (out ? bump((t - 1.1) / 1.3) : bump((t + 0.05) / 1.2))) * (0.8 + rnd() * 0.35);
        ring(o, t, out ? 92 : 104, a * 0.4, 0.06, 0.004);
        ring(o, t, (out ? 265 : 300) * (0.97 + rnd() * 0.06), a * 0.4, 0.045, 0.003);
        ring(o, t, (out ? 480 : 545) * (0.96 + rnd() * 0.08), a * 0.22, 0.032, 0.002);
        air(o, t, 0.034, out ? 780 : 950, 520, 1.2, a * 0.42, snap);
        t += (out ? 0.0415 : 0.037) * (0.96 + rnd() * 0.08);
      }
      for (let i = n; i < o.length; i++) o[i - n] += o[i]; // what rings past the end belongs to the start
      o.copyWithin(n, 0, o.length - n);
      return o;
    },
  ],
  meow: [
    0.105,
    () => {
      // "prrt-ip!"
      const o = secs(0.46);
      throat(
        o,
        0,
        0.43,
        x => 430 + 250 * bump(x * 0.78 + 0.02) + 70 * x + 9 * Math.sin(TAU * 7 * x),
        x => Math.min(1, x * 11) * (1 - x) ** 0.8,
        [
          [x => 720 + 620 * bump(x * 0.95), 3, 1],
          [x => 1750 + 500 * bump(x), 5, 0.4],
        ],
        27,
        0,
        0.1,
        0.5,
      );
      for (let i = 0, n = Math.round(0.17 * sr); i < n; i++) {
        // the roll lives only in the first part
        o[i] *= 1 - 0.7 * (1 - i / n) * (0.5 + 0.5 * Math.cos((TAU * 29 * i) / sr));
      }
      return o;
    },
  ],
  zoom: [
    0.09,
    () => {
      const o = secs(0.8);
      let t = 0.005;
      for (let s = 0; s < 5; s++) {
        // five bounding strides, louder then away
        const a = [0.6, 0.85, 1, 0.75, 0.42][s];
        [0, 0.027, 0.066, 0.09].forEach((d, k) => {
          const u = t + d + rnd() * 0.004,
            f = [205, 230, 165, 182][k] * (1 + s * 0.03);
          ring(o, u, f, a * 0.42, 0.06, 0.002);
          ring(o, u, f * 2.6, a * 0.25, 0.035, 0.0015);
          air(o, u, 0.02, 1500, 900, 1, a * 0.24, snap);
        });
        t += 0.152 - s * 0.004;
      }
      air(o, 0.05, 0.72, 500, 1500, 0.8, 0.14);
      return o;
    },
  ],
  unlock: [
    0.09,
    () => {
      const o = secs(1.15);
      air(o, 0, 0.24, 700, 3200, 0.9, 0.42, x => bump(x ** 0.8) * (0.75 + 0.25 * Math.sin(38 * x)));
      air(o, 0.2, 0.07, 1500, 600, 0.9, 0.5, snap); // the page lands
      ring(o, 0.2, 190, 0.2, 0.08, 0.003);
      [84, 88, 91, 93, 96].forEach((m, i) => berry(o, 0.27 + i * 0.055, m, 0.2 - i * 0.014, 0.6));
      thumb(o, 0.27, 72, 0.22, 0.8);
      room(o, 0.5);
      return o;
    },
  ],
  star: [
    0.105,
    i => {
      const o = secs(i === 2 ? 1.0 : 0.65),
        m = [79, 81, 84][i];
      thumb(o, 0, m - 12, 0.3, 0.55);
      berry(o, 0.004, m, 0.4, i === 2 ? 0.85 : 0.55);
      if (i === 2) {
        berry(o, 0.07, 88, 0.2, 0.75);
        berry(o, 0.14, 91, 0.15, 0.7);
      }
      air(o, 0, 0.09, 2600, 4200, 1.2, 0.05);
      room(o, 0.5);
      return o;
    },
  ],
};

const MUSIC = {
  t60: [
    0.1,
    () => {
      const o = secs(1.5);
      thumb(o, 0, 60, 0.6, 1.1);
      return o;
    },
  ],
  t67: [
    0.1,
    () => {
      const o = secs(1.4);
      thumb(o, 0, 67, 0.6, 1.1);
      return o;
    },
  ],
  t74: [
    0.1,
    () => {
      const o = secs(1.2);
      thumb(o, 0, 74, 0.6, 1.1);
      return o;
    },
  ],
  t81: [
    0.1,
    () => {
      const o = secs(1.1);
      thumb(o, 0, 81, 0.6, 1.1);
      return o;
    },
  ],
  bass: [
    0,
    () => {
      // C2, rounded, with just enough 2nd and 3rd harmonic for small speakers
      const o = secs(1.5),
        f = hz(36);
      ring(o, 0, f, 0.42, 1.7, 0.012);
      ring(o, 0, f * 2, 0.2, 1.1, 0.009);
      ring(o, 0, f * 3, 0.07, 0.6, 0.008);
      return o;
    },
  ],
  brush: [
    0.05,
    () => {
      const o = secs(0.3);
      air(o, 0, 0.28, 2600, 1700, 0.6, 0.4, x => bump(x ** 0.55));
      return o;
    },
  ],
  shake: [
    0.03,
    () => {
      const o = secs(0.07);
      air(o, 0, 0.06, 3600, 2900, 0.8, 0.4, x => bump(x ** 0.7));
      return o;
    },
  ],
};

function finish(o, level) {
  const n = o.length,
    win = Math.round(0.06 * sr),
    k = Math.exp((-TAU * 250) / sr);
  const tail = Math.min(n >> 2, Math.round((n > sr * 0.3 ? 0.06 : 0.01) * sr));
  for (let i = 0; i < tail; i++) o[n - 1 - i] *= i / tail;
  if (!level) return o;
  if (n > sr * 0.3) {
    // take out any sub-bass drift a phone could only waste power on
    const d = Math.exp((-TAU * 30) / sr);
    for (let i = 0, x1 = 0, y = 0; i < n; i++) {
      const x = o[i];
      y = d * y + x - x1;
      x1 = x;
      o[i] = y;
    }
  }
  const e = new Float32Array(n);
  let hp = 0,
    prev = 0,
    sum = 0,
    max = 0,
    peak = 0;
  for (let i = 0; i < n; i++) {
    const x = o[i];
    hp = k * (hp + x - prev);
    prev = x;
    e[i] = hp * hp;
    sum += e[i];
    if (i >= win) sum -= e[i - win];
    if (sum > max) max = sum;
    const a = x < 0 ? -x : x;
    if (a > peak) peak = a;
  }
  const g = Math.min(level / Math.sqrt(max / win || 1), 0.66 / (peak || 1));
  for (let i = 0; i < n; i++) o[i] *= g;
  return o;
}

/* ---------- engine ---------- */

const MAX_VOICES = 12;
let ctx = null,
  sfxBus,
  music = null;
let soundOn = true,
  musicOn = false,
  parts = 1;
const voices = [];
let lastTap = 0;
const bank = new Map();

function compute(name, v) {
  const key = name + v;
  let [level, render] = SFX[name] || MUSIC[name];
  if (name === 'place') level *= 0.88 + v * 0.045; // the melody leans in as it climbs
  seed = 7;
  for (let i = 0; i < key.length; i++) seed = Math.imul(seed, 31) + key.charCodeAt(i);
  return finish(render(v), level);
}
function store(key, data, rate = sr) {
  const b = ctx.createBuffer(1, data.length, rate);
  b.getChannelData(0).set(data);
  bank.set(key, b);
  return b;
}
const buffer = (name, v = '') => bank.get(name + v) || store(name + v, compute(name, v));

// Everything beyond the first tap, the most likely sounds first.
const JOBS = [
  ['untap', ''],
  ...PENTA.map((_, i) => ['place', i]),
  ['ripple', ''],
  ['wrong', ''],
  ['off', ''],
  ['treat', ''],
  ...Object.keys(MUSIC).map(n => [n, '']),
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
const WORKER = 'pepper-audio';

// Render off the main thread by loading this same file as a worker, so no frame is ever
// dropped for it. Where that is not possible, fall back to idle slices.
function warm() {
  let w;
  const fallback = () => {
    if (w) w.terminate();
    w = null;
    warmIdle();
  };
  try {
    w = new Worker(import.meta.url, { type: 'module', name: WORKER });
    let watchdog = setTimeout(fallback, 4000);
    w.onmessage = e => {
      clearTimeout(watchdog);
      if (!e.data) {
        w.terminate();
        w = null;
        return;
      }
      const [key, data] = e.data;
      if (!bank.has(key)) store(key, data);
      watchdog = setTimeout(fallback, 4000);
    };
    w.onerror = e => {
      e.preventDefault();
      clearTimeout(watchdog);
      fallback();
    };
    w.postMessage(sr);
  } catch {
    warmIdle();
  }
}
function warmIdle() {
  const jobs = JOBS.filter(([n, v]) => !bank.has(n + v));
  const ric = window.requestIdleCallback
    ? f => window.requestIdleCallback(f, { timeout: 120 })
    : f => setTimeout(f, 24); // Safari
  const step = () => {
    const j = jobs.shift();
    if (!j) return;
    try {
      buffer(j[0], j[1]);
    } catch {
      /* one bad render must not stop the rest */
    }
    ric(step);
  };
  ric(step);
}
if (typeof document === 'undefined' && globalThis.name === WORKER) {
  globalThis.onmessage = e => {
    sr = e.data;
    for (const [n, v] of JOBS) {
      const data = compute(n, v);
      globalThis.postMessage([n + v, data], [data.buffer]);
    }
    globalThis.postMessage(null);
  };
}

function limiterCurve() {
  // spans inputs of -2..2: straight to 0.6, then eases towards 0.92
  const n = 8193,
    c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 4 - 2,
      a = Math.abs(x);
    c[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.32 * Math.tanh((a - 0.6) / 0.32));
  }
  return c;
}

const gain = (v, to) => {
  const g = ctx.createGain();
  g.gain.value = v;
  if (to) g.connect(to);
  return g;
};
function glide(param, to, tc) {
  const t = ctx.currentTime;
  if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(t);
  else param.cancelScheduledValues(t);
  param.setTargetAtTime(to, t, tc);
}
function resume() {
  if (ctx.state === 'running' || ctx.state === 'closed') return;
  try {
    const p = ctx.resume();
    if (p && p.catch) p.catch(() => {});
  } catch {
    /* needs a gesture */
  }
}

// The touch that unlocks audio wants its own tick at once, so those two tiny sounds and the
// limiter curve are computed just after load, at 48 kHz (any context can play that).
const early = {};
const quiet = f => {
  if (globalThis.requestIdleCallback) requestIdleCallback(f, { timeout: 300 });
  else setTimeout(f, 24);
};
if (typeof document !== 'undefined') {
  // one at a time, so that no frame is late for them
  const todo = [
    () => {
      early.tap = compute('tap', '');
    },
    () => {
      early.button = compute('button', '');
    },
    () => {
      early.curve = limiterCurve();
    },
  ];
  const next = () => {
    if (ctx || !todo.length) return;
    todo.shift()();
    quiet(next);
  };
  quiet(next);
}

// Opening the sound engine takes a noticeable moment, so it happens in a quiet spell after loading and the
// first touch only has to wake it. A touch that comes sooner does the whole job itself.
let nudged = false,
  filled = false;
function setup() {
  if (!ctx && !build()) return false;
  fill();
  return true;
}
function fill() {
  if (filled) return;
  filled = true;
  for (const k of ['tap', 'button']) {
    // ready for the very first touch
    if (early[k]) store(k, early[k], 48000);
    else buffer(k);
  }
  warm();
}
if (typeof document !== 'undefined')
  setTimeout(() => {
    try {
      if (!ctx && !document.hidden && open())
        quiet(
          safe(() => {
            if (!ctx && build()) quiet(safe(fill));
          }),
        );
    } catch {
      /* the first touch tries again */
    }
  }, 1400);

let opened = null; // the engine alone. build() puts the mixer on it
function open() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  // Mix with whatever the player is already listening to, and respect the silent switch.
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'ambient';
  } catch {
    /* optional */
  }
  try {
    opened = new AC({ latencyHint: 'interactive' });
  } catch {
    opened = new AC();
  }
  return opened;
}
function build() {
  ctx = opened || open();
  if (!ctx) return false;
  sr = ctx.sampleRate;

  const shaper = ctx.createWaveShaper();
  shaper.curve = early.curve || limiterCurve();
  shaper.connect(ctx.destination);
  const limiter = gain(0.5, shaper);
  sfxBus = gain(soundOn ? 1 : 0, limiter);
  music = makeMusic(limiter);

  document.addEventListener('visibilitychange', () => {
    away = document.hidden;
    onVisibility();
  });
  window.addEventListener('pagehide', sleep);
  window.addEventListener('pageshow', onVisibility);
  ctx.onstatechange = () => {
    if (ctx.state === 'running' && musicOn && !document.hidden && !away) music.start();
  };
  ctx.onstatechange(); // where sound may start without a touch, it is running by now
  return true;
}

let sleepTimer = 0,
  away = false; // away: the app is in the background
function sleep() {
  purr(0, 0.02);
  music.stop(0.05);
  clearTimeout(sleepTimer);
  sleepTimer = setTimeout(() => {
    try {
      ctx.suspend().catch(() => {});
    } catch {
      /* fine */
    }
  }, 250);
}
function onVisibility() {
  if (document.hidden || away) return sleep();
  clearTimeout(sleepTimer);
  resume();
  if (musicOn) music.start();
}

function release(v) {
  const i = voices.indexOf(v);
  if (i >= 0) voices.splice(i, 1);
  if (hum === v) hum = null;
  v.src.disconnect();
  v.amp.disconnect();
}

function makeRoom() {
  while (voices.length >= MAX_VOICES) {
    // the oldest bows out over a few ms, without a click
    const old = voices.shift(),
      t = ctx.currentTime;
    old.amp.gain.setTargetAtTime(0, t, 0.004);
    old.src.stop(t + 0.03);
  }
}

// A purr that lasts: call it with a loudness as often as you like while she is stroked, and with 0 when that ends.
let hum = null;
function purr(vol, tc = 0.12) {
  if (!vol) {
    if (!hum) return;
    const h = hum;
    hum = null;
    glide(h.amp.gain, 0, tc);
    h.src.stop(ctx.currentTime + tc * 6);
    return;
  }
  if (!ctx || !soundOn || document.hidden) return;
  if (ctx.state !== 'running') {
    resume();
    return;
  } // the next call finds it awake
  if (!hum) {
    const buf = buffer('purring'),
      src = ctx.createBufferSource(),
      amp = gain(0, sfxBus),
      voice = { src, amp, vol: 0 };
    makeRoom();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = 0.15;
    src.loopEnd = 2.55;
    src.connect(amp);
    voices.push(voice);
    hum = voice;
    src.onended = () => release(voice);
    src.start();
  }
  if (hum.vol !== vol) {
    hum.vol = vol;
    glide(hum.amp.gain, vol, 0.09);
  }
}

function play(name, opts) {
  if (!ctx || !soundOn || document.hidden || !Object.hasOwn(SFX, name)) return;
  const raw = Number(opts && opts.step) || 0;
  let v = '',
    rate = 1,
    vol = 1;
  if (name === 'tap') {
    const now = performance.now();
    if (now - lastTap < 14) return; // two pointer samples in one frame: one tick is enough
    lastTap = now;
    rate = 2 ** ((Math.min(20, Math.max(0, raw)) * 0.3 + Math.random() * 0.3 - 0.15) / 12);
    vol = 0.9 + Math.random() * 0.1;
  } else if (name === 'place') {
    const of = Math.min(10, Math.max(1, Number(opts && opts.of) || 10));
    v = Math.min(9, Math.max(0, Math.round(raw + 10 - of)));
  } else if (name === 'star') {
    v = Math.min(2, Math.max(0, Math.round(raw)));
  } else if (name === 'ball') {
    v = !opts || opts.yes == null ? '?' : opts.yes ? 'y' : 'n';
  } else if (name === 'purr' || name === 'meow' || name === 'wrong' || name === 'zoom') {
    rate = 0.97 + Math.random() * 0.06; // a real cat never says it twice the same way
  }

  if (ctx.state !== 'running') {
    resume();
    if (voices.length > 1) return; // do not pile up a burst for when the context wakes
  }
  makeRoom();
  const src = ctx.createBufferSource();
  src.buffer = buffer(name, v);
  if (rate !== 1) src.playbackRate.value = rate;
  const amp = gain(vol, sfxBus);
  src.connect(amp);
  const voice = { src, amp };
  voices.push(voice);
  src.onended = () => release(voice);
  src.start(Number(opts && opts.at) || 0);
  if (name === 'win') music.duck(0.45, 1.5);
  else if (name === 'lose' || name === 'ball') music.duck(0.65, 1.3);
}

/* ---------- music: a slow, never-quite-repeating quilt ---------- */

// [bass, chord tones]. All white notes, so every `place` note sits inside every chord.
const CH = {
  C9: [36, [64, 67, 71, 74]],
  F9: [41, [64, 67, 69, 72]],
  Am9: [45, [64, 67, 71, 72]],
  Dm9: [38, [65, 69, 72, 76]],
  Em7: [40, [62, 67, 71, 74]],
  G11: [43, [65, 69, 72, 74]],
  CE: [40, [60, 67, 72, 74]],
  F6: [41, [62, 65, 69, 72]],
  C69: [36, [64, 67, 69, 74]],
  AmG: [43, [64, 69, 72, 76]],
};
// Each four-bar patch lists alternatives per bar; one is picked on every pass.
const PATCHES = [
  [['C9', 'C69'], ['Em7', 'CE'], ['F9'], ['Dm9', 'F6']],
  [['Am9'], ['AmG', 'Em7'], ['F6', 'F9'], ['G11']],
  [['F9'], ['CE', 'C9'], ['Dm9'], ['Em7', 'Am9']],
  [['Dm9', 'F6'], ['G11'], ['Am9', 'CE'], ['C69', 'F9']],
];
const FOLLOWS = [
  [1, 2, 1],
  [2, 3, 0],
  [3, 1, 3],
  [0, 0, 2],
];
const LEAD = [67, 69, 72, 74, 76, 79, 81, 84];

function makeMusic(out) {
  const BEAT = 60 / 76,
    AHEAD = 0.4,
    TICK = 120;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -26;
  comp.ratio.value = 3;
  comp.attack.value = 0.01;
  comp.release.value = 0.25;
  comp.connect(out);
  const duckG = gain(1, comp),
    fade = gain(0, duckG);
  const soft = ctx.createBiquadFilter();
  soft.type = 'lowpass';
  soft.frequency.value = 3400;
  soft.Q.value = 0.3;
  soft.connect(fade);
  // one felted echo, a dotted eighth behind
  const echo = ctx.createDelay(1),
    damp = ctx.createBiquadFilter(),
    back = gain(0.28),
    wet = gain(0.24, soft);
  echo.delayTime.value = BEAT * 0.75;
  damp.type = 'lowpass';
  damp.frequency.value = 1500;
  echo.connect(damp);
  damp.connect(back);
  back.connect(echo);
  damp.connect(wet);
  const side = p => {
    const g = gain(1);
    if (ctx.createStereoPanner) {
      const s = ctx.createStereoPanner();
      s.pan.value = p;
      g.connect(s);
      s.connect(soft);
    } else g.connect(soft);
    g.connect(echo);
    return g;
  };
  const left = side(-0.35),
    right = side(0.35),
    mid = gain(1, soft);

  let timer = 0,
    live = false,
    at = 0,
    slot = 0,
    bar = 0,
    patch = 0,
    chords = [],
    events = [];
  let motif = [],
    busy = 0.5,
    rest = false,
    level = parts,
    coda = false;
  const R = Math.random,
    pick = a => a[(R() * a.length) | 0];

  function note(name, t, vol, rate, bus) {
    const s = ctx.createBufferSource(),
      g = gain(vol, bus);
    s.buffer = buffer(name);
    s.playbackRate.value = rate;
    s.connect(g);
    s.onended = () => {
      s.disconnect();
      g.disconnect();
    };
    s.start(t);
  }
  function tine(midi, t, vol, bus) {
    const root = midi < 64 ? 60 : midi < 71 ? 67 : midi < 78 ? 74 : 81;
    note('t' + root, t, vol, 2 ** ((midi - root + (R() - 0.5) * 0.06) / 12), bus);
  }
  function newMotif() {
    // three to five notes, wandering by step
    motif = [];
    let d = 1 + ((R() * 4) | 0);
    for (const p of pick([
      [0, 3, 4],
      [1, 2, 5],
      [0, 2, 3, 6],
      [2, 3, 5, 6],
      [0, 1, 3, 6, 7],
      [3, 4, 7],
    ])) {
      motif.push([p, d]);
      d = Math.min(6, Math.max(0, d + pick([-2, -1, -1, 1, 1, 2])));
    }
  }
  function compose() {
    // fill `events` for one bar: [eighth, play(t)]
    const b = bar % 4;
    if (b === 0) {
      if (bar) patch = pick(FOLLOWS[patch]);
      chords = PATCHES[patch].map(pick);
      busy = Math.min(0.85, Math.max(0.25, busy + (R() - 0.5) * 0.3));
      rest = bar > 4 && R() < 0.2; // now and then the brushes sit a patch out
      if (!motif.length || R() < 0.6) newMotif();
    }
    const [root, tones] = CH[chords[b]];
    const ev = []; // [eighth, play(t), how many parts must be in]
    const bass = (p, m, v) =>
      ev.push([
        p,
        t =>
          note(
            'bass',
            t,
            v * (1.35 - 0.35 * level), // alone it steps forward
            2 ** ((m - 36) / 12),
            mid,
          ),
      ]);
    bass(0, root, 0.5);
    if (R() < 0.7) bass(pick([3, 4, 5]), R() < 0.65 ? root : root + (R() < 0.5 ? 7 : 12), 0.32);
    // rolling chord tones, each bar in its own order
    const flip = R() < 0.35;
    for (let p = 0; p < 8; p++) {
      if (p && R() > busy * (p % 2 ? 0.75 : 0.95)) continue;
      const m = tones[flip ? 3 - (p % 4) : (p + (p > 3 ? 1 : 0)) % 4];
      ev.push([p, t => tine(m, t, 0.2 + R() * 0.09, p % 2 ? right : left), p === 0 ? 0.1 : p === 4 ? 0.2 : 0.3]);
    }
    // melody: say it, answer it, say it again a little differently, breathe
    const tune = b === 3 ? (R() < 0.4 ? motif.slice(0, 1) : []) : b === 1 ? motif.slice(-2 - ((R() * 2) | 0)) : motif;
    if (!(bar < 2 || (rest && R() < 0.5))) {
      for (const [k, [p, d]] of tune.entries()) {
        const m = LEAD[Math.min(7, Math.max(0, d + (b === 2 && R() < 0.4 ? pick([-1, 1]) : 0)))];
        ev.push([p, t => tine(m, t, 0.36 + R() * 0.12, R() < 0.5 ? left : right), Math.min(0.6, 0.4 + k * 0.1)]);
      }
    }
    if (!rest && bar > 1) {
      for (const p of [2, 6])
        ev.push([p, t => note('brush', t - 0.03, 0.3 + R() * 0.1, 0.94 + R() * 0.12, mid), p < 4 ? 0.7 : 0.8]);
      for (let p = 0; p < 8; p++)
        if (R() < 0.45) ev.push([p, t => note('shake', t, 0.18 + R() * 0.16, 0.9 + R() * 0.2, mid), p % 2 ? 1 : 0.9]);
    }
    events = Array.from({ length: 8 }, () => []);
    for (const [p, f, need = 0] of ev) events[p].push([f, need - 0.001]);
    bar++;
  }
  function close() {
    // one bar under the last phrase: dominant, home, breathe. Then a new patch begins.
    events = Array.from({ length: 8 }, () => []);
    coda = false;
    bar = Math.ceil(bar / 4) * 4;
    for (const [p, m, v] of [
      [0, 43, 0.5],
      [2, 36, 0.6],
    ])
      events[p].push([t => note('bass', t, v, 2 ** ((m - 36) / 12), mid), 0]);
    events[2].push([t => note('brush', t, 0.4, 1, mid), 0]);
  }
  function tick() {
    if (ctx.state !== 'running' || !Object.keys(MUSIC).every(n => bank.has(n))) return;
    const now = ctx.currentTime;
    if (at < now + 0.04) at = now + 0.08; // first note, or the page was stuck: carry on from here
    while (at < now + AHEAD) {
      if (slot % 2 === 0) level = parts; // parts come and go on the beat, and what already rings rings out
      if (slot === 0) {
        if (coda) close();
        else compose();
      }
      for (const [f, need] of events[slot]) if (level >= need) f(at + R() * 0.012);
      at += BEAT * (slot % 2 ? 0.44 : 0.56); // lazy swing
      slot = (slot + 1) % 8;
    }
  }
  return {
    start() {
      if (live || document.hidden) return;
      live = true;
      clearInterval(timer);
      glide(fade.gain, 0.62, 0.7);
      timer = setInterval(tick, TICK);
      setTimeout(tick, 60); // off the tap that turned it on
    },
    stop(tc = 0.25) {
      if (!live) return;
      live = false;
      clearInterval(timer);
      glide(fade.gain, 0, tc);
    },
    coda() {
      // gives the time of the next beat, where the last phrase starts, or 0 if nothing is playing
      if (!live || ctx.state !== 'running' || !events.length) return 0;
      at = Math.max(at + (slot % 2 ? BEAT * 0.44 : 0), ctx.currentTime + 0.05);
      slot = 0;
      coda = true;
      return at;
    },
    phrase(t) {
      note('finale', t, 0.8, 1, soft);
    },
    duck(to, hold) {
      if (!live) return;
      glide(duckG.gain, to, 0.06);
      duckG.gain.setTargetAtTime(1, ctx.currentTime + hold, 0.5);
    },
  };
}

/* ---------- the sound of a film on a card ---------- */

// Heard once, while the film runs for the first time. The music steps back for it. from: how far the film is by now, in seconds.
let reel = null;
const still = () => {
  const r = reel;
  reel = null;
  if (!r) return;
  music.duck(1, 0);
  r.src.onended = null;
  glide(r.amp.gain, 0, 0.08);
  r.src.stop(ctx.currentTime + 0.5);
};
async function film(bytes, from) {
  still();
  const me = (film.last = {});
  if (!soundOn || !ctx || ctx.state !== 'running') return;
  try {
    const buf = await new Promise((y, n) => ctx.decodeAudioData(bytes, y, n)?.catch(n)),
      at = from();
    if (film.last !== me || at == null || at >= buf.duration || ctx.state !== 'running') return;
    const src = ctx.createBufferSource(),
      amp = gain(0.9, sfxBus);
    src.buffer = buf;
    src.connect(amp);
    src.onended = () => {
      reel = null;
      src.disconnect();
      amp.disconnect();
    };
    src.start(0, at);
    reel = { src, amp };
    music.duck(0.3, buf.duration - at);
  } catch {
    /* the film goes on without it */
  }
}

/* ---------- public ---------- */

const safe =
  f =>
  (...a) => {
    try {
      f(...a);
    } catch {
      /* sound must never break the game */
    }
  };

export const audio = {
  unlock: safe(() => {
    if (!filled && !setup()) return;
    if (!document.hidden) resume();
    if (nudged) return;
    nudged = true;
    const s = ctx.createBufferSource(); // iOS wants a source started inside the gesture
    s.buffer = ctx.createBuffer(1, 1, sr);
    s.connect(ctx.destination);
    s.start(0);
    s.onended = () => s.disconnect();
    if (musicOn) music.start();
  }),
  setSound: safe(on => {
    soundOn = !!on;
    if (ctx) glide(sfxBus.gain, soundOn ? 1 : 0, 0.015);
  }),
  setMusic: safe(on => {
    musicOn = !!on;
    if (nudged) {
      if (musicOn) music.start();
      else music.stop();
    }
  }),
  // How much of the arrangement plays, 0 (bass alone) to 1 (everything).
  setParts: safe(x => {
    parts = Math.min(1, Math.max(0, Number(x) || 0));
  }),
  // The song's last phrase, on the next beat when music is playing, else at once.
  finish: safe(() => {
    if (!ctx || document.hidden) return;
    const t = musicOn ? music.coda() : 0;
    if (soundOn) play('finale', { at: t });
    else if (t) music.phrase(t);
  }),
  play: safe(play),
  film,
  hushFilm: safe(() => {
    film.last = null;
    still();
  }),
  heard: () => soundOn,
  purr: safe(purr),
  // The iPhone app says so when it goes to the background and when it is back.
  rest: safe(on => {
    away = !!on;
    if (ctx) onVisibility();
  }),
};
