// Friends: who they are and who asks. One asks, by nickname or by opening the other's link (friend-code.js), and the other says yes.
// Nobody gets on a list without it. The server keeps the list; nothing of it is stored here.
import { E } from '../game.js';
import { within } from '../../lib/waiting.js';
import { createLine, shareSameCall } from './one-at-a-time.js';
import { SIGNED_OUT, refusal } from './server-errors.js';

/** The player's own link is waited for so long when the list is there already. A slow one comes later, with 'people'. */
const LINK_WITHIN = 400;

export function createFriends(account) {
  const { session, calls, ownAccount, hiddenPlayers } = account;
  const ids = new Map(), // the server's word for everybody in this player's own list, as it is on the screen
    line = createLine(); // changes go out one after another
  let owner = '', // the account that the list belongs to
    list = null,
    changes = 0; // goes up with every change, so a list asked for before it is too old

  /** Another account has another list. */
  function forgetOthers() {
    if (owner === E.S.acct.email) return;
    owner = E.S.acct.email;
    list = null;
    ids.clear();
    account.friendLink.forget();
  }
  function needAccount() {
    forgetOthers();
    if (!session.isOn()) throw refusal('Sign up or log in to add friends.', { out: true });
    if (!E.S.me.name) throw refusal('Pick a nickname first, so your friends know who you are.', { name: true });
  }
  /** After an answer: is it still the same player's? */
  function needSame(player) {
    if (!session.isOn() || player !== E.S.acct.email) throw refusal(SIGNED_OUT);
  }

  /** What is known without asking: { friends: [{ name, levels, points, fav }], asks: [name], requests: the same with those who get a no once the page is left, refused: only those, wears: a map from a name that asks to the outfit, sent: [name], canTakeBack, link, shy, closed }, or null. */
  function known() {
    forgetOthers();
    if (!session.isOn() || !list) return null;
    return {
      friends: list.friends.filter(friend => !hiddenPlayers.isHidden(friend.name)),
      asks: list.asks.filter(name => !isRefused(name)),
      requests: [...list.asks],
      refused: list.asks.filter(isRefused),
      wears: new Map(list.wears),
      sent: [...list.sent],
      canTakeBack: list.canTakeBack,
      link: account.friendLink.known(),
      shy: list.shy,
      closed: list.closed,
    };
  }
  /** What somebody is to this player: 'friend', 'asks', 'sent' or ''. Null while the list isn't here yet. */
  function relationTo(name) {
    if (!session.isOn()) return '';
    const now = known();
    if (!now) return null;
    if (now.friends.some(friend => friend.name === name)) return 'friend';
    if (now.asks.includes(name)) return 'asks';
    return now.sent.includes(name) ? 'sent' : '';
  }
  /** Who is meant, for the server: also by its word for them, so an answer is never for somebody else who took the nickname meanwhile. */
  const withId = (name, id) => ({ name, ...(id && { id }) }),
    player = name => withId(name, ids.get(name) || hiddenPlayers.idOf(name));

  /* ---------- a no that can be taken back ---------- */
  // noes: who gets a no, in the saved game by the server's word for them. It goes out when the page is left, or after the next start.
  let isPageOpen = false;
  const wordFor = name => ids.get(name) || name,
    isRefused = name => E.S.acct.noes.includes(wordFor(name));
  /** How many ask and how many friends there are, for the other screens. */
  function count() {
    const { acct } = E.S,
      asks = list.asks.filter(name => !isRefused(name)).length,
      pals = list.friends.length;
    if (acct.asks === asks && acct.pals === pals) return;
    Object.assign(acct, { asks, pals });
    E.save();
  }
  function setRefused(name, yes) {
    const word = wordFor(name),
      others = E.S.acct.noes.filter(other => other !== word);
    isPageOpen = true;
    E.S.acct.noes = yes ? [...others, word] : others;
    count();
    E.saveNow();
    ownAccount.tellScreens();
  }
  async function sendNoes() {
    if (!list) await load(); // the server wants their nickname, too
    for (const word of [...E.S.acct.noes]) {
      if (!E.S.acct.noes.includes(word)) continue; // undone meanwhile
      const name = list.asks.find(name => wordFor(name) === word);
      if (name) await change({ do: 'answer', ...player(name), yes: false }).catch(ignoreRefusal);
      E.S.acct.noes = E.S.acct.noes.filter(other => other !== word);
    }
    E.save();
  }

  /* ---------- the list ---------- */
  function takeList(answer) {
    const words = Object.entries(answer.ids || {});
    ids.clear();
    for (const [name, id] of words) ids.set(name, id);
    hiddenPlayers.learn(words);
    const { blocked } = E.S;
    const next = {
      shy: !!answer.shy,
      closed: !!answer.closed,
      friends: answer.friends,
      asks: answer.asks.filter(name => !blocked.includes(name)),
      wears: Object.entries(answer.wears || {}),
      sent: answer.sent,
      canTakeBack: !!answer.takeback,
    };
    const isNew = JSON.stringify(next) !== JSON.stringify(list);
    for (const name of answer.asks)
      if (blocked.includes(name)) calls.board({ do: 'answer', ...player(name), yes: false }).catch(() => {});
    list = next;
    count();
    if (isNew) E.emit('people');
    ownAccount.tellScreens();
  }
  async function load() {
    forgetOthers();
    const mine = owner,
      before = changes,
      answer = await calls.board({ do: 'friends' });
    needSame(mine);
    if (before === changes) takeList(answer);
  }
  /** Sends one change and takes the list that comes back. Answers what is known then, and for a new friend their name and whether they are one at once (now). */
  function change(body) {
    needAccount();
    const mine = owner;
    return line.add(async () => {
      needSame(mine);
      changes++;
      try {
        const answer = await calls.board(body);
        needSame(mine);
        takeList(answer);
        return { ...(answer.name && { name: answer.name, now: !!answer.now }), ...known() };
      } finally {
        changes++;
      }
    });
  }
  /** The whole list, fresh from the server. The link is fetched ahead, because phones only share right after a tap. */
  async function fetchList() {
    needAccount();
    const { friendLink } = account,
      link = friendLink.known() ? null : friendLink.get().catch(() => {});
    if (owed().length) await settle().catch(() => {});
    await load();
    if (!list) {
      // a change overtook the first answer
      await line.done;
      await load();
    }
    if (link) {
      await within(link, LINK_WITHIN);
      if (!friendLink.known())
        link.then(() => {
          if (friendLink.known()) E.emit('people');
        });
    }
    return known();
  }

  /* ---------- hidden players are no friends ---------- */
  // owed: hidden while there was no connection, so the server still has to hear that they are no friends. In the saved game.
  const owed = () => (E.S.acct.owed ??= []);
  function setOwed(name, yes) {
    const others = owed().filter(other => other !== name);
    E.S.acct.owed = yes ? [...others, name] : others;
    E.save();
  }
  const ignoreRefusal = error => {
    if (!error.no) throw error;
  };
  async function settle() {
    for (const name of [...owed()]) {
      const them = withId(name, hiddenPlayers.idOf(name));
      await change({ do: 'unfriend', ...them }).catch(ignoreRefusal);
      await change({ do: 'answer', ...them, yes: false }).catch(ignoreRefusal);
      setOwed(name, false);
    }
  }
  /**
   * Somebody this player hides: no friend, and what they ask is turned down. The others hear nothing of it.
   * Also when this device has not heard yet that they are friends: for anybody else the server changes nothing.
   */
  async function turnAway(name) {
    forgetOthers();
    if (!E.S.acct.email || !E.S.me.name) return;
    setOwed(name, true);
    if (!session.isOn()) return;
    try {
      await settle();
    } catch {} // the next time the list is asked for
  }

  return {
    fetchList,
    load,
    known,
    relationTo,
    needAccount,
    needSame,
    change,
    /** By nickname. now, in the answer: they had asked too, so you are friends at once. */
    ask: shareSameCall(async name => {
      const wanted = String(name ?? '').trim();
      if (!wanted) throw refusal('Type a nickname first.');
      setOwed(wanted, false);
      const answer = await change({ do: 'ask', name: wanted });
      // who is asked to be friends isn't hidden any more
      if (hiddenPlayers.isHidden(answer.name)) hiddenPlayers.show(answer.name);
      return answer;
    }),
    answer: shareSameCall(async (name, yes) => change({ do: 'answer', ...player(name), yes: !!yes })),
    /** A no that only goes out when the page with the requests is left: see leavePage. */
    refuse: name => setRefused(name, true),
    takeNoBack: name => setRefused(name, false),
    leavePage() {
      isPageOpen = false;
      if (session.isOn() && E.S.acct.noes.length) sendNoes().catch(() => {}); // without a connection it is sent later, see tidy
    },
    /** As if this player had never asked. Only when the server can do that: canTakeBack. */
    takeBack: shareSameCall(async name => change({ do: 'takeback', ...player(name) })),
    drop: shareSameCall(async name => change({ do: 'unfriend', ...player(name) })),
    /** Only friends see this player's page. */
    setClosed: async yes => change({ do: 'closed', on: !!yes }),
    /** Only somebody with the link can ask. */
    setShy: async yes => change({ do: 'shy', on: !!yes }),
    turnAway,
    /** Not hidden any more: nothing of it is to be told. */
    spare: name => setOwed(name, false),
    /** Tells the server what it hasn't heard yet. */
    tidy() {
      if (!session.isOn()) return null;
      const noes = isPageOpen ? 0 : E.S.acct.noes.length,
        hasWork = (E.S.acct.asks && E.S.blocked.length) || owed().length || noes;
      if (!hasWork) return null;
      return settle()
        .then(() => noes && sendNoes())
        .then(load)
        .catch(() => {});
    },
  };
}
