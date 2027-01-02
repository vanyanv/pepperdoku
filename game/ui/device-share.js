// The device's own share sheet: whether there is one, and what it takes.
import { native } from '../platform/iphone.js';

/** What a shared picture is called. */
export const PICTURE_NAME = 'pepperdoku.jpg';

/** Can this browser send that? Without data: anything at all? */
export const canSend = (data = { text: 'PepperDoku' }) => {
  try {
    return !!navigator.share && (!navigator.canShare || navigator.canShare(data));
  } catch {
    return false;
  }
};
/** Whether a picture can go into this device's own share sheet. */
export const canSharePictures = () => {
  try {
    if (native.app) return true;
    const picture = new File([''], PICTURE_NAME, { type: 'image/jpeg' });
    return !!navigator.canShare?.({ files: [picture] }) && !!navigator.share;
  } catch {
    return false;
  }
};
/** Opens the browser's share sheet: with the picture, or only the words when it doesn't take that. picture: a Blob, or null */
export function sendFromBrowser(text, picture) {
  const files = picture && [new File([picture], PICTURE_NAME, { type: picture.type })];
  return navigator.share(files && canSend({ files, text }) ? { files, text } : { text });
}
