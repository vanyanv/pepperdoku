// Counts the checks of one test file, prints them, and ends the file with one line that tests/browser/run.js can read.
//   const { ok, stopped, end } = report('duel');
//   ok('she is found', found === 7, found);      the last one is what is printed when it fails
//   end();                                       "duel: 276 passed" or "duel: 2 of 276 failed"
// LOUD=1 prints every check, QUIET=1 only those that fail.

/** One file's checks. quiet: for files with so many that only the failed ones are worth a line. */
const report = (name, { quiet = false } = {}) => {
  const silent = process.env.LOUD ? false : quiet || !!process.env.QUIET;
  let made = 0,
    failed = 0;

  /** One check. more: what was there instead, as text or as anything JSON can hold. */
  const ok = (what, right, more = '') => {
    made++;
    if (!right) failed++;
    if (right && silent) return;
    console.log(right ? 'ok  ' : 'FAIL', what, right ? '' : typeof more === 'string' ? more : JSON.stringify(more));
  };

  /** A part that threw an error instead of going through to its end: that is a failed check, too. */
  const stopped = (part, error) => {
    const lines = String(error?.stack || error).split('\n');
    ok(`${part} went through to the end`, false, lines.slice(0, 7).join('\n'));
  };

  /** Prints the last line and ends the program: 0 when everything was right, else 1. */
  const end = () => {
    console.log(failed || !made ? `${name}: ${failed} of ${made} failed` : `${name}: ${made} passed`);
    process.exit(failed || !made ? 1 : 0);
  };

  return { ok, stopped, end };
};

/** Runs the parts of a file, or those named in ONLY=one,two. An error in one part doesn't stop the others. together: all at the same time. */
const runParts = async (parts, { stopped, together = false }) => {
  const only = process.env.ONLY?.split(','),
    names = Object.keys(parts).filter(name => !only || only.includes(name)),
    run = async name => {
      try {
        await parts[name]();
      } catch (error) {
        stopped(name, error);
      }
    };
  if (!names.length) throw Error(`no part is called ${only}: there are ${Object.keys(parts)}`);
  if (together) return Promise.all(names.map(run));
  for (const name of names) await run(name);
};

module.exports = { report, runParts };
