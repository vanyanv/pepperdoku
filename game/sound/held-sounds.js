// Sounds that last as long as somebody holds them, and get louder and higher under the finger.
import { canSound, live } from './live-engine.js';

/** How loud each kind can get. */
const LOUDEST = { paper: 0.5, hum: 0.07, purr: 0.55 };

/* Each gives { sources, pitches }: what has to be stopped at the end, and [a frequency, how many times the asked one it is]. */
const START = {
  /** a low chord */
  hum(gain) {
    const sources = [],
      pitches = [];
    for (const factor of [1, 1.5, 2.01]) {
      const source = live.context.createOscillator();
      source.type = 'triangle';
      source.frequency.value = 110 * factor;
      source.connect(gain);
      source.start();
      sources.push(source);
      pitches.push([source.frequency, factor]);
    }
    return { sources, pitches };
  },
  /** it rustles */
  paper(gain) {
    const { source, filter } = startDust('bandpass', 2400);
    filter.connect(gain);
    source.start();
    return { sources: [source], pitches: [[filter.frequency, 1]] };
  },
  /** her: dark noise that gets louder and softer 24 times a second */
  purr(gain) {
    const { source, filter } = startDust('lowpass', 210),
      flutter = live.context.createOscillator(),
      depth = live.context.createGain(),
      fluttering = live.context.createGain();
    flutter.frequency.value = 24;
    depth.gain.value = 0.5;
    fluttering.gain.value = 0.5;
    flutter.connect(depth);
    depth.connect(fluttering.gain);
    filter.connect(fluttering);
    fluttering.connect(gain);
    flutter.start();
    source.start();
    return { sources: [source, flutter], pitches: [[filter.frequency, 1]] };
  },
};
function startDust(type, frequency) {
  const source = live.context.createBufferSource(),
    filter = live.context.createBiquadFilter();
  source.buffer = live.dust;
  source.loop = true;
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = 0.8;
  source.connect(filter);
  return { source, filter };
}

/**
 * A sound that lasts. It starts with the first set() that can be heard.
 * @param {'paper' | 'hum' | 'purr'} kind
 */
export function holdSound(kind) {
  let sound = null;
  const start = () => {
    if (sound || !canSound()) return;
    const gain = live.context.createGain();
    gain.gain.value = 0.0001;
    gain.connect(live.out);
    sound = { gain, ...START[kind](gain) };
  };
  return {
    /** volume: 0 to 1. frequency: in Hz, as it was when left out */
    set(volume, frequency) {
      if (volume > 0.01) start();
      if (!sound) return;
      const now = live.context.currentTime;
      sound.gain.gain.setTargetAtTime(Math.max(0.0001, live.isOn ? volume * LOUDEST[kind] : 0), now, 0.035);
      if (frequency) for (const [pitch, factor] of sound.pitches) pitch.setTargetAtTime(frequency * factor, now, 0.04);
    },
    stop() {
      if (!sound) return;
      const { gain, sources } = sound,
        now = live.context.currentTime;
      sound = null;
      gain.gain.setTargetAtTime(0.0001, now, 0.07);
      for (const source of sources) source.stop(now + 0.5);
    },
  };
}
