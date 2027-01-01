// Hands jobs to a worker and brings the answers back to whoever asked.

/**
 * Nothing starts before the first job. The worker gets { id, ...job } and has to send the same id back with its answer.
 *
 * start: () => a new worker. It has to be written out in the file that calls this, because the build looks for it there.
 * answerOf: takes the answer out of what came back. Nothing means that it didn't work.
 * canStart: whether this browser has what the worker needs.
 * tryAgain: after it broke, the next job starts a new one. Without it that was the last worker.
 * @returns {{ ask: (job: object) => Promise<any>, stop: () => void }} ask gives null when there is no worker, when it breaks or is stopped:
 *   then the page does the job itself, or does without.
 */
export function createWorkerJobs({ start, answerOf, canStart = () => true, tryAgain = false }) {
  let worker = null,
    gaveUp = false,
    count = 0;
  const waiting = new Map();
  function stop() {
    worker?.terminate();
    worker = null;
    for (const done of waiting.values()) done(null);
    waiting.clear();
  }
  function broke() {
    gaveUp = !tryAgain;
    stop();
  }
  function begin() {
    worker = start();
    worker.onmessage = ({ data }) => {
      const done = waiting.get(data.id);
      waiting.delete(data.id);
      done?.(answerOf(data) || null);
    };
    worker.onerror = broke;
  }
  const ask = job =>
    new Promise(done => {
      if (gaveUp || !canStart()) return done(null);
      const id = ++count;
      try {
        if (!worker) begin();
        waiting.set(id, done);
        worker.postMessage({ id, ...job });
      } catch {
        waiting.delete(id);
        done(null);
      }
    });
  return { ask, stop };
}
