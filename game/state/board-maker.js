// Makes boards while the game goes on: in a worker, or right here when this browser has none or it breaks.
import { wait } from '../lib/waiting.js';
import { createWorkerJobs } from '../lib/worker-jobs.js';

const BREATH = 20; // ms for the page to draw before it is busy itself

export function createBoardMaker() {
  const jobs = createWorkerJobs({
    start: () => new Worker(new URL('../rules/board-maker-worker.js', import.meta.url), { type: 'module' }),
    answerOf: answer => answer.lv,
    tryAgain: true,
  });
  /** The same without the worker. Hardly any browser needs it, so its code is fetched when one does. */
  const makeHere = async wanted => (await import('../rules/board-generator.js')).generate(wanted);

  /** A new board. wanted: { n, tier, seed }, see generate(). */
  async function makeBoard(wanted) {
    const board = await jobs.ask({ opts: wanted });
    if (board) return board;
    await wait(BREATH);
    return makeHere(wanted);
  }
  return { makeBoard, makeHere };
}
