// Asks the worker (card-prep-worker.js) for what a card or an outfit needs counted or printed. Where a browser can't draw in a worker, the page does it itself, in small steps.
import { createWorkerJobs } from '../lib/worker-jobs.js';
import { make, soften } from './card-prep-worker.js';
import { font, print } from './card-print.js';
const to = u => u && new URL(u, document.baseURI).href;
/** One piece of work for the worker. Null: it can't, and the page has to. */
const { ask } = createWorkerJobs({
  start: () => new Worker(new URL('./card-prep-worker.js', import.meta.url), { type: 'module' }),
  answerOf: answer => answer.made,
  canStart: () => self.Worker && self.OffscreenCanvas,
});
/** c: a card of owned-card.js. pause: between two steps, for when the page has to do it */
export const lay = async (c, pics, depth, pause) =>
  (await ask({ c, pics: to(pics), depth: to(depth) })) || make(c, pics, depth, pause);
/** what is printed on it, see card-print.js. k: dots for each unit */
export const plates = async (c, k, url, pause) =>
  (await ask({ c, k, font: to(url || 'anybody.woff2') })) || (await font(url), await pause(), print(c, k));
/** the soft light around an outfit, see soften. her: the picture, for when the page has to do it */
export const soft = async (url, her, pause) => (await ask({ soft: to(url) })) || soften(her, pause);
