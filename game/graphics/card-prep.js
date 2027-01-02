// What a card or an outfit needs counted or printed, done in a worker (card-prep-worker.js). Where a browser can't draw in a worker, the page does it itself,
// in small steps: `pause` is what it waits for between two of them.
import { createWorkerJobs } from '../lib/worker-jobs.js';
import { makeLayers } from './card-layers.js';
import { loadPrintFont, printCard } from './card-print.js';
import { softenOutfit } from './outfit-glow.js';

const FONT = 'anybody.woff2';

/** ask gives null when the worker can't do it. */
const { ask } = createWorkerJobs({
  start: () => new Worker(new URL('./card-prep-worker.js', import.meta.url), { type: 'module' }),
  answerOf: answer => answer.made,
  canStart: () => self.Worker && self.OffscreenCanvas,
});
/** The worker lies in another folder than the page. */
const fromPage = address => new URL(address, document.baseURI).href;

/** The pictures of a card in their depth, see makeLayers in card-layers.js. */
export const layOutCard = async (card, pics, depth, pause) =>
  (await ask({ card, pics: fromPage(pics), depth: fromPage(depth) })) || makeLayers(card, pics, depth, pause);

/** What is printed on a card, see printCard in card-print.js. font: its address */
export async function printPlates(card, dots, font, pause) {
  const made = await ask({ card, dots, font: fromPage(font || FONT) });
  if (made) return made;
  await loadPrintFont(font);
  await pause();
  return printCard(card, dots);
}

/** The soft light around an outfit, see softenOutfit in outfit-glow.js. address and picture: of her, the second for when the page has to do it */
export const softLight = async (address, picture, pause) =>
  (await ask({ soften: fromPage(address) })) || softenOutfit(picture, pause);
