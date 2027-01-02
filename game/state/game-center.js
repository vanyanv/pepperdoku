// Game Center for the whole game. It is only in the iPhone app, so what it does lies in game-center-app.js, which the website never loads.
import { native } from '../platform/iphone.js';

let inApp = null; // what game-center-app.js made, once it is here
const loading = native.app
  ? import('./game-center-app.js').then(module => (inApp = module.createCenter()))
  : Promise.resolve(null);
loading.catch(() => {}); // open() tells the player

export const center = {
  /** Is the player signed in to Game Center right now? */
  get live() {
    return !!inApp?.live;
  },
  /** The save was swapped for its copy, which may tell of somebody else's awards. */
  again: () => inApp?.again(),
  /** Once, a moment after the start. count: tells how many different cards the player has. */
  start: count => loading.then(() => inApp?.start(count)).catch(() => {}),
  /** The button in Settings. Answers { live, text }: what to say under it, '' for nothing. */
  open: async () => (await loading)?.open() ?? { live: false, text: '' },
};
