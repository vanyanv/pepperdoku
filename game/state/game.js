// The game without its looks. Nothing in here touches the page: screens call E, and hear about everything through E.on.
//
// This file only puts the parts together. Each part is a function that gets `game` and finds the others in it:
//   save.js, save-owners.js  the saved game          open-board.js, board-loading.js  opening, keeping and leaving a board
//   levels.js, board-maker.js  where boards come from     moves.js, clock.js, help.js, help-prices.js, perfect-paws.js  playing it
//   daily.js, endless-mode.js, rush.js, matches.js  ways to play       ending.js  what a finished board brings
// A part may be called only once all of them are there, so none of them calls another while it is being made.
import '../platform/iphone.js'; // the iPhone app may put a newer save back, and that has to happen before save.load() below
import { VERSION } from '../config.js';
import { isBig, isHard } from '../data/hard-levels.js';
import { JOURNEY_PICTURES } from '../data/journey-pictures.js';
import { localDay } from '../lib/dates.js';
import { worth } from '../rules/points.js';
import { clash, why } from '../rules/wrong-guess-reasons.js';
import { createBoardLoading } from './board-loading.js';
import { createBoardMaker } from './board-maker.js';
import { createClock } from './clock.js';
import { createDaily } from './daily.js';
import { createEnding } from './ending.js';
import { createEndless } from './endless-mode.js';
import { createEvents } from './events.js';
import { createHelp } from './help.js';
import { createLevels } from './level-progress.js';
import { createMatches } from './matches.js';
import { createMoves } from './moves.js';
import { createBoards } from './open-board.js';
import { createPerfectPaws } from './perfect-paws.js';
import { createPrices } from './help-prices.js';
import { createRush } from './rush.js';
import { ENDLESS_SIZES, freshSave } from './save-format.js';
import { createSaveOwners } from './save-owners.js';
import { createSave } from './save.js';

/** Stands in for the server until main.js links it, and without it the game still plays. */
const NO_SERVER = {
  api: false,
  tell() {},
  watch() {},
  solved: () => null,
  begin() {},
  post() {},
  scores: () => false,
  dealt: () => false,
  deal: () => Promise.reject(new Error('offline')),
  changed() {},
};
const NO_CARDS = { pay: () => 0, today: 0 };

/** All parts of one game. Everything that changes is in `game` or inside a part, so two games never mix: the tests play in several tabs that way. */
function createParts() {
  const game = {
    progress: null, // the saved game, see save-format.js. Replaced as a whole by load, reset and erase: never hold on to it
    board: null, // the board that is open, see newBoard() in open-board.js
    rushRun: null, // the Rush being played, see rush.js
    people: NO_SERVER,
    cards: NO_CARDS,
  };
  game.events = createEvents();
  game.save = createSave(game);
  game.saveOwners = createSaveOwners(game);
  game.boardMaker = createBoardMaker();
  game.levels = createLevels(game);
  game.loading = createBoardLoading(game);
  game.boards = createBoards(game);
  game.clock = createClock(game);
  game.perfectPaws = createPerfectPaws(game);
  game.prices = createPrices(game);
  game.help = createHelp(game);
  game.moves = createMoves(game);
  game.ending = createEnding(game);
  game.daily = createDaily(game);
  game.endless = createEndless(game);
  game.rush = createRush(game);
  game.matches = createMatches(game);
  return game;
}

/** The browser tells when the page goes to the background, and when another tab writes the save. */
function listenToBrowser({ save, clock }) {
  globalThis.addEventListener?.('storage', save.onStorage);
  globalThis.addEventListener?.('pagehide', save.writeAll);
  globalThis.document?.addEventListener?.('visibilitychange', () => {
    if (document.hidden) clock.rest();
    else clock.wake();
  });
}

/** What the rest of the game may use. */
function createGame() {
  const game = createParts();
  const { events, save, saveOwners, levels, boards, clock, moves, help, prices, daily, endless, rush, matches } = game;
  save.load();
  listenToBrowser(game);
  // the price of help depends on who is signed in
  events.on('people', () => {
    if (!boards.isOver()) events.emit('tools');
  });
  levels.ready().then(help.ready); // both are tried again when a board is opened

  return {
    /* the state. Screens read it. S: the saved game, G: the open board, R: the Rush being played */
    get S() {
      return game.progress;
    },
    get G() {
      return game.board;
    },
    get R() {
      return game.rushRun;
    },
    get over() {
      return boards.isOver();
    },
    get canUndo() {
      return !boards.isOver() && game.board.hist.length > 0;
    },
    get teaching() {
      return help.isTeaching();
    },
    get learning() {
      return help.isLearning();
    },

    /* events, and the two that main.js links: people, the server, and cards, the collection */
    on: events.on,
    emit: events.emit,
    link({ people, cards }) {
      if (people) game.people = people;
      if (cards) game.cards = cards;
    },

    /* the save */
    save: () => save.writeSoon(),
    saveNow: () => save.write(),
    fresh: freshSave,
    adopt: save.adopt,
    reset: saveOwners.reset,
    erase: saveOwners.erase,
    unpark: saveOwners.unpark,

    /* opening and leaving boards */
    ready: levels.ready,
    play: boards.playLevel,
    playDaily: daily.playToday,
    playLate: daily.playMissed,
    playDay: daily.playDay,
    playEndless: endless.play,
    bakeEndless: endless.makeEarly,
    rush: rush.begin,
    stockRush: () => rush.stock(),
    race: matches.startRound,
    brave: matches.startHardcore,
    restart: boards.restart,
    quit: boards.quit,
    pause: clock.pause,
    resume: clock.resume,
    rest: clock.rest,
    wake: clock.wake,

    /* playing */
    cross: moves.cross,
    maybe: moves.maybe,
    stroke: moves.drawStroke,
    guess: moves.guess,
    undo: moves.undo,
    hint: help.hint,
    doHint: help.doHint,
    closeHint: help.closeHint,
    lesson: help.lessonStep,
    find: help.find,
    match: matches.matchClock,
    prize: matches.prize,

    /* about the open board */
    left: help.left,
    price: prices.priceOf,
    added: prices.added,
    clash: square => (game.board ? clash(game.board, square) : null),
    why: square => (game.board ? why(game.board, square) : null),
    stuck: matches.stuckTime,
    slips: matches.slips,
    slipped: game.perfectPaws.hasSlipped,
    paws: game.perfectPaws.count,
    elapsed: clock.elapsed,
    timeLeft: rush.timeLeft,

    /* about levels and days */
    total: levels.total,
    levelInfo: levels.infoOf,
    isHalfDone: boards.isHalfDone,
    peek: levels.peek,
    near: levels.fetchNext,
    quilt: game.boardMaker.makeBoard,
    isHard,
    isBig,
    worth,
    dayKey: localDay,
    today: daily.today,
    streak: daily.streak,
    mend: daily.mend,
    clockGoesOn: daily.clockGoesOn,

    VERSION,
    PICS: JOURNEY_PICTURES,
    SIZES: ENDLESS_SIZES,
  };
}

export const E = createGame();
