// What makes the poster move: the light on her clothes (graphics/poster-light.js), and Pepper in the place her outfit belongs to (graphics/outfit-stage.js).
// Both are fetched when nothing else is going on, so nobody waits for them later. This file only loads them and remembers the light that is on.

import { loadOnce } from '../../lib/load-once.js';

export const loadPosterLight = loadOnce(() => import('../../graphics/poster-light.js')),
  loadStage = loadOnce(() => import('../../graphics/outfit-stage.js'));

let light = null;
/** Turns the light on inside `host`. Gives a promise that ends when it moves or never will, or undefined when there is nothing to move. */
export async function startPosterLight(host, outfit, isStillWanted) {
  const { live } = await loadPosterLight();
  if (!isStillWanted()) return undefined;
  light = live(host(), outfit);
  return light?.first;
}
export function stopPosterLight() {
  light?.stop();
  light = null;
}
