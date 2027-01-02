// The way to sign up, from a screen that doesn't have that part of the game loaded yet.
import { goHome, toPageBefore } from '../ui/open-screen.js';
import { loadForPlayer } from '../ui/screen-loader.js';

/**
 * Starts signing up. join() in join.js says what the steps are.
 * @param {() => void} [then] once somebody is signed in, home without it
 * @param {() => void} [back] when they change their mind, to the page they came from without it
 */
export const goSignUp = (then = () => goHome(), back = () => toPageBefore()) =>
  loadForPlayer('signin').then(signIn => signIn?.join(then, back));
