// Every sound of an opening is made on the spot, no files, except the one tune a card plays. Sounds that follow a finger are held open and turned up and down.
import { randomBetween } from '../lib/random.js';
let AC,
  out,
  dust,
  on = true;
export const wake = () => {
  const A = window.AudioContext || window.webkitAudioContext;
  if (!A) return;
  AC ||= new A();
  if (AC.state !== 'running') AC.resume?.().catch?.(() => {});
};
for (const e of ['click', 'touchend', 'pointerup', 'pointerdown'])
  addEventListener(e, wake, { capture: true, passive: true });
/* Two seconds of noise, for the small room around everything and for paper. An opening has it worked out ahead, a piece in every quiet moment: all at once it held up the first picture on a slow phone */
const RATE = 48000,
  raw = [];
let mixed = false;
const grain = (a, room, i = 0, to = a.length) => {
  for (; i < to; i++) a[i] = (Math.random() * 2 - 1) * (room ? (1 - i / a.length) ** 3.2 : 1);
  return a;
};
export async function ahead(rest) {
  if (raw.length) return;
  raw.push(new Float32Array((RATE * 0.9) | 0), new Float32Array((RATE * 0.9) | 0), new Float32Array(RATE));
  for (const a of raw)
    for (let i = 0; i < a.length; i += 6000) {
      await rest();
      grain(a, a !== raw[2], i, Math.min(a.length, i + 6000));
    }
  mixed = true;
}
const ok = () => {
  if (!on || !AC || AC.state !== 'running') return false;
  if (out) return true;
  out = AC.createGain();
  out.gain.value = 0.6;
  const c = AC.createDynamicsCompressor();
  out.connect(c);
  c.connect(AC.destination);
  // a small room around everything: half a second of noise that dies away
  const n = (AC.sampleRate * 0.9) | 0,
    r = AC.createBuffer(2, n, AC.sampleRate);
  const had = mixed && AC.sampleRate === RATE;
  for (const ch of [0, 1])
    if (had) r.copyToChannel(raw[ch], ch);
    else grain(r.getChannelData(ch), true);
  const v = AC.createConvolver(),
    g = AC.createGain();
  v.buffer = r;
  g.gain.value = 0.28;
  out.connect(v);
  v.connect(g);
  g.connect(c);
  dust = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
  if (had) dust.copyToChannel(raw[2], 0);
  else grain(dust.getChannelData(0));
  return true;
};
const env = (g, t, a, d, v) => {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
};
export function tone(f, d = 0.3, v = 0.2, o = {}) {
  if (!ok()) return;
  const t = AC.currentTime + (o.at || 0),
    s = AC.createOscillator(),
    g = AC.createGain();
  s.type = o.type || 'sine';
  s.frequency.setValueAtTime(f, t);
  if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + d);
  env(g, t, o.a || 0.004, d, v);
  s.connect(g);
  g.connect(out);
  s.start(t);
  s.stop(t + d + 0.1);
}
export function noise(d = 0.2, f = 2000, v = 0.3, o = {}) {
  if (!ok()) return;
  const t = AC.currentTime + (o.at || 0),
    s = AC.createBufferSource(),
    b = AC.createBiquadFilter(),
    g = AC.createGain();
  s.buffer = dust;
  s.loop = true;
  b.type = o.type || 'bandpass';
  b.Q.value = o.q || 1;
  b.frequency.setValueAtTime(f, t);
  if (o.to) b.frequency.exponentialRampToValueAtTime(o.to, t + d);
  env(g, t, o.a || 0.003, d, v);
  s.connect(b);
  b.connect(g);
  g.connect(out);
  s.start(t, Math.random() * 0.5);
  s.stop(t + d + 0.1);
}
/** A sound that lasts: set(how loud 0..1, how high in Hz). kind: 'paper' rustles, 'hum' is a low chord, 'purr' is her. */
export function held(kind) {
  let n = null;
  const start = () => {
      if (n || !ok()) return;
      const g = AC.createGain();
      g.gain.value = 0.0001;
      g.connect(out);
      n = { g, s: [], f: [] };
      if (kind === 'hum')
        for (const k of [1, 1.5, 2.01]) {
          const s = AC.createOscillator();
          s.type = 'triangle';
          s.frequency.value = 110 * k;
          s.connect(g);
          s.start();
          n.s.push(s);
          n.f.push([s.frequency, k]);
        }
      else {
        const s = AC.createBufferSource(),
          b = AC.createBiquadFilter();
        s.buffer = dust;
        s.loop = true;
        b.type = kind === 'purr' ? 'lowpass' : 'bandpass';
        b.frequency.value = kind === 'purr' ? 210 : 2400;
        b.Q.value = 0.8;
        s.connect(b);
        n.f.push([b.frequency, 1]);
        n.s.push(s);
        if (kind === 'purr') {
          const l = AC.createOscillator(),
            q = AC.createGain(),
            z = AC.createGain();
          l.frequency.value = 24;
          q.gain.value = z.gain.value = 0.5;
          l.connect(q);
          q.connect(z.gain);
          b.connect(z);
          z.connect(g);
          l.start();
          n.s.push(l);
        } else b.connect(g);
        s.start();
      }
    },
    most = { paper: 0.5, hum: 0.07, purr: 0.55 }[kind];
  return {
    set(v, f) {
      if (v > 0.01) start();
      if (!n) return;
      const t = AC.currentTime;
      n.g.gain.setTargetAtTime(Math.max(0.0001, on ? v * most : 0), t, 0.035);
      if (f) for (const [p, k] of n.f) p.setTargetAtTime(f * k, t, 0.04);
    },
    stop() {
      if (!n) return;
      const m = n,
        t = AC.currentTime;
      n = null;
      m.g.gain.setTargetAtTime(0.0001, t, 0.07);
      for (const s of m.s) s.stop(t + 0.5);
    },
  };
}
export const chord = (l, d = 0.9, v = 0.1, gap = 0.06, type = 'triangle') =>
  l.forEach((f, i) => tone(f, d, v, { at: i * gap, type }));
const R = (high, low) => randomBetween(low, high),
  STEP = [523, 587, 659, 784, 880, 1047, 1175, 1319];
export const S = {
  /** one tooth of the seam gives way. p: how far along */
  tooth(p) {
    noise(0.035, 2600 + p * 2600, 0.42, { q: 1.4 });
    tone(150 + p * 260, 0.05, 0.12, { type: 'triangle' });
  },
  rip() {
    noise(0.26, 1500, 0.55, { q: 0.7, to: 5200 });
    noise(0.16, 420, 0.3);
    tone(170, 0.2, 0.5, { to: 55 });
  },
  open(n) {
    chord(
      [1, 1.25, 1.5, 2].map(k => 392 * k),
      1.1,
      0.07 + n * 0.008,
      0.05,
    );
    noise(0.7, 3600, 0.1, { a: 0.05, to: 7000 });
  },
  slide() {
    noise(0.16, 1500, 0.2, { to: 3600, q: 0.8 });
  },
  /** the pack's five cards play one little tune */
  land(i) {
    noise(0.05, 700, 0.3, { type: 'lowpass' });
    tone(STEP[[0, 2, 3, 4, 5, 6, 7][i % 7]], 0.5, 0.1, { type: 'triangle' });
  },
  thud() {
    tone(120, 0.22, 0.45, { to: 46 });
    noise(0.09, 340, 0.3, { type: 'lowpass' });
  },
  edge(p) {
    tone(880 + p * 660, 0.07, 0.05, { type: 'sine' });
    noise(0.02, 5200, 0.1, { q: 4 });
  },
  rare(r) {
    const b = [392, 440, 494, 523, 587, 587, 659, 587, 523, 523][r];
    chord(
      [1, 1.25, 1.5, 2, 2.5].map(k => b * k),
      0.8,
      0.07,
      0.055,
    );
    for (let i = 0; i < 6; i++) tone(R(5200, 2600), 0.25, 0.025, { at: R(0.4, 0.05) });
  },
  best(r) {
    const top = r > 7,
      b = top ? 262 : r === 5 ? 294 : 330;
    tone(65, 0.9, 0.55, { to: 40 });
    noise(1, 900, 0.3, { to: 6500, a: 0.03 });
    chord(
      [1, 1.25, 1.5, 2, 2.5, 3, ...(top ? [4, 5] : [])].map(k => b * k),
      top ? 2.4 : 1.5,
      0.12,
      top ? 0.11 : 0.06,
    );
    for (let i = 0; i < 14; i++) tone(R(6000, 2400), 0.3, 0.022, { at: R(1.2, 0.2) });
  },
  dark() {
    tone(70, 1.1, 0.5, { to: 38 });
    noise(0.7, 900, 0.2, { to: 180, a: 0.02 });
  },
  lub() {
    tone(62, 0.13, 0.5, { to: 44 });
    tone(54, 0.16, 0.36, { to: 38, at: 0.17 });
  },
  mew(s = 1) {
    for (const [a, v] of [
      [1, 0.16],
      [2, 0.06],
    ]) {
      tone(620 * s * a, 0.12, v, { to: 980 * s * a, type: 'triangle' });
      tone(980 * s * a, 0.24, v, { at: 0.1, to: 560 * s * a, type: 'triangle' });
    }
  },
};
/* one card plays a tune */
let tune, src;
export const getTune = url => {
  if (AC && url)
    tune ||= fetch(url)
      .then(r => {
        if (!r.ok) throw r.status;
        return r.arrayBuffer();
      })
      .then(b => new Promise((y, n) => AC.decodeAudioData(b, y, n)?.catch(n)))
      .catch(() => {
        tune = null;
      });
  return tune;
};
export async function play() {
  hush();
  const me = (src = {}),
    b = on && (await getTune());
  if (!b || src !== me || !ok()) return;
  const n = AC.createBufferSource(),
    g = AC.createGain();
  g.gain.value = 0.8;
  n.buffer = b;
  n.connect(g);
  g.connect(out);
  n.start();
  Object.assign(me, { n, g });
}
/** The sound of a film. It is heard once, from where the film is. */
export const getFilm = async url => {
  try {
    const r = AC && on && (await fetch(url));
    if (!r?.ok) return null;
    const b = await r.arrayBuffer();
    return await new Promise((y, n) =>
      AC.decodeAudioData(b, y, n)?.catch(n),
    ); /* a broken file must not reach the page as an error: the opening would end */
  } catch {
    return null;
  }
};
export async function playFilm(got, from) {
  hush();
  const me = (src = {}),
    b = await got,
    at = from();
  if (!b || src !== me || !ok() || at >= b.duration) return;
  const n = AC.createBufferSource(),
    g = AC.createGain();
  g.gain.value = 1;
  n.buffer = b;
  n.connect(g);
  g.connect(AC.destination);
  n.start(0, at);
  Object.assign(me, { n, g });
}
export function hush() {
  const s = src;
  src = null;
  if (s?.g) {
    s.g.gain.setTargetAtTime(0, AC.currentTime, 0.06);
    setTimeout(() => {
      try {
        s.n.stop();
      } catch {}
    }, 400);
  }
}
export const quiet = v => {
    on = v;
    if (out) out.gain.value = v ? 0.6 : 0;
    if (!v) hush();
  },
  rest = () => AC?.suspend?.().catch(() => {}),
  end = () => AC?.close?.().catch(() => {});
