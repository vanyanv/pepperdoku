// The part of a leaderboard that is the same for everybody, asked for once and kept for a few seconds.

/** keep: for how many milliseconds an answer may be shown again. Returns shared(key, make). */
export function sharedAnswers({ now, keep }) {
  const kept = new Map();
  /** One answer for everybody who asks at the same time, and for a while after. */
  function shared(key, make) {
    const had = kept.get(key),
      t = now();
    if (had && (had.at === null ? t - had.from < 5000 : t - had.at < keep)) return had.j; // a question that is never answered is asked again after five seconds
    if (kept.size > 20) kept.clear();
    const one = { from: t, at: keep ? null : -Infinity, j: null };
    if (keep) kept.set(key, one);
    one.j = make().then(
      j => {
        one.at = now();
        return j;
      },
      e => {
        if (kept.get(key) === one) kept.delete(key);
        throw e;
      },
    );
    return one.j;
  }
  return shared;
}
