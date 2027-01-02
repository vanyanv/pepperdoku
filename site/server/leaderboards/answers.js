// The leaderboards as the game gets them. lists.js works them out, with everybody's real id. Here those ids go out again, and cards and outfits come in.
import { DAY_MS } from '../../../game/lib/dates.js';
import { HINT, dayPoints } from '../../../game/rules/points.js';
import { dayOfNumber, numberOfDay } from '../lib/iso-time.js';
import { Refuse, badRequest } from '../lib/errors.js';
import { pairId } from '../lib/hash.js';
import { oldAnswers } from './old-answers.js';
import { EVER } from './points-lists.js';

/** tops: lists(). favourites: see players/player-page.js. */
export function leaderboardAnswers({ sql, salt, now, tops, favourites }) {
  const thisWeek = d => {
    const today = Math.floor(now() / DAY_MS);
    return tops.monday(Math.abs(d - today) <= 1 ? today : d);
  }; // weeks start on Monday at midnight UTC. Whoever asks for today means the week that is on now, also where it is still Sunday or already Monday
  /** The lists as the game shows them now: most points first. 'last' is how last week ended among friends: the first three and the player who looks. */
  async function boards(day, span, pid, ring = null) {
    const d = numberOfDay(day);
    if (span !== 'all' && !(Math.abs(d - now() / DAY_MS) <= 4000)) throw new Refuse('bad day');
    const tell = async ({ rows, near = [], of }, more) => {
      const me = rows.find(r => r.me),
        fav = await favourites([...rows, ...near].filter(r => r.name)),
        row = ({ rank, pid, name, me, held, at, gone, slips, misses, hints, finds, ...r }) => ({
          rank,
          pid,
          name,
          me,
          ...r,
          ...fav.get(name),
        }),
        own = me && row(me);
      if (own) {
        delete own.pid;
        delete own.name;
        delete own.me;
        delete own.fav;
        delete own.wear;
      }
      return {
        rows: rows.filter(r => r.name).map(row),
        near: near.map(row),
        me: me ? { ...own, named: !!me.name, ...(me.held && { held: true }) } : null,
        of,
        ...more,
      };
    };
    if (span === 'day') {
      const l = await (ring ? tops.friends({ pid, day, ring }) : tops.day({ pid, day }));
      return tell({
        of: l.of,
        rows: l.rows.map(r => ({
          ...r,
          ...(r.total != null && {
            extra: r.slips,
            perfect: !r.slips,
            points: dayPoints({ misses: Math.ceil(r.slips / HINT), hints: 0, finds: 0 }),
          }),
        })),
      });
    }
    if (span === 'all') return tell(await tops.points({ pid, monday: EVER, ring }));
    const monday = thisWeek(d),
      ends = (numberOfDay(monday) + 7) * DAY_MS;
    if (span === 'best') return tell(await tops.points({ pid, monday, ring }), { ends });
    if (span === 'hard') return tell(await tops.hard({ pid, monday, ring }), { ends });
    if (!ring) throw badRequest();
    const back = n => dayOfNumber(numberOfDay(monday) - n * 7),
      [l, was] = await Promise.all([1, 2].map(n => tops.points({ pid, monday: back(n), ring }))),
      j = await tell(
        { of: l.of, rows: l.rows.filter((r, i) => (i < 3 && r.points > 0) || r.me) },
        { ends: ends - 7 * DAY_MS },
      );
    return { ...j, me: { ...j.me, before: was.rows.find(r => r.me)?.points || 0 } };
  }
  const ranking = oldAnswers({ sql, now, tops, favourites, thisWeek });
  /** A list as one player gets it: without anybody's real id, but with the one this player knows them by. */
  const known = (rows, pid) =>
      rows.map(({ pid: them, ...r }) => ({ ...r, ...(pid && them !== pid && { id: pairId(salt, pid, them) }) })),
    seenBy = (j, pid) => ({ ...j, rows: known(j.rows, pid), ...(j.near && { near: known(j.near, pid) }) });
  return {
    seenBy,
    /** day: 2026-12-24. span: day, week, best (this week by points), hard (Hardcore), last (last week among friends) or all. ring: only these friends, as JSON. isNew: the lists of today, asked for with v=2. */
    answer: (day, span, pid, ring, isNew) => (isNew ? boards : ranking)(day, span, pid, ring),
  };
}
