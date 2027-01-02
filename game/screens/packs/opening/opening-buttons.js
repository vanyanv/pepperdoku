// The two buttons in the corners, the keyboard, and what happens when the page is hidden.
import { endRecording } from '../../../sound/recorded-sounds.js';
import { suspendLiveEngine, wakeLiveEngine } from '../../../sound/live-engine.js';
import { setOpeningSound } from '../../../sound/opening-sounds.js';
import { LASTING_SOUNDS, leave } from './opening-end.js';
import { elements, page } from './opening-page.js';
import { opening } from './opening-state.js';

export function setSound(isOn) {
  setOpeningSound(isOn);
  elements.sound.setAttribute('aria-pressed', isOn);
  elements.sound.setAttribute('aria-label', isOn ? 'Sound is on' : 'Sound is off');
}
elements.sound.onclick = () => setSound(elements.sound.getAttribute('aria-pressed') !== 'true');
elements.close.onclick = leave;

addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  event.preventDefault();
  leave();
});

/** The ring around a button is for whoever uses the keyboard, also when the page puts the focus there. */
export const markKeyboard = isUsed => elements.root.classList.toggle('keys', isUsed);
for (const type of ['keydown', 'pointerdown']) addEventListener(type, () => markKeyboard(type === 'keydown'), true);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    endRecording();
    for (const name of LASTING_SOUNDS) opening[name]?.set(0);
    suspendLiveEngine();
  } else if (page.isOpen) wakeLiveEngine();
});
