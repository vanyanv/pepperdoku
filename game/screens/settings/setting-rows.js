// The rows of the Settings page: one that opens something, a switch, and a choice of a few.

const words = (title, small) => `<span>${title}${small ? `<small>${small}</small>` : ''}</span>`;

/** A row that opens something. note: at its right end. small: under the title. */
export const openRow = (key, title, note = '', small = '') =>
  `<button class="line two2" data-k="${key}">${words(title, small)}${note ? `<small>${note}</small>` : ''}</button>`;

/** A row with a switch. */
export const switchRow = (key, title, isOn, small = '') =>
  `<button class="line two2" role="switch" aria-checked="${!!isOn}" data-k="${key}">${words(title, small)}<span class="sw"></span></button>`;

/** A few buttons of which one is picked. name: the data attribute that holds the value. options: [value, words]. about: more attributes for the strip. */
export const choiceStrip = (name, options, picked, about) =>
  `<div class="seg" ${about}>${options.map(([value, title]) => `<button role="radio" data-${name}="${value}" aria-checked="${picked === value}">${title}</button>`).join('')}</div>`;

/** Shows which one is picked now. */
export const markPicked = (screen, name, button) =>
  screen.querySelectorAll(`[data-${name}]`).forEach(e => e.setAttribute('aria-checked', e === button));
