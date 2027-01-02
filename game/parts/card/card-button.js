// The button right under a large card: it shows what the card can do.
import { feel } from '../../ui/touch-feel.js';

/** element: the card on the page. label: for who can't see it, when the words alone don't say enough. onTap(button) */
export function addCardButton(element, { icon, words, label = words }, onTap) {
  const button = document.createElement('button');
  button.className = 'filmb';
  button.innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="${icon}"/></svg>${words}`;
  button.setAttribute('aria-label', label);
  button.onclick = () => {
    feel('light', 1);
    onTap(button);
  };
  element.after(button);
}
