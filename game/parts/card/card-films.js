// The films and songs of cards, fetched before they are needed.
import { cardFilm, cardSong } from '../../art.js';
import { PACK_LOOKS } from '../../rules/piece-catalog.js';
import { calm } from '../../ui/display-mode.js';

/** The phone asks to save data: then nothing is fetched ahead, and cards keep still. */
export const savesData = () => !!navigator.connection?.saveData;
/** Does this card play a film here? */
export const playsFilm = card => card.art === 'v' && !calm.matches && !savesData();

/** Is it a movie with sound, which waits for "Watch"? The films of the family are short and silent, and run on and on. */
export const isMovie = card => card.art === 'v' && !!PACK_LOOKS[card.pack]?.heard;

const KEPT = 2; // the last two that came: the one behind "Next" is here before the tap
/** id -> { film: a promise of a Blob, isHere, stop }. The latest is at the end. */
const films = new Map();

function startFetch(id, priority) {
  const stop = new AbortController(),
    entry = { stop, isHere: false };
  entry.film = fetch(cardFilm(id), { signal: stop.signal, priority }).then(answer => {
    if (!answer.ok) throw Error(answer.status);
    return answer.blob();
  });
  entry.film.then(
    () => {
      entry.isHere = true;
    },
    () => {
      if (films.get(id) === entry) films.delete(id);
    },
  );
  return entry;
}
function forget(id, entry) {
  films.delete(id);
  if (!entry.isHere) entry.stop.abort();
}

/** The film of a card. priority: as for fetch */
export function fetchFilm(id, priority) {
  const entry = films.get(id) || startFetch(id, priority);
  films.delete(id);
  films.set(id, entry);
  if (films.size > KEPT) forget(...films.entries().next().value);
  return entry.film;
}
/** Stops the films on their way that nobody waits for any more: that makes room on a slow line. */
export function dropOtherFilms(id) {
  for (const [other, entry] of films) if (other !== id && !entry.isHere) forget(other, entry);
}
/** Goes on once the film of a card has come, or won't. At once when nobody asked for it. */
export const filmSettled = id => Promise.allSettled([films.get(id)?.film]);

/** The sound of a film, or null. */
export const fetchSong = id =>
  fetch(cardSong(id))
    .then(answer => (answer.ok ? answer.arrayBuffer() : null))
    .catch(() => null);
