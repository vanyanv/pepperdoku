// The clock of a board. It runs only while the board can be seen: not paused, and not in the background.
// Two kinds of board have a clock that nothing stops, because somebody else keeps it: a 1v1, which both players share, and a hardcore run, where it is the server's.

const SAVE_EVERY = 5; // seconds
const now = () => performance.now();
const isPageHidden = () => !!globalThis.document?.hidden;

export function createClock(game) {
  const { emit, say } = game.events;
  let isRunning = false;
  let startedAt = 0;
  let isPaused = false;
  let isAsleep = false; // in the background
  let timer = 0;
  let lastSecond = -1;

  /** Milliseconds on this board so far. */
  function elapsed() {
    const { board } = game;
    if (!board) return 0;
    if (game.boards.hasSharedClock())
      return Math.max(0, board.won ? Math.round(board.won - board.zero) : now() - board.zero);
    return board.ms + (isRunning ? now() - startedAt : 0);
  }

  function turn(on) {
    if (on === isRunning || !game.board) return;
    if (on) startedAt = now();
    else game.board.ms += now() - startedAt;
    isRunning = on;
    clearTimeout(timer);
    if (on) wakeIn(120);
  }
  const stop = () => turn(false);

  const untilNextSecond = () => {
    const left = game.rushRun ? game.rush.timeLeft() % 1000 || 1000 : 1000 - (elapsed() % 1000);
    return left + 2;
  };
  /** Wakes up when the second on the clock changes, and not in between. */
  function wakeIn(ms) {
    timer = setTimeout(() => {
      if (!isRunning) return;
      wakeIn(untilNextSecond());
      tick();
    }, ms);
  }

  function tick() {
    if (game.boards.isOver()) return;
    const isRush = !!game.rushRun;
    const second = isRush ? Math.ceil(game.rush.timeLeft() / 1000) : Math.floor(elapsed() / 1000);
    if (second === lastSecond) return;
    lastSecond = second;
    emit('second', second);
    if (!isRush) {
      if (second % SAVE_EVERY === 0) game.save.writeSoon();
      return;
    }
    if (!second) return game.rush.timeUp();
    if (second === 30 || second === 10) say(`${second} seconds left`);
  }

  /** Goes on when nothing stands in the way. */
  function run() {
    if (!game.boards.isOver() && !isPaused && !isAsleep) turn(true);
  }

  function pause() {
    if (game.boards.hasSharedClock()) return;
    isPaused = true;
    if (game.board) {
      stop();
      game.save.writeSoon();
    }
  }
  function resume() {
    isPaused = false;
    run();
  }

  /** To the background. The app hears it from iOS as well as from the page, so it may come twice. */
  function rest() {
    isAsleep = true;
    if (game.board && !game.boards.hasSharedClock()) stop();
    game.save.writeAll();
  }
  /** Back from the background. */
  function wake() {
    isAsleep = false;
    run();
  }

  /** Whoever makes a move is looking at the board, so a pause nobody ended can't stop the clock for them. */
  function notePlayer() {
    if (isRunning || game.boards.isOver()) return;
    isPaused = false;
    isAsleep = isPageHidden();
    run();
  }

  /** For a board that was just opened. */
  function begin(staysPaused) {
    isRunning = false;
    lastSecond = -1;
    isPaused = staysPaused;
    isAsleep = isPageHidden();
    run();
  }

  return { elapsed, stop, begin, pause, resume, rest, wake, notePlayer, isPaused: () => isPaused };
}
