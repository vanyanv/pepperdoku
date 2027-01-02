// The player's own link for friends, and the question when somebody opens a friend's link.
// The page s/friend has a preview, and hands the code on to the game. The game itself opens with #friend=, and so do the links from before that page.
// A link stays in the address until it is answered, because phones may reload the page while the player looks for the sign-in code.
import { E } from '../game.js';
import { native } from '../../platform/iphone.js';
import { shareSameCall } from './one-at-a-time.js';
import { refusal } from './server-errors.js';

/** FRIEND_CODE_LENGTH characters, as in limits.js. Some apps and people write it in capitals. */
const LINK = /^#friend=([a-z0-9]{10})$/i;

const address = code => {
  const home = native.app
    ? native.home.replace(/\/*$/, '/')
    : document.querySelector('link[rel="canonical"]')?.href || location.href.split(/[?#]/)[0];
  return new URL('s/friend#' + code, home).href;
};
/** The code in the page's address, if there is one. */
const openedCode = () => LINK.exec(location.hash)?.[1].toLowerCase();

export function createFriendLink(account) {
  const { session, calls } = account;

  /* ---------- the player's own ---------- */
  let link = '',
    fetching = null;
  /** player: the email of whoever it is for. */
  async function fetchLink(player, isNew = false) {
    if (isNew) link = ''; // an answer that got lost may have changed it, so the old one is forgotten first
    const answer = await calls.board({ do: 'invite', fresh: isNew });
    account.friends.needSame(player);
    link = address(answer.code);
    return link;
  }
  function get() {
    if (link) return Promise.resolve(link);
    fetching ??= fetchLink(E.S.acct.email).finally(() => {
      fetching = null;
    });
    return fetching;
  }
  /** The old one stops working. */
  const renew = shareSameCall(async () => {
    account.friends.needAccount();
    const player = E.S.acct.email;
    await fetching?.catch(() => {});
    return fetchLink(player, true);
  });

  /* ---------- a friend's ---------- */
  let asked = ''; // the code that is being answered
  function forgetOpened() {
    asked = '';
    try {
      history.replaceState(history.state, '', location.pathname + location.search);
    } catch {}
  }
  /**
   * Whose link was opened? Null when there is none, or { name, fav, wear, me, friends }. me: it is the player's own; friends: they are friends already.
   * Both need no answer. Otherwise accept() or decline().
   */
  async function whoInvites() {
    const code = openedCode();
    if (!code) return null;
    if (session.isYoung()) {
      forgetOpened();
      return null;
    }
    asked = code;
    let answer;
    try {
      answer = await calls.board({ do: 'inviter', code });
    } catch (error) {
      if (openedCode() === code) {
        if (error.no) forgetOpened();
        else asked = '';
      }
      throw error;
    }
    if (openedCode() !== code) return null;
    if (answer.me || answer.friends) forgetOpened();
    return {
      name: answer.name,
      fav: answer.fav || '',
      wear: answer.wear || '',
      me: !!answer.me,
      friends: !!answer.friends,
    };
  }
  /** Asks the link's owner. Needs an account with a nickname: without one the link waits, also through a reload. */
  const accept = shareSameCall(async () => {
    const code = openedCode();
    if (!code) throw refusal('This link doesn’t work any more. Ask your friend for a new one.');
    try {
      const answer = await account.friends.change({ do: 'befriend', code });
      if (openedCode() === code) forgetOpened();
      return answer;
    } catch (error) {
      if (error.status === 404 && openedCode() === code) forgetOpened();
      throw error;
    }
  });

  return {
    /** The link, or '' when it isn't here yet. */
    known: () => link,
    get,
    renew,
    /** Another account has another link. */
    forget() {
      link = '';
      fetching = null;
    },
    /** Does a friend's link wait for an answer? */
    isOpened: () => !!openedCode() && openedCode() !== asked,
    whoInvites,
    accept,
    decline: forgetOpened,
    /** Says 'invite' when a link is opened while the game is running. */
    listen() {
      addEventListener('hashchange', () => {
        asked = '';
        if (openedCode()) E.emit('invite');
      });
    },
  };
}
