// What players tell whoever looks after the game: about another player, or that something is wrong.
import { E } from '../game.js';
import { shareSameCall } from './one-at-a-time.js';

/** The first one that fits. Most browsers also name others, so the order matters. */
const BROWSERS = [
  ['Firefox', /Firefox|FxiOS/],
  ['Edge', /EdgA?\/|EdgiOS/],
  ['Samsung', /SamsungBrowser/],
  ['Chrome', /Chrome|CriOS/],
  ['Safari', /Safari/],
];
const SYSTEMS = [
  ['iOS', /iPhone|iPad/],
  ['Android', /Android/],
  ['Mac', /Mac/],
  ['Windows', /Windows/],
];
const nameIn = (list, text) => list.find(([, pattern]) => pattern.test(text))?.[0] || 'Other';
const aboutThisDevice = () =>
  `${E.VERSION} ${innerWidth}x${innerHeight} ${nameIn(BROWSERS, navigator.userAgent)} ${nameIn(SYSTEMS, navigator.userAgent)}`;

export function createSendReports({ session, calls }) {
  return {
    /** A player who shouldn't be up there. what: 'name' for the nickname, or anything else. */
    reportPlayer: shareSameCall(async (name, what) => {
      await calls.board({ do: 'report', who: name, what: what === 'name' ? 'name' : 'other' });
    }),
    /** Something is wrong with the game. what: one of TROUBLE_KINDS in limits.js. text: only from somebody with an account. */
    reportTrouble: shareSameCall(async (what, text = '') => {
      if (session.isYoung()) return;
      const words = text.trim();
      await calls.board({
        do: 'trouble',
        what,
        about: aboutThisDevice(),
        ...(session.isOn() && words && { text: words }),
      });
    }),
  };
}
