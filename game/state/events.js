// How the game tells everybody what happened. Screens listen; the game never knows who does.

/** One set of events for one game. */
export function createEvents() {
  const listeners = new Map();

  /** Hear about something. The answer takes the listener away again. */
  function on(name, listener) {
    if (!listeners.has(name)) listeners.set(name, new Set());
    listeners.get(name).add(listener);
    return () => {
      listeners.get(name).delete(listener);
    };
  }

  /** A screen that breaks must never stop the rules half way, so its error surfaces on its own. */
  function emit(name, data) {
    for (const listener of [...(listeners.get(name) || [])])
      try {
        listener(data);
      } catch (error) {
        setTimeout(() => {
          throw error;
        });
      }
  }

  return {
    on,
    emit,
    /** What Pepper says beside the board. */
    say: text => emit('say', text),
    /** A short notice over any screen. */
    toast: (text, ms = 2600) => emit('toast', { text, ms }),
  };
}
