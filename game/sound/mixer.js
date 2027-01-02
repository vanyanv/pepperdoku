// The sound engine of the browser and what every sound of the game goes through on its way to the speaker:
//   effects, films  ->  effectsOut  ->  limiter  ->  speaker
//   music           ->  music.js    ->  limiter
// Effects skip the browser's compressor, which would make them 6 ms late. The limiter is a curve without any delay, and never lets more than 0.92 out.

/** What the files of this folder share. Everything is null until there is an engine: see start() in game-sounds.js. */
export const mixer = {
  /** @type {AudioContext | null} */
  context: null,
  /** @type {GainNode | null} where effects and films go in */
  effectsOut: null,
  /** the music, from music.js */
  music: null,
  soundOn: true,
  /** how much of the music plays, 0 to 1 */
  musicParts: 1,
};
export const isRunning = () => mixer.context?.state === 'running';

/** A volume knob. */
export function makeGain(value, destination) {
  const gain = mixer.context.createGain();
  gain.gain.value = value;
  if (destination) gain.connect(destination);
  return gain;
}

/** Turns a knob without a click. seconds: about a third of the time it takes. */
export function glideTo(param, value, seconds) {
  const now = mixer.context.currentTime;
  if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(now);
  else param.cancelScheduledValues(now);
  param.setTargetAtTime(value, now, seconds);
}

/** Wakes the engine. Before the first touch the browser says no, which is fine. */
export function wakeEngine() {
  const { context } = mixer;
  if (context.state === 'running' || context.state === 'closed') return;
  try {
    context.resume()?.catch?.(() => {});
  } catch {}
}

/** Opens the engine, with nothing connected yet. Takes a noticeable moment. Null where there is none. */
export function openEngine() {
  const Engine = window.AudioContext || window.webkitAudioContext;
  if (!Engine) return null;
  // mixes with what the player already listens to, and respects the silent switch of an iPhone
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'ambient';
  } catch {}
  try {
    return new Engine({ latencyHint: 'interactive' });
  } catch {
    return new Engine();
  }
}

/** For inputs from -2 to 2: as it is up to 0.6, then bending towards 0.92. */
export function limiterCurve() {
  const size = 8193,
    straight = 0.6,
    room = 0.32,
    curve = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    const input = (i / (size - 1)) * 4 - 2,
      loud = Math.abs(input);
    curve[i] = Math.sign(input) * (loud < straight ? loud : straight + room * Math.tanh((loud - straight) / room));
  }
  return curve;
}
/** Gives the node everything goes into. */
export function connectLimiter(curve) {
  const { context } = mixer,
    shaper = context.createWaveShaper();
  shaper.curve = curve;
  shaper.connect(context.destination);
  return makeGain(0.5, shaper);
}
