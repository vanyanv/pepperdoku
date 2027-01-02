// The place behind a pack whose Pepper sleeps there, larger than everything: a picture, a film of how she wakes up that begins with exactly this picture,
// and the same place afterwards. The pack has world: the start of their names, a/<world>-asleep.webp, -wake.mp4, -wake.mp3 and -awake.webp.
import { getFilmSound, endRecording, playFilmSound } from '../../../sound/recorded-sounds.js';
import { wait } from '../../../lib/waiting.js';
import { elements, page } from './opening-page.js';
import { opening } from './opening-state.js';

const FILM_WITHIN = 2500, // ms it may still need when it should begin. Later nobody waits for it
  TOO_LONG = 3000; // ms after its end: then it has got stuck

const films = new Map(); // by world: a promise for its address in memory, null when it can't be had
const addressOf = (world, state) => `a/${world}-${state}`;

/** Fetches the film as a whole, so it never stops on its way. */
export function fetchWorld({ world }) {
  if (!world || page.isCalm || films.has(world)) return;
  for (const state of ['asleep', 'awake']) new Image().src = addressOf(world, state) + '.webp';
  const coming = fetch(addressOf(world, 'wake.mp4'))
    .then(answer => {
      if (!answer.ok) throw answer.status;
      return answer.blob();
    })
    .then(blob => URL.createObjectURL(blob))
    .catch(() => {
      films.delete(world);
      return null;
    });
  films.set(world, coming);
}
/** Gives the films back. */
export function forgetWorlds() {
  for (const coming of films.values()) coming.then(address => address && URL.revokeObjectURL(address));
  films.clear();
}

/** The pack's world as she sleeps, or none. */
export function showWorld({ world }) {
  const [sides, picture, video] = elements.world.children;
  video.pause();
  video.removeAttribute('src');
  elements.world.className = world ? 'on' : '';
  elements.world.style.scale = ''; // launched-pack.js may have left it larger
  for (const image of [sides, picture])
    if (world) image.src = addressOf(world, 'asleep.webp');
    else image.removeAttribute('src');
  if (world) fetchWorld({ world });
}

/** She is awake, without the film. */
export function showAwake({ world }) {
  const [sides, picture] = elements.world.children;
  for (const image of [sides, picture]) image.src = addressOf(world, 'awake.webp');
  elements.world.className = 'on';
}

/** Plays how she wakes up. Done at its end, or at once after skipWaking(), or when it can't play. */
export async function wakeWorld({ world }) {
  const video = elements.world.children[2],
    isOver = new Promise(done => {
      opening.skipWaking = done;
      video.onended = done;
      video.onerror = done;
    }),
    sound = getFilmSound(addressOf(world, 'wake.mp3')),
    address = await Promise.race([films.get(world), wait(FILM_WITHIN), isOver]);
  if (typeof address === 'string') {
    video.src = address;
    const plays = await Promise.race([
      video.play().then(
        () => true,
        () => false,
      ),
      isOver.then(() => false),
    ]);
    if (plays) {
      elements.world.classList.add('plays');
      playFilmSound(sound, () => video.currentTime);
      await Promise.race([isOver, wait(video.duration * 1000 + TOO_LONG)]);
      endRecording();
    }
  }
  opening.skipWaking = null;
  video.onended = video.onerror = null;
}

/** Ends the film now. */
export const skipWaking = () => opening.skipWaking?.();
