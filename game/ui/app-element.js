// The element the whole game is in, and the names of its colors. Nothing is above this file but lib/.
import { $ } from '../lib/dom.js';

/** #app: every screen, the sheet and the toast are in it. Sizes of the game are its sizes, not the window's. */
export const app = $('#app');

/** The row of posters on the home screen. */
export const pager = $('#pager');

/** A color as CSS understands it. ink: the name of one in tokens.css ('tomato'), or a color that is ready to use ('#8fb0ff', 'var(--k)'). */
export const inkColor = ink => (ink.startsWith('var(') || ink[0] === '#' ? ink : `var(--${ink})`);
