// The refusals. The game goes by the status and shows the text as it is, so neither may change: 401 signed out, 404 gone, 413 send less,
// 426 a newer app is needed, 429 and 503 try again later, any other 4xx: don't send that again.

/** Something the server won't do. Its text is for the player. Everything else that is thrown is a fault, and stays in the log. */
export class Refuse extends Error {
  constructor(why, status = 400) {
    super(why);
    this.status = status;
  }
}
/** The request makes no sense: no copy of the game sends such a thing. */
export const badRequest = () => new Refuse('bad request');
/** The guesses can't be true. */
export const badRun = () => new Refuse('bad run');
export const signedOut = () => new Refuse('signed out', 401);
/** Two things at once. Every copy of the game tries again later. */
export const busy = () => new Refuse('busy', 503);
export const playerGone = () => new Refuse('Pepper can’t find that player any more.', 404);
