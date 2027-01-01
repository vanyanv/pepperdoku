// 1v1, both kinds: races.js when both are awake, runs.js when one is asleep. The game asks for both with the same words where it can, and the id tells which it is.
import { DAY_MS } from '../../../game/lib/dates.js';
import { awakeActions } from './awake.js';
import { isRun } from './duel-rules.js';
import { raceViews } from './race-view.js';
import { createRaces } from './races.js';
import { createRuns } from './runs.js';

/** Races and runs that somebody may ask for in a day. */
const RACES = 100;

export function duels({ sql, now, stamp, limit, salt, favourites }) {
  const base = { sql, now, stamp, limit, salt, favourites, ...raceViews({ now, salt, favourites }) },
    countRace = pid =>
      limit(null, 'race:' + pid, DAY_MS, RACES, { why: 'That’s a lot of races for one day. Pepper needs a nap.' }),
    runs = createRuns({ ...base, countRace }),
    races = createRaces({ ...base, countRace });
  return {
    ...awakeActions({ ...base, running: races.running, waiting: runs.waiting }),
    ...races.actions,
    race: async request => (isRun(request.race) ? runs : races.actions).race(request),
    raceleave: async request => (isRun(request.race) ? runs.quit(request) : races.actions.raceleave(request)),
    runleave: runs.leave,
    runtake: runs.take,
    runtold: runs.told,
  };
}
