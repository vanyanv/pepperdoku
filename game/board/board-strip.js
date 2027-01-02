// The strip Pepper speaks in grows with its words. This moves her and the number of Peppers out of its way. It works by itself once it is imported.
import { foundEl, messageEl, pepperEl } from './board-markup.js';

/** Pepper and the number stand on the strip: where it grows they go up with it, the number smaller where the bar is in the way, and they are there whole or not at all. The browser says when it has another height, once that is laid out, so looking costs nothing. */
const strip = messageEl.parentNode;

const row3 = strip.closest('.count');

const nook = pepperEl.parentNode;

const digit = foundEl.firstChild;

const fits = () => {
  if (!strip.offsetHeight) return;
  nook.style.translate = foundEl.style.translate = digit.style.scale = '';
  const top = strip.getBoundingClientRect().top,
    roof = row3.getBoundingClientRect().top,
    a = nook.getBoundingClientRect(),
    b = digit.getBoundingClientRect(),
    up = Math.max(0, a.bottom - top),
    over = Math.max(0, b.bottom - top),
    small = over > 1 ? Math.min(1, (b.height - over + b.top - roof - 6) / b.height) : 1;
  const cat =
      !up || top - Math.min(a.width * 0.82, a.height * 1.9, 480) * 0.4 > roof /* her ears, by how wide she is: --w */,
    num = over < 1 || (small * b.height > 56 && foundEl.getBoundingClientRect().top - over >= roof - 1),
    go = cat ? up : 0;
  if (go) nook.style.translate = `0 ${-go}px`;
  const rise = num ? over : 0;
  if (rise !== go) foundEl.style.translate = `0 ${go - rise}px`;
  /* it goes along with her, or less far */ if (num && small < 1) digit.style.scale = small;
  row3.classList.toggle('nocat', !cat);
  row3.classList.toggle('nonum', !num);
};

{
  const eye = new ResizeObserver(fits);
  eye.observe(strip);
  eye.observe(row3);
}
