// Questions before something that is hard to take back.
import { people } from '../state/account/account.js';
import { closeSheet, sheetRow, openSheet } from './sheet.js';
import { feel } from './touch-feel.js';
import { toast } from './toast.js';

/**
 * A question with one answer that takes a moment. What goes wrong is said in the sheet, which stays.
 * @param {string} title HTML
 * @param {string} text HTML
 * @param {string} yes the button that does it
 * @param {string} no the button that closes the sheet
 * @param {() => Promise} act what "yes" does. It closes the sheet itself, or opens another screen
 * @param {string} look a class for the button that does it: 'sure' for what can't be taken back
 */
export function askFirst(title, text, yes, no, act, look = '') {
  let isDoing = false;
  const doIt = async button => {
    if (isDoing) return;
    isDoing = true;
    const label = button.firstElementChild,
      before = label.textContent,
      message = button.closest('#panel').querySelector('[data-p]');
    label.textContent = 'One moment…';
    try {
      await act();
    } catch (error) {
      isDoing = false;
      if (!button.isConnected) {
        toast(people.why(error), 4500);
        return;
      }
      label.textContent = before;
      message.textContent = people.why(error);
      feel('error', 1);
    }
  };
  openSheet(
    `<h2 class="ask2">${title}</h2><p data-p role="status">${text}</p>${sheetRow('y', yes, '', look)}${sheetRow('n', no, '', 'quiet')}`,
    {
      n: () => {
        if (!isDoing) closeSheet();
      },
      y: doIt,
    },
  );
}

/**
 * For a button that takes something away: the first tap only changes its words, the second one counts.
 * @param {HTMLElement} button
 * @param {string} words what it says after the first tap
 * @param {HTMLElement} label where its words are
 * @returns {boolean} whether this was the second tap
 */
export function isSecondTap(button, words, label = button) {
  if (button.dataset.sure) return true;
  button.dataset.sure = 1;
  button.classList.add('sure');
  label.textContent = words;
  return false;
}
