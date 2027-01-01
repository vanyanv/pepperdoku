// Makes boards while the game goes on: in a worker, or right here when this browser has none or it breaks.
import { wait } from '../lib/waiting.js';
import { createWorkerJobs } from '../lib/worker-jobs.js';
import { generate } from '../rules/board-generator.js';

const BREATH = 20; // ms for the page to draw before it is busy itself

export function createBoardMaker() {
  const jobs = createWorkerJobs({
    start: () => new Worker(new URL('../rules/board-maker-worker.js', import.meta.url), { type: 'module' }),
    answerOf: answer => answer.lv,
    tryAgain: true,
  });
  /** A new board. wanted: { n, tier, seed }, see generate(). */
  async function makeBoard(wanted) {
    const board = await jobs.ask({ opts: wanted });
    if (board) return board;
    await wait(BREATH);
    return generate(wanted);
  }
  return { makeBoard };
}
