// The sound of a film on a card. It is heard once, while the film runs for the first time, and the music steps back for it.
import { glideTo, isRunning, makeGain, mixer } from './mixer.js';

let playing = null, // { source, gain }
  wanted = null; // who asked last: unpacking takes a while, and by then it may be another card

function fadeOut() {
  const film = playing;
  playing = null;
  if (!film) return;
  mixer.music.duck(1, 0);
  film.source.onended = null;
  glideTo(film.gain.gain, 0, 0.08);
  film.source.stop(mixer.context.currentTime + 0.5);
}

/** bytes: the sound file. filmTime(): how far the film is by now, in seconds, or null when it has ended. */
export async function playFilm(bytes, filmTime) {
  fadeOut();
  const me = (wanted = {}),
    { context } = mixer;
  if (!mixer.soundOn || !isRunning()) return;
  try {
    // with two functions, because old Safaris give no promise
    const buffer = await new Promise((done, failed) => context.decodeAudioData(bytes, done, failed)?.catch(failed)),
      at = filmTime();
    if (wanted !== me || at == null || at >= buffer.duration || !isRunning()) return;
    const source = context.createBufferSource(),
      gain = makeGain(0.9, mixer.effectsOut);
    source.buffer = buffer;
    source.connect(gain);
    source.onended = () => {
      playing = null;
      source.disconnect();
      gain.disconnect();
    };
    source.start(0, at);
    playing = { source, gain };
    mixer.music.duck(0.3, buffer.duration - at);
  } catch {} // the film goes on without it
}

export function endFilm() {
  wanted = null;
  fadeOut();
}
