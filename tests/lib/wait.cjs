// Waiting, for a fixed time or until something is true. Prefer `until` wherever there is something to look for: a fixed time is too short on a busy computer.

/** Waits that many milliseconds. */
const nap = ms => new Promise(resolve => setTimeout(resolve, ms));

/** Asks again and again until the answer is yes. An error counts as no. Says whether it became true in time. */
const until = async (ask, { within = 20000, every = 60 } = {}) => {
  for (const end = Date.now() + within; Date.now() < end; await nap(every))
    if (
      await Promise.resolve()
        .then(ask)
        .catch(() => false)
    )
      return true;
  return false;
};

module.exports = { nap, until };
