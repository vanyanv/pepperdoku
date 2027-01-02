// What a question to the server can fail with. Every error of this folder is one of these:
//   .told     its message is for the player, in words that can be shown as they are
//   .no       asking again won't help
//   .status   what the server answered, when it did

export const NO_CONNECTION = 'That did not go through. Check your connection and try again.';
export const SIGNED_OUT = 'You are signed out on this device. Your progress is still here.';

/** The game itself says no, without asking the server. more: what the screens tell this one from others by, { young: true } for example. */
export const refusal = (message, more) => Object.assign(new Error(message), { no: true, told: true, ...more });

/** No answer, or one that can't have come from the server. */
export const connectionError = status => Object.assign(new Error(NO_CONNECTION), { no: false, told: false, status });

/** The server said no. text: its own words, which count as long as it is well: from 503 on they are not meant for players. */
export function answerError(status, text) {
  const told = status < 503 && !!text,
    isTooOften = status === 429,
    isOldApp = status === 426;
  return Object.assign(new Error(status === 401 ? SIGNED_OUT : told ? text : NO_CONNECTION), {
    no: status >= 400 && status < 500 && !isTooOften && !isOldApp,
    told,
    status,
  });
}

/** What to show for any error. */
export const messageOf = error => (error?.told && error.message) || NO_CONNECTION;
