// What the screens show about the player's own account, and telling them when something of it is new.
import { E } from '../game.js';

export function createOwnAccount({ session }) {
  let isModerator = false, // may this account look after the leaderboard? Asked anew on every visit
    shown = '';

  /** Nothing but the nickname for a guest. */
  function facts() {
    const saved = E.S.acct,
      on = session.isOn(),
      mine = value => (on ? value : 0);
    return {
      on,
      name: E.S.me.name,
      email: on ? saved.email : '',
      points: mine(saved.points),
      perfect: mine(saved.perfect),
      levels: mine(saved.levels),
      rank: mine(saved.rank),
      days: mine(saved.days),
      best: mine(saved.best),
      how: { ...saved.how },
      asks: mine(saved.asks),
      pals: on ? Math.max(0, saved.pals) : 0,
      boss: on && isModerator,
      suits: on && saved.suits,
      lent: on && saved.suits && !saved.plain,
    };
  }
  const all = () => JSON.stringify([facts(), session.isYoung(), E.S.age.ok, E.S.blocked]);

  /** Tells the screens, but only when there is something new, so a screen may ask again on every 'people'. */
  function tellScreens() {
    const now = all();
    if (now === shown) return;
    shown = now;
    E.emit('people');
  }

  return {
    facts,
    tellScreens,
    setModerator(yes) {
      isModerator = yes;
    },
    /** What is known now is on the screens already. */
    remember() {
      shown = all();
    },
    /** For an account that may try every outfit: all of them, or only the ones that were found. */
    lendOutfits(yes) {
      E.S.acct.plain = !yes;
      E.saveNow();
      tellScreens();
      E.emit('cards');
    },
  };
}
