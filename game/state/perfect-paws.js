// Perfect Paws: one print for every Pepper found before the first miss, hint or find. What was spent stays with the level, so a slip does too.
import { PEPPER, isHome, rowOf } from '../rules/board-logic.js';
import { cellOf } from '../rules/turned-board.js';

export function createPerfectPaws(game) {
  /** In the level's own rows, so a turned board keeps them. */
  const ownRowOf = square => rowOf(game.board.n, cellOf(game.board.turn, game.board.n, square));
  const isRightGuess = move => move?.[1] === 'p' && isHome(game.board.own.s, game.board.n, move[2]);

  /** Has anything gone wrong on this board, or been helped along? */
  const hasSlipped = () => {
    const { board } = game;
    return !!board && !!(board.treats < 3 || board.losses || board.hints || board.finds);
  };

  /** Wrong guesses on this board, as the server will count them. */
  const wrongGuesses = () => (game.board.log || []).filter(move => move[1] === 'p' && !isRightGuess(move)).length;

  function noteFound(square) {
    if (!hasSlipped()) game.board.clean.add(ownRowOf(square));
  }

  /** Puts the prints of a kept board back. */
  function restore({ clean, log }) {
    const { board } = game;
    if (typeof clean === 'string') {
      for (const digit of clean) {
        const row = parseInt(digit, 36);
        if (row < board.n) board.clean.add(row);
      }
      return;
    }
    // an older save: its guesses tell, up to the first slip
    for (const move of Array.isArray(log) ? log : []) {
      if (!isRightGuess(move)) break;
      board.clean.add(rowOf(board.n, move[2]));
    }
    if (!hasSlipped())
      board.st.forEach((value, square) => {
        if (value === PEPPER) board.clean.add(ownRowOf(square));
      });
  }

  /** How many prints the board shows. None in a Rush. */
  function count() {
    const { board } = game;
    if (!board || game.rushRun) return 0;
    return [...board.st.keys()].filter(i => board.st[i] === PEPPER && board.clean.has(ownRowOf(i))).length;
  }

  return { hasSlipped, wrongGuesses, noteFound, restore, count };
}
