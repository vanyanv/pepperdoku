// Plays the short sounds, and the purr that lasts as long as she is stroked.
import { EFFECTS } from './game-effects.js';
import { glideTo, isRunning, makeGain, mixer, wakeEngine } from './mixer.js';
import { soundOf } from './sound-bank.js';

const MOST_AT_ONCE = 12,
  ONE_FRAME = 14, // ms: two taps this close come from one frame, and one tick is enough
  PURR_LOOP = { from: 0.15, to: 2.55 }; // seconds. `purring` in game-effects.js repeats after 2.4

const playing = [];
let purring = null,
  lastTap = 0;

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

/** Starts a buffer. Gives { source, gain }, which tidies itself up at the end. */
function start(buffer, volume, { speed = 1, at = 0, loop = null } = {}) {
  const source = mixer.context.createBufferSource(),
    gain = makeGain(volume, mixer.effectsOut),
    voice = { source, gain };
  source.buffer = buffer;
  if (speed !== 1) source.playbackRate.value = speed;
  if (loop) Object.assign(source, { loop: true, loopStart: loop.from, loopEnd: loop.to });
  source.connect(gain);
  source.onended = () => release(voice);
  playing.push(voice);
  source.start(at);
  return voice;
}
function release(voice) {
  const i = playing.indexOf(voice);
  if (i >= 0) playing.splice(i, 1);
  if (purring === voice) purring = null;
  voice.source.disconnect();
  voice.gain.disconnect();
}
/** When too many play, the oldest one bows out, in a few ms and without a click. */
function makeRoom() {
  while (playing.length >= MOST_AT_ONCE) {
    const oldest = playing.shift(),
      now = mixer.context.currentTime;
    oldest.gain.gain.setTargetAtTime(0, now, 0.004);
    oldest.source.stop(now + 0.03);
  }
}

/** Which variant of a sound it is, how fast and how loud. options: see play(). */
function choose(name, options) {
  const step = Number(options?.step) || 0;
  switch (name) {
    case 'tap': {
      const higher = clamp(step, 0, 20) * 0.3 + Math.random() * 0.3 - 0.15;
      return { speed: 2 ** (higher / 12), volume: 0.9 + Math.random() * 0.1 };
    }
    case 'place': {
      const of = clamp(Number(options?.of) || 10, 1, 10);
      return { variant: clamp(Math.round(step + 10 - of), 0, 9) };
    }
    case 'star':
      return { variant: clamp(Math.round(step), 0, 2) };
    case 'ball':
      return { variant: options?.yes == null ? '?' : options.yes ? 'y' : 'n' };
    case 'purr':
    case 'meow':
    case 'wrong':
    case 'zoom':
      return { speed: 0.97 + Math.random() * 0.06 }; // a real cat never says it twice the same way
    default:
      return {};
  }
}

/**
 * Plays a sound of game-effects.js.
 * options.step: how far along (tap: 0 to 20, place: which Pepper of options.of, star: 0 to 2). options.yes: what the ball says. options.at: when, in the engine's time.
 */
export function play(name, options) {
  if (!mixer.context || !mixer.soundOn || document.hidden || !Object.hasOwn(EFFECTS, name)) return;
  if (name === 'tap') {
    const now = performance.now();
    if (now - lastTap < ONE_FRAME) return;
    lastTap = now;
  }
  const { variant = '', speed = 1, volume = 1 } = choose(name, options);
  if (!isRunning()) {
    wakeEngine();
    if (playing.length > 1) return; // or a whole burst would be heard once it is awake
  }
  makeRoom();
  start(soundOf(name, variant), volume, { speed, at: Number(options?.at) || 0 });
  if (name === 'win') mixer.music.duck(0.45, 1.5);
  else if (name === 'lose' || name === 'ball') mixer.music.duck(0.65, 1.3);
}

/** A purr that lasts. Call it with a loudness as often as you like while she is stroked, and with 0 when that ends. */
export function purr(volume, fade = 0.12) {
  if (!volume) return endPurr(fade);
  if (!mixer.context || !mixer.soundOn || document.hidden) return;
  if (!isRunning()) {
    wakeEngine(); // the next call finds it awake
    return;
  }
  if (!purring) {
    const buffer = soundOf('purring');
    makeRoom();
    purring = start(buffer, 0, { loop: PURR_LOOP });
  }
  if (purring.volume !== volume) {
    purring.volume = volume;
    glideTo(purring.gain.gain, volume, 0.09);
  }
}
function endPurr(fade) {
  if (!purring) return;
  const { source, gain } = purring;
  purring = null;
  glideTo(gain.gain, 0, fade);
  source.stop(mixer.context.currentTime + fade * 6);
}
