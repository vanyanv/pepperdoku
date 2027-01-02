// Pepper Rush: small boards against the clock. game.rushRun is the run being played, or null:
// { n: boards cleared, left: ms when this board began, was: the best before it, why: what ended it, treats }
import { localDay } from '../lib/dates.js';
import { generate } from '../rules/board-generator.js';
import { BONUS, RUSH } from '../rules/modes.js';

/** [size, kind of clue] of each board of a run. After the last one it goes on like that. */
const STEPS = [
  [5, 1],
  [5, 2],
  [6, 1],
  [6, 2],
  [7, 2],
  [7, 3],
  [8, 2],
  [8, 3],
  [8, 3],
  [8, 4],
  [8, 4],
  [9, 3],
  [9, 4],
];
const AHEAD = 3; // boards made before they are needed
const LONGEST_WAIT = 3000; // ms. A worker that never answers can't hold up a run
const BETWEEN_BOARDS = 400; // ms
const BEFORE_THE_END = 750; // ms the board is looked at when the time is up
const now = () => performance.now();

export function createRush(game) {
  const { emit, say, toast } = game.events;
  const shelf = {}; // boards made ahead, by their place in a run: promises
  let starting = null; // a second tap on Start waits for the first

  async function makeBoardFor(place) {
    const [n, tier] = STEPS[Math.min(place, STEPS.length - 1)];
    const wanted = { n, tier, seed: 'rush' + Math.random() };
    let timer = 0;
    try {
      const tooLate = new Promise((_, reject) => {
        timer = setTimeout(reject, LONGEST_WAIT);
      });
      return (await Promise.race([game.boardMaker.makeBoard(wanted), tooLate])) || generate(wanted);
    } catch {
      return generate(wanted);
    } finally {
      clearTimeout(timer);
    }
  }
  /** Makes the next boards, from this place on. */
  function stock(from = 0) {
    for (let place = from; place < from + AHEAD; place++) {
      shelf[place] ??= makeBoardFor(place);
      shelf[place].catch(() => {
        delete shelf[place];
      });
    }
  }
  function takeBoard(place) {
    stock(place);
    const board = shelf[place];
    delete shelf[place];
    return board.catch(() => null);
  }

  const timeLeft = () => (game.rushRun ? Math.max(0, game.rushRun.left - game.clock.elapsed()) : 0);

  /** Starts a run. */
  function begin() {
    if (starting && game.loading.isNewest(starting.ticket)) return starting.isUp;
    const ticket = game.loading.moveOn();
    const isUp = openFirst(ticket);
    starting = { ticket, isUp };
    return isUp;
  }
  async function openFirst(ticket) {
    const board = await game.loading.showBusy(ticket, () => takeBoard(0));
    if (!game.loading.isNewest(ticket)) return false;
    starting = null;
    if (!game.boards.settle()) return false;
    if (!board) {
      game.boards.quit();
      toast('That quilt did not work out. Tap Rush to try again.', 5000);
      return false;
    }
    if (game.board) {
      game.clock.stop();
      game.board = null;
    }
    const { rush } = game.progress;
    game.rushRun = { n: 0, left: RUSH, was: rush.best, why: 'guess', treats: 0 };
    rush.runs++;
    const isUp = game.boards.start('x', 0, board);
    game.save.writeSoon();
    return isUp;
  }

  /** A board is done: on to the next one. */
  function cleared() {
    const { board, rushRun, progress } = game;
    board.won = now();
    game.clock.stop();
    rushRun.left = timeLeft() + BONUS;
    board.ms = 0;
    rushRun.n++;
    progress.rushed++;
    progress.rush.best = Math.max(progress.rush.best, rushRun.n);
    rushRun.treats += game.ending.pay('rush', 1, localDay());
    game.people.changed();
    game.save.write(); // the best counts at once, so leaving keeps it
    if (game.board !== board) return;
    const coming = takeBoard(rushRun.n);
    emit('rushclear', { n: rushRun.n, left: rushRun.left });
    say(`Found them all! ${BONUS / 1000} more seconds.`);
    setTimeout(async () => {
      const next = await coming;
      if (game.board !== board) return;
      if (!next) {
        game.boards.quit();
        return toast('That quilt did not work out. Your best is saved.', 5000);
      }
      game.boards.start('x', rushRun.n, next);
    }, BETWEEN_BOARDS);
  }

  function timeUp() {
    if (game.boards.isOver()) return;
    const { board } = game;
    game.help.closeHint();
    board.lost = true;
    game.clock.stop();
    game.moves.endStroke();
    game.rushRun.why = 'time';
    emit('tools');
    say('Time’s up!');
    setTimeout(() => {
      if (game.board === board) game.ending.lose();
    }, BEFORE_THE_END);
  }

  /** The run is over. */
  function end() {
    stock();
    const { n, was, why, treats } = game.rushRun;
    emit('rushend', { n, best: n > was, was, why, treats });
  }

  return { stock, timeLeft, begin, cleared, timeUp, end };
}
