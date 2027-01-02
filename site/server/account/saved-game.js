// The saved game of an account: it goes back and forth between the phones and the server here.
import { DAY_MS, HOUR_MS, utcDay } from '../../../game/lib/dates.js';
import { mergeSaves } from '../collection/merge-saves.js';
import { packSeed } from '../collection/seeds.js';
import { Refuse } from '../lib/errors.js';
import { cleanSave } from './clean-save.js';

/** In characters. A bigger saved game than this counts for the limits of big ones. */
const SMALL = 16_000;

/** box: chests(). own: books(). sessions: see sessions.js. Returns whole, for the profile, and the actions. */
export function savedGames({ sql, now, limit, box, own, sessions }) {
  /** The saved game, or null when it was sent too often lately. The database gives away only so much a month, and two phones taking turns need far less than this. */
  async function whole(a) {
    const [{ n }] = await sql`select coalesce(length(save::text), 0)::int as n from accounts where uid = ${a.uid}`;
    try {
      await limit(null, 'full:' + a.uid, HOUR_MS, 40);
      await limit(null, 'full:day:' + a.uid, DAY_MS, 150);
      if (n > SMALL && (await limit(null, 'full:big:' + a.uid, DAY_MS, 30)) > 3)
        await limit(null, 'full:kb', DAY_MS, 60_000, {
          by: Math.ceil(n / 1000),
        }); /* the first few a day are everybody's own */
    } catch (e) {
      if (e instanceof Refuse) return null;
      throw e;
    }
    return (await sql`select save, rev from accounts where uid = ${a.uid}`)[0];
  }
  /** Started at once, so it can share a trip to the database. It is waited for later, before anything is written: until then a refusal must not count as one that nobody looks at, which would end the whole server. */
  function soon(counting) {
    counting.catch(() => {});
    return counting;
  }
  const isSave = ({ save, rev }) =>
    save && typeof save === 'object' && !Array.isArray(save) && Number.isInteger(rev) && Math.abs(rev) <= 2e9;
  /** Keeps what came in, on top of what is here. Returns the answer, or null when another device was quicker. may: a promise that has to come true before. */
  async function keep(a, body, may) {
    let save = cleanSave(body.save, utcDay(now() + 2 * DAY_MS));
    const [p] = await Promise.all([own.read(a.pid, JSON.stringify(save)), may]);
    // A damaged phone, or a copy of the game that doesn't know everything yet, never takes away what was reached: the best of both stays, and the phone gets it back
    if (p.less) {
      const k = await whole(a);
      if (!k) throw new Refuse('Later, please.', 429);
      save = mergeSaves(k.save, save);
    }
    const said = body.save.packs?.log,
      s = own.settle({ ...p, save: { ...p.save, cards: save.cards } }, save.packs);
    if (s.log != null) save.packs = { ...save.packs, log: s.log, of: packSeed(p, 0) };
    else if (save.packs) save.packs.log = save.packs.log.split('=')[0];
    let shown = null;
    try {
      shown = box.showcase({ ...p, save });
    } catch (e) {
      console.error('showcase', e.message);
    } // a damaged save is kept all the same
    const [rev] = await Promise.all([
      p.rev === body.rev
        ? own.write(p, {
            save,
            shown,
            log: s.log,
            own: s.changed ? own.things(s.f) : [],
            gifts: s.gifts,
            snow: s.log ? own.snowIn(s.log) : 0,
          })
        : null,
      save.cards?.log && box.seen(a.pid, save.cards.log, ''),
    ]);
    if (rev === null) return null;
    return { ok: true, rev, ...(s.log != null && s.log !== said && { log: s.log }), ...(p.less && { save }) };
  }
  return {
    whole,
    actions: {
      /** Saves only on top of the version this device last saw, so two phones never overwrite each other. */
      async sync(req, body) {
        const a = await sessions.need(req);
        if (!isSave(body)) throw new Refuse('bad save');
        const may = soon(limit(null, 'sync:' + a.uid, HOUR_MS, 400));
        if (body.rev !== a.rev) await may;
        else {
          const kept = await keep(a, body, may);
          if (kept) return kept;
        }
        const k = await whole(a);
        if (!k)
          throw new Refuse(
            'Your game was sent back and forth a lot just now. It stays safe on this phone and is saved again later.',
            429,
          );
        return { ok: false, rev: k.rev, save: k.save };
      },
      /** A pack, a card or a wish. The server opens it and writes it down before anybody sees it. */
      async open(req, body) {
        const { pid } = await sessions.need(req);
        return own.act(pid, body, soon(limit(null, 'open:' + pid, HOUR_MS, 400)));
      },
    },
  };
}
