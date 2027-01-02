// The sounds of the game: felt, thumb piano, wood and purrs. All of them are worked out on the phone, there are no files.
//
//   import { audio } from './game-sounds.js';
//   addEventListener('pointerdown', () => audio.unlock());   // cheap to call every time
//   audio.setMusic(true); audio.play('place', { step: 2, of: 8 });
//
//   game-effects.js, music-notes.js   what each sound is made of (instruments.js, synth.js: with what)
//   render-sound.js, sound-bank.js    renders them, in a worker
//   effect-player.js, music.js, film-sound.js   play them, mixer.js brings them to the speaker
//   opening-sounds.js                 is something else: the sounds of openings and of cards in the hand, made while they play
//
// This file starts itself as that worker. So nothing but this file may import its neighbors, and they import nothing from other folders:
// what it is made of would be loaded twice. The build checks that.
import { play, purr } from './effect-player.js';
import { endFilm, playFilm } from './film-sound.js';
import { connectLimiter, glideTo, limiterCurve, makeGain, mixer, openEngine, wakeEngine } from './mixer.js';
import { createMusic } from './music.js';
import { RENDER_ORDER, renderSound } from './render-sound.js';
import { fillBank, soundOf, storeSound, whenQuiet } from './sound-bank.js';
import { sampleRate, setSampleRate } from './synth.js';

const WORKER = 'pepper-audio',
  isPage = typeof document !== 'undefined',
  OPEN_AFTER = 1400, // ms after loading
  QUIET = 300; // ms, the longest it waits for a quiet moment

/* ---------- in the worker ---------- */
if (!isPage && globalThis.name === WORKER)
  globalThis.onmessage = ({ data: rate }) => {
    setSampleRate(rate);
    for (const [name, variant] of RENDER_ORDER) {
      const samples = renderSound(name, variant);
      globalThis.postMessage([name + variant, samples], [samples.buffer]);
    }
    globalThis.postMessage(null);
  };
const startWorker = () => new Worker(import.meta.url, { type: 'module', name: WORKER });

/** Sound must never break the game. */
const safely =
  work =>
  (...given) => {
    try {
      work(...given);
    } catch {}
  };

/* ---------- getting ready ---------- */
let opened = null, // the engine alone, without the mixer on it
  isFilled = false,
  isUnlocked = false,
  musicOn = false,
  inBackground = false, // the app says so, or the page is hidden
  sleepTimer = 0;

/** What the first touch wants at once: its own tick, and the curve of the limiter. Made in quiet moments just after loading, for 48 kHz, which any engine can play. */
const early = { tap: null, curve: null };
function prepareFirstTouch() {
  const jobs = [
    () => {
      early.tap = renderSound('tap', '');
    },
    () => {
      early.curve = limiterCurve();
    },
  ];
  const next = () => {
    if (mixer.context || !jobs.length) return;
    jobs.shift()();
    whenQuiet(next, QUIET); // one at a time, so that no frame is late for them
  };
  whenQuiet(next, QUIET);
}

/** Opening the engine takes a noticeable moment, so it happens in a quiet one, and the first touch only has to wake it. A touch that comes sooner does all of it itself. */
function openAhead() {
  if (mixer.context || document.hidden) return;
  opened = openEngine();
  if (!opened) return;
  const fillLater = safely(() => {
    if (!mixer.context && start()) whenQuiet(safely(fill), QUIET);
  });
  whenQuiet(fillLater, QUIET);
}

/** Connects everything. False where the browser has no sound engine. */
function start() {
  const context = opened || openEngine();
  if (!context) return false;
  mixer.context = context;
  setSampleRate(context.sampleRate);
  const limiter = connectLimiter(early.curve || limiterCurve());
  mixer.effectsOut = makeGain(mixer.soundOn ? 1 : 0, limiter);
  mixer.music = createMusic(limiter);
  document.addEventListener('visibilitychange', () => {
    inBackground = document.hidden;
    sleepOrWake();
  });
  addEventListener('pagehide', sleep);
  addEventListener('pageshow', sleepOrWake);
  context.onstatechange = () => {
    if (context.state === 'running' && musicOn && !document.hidden && !inBackground) mixer.music.start();
  };
  context.onstatechange(); // where sound may start without a touch, it is running by now
  return true;
}
function fill() {
  if (isFilled) return;
  isFilled = true;
  if (early.tap) storeSound('tap', early.tap, 48000);
  else soundOf('tap');
  fillBank(startWorker);
}
if (isPage) {
  prepareFirstTouch();
  setTimeout(safely(openAhead), OPEN_AFTER); // when it fails, the first touch tries again
}

/* ---------- in the background, and back ---------- */
function sleep() {
  purr(0, 0.02);
  mixer.music.stop(0.05);
  clearTimeout(sleepTimer);
  sleepTimer = setTimeout(
    safely(() => mixer.context.suspend().catch(() => {})),
    250,
  );
}
function sleepOrWake() {
  if (document.hidden || inBackground) return sleep();
  clearTimeout(sleepTimer);
  wakeEngine();
  if (musicOn) mixer.music.start();
}

/* ---------- for the game ---------- */
/** iPhones want something to start inside the touch itself: a single sample of nothing. */
function startNothing() {
  const { context } = mixer,
    source = context.createBufferSource();
  source.buffer = context.createBuffer(1, 1, sampleRate);
  source.connect(context.destination);
  source.start(0);
  source.onended = () => source.disconnect();
}

export const audio = {
  /** In every touch. */
  unlock: safely(() => {
    if (!mixer.context && !start()) return;
    fill();
    if (!document.hidden) wakeEngine();
    if (isUnlocked) return;
    isUnlocked = true;
    startNothing();
    if (musicOn) mixer.music.start();
  }),
  setSound: safely(on => {
    mixer.soundOn = !!on;
    if (mixer.context) glideTo(mixer.effectsOut.gain, on ? 1 : 0, 0.015);
  }),
  setMusic: safely(on => {
    musicOn = !!on;
    if (!isUnlocked) return;
    if (musicOn) mixer.music.start();
    else mixer.music.stop();
  }),
  /** How much of the music plays, from 0 (the bass alone) to 1 (everything). */
  setParts: safely(share => {
    mixer.musicParts = Math.min(1, Math.max(0, Number(share) || 0));
  }),
  /** The last phrase of the song: on the next beat when there is music, otherwise at once. */
  finish: safely(() => {
    if (!mixer.context || document.hidden) return;
    const beat = musicOn ? mixer.music.endPhrase() : 0;
    if (mixer.soundOn) play('finale', { at: beat });
    else if (beat) mixer.music.playFinale(beat);
  }),
  /** See effect-player.js. */
  play: safely(play),
  purr: safely(purr),
  /** See film-sound.js. */
  film: playFilm,
  hushFilm: safely(endFilm),
  /** Is the sound on? */
  heard: () => mixer.soundOn,
  /** The iPhone app says so when it goes to the background, and when it is back. */
  rest: safely(on => {
    inBackground = !!on;
    if (mixer.context) sleepOrWake();
  }),
};
