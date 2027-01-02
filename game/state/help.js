// Hints and Find Pepper: what they show, and how many are left.
import { wait } from '../lib/waiting.js';
import { CROSS, EMPTY, MAYBE, PEPPER, answerColumn, rowOf, rulesOut } from '../rules/board-logic.js';
import { RULES } from '../rules/modes.js';

const MOST_IN_A_TRY = { hints: 3, finds: 1 }; // so stored hints and finds can't finish a level alone
/** Hints cost nothing, and the clock and the prices stay out of the way, on so many first levels. */
export const LEARNING_LEVELS = 10;
const LEARNING_HINTS = 9; // shown while hints don't run out
const LONGEST_WAIT = 4000; // ms a board waits for what works out the hints
const LOOKING = 640; // ms until Find Pepper has found her

const NOTHING_LEFT = {
  hints: {
    thisTry: 'That’s every hint for this try. You can do it.',
    atAll: 'No hints left. A daily puzzle or three new levels earns one.',
  },
  finds: {
    thisTry: 'Find only helps once per try.',
    atAll: 'No finds left. A daily puzzle earns one.',
  },
};

export function createHelp(game) {
  const { emit, say, toast } = game.events;
  const { isOver } = game.boards;
  let hints = null; // rules/board-hints.js. Nobody needs it before a board is open, so it comes after the first screen
  let loadingHints = null;
  let isLooking = false; // Find Pepper is on its way

  function loadHints() {
    loadingHints ??= import('../rules/board-hints.js').then(
      module => {
        hints = module;
      },
      () => {
        loadingHints = null; // the next one who asks tries again
      },
    );
    return loadingHints;
  }
  /** Fetches what works out the hints. A board waits for it before it opens, so hint() can answer at once, but never for long: it can be played without. */
  const ready = () => (hints ? Promise.resolve() : Promise.race([loadHints(), wait(LONGEST_WAIT)]));

  /** The very first level teaches itself, and its hints are free. */
  const isTeaching = () => {
    const { board } = game;
    return !!board && board.mode === 'j' && board.id === 0 && game.progress.stars[0] == null;
  };
  /** The first levels of a new player: hints don't run out while somebody learns. They still count, so a board with one isn't perfect. */
  const isLearning = () => {
    const { board, progress } = game;
    return progress.intro && !!board && board.mode === 'j' && board.id < LEARNING_LEVELS && board.id === progress.lvl;
  };

  /** How many hints or finds can be used now. */
  function left(what) {
    if (what === 'hints' && isLearning()) return LEARNING_HINTS;
    const used = game.board ? game.board.used[what] : 0;
    return Math.max(0, Math.min(game.progress[what], MOST_IN_A_TRY[what] - used));
  }
  const sayNothingLeft = what => say(NOTHING_LEFT[what][game.progress[what] ? 'thisTry' : 'atAll']);

  /** The board as a word. Maybes don't count: they change nothing about what a hint says. */
  const position = () => game.board.st.join('').replaceAll(String(MAYBE), String(EMPTY));
  /** Asking again about the same position is free. */
  const isHintFree = () => !!game.board.hint || isTeaching() || (!!game.board.asked && game.board.asked === position());

  /* ---------- finding the next step ---------- */
  /**
   * What a Pepper on the board still rules out. Looked for before anything else, and without the answer: were it only given when no cross is wrong,
   * it would tell for free that none is.
   */
  function reminder() {
    const { n, r, st } = game.board;
    for (let pepper = 0; pepper < st.length; pepper++) {
      if (st[pepper] !== PEPPER) continue;
      const cells = [...st.keys()].filter(i => (st[i] === EMPTY || st[i] === MAYBE) && rulesOut(n, r, pepper, i));
      if (cells.length)
        return {
          kind: 'mark',
          tech: 'seen-by-pepper',
          cells,
          why: [pepper],
          text: 'Her row, column, color and the squares around her are out.',
        };
    }
    return null;
  }

  /** A wrong cross: only its row is named, because naming the square would give Pepper away. */
  function hideWrongCross(step) {
    const { n, st, bad } = game.board;
    const row = rowOf(n, step.cells[0]);
    step.cells = [...Array(n).keys()].map(x => row * n + x).filter(i => st[i] === CROSS && !bad[i]);
    step.text =
      step.cells.length > 1
        ? 'One of the crosses in this row is wrong. Clear them and look again.'
        : 'The cross in this row is wrong. Clear it and look again.';
  }

  /** The next thing a player could work out. isLesson: for the first lesson, which may name the wrong cross itself. */
  function findStep(isLesson) {
    if (!hints) return null;
    const { n, r, s, st } = game.board;
    const step =
      (!isLesson && !isHintFree() && reminder()) ||
      hints.nextStep({ n, r, s, state: st.map(value => (value === MAYBE ? EMPTY : value)) });
    if (!step) return null;
    step.why ||= [];
    if (step.kind !== 'fix') return step;
    if (isLesson) {
      step.cells = step.cells.slice(0, 1);
      step.text = 'This cross is in the wrong place. Clear it.';
    } else hideWrongCross(step);
    return step;
  }

  /** The first lesson's next step, free and without opening a hint. null anywhere else. */
  const lessonStep = () => (!isOver() && isTeaching() ? findStep(true) : null);

  /* ---------- hints ---------- */
  function payForHint() {
    const { board } = game;
    if (!isLearning()) game.progress.hints--;
    board.hints++;
    board.used.hints++;
    game.moves.log('h');
    board.asked = position();
    game.people.changed();
  }

  /** Shows a hint. Asked again while one is open, it does what the hint says. */
  function hint() {
    if (isOver() || !RULES[game.board.mode].help || game.moves.isDrawing()) return null;
    game.clock.notePlayer();
    if (game.board.hint) {
      doHint();
      return null;
    }
    if (!hints) {
      loadHints();
      toast('The hint did not load. Check your connection and tap again.', 5000);
      return null;
    }
    const step = findStep();
    if (!step) return null;
    if (step.tech === 'seen-by-pepper' && !isHintFree())
      step.text += ' This one is free.'; // what a Pepper on the board rules out is the rules, not help
    else if (!isHintFree()) {
      if (!left('hints')) {
        sayNothingLeft('hints');
        return null;
      }
      payForHint();
    }
    game.board.hint = step;
    emit('hint', step);
    emit('tools');
    game.save.writeSoon();
    return step;
  }

  function closeHint() {
    if (!game.board?.hint) return;
    game.board.hint = null;
    emit('hint', null);
    emit('tools');
  }

  /** Does what the open hint says. */
  function doHint() {
    const step = game.board?.hint;
    if (!step || isOver()) return;
    game.clock.notePlayer();
    closeHint();
    if (step.kind === 'place') game.moves.place(step.cells[0], [], { isMeant: true });
    else game.moves.markAll(step.cells, step.kind === 'mark' ? CROSS : EMPTY);
  }

  /* ---------- Find Pepper ---------- */
  /** Finds one Pepper for the player. She turns up a moment later, and only then is it spent. */
  function find() {
    if (isOver() || isLooking || !RULES[game.board.mode].help || game.moves.isDrawing()) return false;
    game.clock.notePlayer();
    if (!left('finds')) {
      sayNothingLeft('finds');
      return false;
    }
    closeHint();
    isLooking = true;
    say('Looking for her…');
    const { board } = game;
    setTimeout(() => {
      if (game.board !== board) return;
      isLooking = false;
      if (!isOver()) showOne();
    }, LOOKING);
    return true;
  }

  function showOne() {
    const { board } = game;
    const homes = [...Array(board.n).keys()].map(row => row * board.n + answerColumn(board.s, row));
    const hidden = homes.filter(square => board.st[square] !== PEPPER);
    const square = hidden[Math.floor(Math.random() * hidden.length)];
    game.progress.finds--;
    board.finds++;
    board.used.finds++;
    board.shown.push(square);
    game.moves.log('f');
    game.people.changed();
    game.moves.place(square, [], { isMeant: true, stays: true });
  }

  return {
    ready,
    isReady: () => !!hints,
    isTeaching,
    isLearning,
    left,
    isHintFree,
    lessonStep,
    hint,
    closeHint,
    doHint,
    find,
    stopLooking: () => {
      isLooking = false;
    },
  };
}
