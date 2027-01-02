// Points for levels. Each solve waits in the saved game with its moves until the server has checked it, also while signed out or offline.
// From one day on (levelsWatched in calendar.js) only levels the server saw being opened earn points, so its clock can tell how long they took.
//
// In the saved game: wins are the solves that wait, { level: { n, ms, log, miss, prior } }. first is how a level went that was solved where the
// server couldn't see it: a replay counts, but for no more than that first go (prior).
import { E } from '../game.js';
import { META } from '../../config.js';
import { LEVELS_AT_ONCE } from '../../rules/limits.js';
import { levelPoints } from '../../rules/points.js';
import { oneAtATime } from './one-at-a-time.js';
import { metaContent } from './session.js';

const NEVER = '9999'; // later than any day
/** After an opened level didn't reach the server it is left alone for so long. */
const PAUSE = 4000;
/** So many solves wait at most. */
const WAITING_MOST = 3000;

/** The points a solve that waits will bring. */
function pointsOf(level, win) {
  const count = kind => win.log.filter(move => move[1] === kind).length,
    now = levelPoints(+level, { misses: win.miss || 0, hints: count('h'), finds: count('f') });
  return Math.min(now, win.prior ? levelPoints(+level, win.prior) : Infinity);
}

export function createLevelPoints(account) {
  const { session, calls, ownAccount } = account;
  const since = metaContent(META.levelsWatched) || NEVER,
    opened = new Set(); // levels the server saw being opened
  let pauseUntil = 0;

  const sendOpened = oneAtATime(level =>
    calls.board({ do: 'open', lvl: level }).then(
      () => {
        opened.add(level);
        if (E.G?.mode === 'j' && E.G.id === level && !E.G.won && !E.G.lost) E.emit('tools');
      },
      () => {
        pauseUntil = Date.now() + PAUSE;
      },
    ),
  );
  /** Would solving it now bring points? */
  const counts = level => !session.isYoung() && (opened.has(level) || E.dayKey() < since);

  /* handing them in */
  let atOnce = LEVELS_AT_ONCE;
  /** The server's answer. 'fewer': that was too much at once. null: it doesn't want these, and asking again won't help. */
  const handIn = (levels, sent) =>
    calls
      .board({
        do: 'solve',
        list: levels.map((level, k) => ({ i: +level, ms: sent[k].ms, log: sent[k].log, prior: sent[k].prior })),
      })
      .catch(error => {
        if (error.status === 413 && levels.length > 1) return 'fewer';
        if (error.no && error.status !== 401) return null;
        throw error;
      });
  /** Hands in what waits, until nothing does. */
  const count = oneAtATime(
    async () => {
      while (session.isOn()) {
        const levels = Object.keys(E.S.wins).slice(0, atOnce);
        if (!levels.length) break;
        const sent = levels.map(level => E.S.wins[level]),
          answer = await handIn(levels, sent);
        if (answer === 'fewer') {
          atOnce = Math.ceil(levels.length / 2); // long games
          continue;
        }
        const later = new Set(answer?.later);
        levels.forEach((level, k) => {
          if (E.S.wins[level] === sent[k] && !later.has(+level)) delete E.S.wins[level];
        });
        if (answer) Object.assign(E.S.acct, { points: answer.points, levels: answer.levels });
        E.saveNow();
        if (later.size) break; // the server takes the rest another day
      }
    },
    { quiet: true, afterwards: () => ownAccount.tellScreens() },
  );

  return {
    /** A level was opened. */
    open(level) {
      if (
        session.isThere &&
        !session.isYoung() &&
        !sendOpened.running &&
        navigator.onLine &&
        !opened.has(level) &&
        Date.now() > pauseUntil
      )
        sendOpened(level);
    },
    counts,
    /** A level was solved. Answers the points it will bring, or null when it brings none. how: { misses, hints, finds } */
    solved(level, size, ms, log, how) {
      if (!session.isThere || !log) return null;
      const { first, wins } = E.S;
      if (session.isYoung()) {
        first[level] ??= how;
        return 0;
      }
      if (!counts(level)) {
        first[level] ??= how;
        return null;
      }
      if (wins[level]) return pointsOf(level, wins[level]); // the first solve is the one that counts
      wins[level] = { n: size, ms, log, miss: how.misses, ...(first[level] && { prior: first[level] }) };
      const win = wins[level],
        all = Object.keys(wins);
      if (all.length > WAITING_MOST) delete wins[all[0]];
      return pointsOf(level, win);
    },
    count,
    /** Levels the server hasn't counted yet, and the points they will bring. */
    waiting() {
      const wins = Object.entries(E.S.wins);
      return { levels: wins.length, points: wins.reduce((sum, [level, win]) => sum + pointsOf(level, win), 0) };
    },
    forgetOpened: () => opened.clear(),
  };
}
