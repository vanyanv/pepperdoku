// Everything about having an account: the steps of signing up and in, the account page, and Pepper asking to save the game.
// This file only brings them together, so that one load opens all of these screens. account.js in state/ does the talking; these are only the screens.
// "Not now" and the corner are always there (where there is no corner, the phone's back button does the same as the button that says no).
import './age-step.js';
import './email-step.js';
import './nickname-step.js';
import './signed-in.js';
import './account-page.js';
import './typing-room.js';

export { guardCard } from './save-your-game.js';
export { join } from '../../parts/join.js';
