// The share sheet of the iPhone app.
import { within } from '../lib/waiting.js';
import { call } from './capacitor.js';

const WRITE_MS = 8000; // a picture takes longer to write than other calls
const OPEN_MS = 1500; // when nothing went wrong by then, the sheet is open

const toBase64 = blob =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });

async function writePicture(blob, name) {
  const file = { path: name, data: await toBase64(blob), directory: 'CACHE' };
  return (await call('Filesystem', 'writeFile', file, WRITE_MS)).uri;
}

/** Opens the share sheet, with a picture when there is one. Closing it is fine; anything else that goes wrong rejects. */
export async function shareFromApp({ text, blob, name }) {
  let files = null;
  if (blob)
    try {
      files = [await writePicture(blob, name)];
    } catch {} // no room for the picture: the words still go
  // it answers when the player is done with it
  const sheet = call('Share', 'share', { text, ...(files && { files }) }, 0).catch(error => {
    if (!/cancel/i.test(error?.message || '')) throw error;
  });
  await within(sheet, OPEN_MS);
  sheet.catch(() => {});
}
