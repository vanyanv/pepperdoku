// The time of a daily. From one day on (serverDeals in calendar.js) the server deals the daily and hears every guess as it is made. The board never waits for an answer.
// Under 13, nothing goes out that only the leaderboard needs: the daily's puzzle and the seeds come from the server; guesses, times and opened levels stay here.
import { E } from '../game.js';
import { META } from '../../config.js';
import { MOVES_AT_ONCE } from '../../rules/limits.js';
import { daySlips, dayTime } from '../../rules/points.js';
import { oneAtATime } from './one-at-a-time.js';
import { metaContent } from './session.js';

const NEVER = '9999'; // later than any day

export function createDailyOnServer(account) {
  const { session, calls } = account;
  const since = metaContent(META.serverDeals) || NEVER,
    isDealt = day => session.isThere && day >= since;

  /* the guesses, while it is played */
  let heard = { day: '', count: 0 }, // so many of its moves the server has
    latest = null,
    begun = Promise.resolve();
  const sendMoves = oneAtATime(
    async () => {
      while (heard.count < latest.log.length) {
        const { day, log } = latest,
          mine = heard,
          moves = log.slice(mine.count, mine.count + MOVES_AT_ONCE),
          { have } = await calls.board({ do: 'move', day, from: mine.count, moves });
        if (have === mine.count) break;
        mine.count = have;
      }
    },
    { quiet: true }, // a lost one goes along with the next, or with the finished run
  );

  /** The server's time of a daily is the one that counts, because it knows how long the board was left alone. It is kept with the day, so every screen says the same. */
  function takeTime(day, total) {
    const played = E.S.daily[day];
    if (!played || played.off || !Number.isInteger(total) || total === dayTime(day, played)) return;
    played.misses = daySlips(day, played);
    played.ms = Math.min(played.ms, total);
    played.added = total - played.ms;
    E.save();
    account.saveSync.progressChanged();
    E.emit('timed', day);
  }

  /** Hands in the finished daily. It is kept until the server has answered. */
  const handIn = oneAtATime(async () => {
    const { id: day, ms, log, at } = E.S.post;
    if (session.isYoung()) E.S.post = {};
    if (!session.isThere || !day || session.isYoung()) return;
    await begun;
    await sendMoves.running;
    if (session.isYoung()) return; // the age may be answered meanwhile
    try {
      const ago = at ? Math.max(0, Date.now() - at) : 0;
      takeTime(day, (await calls.board({ do: 'finish', day, ms, log, ago })).total);
    } catch (error) {
      if (!error.no) return;
      if (E.S.daily[day]) E.S.daily[day].off = true;
    }
    if (E.S.post.id === day) E.S.post = {};
    E.save();
  });

  return {
    isDealt,
    /** The puzzle of a day. */
    deal: day => calls.board({ do: 'deal', day }),
    /** log: all moves of the daily so far. */
    tellMoves(day, log) {
      if (!isDealt(day) || session.isYoung()) return;
      latest = { day, log };
      if (heard.day !== day) heard = { day, count: 0 };
      sendMoves();
    },
    begin(day) {
      if (session.isThere && !session.isYoung())
        begun = calls.board({ do: 'start', day }).then(
          () => E.save(),
          () => {},
        );
    },
    takeTime,
    handIn,
    /** Somebody else plays now, and of their moves the server knows none. */
    forgetMoves() {
      heard = { day: '', count: 0 };
    },
  };
}
