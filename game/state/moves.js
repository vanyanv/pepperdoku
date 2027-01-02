// What a player does on the board: crosses, maybes, guesses and Undo.
import { CROSS, EMPTY, MAYBE, PEPPER, isHome, rulesOut, touches } from '../rules/board-logic.js';
import { MOVES_KEPT } from '../rules/limits.js';
import { RULES, afterSlip, stuckFor } from '../rules/modes.js';
import { cellOf } from '../rules/turned-board.js';
import { why } from '../rules/wrong-guess-reasons.js';

const HUSH = 300; // ms after a slip in which a single tap doesn't guess
const BEFORE_LOSING = 750; // ms the last slip is looked at before the board is lost
const MOST_UNDO = 300; // steps
const now = () => performance.now();

export function createMoves(game) {
  const { emit, say } = game.events;
  const { isOver, isRace, isHardcore } = game.boards;

  // The stroke being drawn: its crosses are all one Undo. { board, changes, tried, squares, why }
  let stroke = null;
  // The stroke before, which may still go on.
  let lastStroke = null;

  const isStuck = () => game.matches.stuckTime() > 0;
  const isOnBoard = square => square >= 0 && square < game.board.st.length;
  const isDrawing = () => !!stroke;
  const endStroke = () => {
    stroke = lastStroke = null;
  };
  /** What comes next is no longer part of the stroke before. */
  const forgetLastStroke = () => {
    lastStroke = null;
  };

  /** Tells the screen which squares have changed. why: how they did. from: the Pepper that did it */
  function tellSquares(list, why, from) {
    if (list.length) emit('cells', { list, why, ...(from != null && { from }) });
  }

  /** Changes a square, and writes into `changes` how it was. */
  function put(square, value, changes, bad = 0) {
    const { st, bad: wrong } = game.board;
    changes.push([square, st[square], wrong[square]]);
    st[square] = value;
    wrong[square] = bad;
  }

  /** Makes these changes one step of Undo. */
  function commit(changes) {
    const { hist } = game.board;
    if (changes.length) {
      hist.push(changes);
      if (hist.length > MOST_UNDO) hist.shift();
    }
    emit('tools');
    game.save.writeSoon();
  }

  /** Writes a move down. The leaderboard replays these to check a time. */
  function log(...move) {
    const { board } = game;
    if ((board.mode !== 'd' && board.mode !== 'j') || !board.log || board.log.length >= MOVES_KEPT) return;
    board.log.push([Math.floor(game.clock.elapsed()), ...move]);
    if (board.mode === 'd' && !game.progress.daily[board.id]) game.people.tell(board.id, board.log);
    if (board.mode === 'j' && board.id < game.levels.total()) game.people.watch(board.id);
  }

  /* ---------- crosses and maybes ---------- */
  const nameOfMark = value => (value === MAYBE ? 'maybe' : value ? 'cross' : 'clear');

  /** One square, or part of a stroke. was: what there has to be for clearing it. A maybe dragged along only lands on empty squares, so it can't wipe out crosses on its way. */
  function mark(square, value, was) {
    if (isOver() || isStuck() || !isOnBoard(square)) return false;
    game.clock.notePlayer();
    game.help.closeHint();
    const { st, bad } = game.board;
    const there = st[square];
    const isFurtherOn = stroke && stroke.tried++ > 0;
    if (there === PEPPER || bad[square] || there === value) return false;
    if (value === EMPTY && there !== was) return false;
    if (value === MAYBE && isFurtherOn && there !== EMPTY) return false;
    if (stroke) {
      put(square, value, stroke.changes);
      stroke.squares.push(square);
      stroke.why ||= nameOfMark(value);
    } else {
      const changes = [];
      put(square, value, changes);
      tellSquares([square], nameOfMark(value));
      commit(changes);
    }
    return true;
  }
  const cross = (square, on = true) => mark(square, on ? CROSS : EMPTY, CROSS);
  const maybe = (square, on = true) => mark(square, on ? MAYBE : EMPTY, MAYBE);

  /** Everything `draw` crosses off is one Undo and one event. goesOn: the same finger is still moving, so it joins the stroke before. */
  function drawStroke(draw, goesOn) {
    if (isOver() || stroke) return;
    const { board } = game;
    const before = goesOn && lastStroke?.board === board ? lastStroke : null;
    const mine = (stroke = {
      board,
      changes: before ? before.changes : [],
      tried: before ? before.tried : 0,
      squares: [],
      why: '',
    });
    try {
      draw();
    } finally {
      stroke = null;
    }
    if (game.board !== board) return;
    lastStroke = mine;
    if (!mine.squares.length) return;
    tellSquares(mine.squares, mine.why);
    if (before && board.hist.at(-1) === mine.changes) {
      emit('tools');
      return game.save.writeSoon();
    }
    // undone, or something else came in between: what is new is a step of its own
    if (before && mine.changes.length > mine.squares.length) mine.changes = mine.changes.splice(-mine.squares.length);
    commit(mine.changes);
  }

  /* ---------- guesses ---------- */
  /**
   * Say Pepper naps here.
   * tapped: the tap just before crossed this square on the way to a double tap, so both are one Undo.
   * meant: a double tap or a hold, which nobody does by accident, so it counts right after a slip too.
   * Answers 'found', 'slip' or ''.
   */
  function guess(square, tapped, meant) {
    if (isOver() || isStuck() || stroke || !isOnBoard(square)) return '';
    game.clock.notePlayer();
    const { hist } = game.board;
    const before = hist.at(-1);
    const isSameSquare = tapped && before?.length && before.every(change => change[0] === square);
    return place(square, isSameSquare ? hist.pop() : [], { isMeant: meant });
  }

  /** isMeant: it counts also right after a slip. stays: Find Pepper paid for her, so Undo never takes her away again. */
  function place(square, changes = [], { isMeant = false, stays = false } = {}) {
    const { board } = game;
    if (isOver() || board.st[square] === PEPPER || board.bad[square]) {
      if (board) commit(changes);
      return '';
    }
    if (!isMeant && now() < board.hush) return refuseHurry(changes);
    if (game.rushRun && !game.rush.timeLeft()) {
      game.rush.timeUp();
      return '';
    }
    game.help.closeHint();
    log('p', cellOf(board.turn, board.n, square));
    forgetLastStroke();
    const at = Math.floor(game.clock.elapsed());
    if (isHome(board.s, board.n, square)) return foundHer(square, at, changes, stays);
    put(square, CROSS, [], 1);
    return isRace() ? slipInRace(square, at) : slip(square, at);
  }

  /** A burst of single taps can't cost more than one life. The same words for a right and a wrong square. */
  function refuseHurry(changes) {
    const { st, bad } = game.board;
    for (const [square, value, wrong] of [...changes].reverse()) {
      st[square] = value;
      bad[square] = wrong;
    }
    tellSquares(
      changes.map(change => change[0]),
      'undo',
    );
    commit([]);
    say('That tap came too soon. Tap once more.');
    return '';
  }

  /** A wrong guess in a 1v1 costs time and no life. */
  function slipInRace(square, at) {
    const { board } = game;
    board.stuck = now() + stuckFor(game.matches.slips(), board.t);
    tellSquares([square], 'slip');
    emit('slip', square);
    emit('guess', [at, square]);
    return 'slip';
  }

  function slip(square, at) {
    const { board } = game;
    const addedBefore = game.prices.added();
    board.hush = now() + HUSH;
    board.treats--;
    if (!board.treats) {
      board.lost = true;
      game.clock.stop();
    }
    board.why = why(board, square);
    board.last = square;
    const said = afterSlip(board.mode, {
      why: board.why.text,
      lost: board.lost,
      hints: game.help.left('hints'),
      added: game.prices.added() - addedBefore,
    });
    tellSquares([square], 'slip');
    board.said = said;
    emit('slip', square);
    emit('tools');
    if (isHardcore()) emit('risk', [at, square]);
    game.save.write();
    if (game.board !== board) return 'slip'; // saving can find that another tab has moved on
    say(said);
    if (!board.treats)
      setTimeout(() => {
        if (game.board === board) game.ending.lose();
      }, BEFORE_LOSING);
    return 'slip';
  }

  function foundHer(square, at, changes, stays) {
    const { board } = game;
    put(square, PEPPER, changes);
    board.found++;
    game.progress.naps++;
    game.perfectPaws.noteFound(square);
    tellSquares([square], 'found');
    if (isRace()) emit('guess', [at, square]);
    else crossAround(square, changes);
    // in a hardcore run the server knows her now, so she stays
    if (stays || isHardcore()) {
      const isOther = change => change[0] !== square;
      changes = changes.filter(isOther);
      board.hist = board.hist.map(step => step.filter(isOther)).filter(step => step.length);
    }
    emit('found', square);
    commit(changes);
    if (isHardcore()) emit('risk', [at, square]);
    const left = board.n - board.found;
    say(left ? `Found her. ${left} still napping.` : 'That’s all of them.');
    if (!left) game.ending.win(at);
    return 'found';
  }

  /** The free squares around her, or every one she rules out, for whoever has that crossed off. None where both players do their own crossing off. */
  function crossedAround({ n, r, mode, st }, square) {
    const { fill, near } = game.progress.set;
    if (!RULES[mode].crosses || !(fill || near)) return [];
    const isOut = i => (fill ? rulesOut(n, r, square, i) : touches(n, square, i));
    return [...st.keys()].filter(i => (st[i] === EMPTY || st[i] === MAYBE) && isOut(i));
  }

  /** Crosses them off. The first lesson does it around its first Pepper together with the player. */
  function crossAround(square, changes) {
    const { board } = game;
    if (game.help.isTeaching() && board.found === 1) return;
    const squares = crossedAround(board, square);
    for (const i of squares) put(i, CROSS, changes);
    tellSquares(squares, 'fill', square);
  }

  function undo() {
    if (isOver() || isStuck() || stroke || !game.board.hist.length) return false;
    game.clock.notePlayer();
    game.help.closeHint();
    const { board } = game;
    const squares = [];
    for (const [square, value, wrong] of [...board.hist.pop()].reverse()) {
      if (board.bad[square]) continue;
      if (board.st[square] === PEPPER) board.found--;
      board.st[square] = value;
      board.bad[square] = wrong;
      squares.push(square);
    }
    tellSquares([...new Set(squares)], 'undo');
    emit('tools');
    game.save.writeSoon();
    return true;
  }

  /** Does what an open hint says with all its squares, as one step. */
  function markAll(squares, value) {
    const changes = [];
    for (const square of squares) put(square, value, changes);
    forgetLastStroke();
    tellSquares([...squares], nameOfMark(value));
    commit(changes);
  }

  return { cross, maybe, drawStroke, isDrawing, endStroke, guess, place, undo, markAll, log, crossedAround };
}
