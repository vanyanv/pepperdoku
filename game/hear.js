// Every sound of an opening is made on the spot, no files, except the one tune a card plays. Sounds that follow a finger are held open and turned up and down.
let AC, out, dust, on = true;
export const wake = () => { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; AC ||= new A; if (AC.state !== 'running') AC.resume?.().catch?.(() => { }); };
for (const e of ['click', 'touchend', 'pointerup', 'pointerdown']) addEventListener(e, wake, { capture: true, passive: true });
/* Two seconds of noise, for the small room around everything and for paper. An opening has it worked out ahead, a piece in every quiet moment: all at once it held up the first picture on a slow phone */
const RATE = 48000, raw = []; let mixed = false; const grain = (a, room, i = 0, to = a.length) => { for (; i < to; i++) a[i] = (Math.random() * 2 - 1) * (room ? (1 - i / a.length) ** 3.2 : 1); return a; };
export async function ahead(rest) { if (raw.length) return; raw.push(new Float32Array(RATE * .9 | 0), new Float32Array(RATE * .9 | 0), new Float32Array(RATE)); for (const a of raw) for (let i = 0; i < a.length; i += 6000) { await rest(); grain(a, a !== raw[2], i, Math.min(a.length, i + 6000)); } mixed = true; }
const ok = () => {
  if (!on || !AC || AC.state !== 'running') return false; if (out) return true;
  out = AC.createGain(); out.gain.value = .6; const c = AC.createDynamicsCompressor(); out.connect(c); c.connect(AC.destination);
  // a small room around everything: half a second of noise that dies away
  const n = AC.sampleRate * .9 | 0, r = AC.createBuffer(2, n, AC.sampleRate); const had = mixed && AC.sampleRate === RATE; for (const ch of [0, 1]) if (had) r.copyToChannel(raw[ch], ch); else grain(r.getChannelData(ch), true); const v = AC.createConvolver(), g = AC.createGain(); v.buffer = r; g.gain.value = .28; out.connect(v); v.connect(g); g.connect(c);
  dust = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); if (had) dust.copyToChannel(raw[2], 0); else grain(dust.getChannelData(0)); return true;
};
const env = (g, t, a, d, v) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
export function tone(f, d = .3, v = .2, o = {}) { if (!ok()) return; const t = AC.currentTime + (o.at || 0), s = AC.createOscillator(), g = AC.createGain(); s.type = o.type || 'sine'; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + d); env(g, t, o.a || .004, d, v); s.connect(g); g.connect(out); s.start(t); s.stop(t + d + .1); }
export function noise(d = .2, f = 2000, v = .3, o = {}) { if (!ok()) return; const t = AC.currentTime + (o.at || 0), s = AC.createBufferSource(), b = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = dust; s.loop = true; b.type = o.type || 'bandpass'; b.Q.value = o.q || 1; b.frequency.setValueAtTime(f, t); if (o.to) b.frequency.exponentialRampToValueAtTime(o.to, t + d); env(g, t, o.a || .003, d, v); s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random() * .5); s.stop(t + d + .1); }
/** A sound that lasts: set(how loud 0..1, how high in Hz). kind: 'paper' rustles, 'hum' is a low chord, 'purr' is her. */
export function held(kind) {
  let n = null; const start = () => {
    if (n || !ok()) return; const g = AC.createGain(); g.gain.value = .0001; g.connect(out); n = { g, s: [], f: [] };
    if (kind === 'hum') for (const k of [1, 1.5, 2.01]) { const s = AC.createOscillator(); s.type = 'triangle'; s.frequency.value = 110 * k; s.connect(g); s.start(); n.s.push(s); n.f.push([s.frequency, k]); }
    else { const s = AC.createBufferSource(), b = AC.createBiquadFilter(); s.buffer = dust; s.loop = true; b.type = kind === 'purr' ? 'lowpass' : 'bandpass'; b.frequency.value = kind === 'purr' ? 210 : 2400; b.Q.value = .8; s.connect(b); n.f.push([b.frequency, 1]); n.s.push(s); if (kind === 'purr') { const l = AC.createOscillator(), q = AC.createGain(), z = AC.createGain(); l.frequency.value = 24; q.gain.value = z.gain.value = .5; l.connect(q); q.connect(z.gain); b.connect(z); z.connect(g); l.start(); n.s.push(l); } else b.connect(g); s.start(); }
  }, most = { paper: .5, hum: .07, purr: .55 }[kind];
  return { set(v, f) { if (v > .01) start(); if (!n) return; const t = AC.currentTime; n.g.gain.setTargetAtTime(Math.max(.0001, on ? v * most : 0), t, .035); if (f) for (const [p, k] of n.f) p.setTargetAtTime(f * k, t, .04); }, stop() { if (!n) return; const m = n, t = AC.currentTime; n = null; m.g.gain.setTargetAtTime(.0001, t, .07); for (const s of m.s) s.stop(t + .5); } };
}
export const chord = (l, d = .9, v = .1, gap = .06, type = 'triangle') => l.forEach((f, i) => tone(f, d, v, { at: i * gap, type }));
const R = (a, b) => b + Math.random() * (a - b), STEP = [523, 587, 659, 784, 880, 1047, 1175, 1319];
export const S = {
  /** one tooth of the seam gives way. p: how far along */
  tooth(p) { noise(.035, 2600 + p * 2600, .42, { q: 1.4 }); tone(150 + p * 260, .05, .12, { type: 'triangle' }); },
  rip() { noise(.26, 1500, .55, { q: .7, to: 5200 }); noise(.16, 420, .3); tone(170, .2, .5, { to: 55 }); },
  open(n) { chord([1, 1.25, 1.5, 2].map(k => 392 * k), 1.1, .07 + n * .008, .05); noise(.7, 3600, .1, { a: .05, to: 7000 }); },
  slide() { noise(.16, 1500, .2, { to: 3600, q: .8 }); },
  /** the pack's five cards play one little tune */
  land(i) { noise(.05, 700, .3, { type: 'lowpass' }); tone(STEP[[0, 2, 3, 4, 5, 6, 7][i % 7]], .5, .1, { type: 'triangle' }); },
  thud() { tone(120, .22, .45, { to: 46 }); noise(.09, 340, .3, { type: 'lowpass' }); },
  edge(p) { tone(880 + p * 660, .07, .05, { type: 'sine' }); noise(.02, 5200, .1, { q: 4 }); },
  rare(r) { const b = [392, 440, 494, 523, 587, 587, 659, 587, 523, 523][r]; chord([1, 1.25, 1.5, 2, 2.5].map(k => b * k), .8, .07, .055); for (let i = 0; i < 6; i++) tone(R(5200, 2600), .25, .025, { at: R(.4, .05) }); },
  best(r) { const top = r > 7, b = top ? 262 : r === 5 ? 294 : 330; tone(65, .9, .55, { to: 40 }); noise(1, 900, .3, { to: 6500, a: .03 }); chord([1, 1.25, 1.5, 2, 2.5, 3, ...(top ? [4, 5] : [])].map(k => b * k), top ? 2.4 : 1.5, .12, top ? .11 : .06); for (let i = 0; i < 14; i++) tone(R(6000, 2400), .3, .022, { at: R(1.2, .2) }); },
  dark() { tone(70, 1.1, .5, { to: 38 }); noise(.7, 900, .2, { to: 180, a: .02 }); },
  lub() { tone(62, .13, .5, { to: 44 }); tone(54, .16, .36, { to: 38, at: .17 }); },
  mew(s = 1) { for (const [a, v] of [[1, .16], [2, .06]]) { tone(620 * s * a, .12, v, { to: 980 * s * a, type: 'triangle' }); tone(980 * s * a, .24, v, { at: .1, to: 560 * s * a, type: 'triangle' }); } }
};
/* one card plays a tune */
let tune, src; export const getTune = url => { if (AC && url) tune ||= fetch(url).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(b => new Promise((y, n) => AC.decodeAudioData(b, y, n)?.catch(n))).catch(() => { tune = null; }); return tune; };
export async function play() { hush(); const me = src = {}, b = on && await getTune(); if (!b || src !== me || !ok()) return; const n = AC.createBufferSource(), g = AC.createGain(); g.gain.value = .8; n.buffer = b; n.connect(g); g.connect(out); n.start(); Object.assign(me, { n, g }); }
/** The sound of a film. It is heard once, from where the film is. */
export const getFilm = async url => { try { const r = AC && on && await fetch(url); if (!r?.ok) return null; const b = await r.arrayBuffer(); return await new Promise((y, n) => AC.decodeAudioData(b, y, n)?.catch(n)); /* a broken file must not reach the page as an error: the opening would end */ } catch { return null; } };
export async function playFilm(got, from) { hush(); const me = src = {}, b = await got, at = from(); if (!b || src !== me || !ok() || at >= b.duration) return; const n = AC.createBufferSource(), g = AC.createGain(); g.gain.value = 1; n.buffer = b; n.connect(g); g.connect(AC.destination); n.start(0, at); Object.assign(me, { n, g }); }
export function hush() { const s = src; src = null; if (s?.g) { s.g.gain.setTargetAtTime(0, AC.currentTime, .06); setTimeout(() => { try { s.n.stop(); } catch { } }, 400); } }
export const quiet = v => { on = v; if (out) out.gain.value = v ? .6 : 0; if (!v) hush(); }, rest = () => AC?.suspend?.().catch(() => { }), end = () => AC?.close?.().catch(() => { });
