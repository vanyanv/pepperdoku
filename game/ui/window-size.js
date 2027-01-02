// The window changed: turned, resized, the keyboard, text of another size.
import { $$ } from '../lib/dom.js';
import { currentScreen } from './current-screen.js';
import { fitScreen, fitText, makeRoomForNote } from './text-fit.js';
import { applyTextSize } from './text-size.js';

let frame = 0;
const listeners = [];
/** listener() after the window changed size and the text in front was fitted, before the next frame. */
export const onResize = listener => {
  listeners.push(listener);
};
addEventListener('resize', () => {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    applyTextSize();
    fitScreen(currentScreen);
    makeRoomForNote(currentScreen);
    $$('#panel .fit').forEach(box => fitText(box));
    listeners.forEach(listener => listener());
  });
});
