// Finding things on the page. The two names with a dollar are short on purpose: every browser's console has them, and they are in nearly every line.

/** The first element that fits the selector, or null. */
export const $ = selector => document.querySelector(selector);

/** Every element that fits it, as a real list. inside: only look in there. */
export const $$ = (selector, inside = document) => [...inside.querySelectorAll(selector)];
