// The way from the game to the iPhone app's own side: the same game files run there inside Capacitor. On the website nothing in platform/ does anything.
// The app's page has <meta name="pd-app"> and its shell puts window.Capacitor there. Every call may fail or never answer, and the game goes on.
import { META } from '../config.js';

const capacitor = window.Capacitor;
/** Is this the iPhone app, and not the website? */
export const isApp = !!document.querySelector(`meta[name="${META.app}"]`) && !!capacitor;

const ANSWER_MS = 4000;
const NO_ANSWER = {}; // what a call that got no answer in time comes to

/** One call to a plugin. Rejects when it isn't there, refuses, or takes longer than `ms` (0: as long as it likes, for things the player answers). */
export const call = (plugin, method, options = {}, ms = ANSWER_MS) =>
  new Promise((resolve, reject) => {
    if (!isApp) {
      reject(new Error('not in the app'));
      return;
    }
    if (ms) setTimeout(reject, ms, NO_ANSWER);
    Promise.resolve(capacitor.Plugins[plugin][method](options)).then(resolve, reject);
  });

/** call() for what may just as well not happen: undefined when it fails. */
export const callQuietly = (...request) => call(...request).catch(() => undefined);

/** Hears what a plugin tells us. */
export function listen(plugin, event, listener) {
  if (!isApp) return;
  try {
    capacitor.Plugins[plugin].addListener(event, listener)?.catch?.(() => {});
  } catch {} // an older app without this plugin
}
