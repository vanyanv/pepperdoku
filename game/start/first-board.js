// The board's screen is loaded after home. This brings the two together when somebody is quicker than that.
import { E } from '../state/game.js';
import { loadForPlayer, loadModule } from '../ui/screen-loader.js';

let isBoardThere = false; // is the play screen there to draw what the engine starts?

/** Loads the board ahead of the first puzzle. */
export async function loadBoard() {
  await loadModule('play');
  isBoardThere = true;
}

/** A puzzle that was quicker than its screen waits for it, with its clock stopped, and is then announced once more. */
export function holdPuzzlesUntilBoardIsThere() {
  E.on('start', async puzzle => {
    if (isBoardThere) return;
    E.pause();
    const board = await loadForPlayer('play');
    if (E.G !== puzzle) return;
    if (!board) {
      E.quit();
      return;
    }
    isBoardThere = true;
    E.resume();
    E.emit('start', puzzle);
  });
}
