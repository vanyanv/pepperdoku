// Asks the worker (card-prep-worker.js) for what a card or an outfit needs counted or printed. Where a browser can't draw in a worker, the page does it itself, in small steps.
import { make, soften } from './card-prep-worker.js';
import { font, print } from './card-print.js';
let hand = null,
  n = 0;
const waiting = new Map(),
  to = u => u && new URL(u, document.baseURI).href;
/** one piece of work for the worker. null: it can't, and the page has to */
async function ask(job) {
  if (hand === false || !self.Worker || !self.OffscreenCanvas) return null;
  try {
    if (!hand) {
      hand = new Worker(new URL('./card-prep-worker.js', import.meta.url), { type: 'module' });
      hand.onmessage = ({ data: d }) => {
        const w = waiting.get(d.id);
        waiting.delete(d.id);
        w?.(d.made || null);
      };
      hand.onerror = () => {
        hand = false;
        for (const w of waiting.values()) w(null);
        waiting.clear();
      };
    }
    const id = ++n;
    return await new Promise((y, no) => {
      waiting.set(id, y);
      try {
        hand.postMessage({ id, ...job });
      } catch (e) {
        waiting.delete(id);
        no(e);
      }
    });
  } catch {
    return null;
  }
}
/** c: a card of owned-card.js. pause: between two steps, for when the page has to do it */
export const lay = async (c, pics, depth, pause) =>
  (await ask({ c, pics: to(pics), depth: to(depth) })) || make(c, pics, depth, pause);
/** what is printed on it, see card-print.js. k: dots for each unit */
export const plates = async (c, k, url, pause) =>
  (await ask({ c, k, font: to(url || 'anybody.woff2') })) || (await font(url), await pause(), print(c, k));
/** the soft light around an outfit, see soften. her: the picture, for when the page has to do it */
export const soft = async (url, her, pause) => (await ask({ soft: to(url) })) || soften(her, pause);
