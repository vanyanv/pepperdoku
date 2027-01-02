// Players this one doesn't want to see. They are hidden by nickname, and by the server's word for them, which stays the same when they take another nickname.
// In the saved game: blocked are the nicknames, shut is { the server's word: nickname }.
import { E } from '../game.js';
import { HIDDEN_PLAYERS_MOST } from '../../rules/limits.js';

export function createHiddenPlayers(account) {
  /** The server's word for everybody in the lists so far. It is another one for every account. */
  const ids = new Map();

  /**
   * list: [name, id] of everybody in a list that just came.
   * Whoever is hidden stays hidden, also with a new nickname, and also when two of them have swapped theirs.
   */
  function learn(list) {
    const saved = E.S,
      shut = (saved.shut ??= {}),
      left = new Set(), // nicknames they no longer have
      renamed = [];
    const players = list.filter(([name, id]) => typeof id === 'string' && id && typeof name === 'string');
    for (const [name, id] of players) {
      ids.set(name, id);
      if (shut[id] && shut[id] !== name) {
        left.add(shut[id]);
        shut[id] = name;
        renamed.push(name);
      }
    }
    if (renamed.length) {
      const now = new Set(Object.values(shut));
      saved.blocked = [...new Set([...saved.blocked.filter(name => !left.has(name) || now.has(name)), ...renamed])];
    }
    // hidden before the server had a word for them
    const known = new Set(Object.values(shut));
    let isNew = false;
    for (const [name, id] of players)
      if (saved.blocked.includes(name) && !known.has(name)) {
        shut[id] = name;
        isNew = true;
      }
    if (renamed.length || isNew) E.save();
    for (const name of renamed) account.friends.turnAway(name);
  }

  return {
    learn,
    idOf: name => ids.get(name),
    forgetIds: () => ids.clear(),
    isHidden: name => E.S.blocked.includes(name),
    names: () => [...E.S.blocked],
    /** Works offline, and the account hears of it. */
    hide(name) {
      const saved = E.S;
      if (!name || name === saved.me.name) return;
      if (!saved.blocked.includes(name)) saved.blocked = [...saved.blocked, name].slice(-HIDDEN_PLAYERS_MOST);
      if (ids.has(name)) {
        saved.shut ??= {};
        saved.shut[ids.get(name)] = name;
        const all = Object.keys(saved.shut);
        if (all.length > HIDDEN_PLAYERS_MOST) delete saved.shut[all[0]];
      }
      E.saveNow();
      account.ownAccount.tellScreens();
      account.friends.turnAway(name);
    },
    show(name) {
      const saved = E.S;
      saved.blocked = saved.blocked.filter(other => other !== name);
      for (const id in saved.shut) if (saved.shut[id] === name) delete saved.shut[id];
      account.friends.spare(name);
      E.saveNow();
      account.ownAccount.tellScreens();
    },
  };
}
