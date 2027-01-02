// Our own sheet for sharing, where the device has none: everything to take along by hand.
import { canSend, PICTURE_NAME, sendFromBrowser } from './device-share.js';
import { closeSheet, openSheet, sheetHead, sheetRow } from './sheet.js';
import { toast } from './toast.js';

const COPIED = 'Copied. Paste it anywhere.',
  PROBLEM = 4000; // ms such a line stays
const ADDRESS_KEPT = 6e5; // ms the picture's address works, for somebody who saves it late

/** As a PNG, the only kind a clipboard takes. */
async function asPng(blob) {
  const picture = await createImageBitmap(blob),
    canvas = document.createElement('canvas');
  canvas.width = picture.width;
  canvas.height = picture.height;
  canvas.getContext('2d').drawImage(picture, 0, 0);
  picture.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(png => (png ? resolve(png) : reject(new Error('no picture'))), 'image/png'),
  );
}

/** Copies the words, the modern way or the old one. Where neither is allowed they are selected, at least. */
async function copyWords(text, element) {
  try {
    await navigator.clipboard.writeText(text);
    toast(COPIED);
  } catch {
    const range = document.createRange(),
      selection = getSelection();
    range.selectNodeContents(element);
    selection.removeAllRanges();
    selection.addRange(range);
    let isCopied = false;
    try {
      isCopied = document.execCommand('copy');
    } catch {}
    toast(isCopied ? COPIED : 'The words are selected. Copy them from here.', PROBLEM);
  }
}

/** Opens it. text: words with their link. picture(): makes the picture, a Blob or null. Returns 'menu', see share(). */
export function openShareSheet(text, picture) {
  const canCopyPicture = !!picture && !!navigator.clipboard?.write && typeof ClipboardItem === 'function',
    hasDeviceSheet = canSend();
  let address = '', // of the picture, once it is there
    blob = null;
  const panel = openSheet(
    [
      sheetHead('Share it'),
      picture ? '<div class="sh-pic"><img alt="The picture to share" hidden></div>' : '',
      '<p class="sh-words" tabindex="0"></p>',
      hasDeviceSheet ? sheetRow('send', 'Send', 'words and picture', 'go sm') : '',
      sheetRow('words', 'Copy words and link', '', hasDeviceSheet ? 'sm' : 'go sm'),
      canCopyPicture ? sheetRow('copy', 'Copy picture', '', 'sm') : '',
      picture ? sheetRow('save', 'Save picture', '', 'sm') : '',
    ].join(''),
    {
      close: closeSheet,
      send: async () => {
        try {
          await sendFromBrowser(text, blob);
          closeSheet();
        } catch (error) {
          if (error?.name !== 'AbortError' && error?.name !== 'InvalidStateError')
            toast('That didn’t work. Copy it instead.', PROBLEM);
        }
      },
      words: () => copyWords(text, words),
      copy: async () => {
        try {
          // the promise goes in unfinished, or Safari has forgotten the tap
          const png = Promise.resolve(blob || picture()).then(asPng);
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
          toast('Picture copied. Paste it anywhere.');
        } catch {
          toast('This browser can’t copy pictures. Save it instead.', PROBLEM);
        }
      },
      save: () => {
        if (!address) return toast('The picture isn’t there yet.');
        Object.assign(document.createElement('a'), { href: address, download: PICTURE_NAME }).click();
        return toast('Saved with your downloads.');
      },
    },
  );
  // The words can be selected, in case copying isn't allowed
  const words = panel.querySelector('.sh-words'),
    image = panel.querySelector('.sh-pic img');
  words.textContent = text;
  if (image)
    showPicture(panel, image, picture, made => {
      blob = made;
      address = URL.createObjectURL(made);
      setTimeout(() => URL.revokeObjectURL(address), ADDRESS_KEPT);
      return address;
    });
  return 'menu';
}

/** Puts the picture in once it is made. Its two rows wait for it, and go when there is none. keep(blob) gives its address. */
function showPicture(panel, image, picture, keep) {
  const rows = panel.querySelectorAll('[data-a="copy"],[data-a="save"]');
  rows.forEach(row => row.setAttribute('aria-disabled', 'true'));
  Promise.resolve(picture())
    .catch(() => null)
    .then(blob => {
      if (!image.isConnected) return;
      if (!blob) {
        image.parentNode.remove();
        rows.forEach(row => row.remove());
        return;
      }
      image.onload = () => {
        image.hidden = false;
      };
      image.src = keep(blob);
      rows.forEach(row => row.removeAttribute('aria-disabled'));
    });
}
