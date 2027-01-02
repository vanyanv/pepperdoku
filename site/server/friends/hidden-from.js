// Hiding works for both. Who somebody has hidden is in their own saved game, and a short list of it is kept beside what others see of them (showcase.js).
// The hidden player gets the answers they would get if the other one wasn't there, so nothing tells them about it.
import { asObject } from '../../../game/lib/checked-values.js';
import { pairId } from '../lib/hash.js';

/** In the short list: a nickname that was hidden before the phone had the server's word for it. The sign can't be in such a word. */
const BY_NAME = '=';

/** The short list, from the saved game's field `hide`. */
export function hiddenPlayersIn(hide) {
  const { names, ids } = asObject(hide),
    words = Object.keys(asObject(ids)),
    known = new Set(Object.values(asObject(ids)));
  return [
    ...words,
    ...(Array.isArray(names) ? names : []).filter(name => !known.has(name)).map(name => BY_NAME + name),
  ];
}

export const hiddenFrom = ({ sql, salt }) => {
  /** Which of these players have hidden this one? */
  async function hidersOf(pid, others) {
    const pairs = [...new Set(others)].filter(other => other && other !== pid);
    if (!pid || !pairs.length) return new Set();
    const rows =
      await sql`select a.pid from jsonb_to_recordset(${JSON.stringify(pairs.map(other => ({ pid: other, id: pairId(salt, other, pid) })))}::jsonb) as x(pid text, id text) join accounts a on a.pid = x.pid where a.shown->'hides' ?| array[x.id, ${BY_NAME}::text || (select name from players where pid = ${pid})]`;
    return new Set(rows.map(row => row.pid));
  }
  return {
    hidersOf,
    isHiddenFrom: async (pid, other) => (await hidersOf(pid, [other])).size > 0,
    /** A leaderboard as this player gets it: nobody who has hidden them, and no gap in the places where somebody was. */
    async withoutHiders(list, pid) {
      const all = [...list.rows, ...(list.near || [])],
        hiders = await hidersOf(
          pid,
          all.map(row => row.pid),
        );
      if (!hiders.size) return list;
      const gone = new Map(all.filter(row => hiders.has(row.pid)).map(row => [row.pid, row.rank])),
        before = rank => [...gone.values()].filter(other => other && other < rank).length,
        closeUp = row => (row?.rank ? { ...row, rank: row.rank - before(row.rank) } : row),
        others = rows => rows.filter(row => !gone.has(row.pid)).map(closeUp);
      return {
        ...list,
        rows: others(list.rows),
        ...(list.near && { near: others(list.near) }),
        ...(list.me && { me: closeUp(list.me) }),
        ...(Number.isInteger(list.of) && { of: Math.max(0, list.of - gone.size) }),
      };
    },
  };
};
