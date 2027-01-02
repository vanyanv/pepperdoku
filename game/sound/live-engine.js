// A second, smaller sound engine for what is made while it plays: openings of packs, and cards in the hand. It takes sounds that follow a finger,
// which the finished sounds of game-sounds.js can't do. An opening runs in a frame, which is a page of its own and has its own engine.

const VOLUME = 0.6,
  ROOM_VOLUME = 0.28,
  ROOM_SECONDS = 0.9,
  DUST_SECONDS = 1,
  USUAL_RATE = 48000,
  PIECE = 6000; // samples of noise in one go

/** What the files beside this one share. context: null until the first touch. out: null until the first sound. */
export const live = {
  /** @type {AudioContext | null} */
  context: null,
  /** @type {GainNode | null} everything but a film goes in here */
  out: null,
  /** @type {AudioBuffer | null} a second of noise, for paper and breath */
  dust: null,
  isOn: true,
};

/** Opens the engine, or wakes it. Only a touch may do that. */
export function wakeLiveEngine() {
  const Engine = window.AudioContext || window.webkitAudioContext;
  if (!Engine) return;
  live.context ||= new Engine();
  if (live.context.state !== 'running') live.context.resume?.().catch?.(() => {});
}
for (const touch of ['click', 'touchend', 'pointerup', 'pointerdown'])
  addEventListener(touch, wakeLiveEngine, { capture: true, passive: true });

/* ---------- noise: two sides of a small room, and dust ---------- */
/** fades: the noise of a room, which dies away */
function fillWithNoise(samples, fades, from = 0, to = samples.length) {
  for (let i = from; i < to; i++) samples[i] = (Math.random() * 2 - 1) * (fades ? (1 - i / samples.length) ** 3.2 : 1);
}

let prepared = null, // [left, right, dust], for engines with the usual rate
  isPrepared = false;
/**
 * Works the noise out ahead, a piece in every quiet moment: all at once it held up the first picture of an opening on a slow phone.
 * @param {() => Promise<void>} quietMoment
 */
export async function prepareLiveSounds(quietMoment) {
  if (prepared) return;
  const side = (USUAL_RATE * ROOM_SECONDS) | 0;
  prepared = [new Float32Array(side), new Float32Array(side), new Float32Array(USUAL_RATE * DUST_SECONDS)];
  for (const samples of prepared)
    for (let i = 0; i < samples.length; i += PIECE) {
      await quietMoment();
      fillWithNoise(samples, samples !== prepared[2], i, Math.min(samples.length, i + PIECE));
    }
  isPrepared = true;
}

/** sounds -> out -> compressor -> speaker, and through the room as well */
function connect() {
  const { context } = live,
    rate = context.sampleRate,
    isReady = isPrepared && rate === USUAL_RATE,
    compressor = context.createDynamicsCompressor();
  live.out = context.createGain();
  live.out.gain.value = VOLUME;
  live.out.connect(compressor);
  compressor.connect(context.destination);

  const echoes = context.createBuffer(2, (rate * ROOM_SECONDS) | 0, rate);
  for (const channel of [0, 1])
    if (isReady) echoes.copyToChannel(prepared[channel], channel);
    else fillWithNoise(echoes.getChannelData(channel), true);
  const room = context.createConvolver(),
    roomVolume = context.createGain();
  room.buffer = echoes;
  roomVolume.gain.value = ROOM_VOLUME;
  live.out.connect(room);
  room.connect(roomVolume);
  roomVolume.connect(compressor);

  live.dust = context.createBuffer(1, rate * DUST_SECONDS, rate);
  if (isReady) live.dust.copyToChannel(prepared[2], 0);
  else fillWithNoise(live.dust.getChannelData(0));
}

/** May a sound be made now? Connects everything when it is the first one. */
export function canSound() {
  if (!live.isOn || live.context?.state !== 'running') return false;
  if (!live.out) connect();
  return true;
}

export const suspendLiveEngine = () => live.context?.suspend?.().catch(() => {});
export const closeLiveEngine = () => live.context?.close?.().catch(() => {});
/** Sound on or off. */
export function setLiveVolume(isOn) {
  live.isOn = isOn;
  if (live.out) live.out.gain.value = isOn ? VOLUME : 0;
}

/* ---------- single sounds ---------- */
const SILENT = 0.0001; // a curve can't start or end at 0
function swell(gain, start, rise, fall, volume) {
  gain.gain.setValueAtTime(SILENT, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + rise);
  gain.gain.exponentialRampToValueAtTime(SILENT, start + rise + fall);
}

/** One tone. at: seconds from now, rise: seconds until it is loud, to: where its frequency glides, type: of the wave. */
export function tone(frequency, seconds = 0.3, volume = 0.2, { at = 0, rise = 0.004, to, type = 'sine' } = {}) {
  if (!canSound()) return;
  const { context, out } = live,
    start = context.currentTime + at,
    source = context.createOscillator(),
    gain = context.createGain();
  source.type = type;
  source.frequency.setValueAtTime(frequency, start);
  if (to) source.frequency.exponentialRampToValueAtTime(to, start + seconds);
  swell(gain, start, rise, seconds, volume);
  source.connect(gain);
  gain.connect(out);
  source.start(start);
  source.stop(start + seconds + 0.1);
}

/** Tones one after the other, each so many seconds (`gap`) after the one before. */
export const chord = (frequencies, seconds = 0.9, volume = 0.1, gap = 0.06) =>
  frequencies.forEach((frequency, i) => tone(frequency, seconds, volume, { at: i * gap, type: 'triangle' }));

/** A rustle. type and sharpness: of the filter that gives the noise its color. */
export function noise(
  seconds = 0.2,
  frequency = 2000,
  volume = 0.3,
  { at = 0, rise = 0.003, to, type = 'bandpass', sharpness = 1 } = {},
) {
  if (!canSound()) return;
  const { context, out, dust } = live,
    start = context.currentTime + at,
    source = context.createBufferSource(),
    filter = context.createBiquadFilter(),
    gain = context.createGain();
  source.buffer = dust;
  source.loop = true;
  filter.type = type;
  filter.Q.value = sharpness;
  filter.frequency.setValueAtTime(frequency, start);
  if (to) filter.frequency.exponentialRampToValueAtTime(to, start + seconds);
  swell(gain, start, rise, seconds, volume);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(out);
  source.start(start, Math.random() * 0.5);
  source.stop(start + seconds + 0.1);
}
