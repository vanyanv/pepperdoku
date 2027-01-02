// The few sounds that are files: the tune one card plays, and the sound of films. One at a time: a new one ends the one before.
import { canSound, live } from './live-engine.js';

/** Unpacks a sound file. With two functions, because old Safaris give no promise. */
const unpack = bytes => new Promise((done, failed) => live.context.decodeAudioData(bytes, done, failed)?.catch(failed));

let playing = null; // a new object for everybody who wants to play. Once it plays it has { source, gain }

/** Starts a recording for `me`, if nobody else has asked meanwhile. */
function start(me, buffer, volume, destination, at) {
  const source = live.context.createBufferSource(),
    gain = live.context.createGain();
  gain.gain.value = volume;
  source.buffer = buffer;
  source.connect(gain);
  gain.connect(destination);
  source.start(0, at);
  Object.assign(me, { source, gain });
}

/** Ends what plays, softly. What is still on its way will not start. */
export function endRecording() {
  const last = playing;
  playing = null;
  if (!last?.gain) return;
  last.gain.gain.setTargetAtTime(0, live.context.currentTime, 0.06);
  setTimeout(() => {
    try {
      last.source.stop();
    } catch {}
  }, 400);
}

let tune = null;
/** Fetches the tune when there is an address, and gives it, once it is there. It is fetched once, or again when that failed. */
export function getTune(address) {
  if (live.context && address)
    tune ||= fetch(address)
      .then(answer => {
        if (!answer.ok) throw answer.status;
        return answer.arrayBuffer();
      })
      .then(unpack)
      .catch(() => {
        tune = null;
      });
  return tune;
}
export async function playTune() {
  endRecording();
  const me = (playing = {}),
    buffer = live.isOn && (await getTune());
  if (!buffer || playing !== me || !canSound()) return;
  start(me, buffer, 0.8, live.out, 0);
}

/** The sound of a film, for playFilmSound. Null when it is off or can't be had: an error must not reach the page, or the opening would end. */
export async function getFilmSound(address) {
  try {
    const answer = live.context && live.isOn && (await fetch(address));
    if (!answer?.ok) return null;
    return await unpack(await answer.arrayBuffer());
  } catch {
    return null;
  }
}
/** sound: what getFilmSound gave. filmTime(): how far the film is by now, in seconds. */
export async function playFilmSound(sound, filmTime) {
  endRecording();
  const me = (playing = {}),
    buffer = await sound,
    at = filmTime();
  if (!buffer || playing !== me || !canSound() || at >= buffer.duration) return;
  start(me, buffer, 1, live.context.destination, at);
}
