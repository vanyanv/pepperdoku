// A saved game from a phone, made safe to keep. Other players' pages are worked out from it, so it holds only what the game itself writes there.
import { asObject } from '../../../game/lib/checked-values.js';
import { CHEST_LOG_MOST, HIDDEN_PLAYERS_MOST, SENT_NAME_MOST } from '../../../game/rules/limits.js';
import { SEED } from '../../../game/rules/dice.js';
import { LONGEST_LOG } from '../../../game/rules/packs/pack-log.js';
import { tidyJar } from '../../../game/rules/packs/treats.js';
import { JARS } from '../collection/books.js';

/** The fields this server knows. Any other passes as it is, as long as it is small. */
const KNOWN = new Set(
  'lvl stars best daily late won naps hints finds rushed rushBest fast cards jar packs picks prefs hide tag'.split(' '),
);
const DAY = /^\d{4}-\d\d-\d\d$/;
const isSmall = v => v != null && JSON.stringify(v).length < 200,
  isCount = v => Number.isFinite(v) && v >= 0,
  isName = v => typeof v === 'string' && v.length <= SENT_NAME_MOST;
/** What can be counted on in an object: at most so many entries, with such a name and such a value. */
function only(entries, most, key, good) {
  const kept = Object.entries(asObject(entries)).filter(([k, v]) => key.test(k) && good(v));
  return Object.fromEntries(kept.slice(0, most));
}
function cleanPicks(picks) {
  const p = picks || {},
    id = v => (typeof v === 'string' && /^[\w-]{1,40}( [\w-]{1,40}){0,5}$/.test(v) ? v : '');
  return {
    wear: id(p.wear),
    wearAt: isCount(p.wearAt) ? p.wearAt : 0,
    card: id(p.card),
    cardAt: isCount(p.cardAt) ? p.cardAt : 0,
  };
}
function cleanHide(hide) {
  const h = hide || {};
  return {
    at: isCount(h.at) ? h.at : 0,
    names: Array.isArray(h.names) ? h.names.filter(isName).slice(-HIDDEN_PLAYERS_MOST) : [],
    ids: only(h.ids, HIDDEN_PLAYERS_MOST, /^[0-9a-f]{12}$/, isName),
  };
}
const cleanPacks = packs =>
  typeof packs?.log === 'string' && packs.log.length <= LONGEST_LOG
    ? { log: packs.log, of: SEED.test(packs.of) ? packs.of : '' }
    : { log: '' };
const isGoodPrefs = prefs =>
  prefs && typeof prefs === 'object' && !Array.isArray(prefs) && JSON.stringify(prefs).length < 1000;

/** to: the last day that the jar may hold. Fields that are not there stay away. */
export function cleanSave(save, to = '9999') {
  const s = { ...save };
  for (const f of Object.keys(s)) if (!KNOWN.has(f) && JSON.stringify(s[f] ?? null).length > 1000) delete s[f];
  if ('stars' in s) s.stars = only(s.stars, 40000, /^\d{1,6}$/, isCount);
  for (const f of ['daily', 'late']) if (f in s) s[f] = only(s[f], 4000, DAY, isSmall);
  for (const f of ['won', 'rushed']) if (f in s && !isCount(s[f])) s[f] = 0;
  if ('jar' in s) s.jar = tidyJar(s.jar, { from: JARS, to });
  if ('packs' in s) s.packs = cleanPacks(s.packs);
  if ('picks' in s) s.picks = cleanPicks(s.picks);
  if ('prefs' in s && !isGoodPrefs(s.prefs)) delete s.prefs;
  if ('hide' in s) s.hide = cleanHide(s.hide);
  if ('cards' in s && JSON.stringify(s.cards ?? null).length > CHEST_LOG_MOST + 1000) s.cards = {};
  return s;
}
