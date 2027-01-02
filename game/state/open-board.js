// The board that is being played: opening one, keeping it for later, starting it over, leaving it.
//
// What kind of board it is, is one letter. The letters are in saved games and in what the server hears, so they never change:
//   j a level   d today's daily   l a missed day   e endless   x Rush   v 1v1   h a board of a hardcore run
// A board that is left waits in the save under its slot: a level in progress, the daily and endless have one each ('j', 'd', 'e', and 'h'),
// a level played again has 'r' + its number and a missed day 'l' + its date, so they never touch the level in progress.
// Boards of a Rush and a 1v1 are never kept: nobody can come back to them.
import { CROSS, MAYBE, PEPPER, answerText } from '../rules/board-logic.js';
import { RULES } from '../rules/modes.js';
import { nextTurn, turned } from '../rules/turned-board.js';

const MOST_SIDE_BOARDS = 30; // levels played again and missed days that wait
const WRONG_CROSS = 3; // in the saved text of a board: a cross where a guess was wrong
const BARELY_LOOKED = 2000; // ms. A board nobody did anything on for longer is worth keeping for its clock

/* ---------- a board as text ---------- */
// Undo, kept with the board: each step is a word, each square in it two digits for where it is and one for what it was. A wrong guess is never in there.
const undoStepAsText = step => step.map(([i, was]) => i.toString(36).padStart(2, '0') + was).join('');

function undoStepsFrom(text, squares) {
  if (typeof text !== 'string' || !text) return [];
  const steps = text
    .split(' ')
    .map(word => (word.match(/.{1,3}/g) || []).map(part => [parseInt(part.slice(0, 2), 36), +part[2], 0]));
  const isSound = ([i, was]) => i >= 0 && i < squares && (was === 0 || was === CROSS || was === MAYBE);
  return steps.every(step => step.length && step.every(isSound)) ? steps : []; // damaged: the board stays, only Undo starts over
}

function squaresAsText({ st, bad }) {
  let text = '';
  for (let i = 0; i < st.length; i++) text += bad[i] ? WRONG_CROSS : st[i];
  return text;
}

/* ---------- the board in play ---------- */
/**
 * A fresh board. Screens read these fields through E.G:
 * id: the level, the day, the seed or the run. slot: see above. n, r, s, t: size, patches, answer and difficulty as it is shown now. own, turn: the board as it was made, and how it is turned.
 * st: what each square holds. bad: 1 where a guess was wrong. hist: the steps of Undo. tool: what a tap does, kept for the screen.
 * treats: lives left. losses: how often all were lost. hints, finds: help on this board. used: help in this try. shown: the squares where Find Pepper put her. asked: the position the last paid hint was about.
 * ms: time before the clock last started. added: what was added to the time of a daily. zero, stuck: 1v1 and hardcore: when it began, and until when nobody may guess, on this page's clock.
 * clean: rows found before the first mistake. hint: the open hint. why, last: the reason of the last wrong guess, and its square. won: when. log: the moves, for the server.
 */
const newBoard = ({ mode, id, slot, level, own, turn }) => ({
  mode,
  id,
  slot,
  n: level.n,
  r: level.r,
  s: level.s,
  t: level.t,
  own,
  turn,
  losses: 0,
  used: { hints: 0, finds: 0 },
  shown: [],
  hush: 0, // until when a tap in a hurry doesn't count
  st: new Uint8Array(level.n * level.n),
  bad: new Uint8Array(level.n * level.n),
  hist: [],
  tool: '',
  treats: RULES[mode].lives || 3,
  added: 0,
  zero: 0,
  stuck: 0,
  hints: 0,
  finds: 0,
  asked: '',
  ms: 0,
  found: 0,
  clean: new Set(),
  hint: null,
  why: null,
  last: -1,
  won: 0,
  lost: false,
  log: [],
});

/** Puts everything back on a board as it was kept. */
function restore(board, kept) {
  kept.st.split('').forEach((digit, i) => {
    if (+digit === WRONG_CROSS) {
      board.st[i] = CROSS;
      board.bad[i] = 1;
    } else board.st[i] = +digit;
  });
  board.found = board.st.reduce((sum, value) => sum + (value === PEPPER), 0);
  for (const name of ['treats', 'hints', 'finds', 'asked', 'ms', 'zero', 'stuck'])
    board[name] = kept[name] ?? board[name];
  board.treats = Math.min(3, Math.floor(board.treats)) || 0;
  board.losses = kept.losses ?? (kept.refill ? 1 : 0); // refill: how 1.x said it
  board.used = { ...(kept.used || { hints: board.hints, finds: board.finds }) };
  board.shown = Array.isArray(kept.shown) ? kept.shown.filter(square => board.st[square] === PEPPER) : [];
  board.log = Array.isArray(kept.log) ? kept.log : null;
}

export function createBoards(game) {
  const { emit } = game.events;

  /* ---------- what is open ---------- */
  const isOver = () => !game.board || !!game.board.won || game.board.lost;
  const isRace = () => game.board?.mode === 'v';
  const isHardcore = () => game.board?.mode === 'h';
  /** Somebody else keeps the clock too, so nothing here may stop it. */
  const hasSharedClock = () => isRace() || isHardcore();

  const slotOf = (mode, id) => {
    if (mode === 'j' && id < game.progress.lvl) return 'r' + id;
    return mode === 'l' ? 'l' + id : mode;
  };

  /** What was kept in a slot, when it is this very board. */
  function keptIn(slot, id, level) {
    const kept = game.progress.cur[slot];
    const isThis =
      kept &&
      kept.id === id &&
      typeof kept.st === 'string' &&
      kept.st.length === level.n * level.n &&
      (!kept.s || kept.s === String(level.s));
    return isThis ? kept : null;
  }
  /** The same for a level or a missed day. 1.2 kept one of each under a bare letter. */
  function keptFor(mode, id, level, oldSlot) {
    const { cur } = game.progress;
    const kept = keptIn(slotOf(mode, id), id, level) || keptIn(oldSlot, id, level);
    if (cur[oldSlot]?.id === id) delete cur[oldSlot];
    return kept;
  }

  /** Did the player begin this level, or this day, and leave it? Only looked at doesn't count. A daily stays in the slot of today until another one is opened. */
  function isHalfDone(mode, id) {
    const { cur } = game.progress,
      kept = [cur[slotOf(mode, id)], mode === 'l' && cur.d].find(board => board?.id === id);
    return !!kept && (/[1-4]/.test(kept.st) || kept.treats < 3 || kept.losses > 0);
  }

  /** No finger and no search goes on with the next board. */
  function letGo() {
    game.moves.endStroke();
    game.help.stopLooking();
  }

  /* ---------- opening ---------- */
  /** The board that is open is written down before anything is read back. False when another tab had moved on: then nothing starts. */
  const settle = () => !game.board || game.save.write() !== undefined;

  /** Opens a board. level: as it was made, before any turn. kept: how it was left, when it was. */
  function start(mode, id, level, kept) {
    const staysPaused = mode === 'x' && !!game.board?.won && game.clock.isPaused(); // a Rush paused between two boards
    if (game.board) game.clock.stop();
    if (mode !== 'x') game.rushRun = null;
    letGo();
    const turn = kept?.turn || 0;
    const board = newBoard({ mode, id, slot: slotOf(mode, id), level: turned(level, turn), own: level, turn });
    game.board = board;
    if (kept) {
      restore(board, kept);
      game.perfectPaws.restore(kept);
      board.hist = undoStepsFrom(kept.hist, board.st.length);
      if (typeof kept.tool === 'string') board.tool = kept.tool;
    }
    game.clock.begin(staysPaused);
    emit('start', board);
    if (mode === 'j' && id < game.levels.total()) game.people.watch(id);
    if (game.board?.treats <= 0) game.ending.lose();
    return true;
  }

  /** i: counted from 0, at most the one the player has come to. */
  async function playLevel(i = game.progress.lvl) {
    i = Math.max(0, Math.min(game.progress.lvl, Math.floor(i) || 0));
    const level = await game.loading.load(() => game.levels.levelAt(i));
    if (!level || !settle()) return false;
    return start('j', i, level, keptFor('j', i, level, 'r'));
  }

  /* ---------- keeping ---------- */
  const isUntouched = (board, squares) =>
    !/[1-4]/.test(squares) &&
    board.slot !== 'd' &&
    !(
      board.hints ||
      board.finds ||
      board.losses ||
      board.treats < 3 ||
      board.log?.length ||
      game.clock.elapsed() > BARELY_LOOKED
    ); // anything spent stays spent, also on an empty board

  /** Puts the open board into the save, where the next write finds it. */
  function keep() {
    const { board } = game;
    if (!board || board.mode === 'x' || isRace()) return;
    const { cur } = game.progress;
    const { slot } = board;
    const squares = squaresAsText(board);
    if (board.won || (isHardcore() && board.lost) || isUntouched(board, squares)) {
      if (cur[slot]?.id === board.id) delete cur[slot];
      return;
    }
    cur[slot] = {
      id: board.id,
      st: squares,
      treats: board.treats,
      hints: board.hints,
      finds: board.finds,
      asked: board.asked,
      s: String(board.own.s),
      turn: board.turn,
      clean: answerText(board.clean),
      losses: board.losses,
      used: board.used,
      shown: board.shown.length ? board.shown : undefined,
      ms: Math.round(game.clock.elapsed()),
      hist: board.hist.length ? board.hist.map(undoStepAsText).join(' ') : undefined,
      tool: board.tool || undefined,
      log: (board.mode === 'd' || board.mode === 'j') && board.log ? board.log : undefined,
      lv: slot === 'e' ? board.own : undefined,
    };
    const sideBoards = Object.keys(cur).filter(name => /^[rl]./.test(name));
    if (sideBoards.length > MOST_SIDE_BOARDS) delete cur[sideBoards.find(name => name !== slot)];
  }

  /* ---------- leaving ---------- */
  /** Takes the board away without writing it down: another tab knows better. */
  function drop() {
    game.loading.moveOn();
    if (game.board) game.clock.stop();
    letGo();
    game.board = game.rushRun = null;
  }

  /** The player leaves the board. */
  function quit() {
    game.loading.moveOn();
    letGo();
    game.rushRun = null;
    if (!game.board) return;
    game.clock.stop();
    if (game.save.write() === undefined) return;
    game.board = null;
    emit('quit');
  }

  /** The squares of a board with nothing on it but what Find Pepper showed, and the crosses that came with her. */
  function onlyShown({ n, r, mode, shown }) {
    const st = new Uint8Array(n * n);
    for (const square of shown) st[square] = PEPPER;
    for (const square of shown) for (const i of game.moves.crossedAround({ n, r, mode, st }, square)) st[i] = CROSS;
    return st.join('');
  }

  /**
   * Starting over clears the player's own marks and nothing else: lives, help, time and mistakes stay with the level, and so does a Pepper that
   * Find Pepper showed. The moves stay, too, so the server finds every Pepper in them.
   * Only losing brings new lives, and then the board comes back turned.
   */
  async function restart() {
    const { board } = game;
    if (!board || board.won || hasSharedClock()) return false;
    if (game.rushRun) return board.lost ? game.rush.begin() : false;
    if (board.lost && board.mode === 'e') {
      delete game.progress.cur.e;
      game.clock.stop();
      game.board = null;
      return game.endless.play(true);
    }
    const { mode, id, n, own, hints, finds, asked, log, losses, treats, used, shown, turn, clean } = board;
    const kept = {
      st: treats > 0 ? onlyShown(board) : '0'.repeat(n * n),
      hints,
      finds,
      log,
      clean: answerText(clean),
      ms: game.clock.elapsed(),
      ...(treats <= 0
        ? { treats: 3, losses: losses + 1, used: { hints: 0, finds: 0 }, turn: nextTurn(turn, n) }
        : { treats, losses, used, shown, turn, asked }),
    };
    delete game.progress.cur[board.slot];
    game.clock.stop();
    game.board = null;
    const isUp = start(mode, id, own, kept);
    game.save.writeSoon();
    return isUp;
  }

  return {
    isOver,
    isRace,
    isHardcore,
    hasSharedClock,
    slotOf,
    keptIn,
    keptFor,
    isHalfDone,
    settle,
    start,
    playLevel,
    keep,
    drop,
    quit,
    restart,
  };
}
