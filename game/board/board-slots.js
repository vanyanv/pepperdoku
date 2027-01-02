// What others fill in. The board knows nothing of 1v1, Hardcore or the first lesson: it calls what is in here, and until somebody puts something in, nothing happens.

/** What screens/duel/duel.js does on this screen: the words under the two lanes, a meow or a hiss, leaving. lay: see layout-ahead.js. */
export const duel = { title: '', word() {}, say() {}, leave() {}, lay() {} };

/** What screens/hardcore/hardcore.js does on this screen. sum: how long the boards before this one took. */
export const risk = { sum: 0, safe() {}, fallen() {}, leave() {} };

/**
 * What screens/play/first-lesson.js does on the very first board. step: which rule it is at, 0 when there is no lesson. aim: the square to press, or -1.
 * notThat: a tap that isn't what the lesson is about. whyNot: a wrong guess, which costs nothing there. hideButton: takes its one button away.
 */
export const lesson = { step: 0, aim: -1, notThat() {}, whyNot() {}, hideButton() {} };
