// A race and a run as one of the two may see them: how many the other has found, never where. For the page both look the same.
import { stuckAfter } from '../../../game/rules/modes.js';
import { pairId } from '../lib/hash.js';
import { RACE, otherSide, sideOf, trailForPage } from './duel-rules.js';

export function raceViews({ now, salt, favourites }) {
  /** The other one: what this player knows them by, their name, card and outfit. */
  async function opponent(r, me) {
    const pid = r[otherSide(me)],
      name = r.their_name || 'Somebody',
      look =
        r.their_name && (await favourites([{ pid, name, levels: r.their_levels, shown: r.their_shown }])).get(name);
    return { id: pairId(salt, r[me], pid), name, ...look };
  }
  /** Is the other one waiting after a wrong guess? at: when that was made, by the clock of the round. */
  const isStuck = (trail, at, time, tier) =>
    time - at <
    stuckAfter(
      trail.map(m => m[2]),
      tier,
    );
  const countFound = trail => trail.filter(m => m[2]).length;

  /** A race as one of the two may see it: how many the other has found, never where. The board comes with the countdown. */
  async function viewRace(r, me) {
    const you = otherSide(me),
      t = now(),
      them = await opponent(r, me),
      mine = r['trail_' + me],
      theirs = r['trail_' + you],
      slip = theirs.at(-1),
      won = w => (w == null ? null : w === me ? 'me' : 'them');
    return {
      ok: true,
      race: r.id,
      state: r.state,
      why: r.why || '',
      mine: me === 'a',
      them,
      n: r.n,
      tier: r.tier,
      round: r.round,
      wins: [r['wins_' + me], r['wins_' + you]],
      won: won(r.won),
      log: r.log.map(l => ({ me: l[me], them: l[you], won: won(l.won) })),
      ...(r.state === 'asked' && { left: Math.max(0, r.at + RACE.ask - t) }),
      ...(r.state === 'on' && {
        left: r.start - t,
        ...(r.start - t <= RACE.count + RACE.load && { r: r.boards[r.round - 1].r }),
        have: mine.length,
        trail: trailForPage(mine),
        found: Math.min(countFound(theirs), r.n - 1), // the last one shows when the round is decided
        stuck: !!slip && isStuck(theirs, slip[0], t - r.start, r.tier),
        away: Math.max(0, t - r['seen_' + you]),
        says: r['say_' + you],
      }),
    };
  }
  /** A run that one of them races alone. The friend, who comes later, sees it come back guess by guess. */
  async function viewRun(r, pid) {
    const me = sideOf(r, pid),
      them = await opponent(r, me),
      t = now(),
      on = me === 'a' ? r.state === 'run' : r.state === 'turn',
      won = r.won && (r.won === me ? 'me' : 'them');
    const mine = r['trail_' + me],
      theirs = me === 'b' && on ? r.trail_a.filter(m => m[3] <= t - r.start) : [],
      slip = theirs.at(-1),
      ends = me === 'a' ? !on : r.state === 'done';
    return {
      ok: true,
      race: r.id,
      solo: me === 'a' ? 'run' : 'turn',
      state: on ? 'on' : ends ? 'done' : 'no',
      why: r.why || '',
      mine: me === 'a',
      them,
      n: r.n,
      tier: r.tier,
      round: 1,
      wins: [+(won === 'me'), +(won === 'them')],
      won: won || null,
      log: ends
        ? [
            {
              me: r['done_' + me],
              them: r.state === 'done' ? r['done_' + otherSide(me)] : null,
              won: won || null,
            },
          ]
        : [],
      ...(on && {
        left: r.start - t,
        r: r.board.r,
        have: mine.length,
        trail: trailForPage(mine),
        found: Math.min(countFound(theirs), r.n - 1),
        stuck: !!slip && isStuck(theirs, slip[3], t - r.start, r.tier),
        away: 0,
        says: null,
      }),
    };
  }
  return { viewRace, viewRun };
}
