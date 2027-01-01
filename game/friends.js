// Friends: who they are, who asks, the player's own link, and the question when somebody opens a friend's link. No page in here, only answers.
// One asks, by nickname or by opening the other's link, and the other says yes. Nobody gets on a list without it. The server keeps the list; nothing of it is stored here.
const LINK = /^#friend=([a-z0-9]{10})$/i; // some apps and people write it in capitals

export function createFriends({ E, native, board, on, young, show, refuse, twice, know, ids }) {
  const S = () => E.S,
    owes = () => (S().acct.owed ??= []),
    owe = (name, yes) => {
      const l = owes().filter(n => n !== name);
      S().acct.owed = yes ? [...l, name] : l;
      E.save();
    }; // owed: hidden while there was no connection, so the server still has to hear that they are no friends
  const listed = new Map(); // the server's word for everybody in this player's own list, as it is on the screen
  let who = '',
    list = null,
    link = '',
    turn = 0,
    seen = '',
    line = Promise.resolve(),
    linking = null; // of the account named by who. turn: goes up with every change, so a list asked for before it is too old. seen: the link being answered. line: changes go out one after another
  const fresh = () => {
    if (who !== S().acct.email) {
      who = S().acct.email;
      list = null;
      link = '';
      linking = null;
      listed.clear();
    }
  };
  const need = () => {
    fresh();
    if (!on()) throw refuse('Sign up or log in to add friends.', { out: true });
    if (!S().me.name) throw refuse('Pick a nickname first, so your friends know who you are.', { name: true });
  };
  const same = mine => {
    if (!on() || mine !== S().acct.email)
      throw refuse('You are signed out on this device. Your progress is still here.');
  };
  /** What is known without asking: { friends: [{ name, levels, points, fav }], asks: [name], wears: a map from a name that asks to the outfit, sent: [name], link, shy, closed }, or null. */
  const known = () => {
    fresh();
    return on() && list
      ? {
          friends: list.friends.filter(f => !S().blocked.includes(f.name)),
          asks: [...list.asks],
          wears: new Map(list.wears),
          sent: [...list.sent],
          link,
          shy: list.shy,
          closed: list.closed,
        }
      : null;
  };
  const one = (name, from = listed) => {
    const id = from.get(name) || ids.get(name);
    return { name, ...(id && { id }) };
  }; // so an answer is never for somebody else who took the nickname meanwhile
  function take(j) {
    const words = Object.entries(j.ids || {});
    listed.clear();
    for (const [name, id] of words) listed.set(name, id);
    know(words);
    const off = S().blocked,
      asks = j.asks.filter(n => !off.includes(n)),
      next = {
        shy: !!j.shy,
        closed: !!j.closed,
        friends: j.friends,
        asks,
        wears: Object.entries(j.wears || {}),
        sent: j.sent,
      },
      news = JSON.stringify(next) !== JSON.stringify(list),
      A = S().acct,
      was = `${A.asks} ${A.pals}`;
    for (const name of j.asks)
      if (off.includes(name)) board({ do: 'answer', ...one(name), yes: false }).catch(() => {});
    list = next;
    Object.assign(A, { asks: asks.length, pals: j.friends.length });
    if (was !== `${A.asks} ${A.pals}`) E.save();
    if (news) E.emit('people');
    show();
  }
  async function load() {
    fresh();
    const mine = who,
      t = turn,
      j = await board({ do: 'friends' });
    same(mine);
    if (t === turn) take(j);
  }
  /** Sends one change and takes the list that comes back. */
  const act = body => {
    need();
    const mine = who,
      go = line.then(async () => {
        same(mine);
        turn++;
        try {
          const j = await board(body);
          same(mine);
          take(j);
          return { ...(j.name && { name: j.name, now: !!j.now }), ...known() };
        } finally {
          turn++;
        }
      });
    line = go.catch(() => {});
    return go;
  };
  const settle = async () => {
    for (const name of [...owes()]) {
      const them = one(name, ids);
      for (const body of [
        { do: 'unfriend', ...them },
        { do: 'answer', ...them, yes: false },
      ])
        await act(body).catch(e => {
          if (!e.no) throw e;
        });
      owe(name, false);
    }
  };
  /** Somebody this player hides: no friend, and what they ask is turned down. The others hear nothing of it. */
  async function shun(name) {
    fresh();
    if (!S().acct.email || !S().me.name) return;
    owe(name, true);
    if (!on()) return;
    try {
      await settle();
    } catch {}
  } // also when this device has not heard yet that they are friends: for anybody else the server changes nothing
  /** What somebody is to this player: 'friend', 'asks', 'sent' or ''. Null while the list isn't here yet. */
  const is = name => {
    if (!on()) return '';
    const k = known();
    return !k
      ? null
      : k.friends.some(f => f.name === name)
        ? 'friend'
        : k.asks.includes(name)
          ? 'asks'
          : k.sent.includes(name)
            ? 'sent'
            : '';
  };

  /* ---------- the player's own link ---------- */
  // The page s/friend has a preview, and hands the code on to the game. The game itself opens with #friend=, and so do the links from before that page.
  const address = code =>
    new URL(
      's/friend#' + code,
      native.app
        ? native.home.replace(/\/*$/, '/')
        : document.querySelector('link[rel="canonical"]')?.href || location.href.split(/[?#]/)[0],
    ).href;
  async function fetchLink(anew) {
    const mine = who;
    if (anew) link = '';
    const j = await board({ do: 'invite', fresh: !!anew });
    same(mine);
    link = address(j.code);
    return link;
  } // an answer that got lost may have changed it, so the old one is forgotten first
  const getLink = () =>
    link
      ? Promise.resolve(link)
      : (linking ??= fetchLink().finally(() => {
          linking = null;
        }));
  const newLink = twice('link', async () => {
    need();
    await linking?.catch(() => {});
    return fetchLink(true);
  });

  /** The whole list, fresh from the server. The link is fetched ahead, because phones only share right after a tap; a slow one comes later, with 'people'. */
  async function pals() {
    need();
    const mine = link ? null : getLink().catch(() => {});
    if (owes().length) await settle().catch(() => {});
    await load();
    if (!list) {
      await line;
      await load();
    } // a change overtook the first answer
    if (mine) {
      await Promise.race([mine, new Promise(r => setTimeout(r, 400))]);
      if (!link)
        mine.then(() => {
          if (link) E.emit('people');
        });
    }
    return known();
  }
  const ask = twice('ask', async name => {
    const v = String(name ?? '').trim();
    if (!v) throw refuse('Type a nickname first.');
    owe(v, false);
    return act({ do: 'ask', name: v });
  }); // now: they had asked too, so you are friends at once
  const answer = twice('answer', async (name, yes) => act({ do: 'answer', ...one(name), yes: !!yes }));
  const drop = twice('drop', async name => act({ do: 'unfriend', ...one(name) }));
  const setClosed = async v => act({ do: 'closed', on: !!v });
  const setShy = async v => act({ do: 'shy', on: !!v });

  /* ---------- somebody opened a friend's link ---------- */
  // The link stays in the address until it is answered, because phones may reload the page while the player looks for the sign-in code.
  const code = () => LINK.exec(location.hash)?.[1].toLowerCase(),
    used = () => {
      seen = '';
      try {
        history.replaceState(history.state, '', location.pathname + location.search);
      } catch {}
    };
  /** Whose link was opened? Null when there is none, or { name, fav, wear, me, friends }. me: it is the player's own; friends: they are friends already. Both need no answer. Otherwise accept() or decline(). */
  async function invited() {
    const c = code();
    if (!c) return null;
    if (young()) {
      used();
      return null;
    }
    seen = c;
    let j;
    try {
      j = await board({ do: 'inviter', code: c });
    } catch (e) {
      if (code() === c) {
        if (e.no) used();
        else seen = '';
      }
      throw e;
    }
    if (code() !== c) return null;
    if (j.me || j.friends) used();
    return { name: j.name, fav: j.fav || '', wear: j.wear || '', me: !!j.me, friends: !!j.friends };
  }
  /** Asks the link's owner. Needs an account with a nickname: without one the link waits, also through a reload. */
  const accept = twice('accept', async () => {
    const c = code();
    if (!c) throw refuse('This link doesn’t work any more. Ask your friend for a new one.');
    try {
      const j = await act({ do: 'befriend', code: c });
      if (code() === c) used();
      return j;
    } catch (e) {
      if (e.status === 404 && code() === c) used();
      throw e;
    }
  });
  if (document.querySelector('meta[name="pd-api"]'))
    addEventListener('hashchange', () => {
      seen = '';
      if (code()) E.emit('invite');
    });

  return {
    pals,
    known,
    is,
    ask,
    answer,
    drop,
    setShy,
    setClosed,
    newLink,
    shun,
    spare: name => {
      owe(name, false);
    },
    tidy: () =>
      on() && ((S().acct.asks && S().blocked.length) || owes().length)
        ? settle()
            .then(load)
            .catch(() => {})
        : null,
    linked: () => !!code() && code() !== seen,
    invited,
    accept,
    decline: used,
  };
}
