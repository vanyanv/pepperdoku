// Plays the music: a few times a second it puts the notes of the next moment on the engine's own clock, so a busy page can't make it stumble.
import { glideTo, isRunning, makeGain, mixer } from './mixer.js';
import { MUSIC_NOTES } from './music-notes.js';
import { createMusicPlan } from './music-plan.js';
import { hasSounds, soundOf } from './sound-bank.js';
import { BEAT } from './tempo.js';

const AHEAD = 0.4, // seconds that are always planned
  LOOK_EVERY = 120, // ms
  VOLUME = 0.62,
  SWING = [0.56, 0.44], // of a beat: the first eighth of each is a little longer
  ALL_NOTES = Object.keys(MUSIC_NOTES),
  /** the rendered keys of the thumb piano: [up to this key, which one] */
  TINES = [
    [64, 60],
    [71, 67],
    [78, 74],
    [Infinity, 81],
  ],
  BASS_KEY = 36;
const { random } = Math,
  /** how much faster a sound has to run to be so many keys higher */
  speedFor = keys => 2 ** (keys / 12);

/** music -> lowpass -> fade -> duck -> compressor -> out, with a soft echo beside it. Gives the knobs and the places where notes go in. */
function connect(out) {
  const { context } = mixer,
    compressor = context.createDynamicsCompressor();
  compressor.threshold.value = -26;
  compressor.ratio.value = 3;
  compressor.attack.value = 0.01;
  compressor.release.value = 0.25;
  compressor.connect(out);
  const duck = makeGain(1, compressor),
    fade = makeGain(0, duck),
    soft = lowpass(3400);
  soft.Q.value = 0.3;
  soft.connect(fade);
  const echo = connectEcho(soft);
  const side = where => {
    const gain = makeGain(1);
    if (context.createStereoPanner) {
      const panner = context.createStereoPanner();
      panner.pan.value = where;
      gain.connect(panner);
      panner.connect(soft);
    } else gain.connect(soft);
    gain.connect(echo);
    return gain;
  };
  return { duck, fade, soft, left: side(-0.35), right: side(0.35), middle: makeGain(1, soft) };
}
function lowpass(frequency) {
  const filter = mixer.context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = frequency;
  return filter;
}
/** One felted echo, three quarters of a beat behind. */
function connectEcho(out) {
  const echo = mixer.context.createDelay(1),
    damp = lowpass(1500),
    again = makeGain(0.28),
    wet = makeGain(0.24, out);
  echo.delayTime.value = BEAT * 0.75;
  echo.connect(damp);
  damp.connect(again);
  again.connect(echo);
  damp.connect(wet);
  return echo;
}

/** Starts a rendered sound at a moment of the engine's clock. */
function playNote(name, time, volume, speed, destination) {
  const source = mixer.context.createBufferSource(),
    gain = makeGain(volume, destination);
  source.buffer = soundOf(name);
  source.playbackRate.value = speed;
  source.connect(gain);
  source.onended = () => {
    source.disconnect();
    gain.disconnect();
  };
  source.start(time);
}

/** How each part plays a note of music-plan.js. share: how much of the music plays */
function playersFor({ left, right, middle }) {
  const tine = ({ key }, time, volume, side) => {
    const [, near] = TINES.find(([below]) => key < below);
    playNote('t' + near, time, volume, speedFor(key - near + (random() - 0.5) * 0.06), side);
  };
  return {
    // alone, the bass steps forward
    bass: ({ key, volume }, time, share) =>
      playNote('bass', time, volume * (1.35 - 0.35 * share), speedFor(key - BASS_KEY), middle),
    left: (note, time) => tine(note, time, 0.2 + random() * 0.09, left),
    right: (note, time) => tine(note, time, 0.2 + random() * 0.09, right),
    any: (note, time) => tine(note, time, 0.36 + random() * 0.12, random() < 0.5 ? left : right),
    brush: (_, time) => playNote('brush', time - 0.03, 0.3 + random() * 0.1, 0.94 + random() * 0.12, middle),
    lastBrush: (_, time) => playNote('brush', time, 0.4, 1, middle),
    shake: (_, time) => playNote('shake', time, 0.18 + random() * 0.16, 0.9 + random() * 0.2, middle),
  };
}

/** The music of the game, silent until start(). out: the node it goes into. */
export function createMusic(out) {
  const knobs = connect(out),
    players = playersFor(knobs),
    plan = createMusicPlan();
  let timer = 0,
    isPlaying = false,
    time = 0, // when the next eighth is
    eighth = 0,
    notes = [], // of this bar
    share = mixer.musicParts,
    isEnding = false; // the next bar is the one under the last phrase

  function planAhead() {
    if (!isRunning() || !hasSounds(ALL_NOTES)) return;
    const now = mixer.context.currentTime;
    if (time < now + 0.04) time = now + 0.08; // the first note, or the page was stuck: on from here
    while (time < now + AHEAD) {
      if (eighth % 2 === 0) share = mixer.musicParts; // parts come and go on the beat, and what already rings rings out
      if (eighth === 0) {
        notes = isEnding ? plan.lastBar() : plan.nextBar();
        isEnding = false;
      }
      for (const note of notes)
        if (note.eighth === eighth && share >= note.needs - 0.001)
          players[note.part](note, time + random() * 0.012, share);
      time += BEAT * SWING[eighth % 2];
      eighth = (eighth + 1) % 8;
    }
  }
  return {
    start() {
      if (isPlaying || document.hidden) return;
      isPlaying = true;
      clearInterval(timer);
      glideTo(knobs.fade.gain, VOLUME, 0.7);
      timer = setInterval(planAhead, LOOK_EVERY);
      setTimeout(planAhead, 60); // not in the tap that turned it on
    },
    stop(seconds = 0.25) {
      if (!isPlaying) return;
      isPlaying = false;
      clearInterval(timer);
      glideTo(knobs.fade.gain, 0, seconds);
    },
    /** The song ends on the next beat. Gives when that is, for playFinale, or 0 when nothing plays. */
    endPhrase() {
      if (!isPlaying || !isRunning() || !notes.length) return 0;
      time = Math.max(time + (eighth % 2 ? BEAT * SWING[1] : 0), mixer.context.currentTime + 0.05);
      eighth = 0;
      isEnding = true;
      return time;
    },
    /** The last phrase as part of the music, for when the other sounds are off. */
    playFinale: when => playNote('finale', when, 0.8, 1, knobs.soft),
    /** Steps back for something else: to so much of its loudness, for so many seconds. */
    duck(volume, seconds) {
      if (!isPlaying) return;
      glideTo(knobs.duck.gain, volume, 0.06);
      knobs.duck.gain.setTargetAtTime(1, mixer.context.currentTime + seconds, 0.5);
    },
  };
}
