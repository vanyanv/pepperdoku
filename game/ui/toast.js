// The line at the top that goes by itself.
import { $ } from '../lib/dom.js';

const STAYS = 2600;
let timer = 0;

/** Says something in a line at the top. ms: how long it stays, 0 until the next one. An empty text takes it away. */
export const toast = (text, ms = STAYS) => {
  const line = $('#toast');
  clearTimeout(timer);
  line.textContent = text || '';
  line.style.visibility = text ? 'visible' : 'hidden';
  if (text && ms)
    timer = setTimeout(() => {
      line.style.visibility = 'hidden';
    }, ms);
};
/** Does that line still say this? Then whoever put it there may take it away. */
export const isToast = text => $('#toast').textContent === text;
