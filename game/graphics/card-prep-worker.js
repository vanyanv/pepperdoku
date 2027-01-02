// Runs beside the page: lays out cards, prints them, and softens the light around outfits, so that nothing on the screen waits for it. card-prep.js asks.
import { loadPicture } from '../lib/pictures.js';
import { makeLayers } from './card-layers.js';
import { loadPrintFont, printCard } from './card-print.js';
import { softenOutfit } from './outfit-glow.js';

const noPause = async () => {}; // nobody waits behind it

async function soften(address) {
  const pepper = await loadPicture(address, { asStored: true }),
    made = await softenOutfit(pepper, noPause);
  pepper.close?.();
  return { made, moved: [] };
}
/** Canvases can't leave a worker, their pictures can. */
function unpack(canvases) {
  const made = {};
  for (const [name, canvas] of Object.entries(canvases)) made[name] = canvas && canvas.transferToImageBitmap();
  return { made, moved: Object.values(made).filter(Boolean) };
}
async function printed({ card, dots, font }) {
  await loadPrintFont(font);
  return unpack(printCard(card, dots));
}
const laidOut = async ({ card, pics, depth }) => unpack(await makeLayers(card, pics, depth, noPause));

/** { id, soften } or { id, card, dots, font } or { id, card, pics, depth }. The answer is { id, made }, without made when it failed */
onmessage = async ({ data: { id, ...job } }) => {
  try {
    const { made, moved } = await (job.soften ? soften(job.soften) : job.dots ? printed(job) : laidOut(job));
    postMessage({ id, made }, moved);
  } catch {
    postMessage({ id });
  }
};
