// What a player picked, beside the game itself: how the board looks and helps, and who is hidden. It goes along with the account, so
// another phone does what its player is used to. The newest pick counts. Sound, music and vibration belong to the device and stay on it.
// No page in here.
import { asObject } from '../../lib/checked-values.js';
import { DUEL_SIZES, DUEL_TIERS } from '../../rules/duel-timing.js';
import { HIDDEN_PLAYERS_MOST } from '../../rules/limits.js';
import { ENDLESS_SIZES } from '../save-format.js';

const SWITCHES = ['fill', 'near', 'picked', 'look', 'own', 'large', 'clock', 'only'];
const ENDLESS_TIERS = [2, 3, 4];

const NIGHTS = ['on', 'off', 'phone'];
const knowsNight = save => save.acct.mine.prefs.includes('"night"');

/** The picks as the account keeps them. Compared as text, so the order of the fields has to stay: another order looks like a new pick. */
const picksOf = save => ({
  ...Object.fromEntries(SWITCHES.map(name => [name, save.set[name]])),
  plain: save.plain === true,
  // only while it is on: a new entry for everybody would make every old pick look like a new one
  ...(save.set.calm && { calm: true }),
  n: save.endless.n,
  tier: save.endless.tier,
  dn: save.duel.n,
  dt: save.duel.tier,
  // from the first pick on, for the same reason. Without one a phone goes by its own setting
  ...((save.set.night !== 'phone' || knowsNight(save)) && { night: save.set.night }),
});
const hiddenOf = save => ({ names: save.blocked, ids: { ...save.shut } });

/** Night mode came along later than the rest: the first time it is noted, the pick itself may be old, so it may not win from a newer one of another phone. */
const isOnlyNight = (was, { night, ...others }) =>
  night !== undefined && !was.includes('"night"') && was === JSON.stringify(others);

/** Notes when something was picked, and tells whether the account has to hear of it. What was picked before this was kept has no time, so anything the account knows comes first. */
export function noted(save, now = Date.now()) {
  const { mine } = save.acct;
  let news = false;
  for (const [name, value] of [
    ['prefs', picksOf(save)],
    ['hide', hiddenOf(save)],
  ]) {
    const text = JSON.stringify(value);
    if (mine[name] === text) continue;
    mine[name + 'At'] = !mine[name] ? 1 : isOnlyNight(mine[name], value) ? mine[name + 'At'] + 1 : now;
    mine[name] = text;
    news = true;
  }
  return news;
}

/** The part that goes to the account. */
export function chosen(save) {
  noted(save);
  const { mine } = save.acct;
  return {
    prefs: { ...picksOf(save), at: mine.prefsAt },
    hide: { ...hiddenOf(save), at: mine.hideAt },
  };
}

function takePicks(save, picks) {
  for (const name of SWITCHES) if (typeof picks[name] === typeof save.set[name]) save.set[name] = picks[name];
  save.plain = picks.plain === true;
  save.set.calm = picks.calm === true; // the look is checked where it is read
  if (ENDLESS_SIZES.includes(picks.n)) save.endless.n = picks.n;
  if (ENDLESS_TIERS.includes(picks.tier)) save.endless.tier = picks.tier;
  if (DUEL_SIZES.includes(picks.dn)) save.duel.n = picks.dn;
  if (DUEL_TIERS.includes(picks.dt)) save.duel.tier = picks.dt;
  if (NIGHTS.includes(picks.night)) save.set.night = picks.night;
}

/** both: some were hidden here before the account knew of any, so both lists count. */
function takeHidden(save, hidden, both) {
  const names = hidden.names.filter(name => typeof name === 'string');
  const ids = Object.fromEntries(Object.entries(asObject(hidden.ids)).filter(([, name]) => typeof name === 'string'));
  save.blocked = both ? [...new Set([...names, ...save.blocked])].slice(-HIDDEN_PLAYERS_MOST) : names;
  save.shut = both ? { ...ids, ...save.shut } : ids;
}

/** Brings in what the account has, when it is newer. Answers true when the screens have to look again. */
export function choose(save, fromAccount, now = Date.now()) {
  const { mine } = save.acct;
  const picksWere = mine.prefs ? mine.prefsAt : 0;
  const hiddenWere = mine.hide ? mine.hideAt : 0;
  noted(save, now);
  const picks = asObject(fromAccount.prefs);
  const hidden = asObject(fromAccount.hide);
  let news = false;
  if (picks.at > picksWere) {
    takePicks(save, picks);
    mine.prefs = JSON.stringify(picksOf(save));
    mine.prefsAt = picks.at;
    news = true;
  }
  if (hidden.at > hiddenWere && Array.isArray(hidden.names)) {
    const both = mine.hideAt < 2 && save.blocked.length > 0;
    takeHidden(save, hidden, both);
    mine.hide = JSON.stringify(hiddenOf(save));
    mine.hideAt = both ? now : hidden.at;
    news = true;
  }
  return news;
}
