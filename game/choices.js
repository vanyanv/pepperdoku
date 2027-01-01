// What a player picked, beside the game itself: how the board looks and helps, and who is hidden. It goes along with the account, so
// another phone does what its player is used to. The newest pick counts. Sound, music and vibration belong to the device and stay on it.
// No page in here.
const SET = ['fill', 'near', 'picked', 'look', 'own', 'large', 'clock', 'only'],
  obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const prefs = s => ({
    ...Object.fromEntries(SET.map(k => [k, s.set[k]])),
    plain: s.plain === true,
    ...(s.set.calm ? { calm: true } : {}),
    /* only while it is on: a new entry for everybody would make every old pick look like a new one */ n: s.endless.n,
    tier: s.endless.tier,
    dn: s.duel.n,
    dt: s.duel.tier,
  }),
  hide = s => ({ names: s.blocked, ids: { ...s.shut } });
/** Notes when something was picked, and tells whether the account has to hear of it. What was picked before this was kept has no time, so anything the account knows comes first. */
export function noted(s, now = Date.now()) {
  const M = s.acct.mine;
  let news = false;
  for (const [k, v] of [
    ['prefs', prefs(s)],
    ['hide', hide(s)],
  ]) {
    const t = JSON.stringify(v);
    if (M[k] === t) continue;
    M[k + 'At'] = M[k] ? now : 1;
    M[k] = t;
    news = true;
  }
  return news;
}
/** The part that goes to the account. */
export const chosen = s => {
  noted(s);
  const M = s.acct.mine;
  return { prefs: { ...prefs(s), at: M.prefsAt }, hide: { ...hide(s), at: M.hideAt } };
};
/** Brings in what the account has, when it is newer. Answers true when the screens have to look again. */
export function choose(s, k, now = Date.now()) {
  const M = s.acct.mine,
    was = { p: M.prefs ? M.prefsAt : 0, h: M.hide ? M.hideAt : 0 };
  noted(s, now);
  const p = obj(k.prefs),
    h = obj(k.hide);
  let news = false;
  if (p.at > was.p) {
    for (const f of SET) if (typeof p[f] === typeof s.set[f]) s.set[f] = p[f];
    s.plain = p.plain === true;
    s.set.calm = p.calm === true; // the look is checked where it is read
    for (const [o, f, v, all] of [
      [s.endless, 'n', p.n, [6, 7, 8, 9, 10, 11, 12]],
      [s.endless, 'tier', p.tier, [2, 3, 4]],
      [s.duel, 'n', p.dn, [6, 7, 8, 9, 10]],
      [s.duel, 'tier', p.dt, [2, 3, 4]],
    ])
      if (all.includes(v)) o[f] = v;
    M.prefs = JSON.stringify(prefs(s));
    M.prefsAt = p.at;
    news = true;
  }
  if (h.at > was.h && Array.isArray(h.names)) {
    const first = M.hideAt < 2 && s.blocked.length > 0,
      names = h.names.filter(n => typeof n === 'string'),
      ids = Object.fromEntries(Object.entries(obj(h.ids)).filter(([, n]) => typeof n === 'string')); // hidden here before the account knew of any: both lists count
    s.blocked = first ? [...new Set([...names, ...s.blocked])].slice(-500) : names;
    s.shut = first ? { ...ids, ...s.shut } : ids;
    M.hide = JSON.stringify(hide(s));
    M.hideAt = first ? now : h.at;
    news = true;
  }
  return news;
}
