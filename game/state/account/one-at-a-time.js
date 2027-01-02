// Work that must not run twice at the same moment.

/**
 * While the work is going on, whoever calls again gets the same promise, and its arguments are not looked at. `running` is that promise, or null.
 * quiet: a failure is nobody's concern, for work that is tried again anyway. afterwards: runs when it is over, either way.
 */
export function oneAtATime(work, { quiet = false, afterwards = () => {} } = {}) {
  let running = null;
  function run(...args) {
    if (running) return running;
    const result = work(...args);
    running = (quiet ? result.catch(() => {}) : result).finally(() => {
      running = null;
      afterwards();
    });
    return running;
  }
  return Object.defineProperty(run, 'running', { get: () => running });
}

/** Two taps on the same thing are one request, and both get its answer. Other arguments are another request. */
export function shareSameCall(ask) {
  const going = new Map();
  return (...args) => {
    const key = JSON.stringify(args);
    if (!going.has(key))
      going.set(
        key,
        ask(...args).finally(() => {
          going.delete(key);
        }),
      );
    return going.get(key);
  };
}

/** Tasks go one after another, in the order they came. One that fails doesn't hold up the next. `done` is settled once the last one is over. */
export function createLine() {
  let last = Promise.resolve();
  return {
    add(task) {
      const mine = last.then(task);
      last = mine.catch(() => {});
      return mine;
    },
    get done() {
      return last;
    },
  };
}
