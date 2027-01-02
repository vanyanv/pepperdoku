// The row of buttons at the bottom of a screen. A screen lists them: [text, what it does, class].
// class: 'go' the main one, 'off' can't be pressed now, 'sel' is picked.
import { feel } from './touch-feel.js';

const LONG = 15; // "Race Tuna Tornado", "Play level 12,341": more letters than a button beside two others holds

const classOf = (text, className) =>
  /^go\b/.test(className) && text.replace(/<[^>]*>/g, '').length > LONG ? `${className} longgo` : className;
const buttonHtml = ([text, , className = '']) =>
  `<button class="${classOf(text, className)}" ${/\boff\b/.test(className) ? 'aria-disabled="true"' : ''} ${className === 'sel' ? 'aria-pressed="true"' : ''}>${text}</button>`;

/** The row as HTML. wireButtons() makes it work. */
export const buttonRow = buttons => `<div class="acts">${buttons.map(buttonHtml).join('')}</div>`;

/** What each button of a screen's row does. It gets the button. */
export const wireButtons = (screen, buttons) =>
  screen.querySelectorAll(':scope>.acts button').forEach((element, i) => {
    element.onclick = () => {
      feel('light', 1);
      buttons[i][1](element);
    };
  });

/** Other buttons on a screen that stays. The ones that are there are only taken away when the words are others; another class alone changes nothing. */
export function swapButtons(screen, buttons) {
  const row = screen.querySelector(':scope>.acts'),
    words = [...row.children].map(element => element.textContent).join('|');
  if (words !== buttons.map(button => button[0]).join('|')) {
    row.outerHTML = buttonRow(buttons);
    screen.style.setProperty('--an', buttons.length);
  }
  wireButtons(screen, buttons);
}

/** onPress(element, i) for a tap on each element in `inside` that fits the selector. */
export const onEach = (inside, selector, onPress) =>
  inside.querySelectorAll(selector).forEach((element, i) => {
    element.onclick = () => onPress(element, i);
  });
