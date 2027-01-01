// Everything that needs the website's server: signing in, keeping progress on an account, the leaderboards, friends and reports.
// Data in, data out: the screens ask, and get an answer or an error whose .message can be shown as it is. The game never waits for any of it.
// Without the page's "pd-api" address there is no server, and playing goes on without one.
//
// An error has .told (the server or this file says what is wrong, in words for the player) and .no (asking again won't help).
// Through E: 'people' when something the screens show has changed, 'lapsed' when the account has signed this device out (the player has been told already),
// 'invite' when a friend's link was opened while the game is running, and 'toast' { text, ms }.
import { E } from '../game.js';
import { native } from '../../platform/iphone.js';
import { createReview } from './reports.js';
import { createFriends } from './friends.js';
import { BATCH, PRICE, SEED, bookOf, earned, favourite, hasSeeds } from '../../rules/old-chests.js';
import { choose, chosen, noted } from './synced-settings.js';
import { packSteps, packsIn } from '../../rules/packs.js';
import * as purse from '../collection/purse.js';
import { daySlips, dayTime, levelPoints } from '../../rules/points.js';

const meta = name => document.querySelector(`meta[name="${name}"]`)?.content || '';
const ONLINE = 'That did not go through. Check your connection and try again.',
  GONE = 'You are signed out on this device. Your progress is still here.';
const TWICE =
  'You opened packs in two places, so one set of cards stays. The treats and free packs used on the other are back.';
const refuse = (message, more) => Object.assign(new Error(message), { no: true, told: true, ...more });

function createPeople() {
  const API = meta('pd-api'),
    ACCOUNT = API.replace(/board$/, 'account');
  const S = () => E.S,
    on = () => !!API && S().acct.on,
    save = () => E.save(),
    saveNow = () => E.saveNow(),
    dayKey = () => E.dayKey();
  const toast = (text, ms) => E.emit('toast', { text, ms });
  let full = () => {
    const b = bookOf(S().cards);
    return earned(S()) + b.back - b.spent >= PRICE;
  }; // treats enough for a pack?
  const g = {
    get state() {
      return S();
    },
    labels: () => E.emit('people'),
    full: () => full(),
    unpark: who => E.unpark(who),
  };
  const ids =
    new Map(); /* the server's word for the players in the lists. It stays the same when they take another nickname */
  /** list: [name, id] of everybody in a list that just came. Whoever is hidden stays hidden, also with a new nickname, and also when two of them have swapped theirs. */
  function know(list) {
    const s = S(),
      H = (s.shut ??= {}),
      off = new Set(),
      now = [];
    list = list.filter(([name, id]) => typeof id === 'string' && id && typeof name === 'string');
    for (const [name, id] of list) {
      ids.set(name, id);
      if (H[id] && H[id] !== name) {
        off.add(H[id]);
        H[id] = name;
        now.push(name);
      }
    }
    if (now.length) {
      const on = new Set(Object.values(H));
      s.blocked = [...new Set([...s.blocked.filter(n => !off.has(n) || on.has(n)), ...now])];
    }
    const known = new Set(Object.values(H));
    let more = false;
    for (const [name, id] of list)
      if (s.blocked.includes(name) && !known.has(name)) {
        H[id] = name;
        more = true;
      } // hidden before the server had a word for them
    if (now.length || more) save();
    for (const name of now) pals.shun(name);
  }
  let era = 0;
  const mark = () => `${era} ${on()} ${S().acct.email}`; // changes whenever somebody signs in or out, also in another tab, so an answer that was on its way for the one before is not taken for the next

  /* ---------- telling the screens ---------- */
  const me = () => {
    const A = S().acct,
      yes = on();
    return {
      on: yes,
      name: S().me.name,
      email: yes ? A.email : '',
      points: yes ? A.points : 0,
      perfect: yes ? A.perfect : 0,
      levels: yes ? A.levels : 0,
      rank: yes ? A.rank : 0,
      days: yes ? A.days : 0,
      best: yes ? A.best : 0,
      how: { ...A.how },
      asks: yes ? A.asks : 0,
      pals: yes ? Math.max(0, A.pals) : 0,
      boss: yes && boss,
      suits: yes && A.suits,
      lent: yes && A.suits && !A.plain,
    };
  };
  const facts = () => JSON.stringify([me(), young(), S().age.ok, S().blocked]);
  let shown = '';
  function show() {
    const now = facts();
    if (now === shown) return;
    shown = now;
    E.emit('people');
  } // only when there is something new, so a screen may ask again on every 'people'

  /* ---------- old enough for an account? ---------- */
  // Asked once, before the first sign-up or log-in on a device. The save remembers only the outcome, never the month and year, and none of it goes to the server but "13 or older".
  // A no is kept with the day it was given, not with a birthday, which would give the birth month away. After a year the question may come again.
  const YEAR = 365 * 864e5,
    young = () => !on() && !!S().age.under && Date.now() - S().age.under < YEAR,
    asked = () => S().age.ok || young();
  function aged13(yes) {
    S().age = { ok: yes, under: yes ? 0 : Date.now() };
    if (!yes) S().post = {};
    saveNow();
    show();
  }
  const entry = () => (young() ? 'young' : S().age.ok ? 'email' : 'age');
  let phone = null; // on iPhone the system may know, and then there is no question. launch: only where the law wants apps to look at every start, so nobody else gets a sheet they didn't ask for
  const askPhone = launch =>
    (phone ??= native
      .age(launch)
      .then(r => {
        if (r?.known === true && typeof r.under === 'boolean' && !on() && !young()) aged13(!r.under);
      })
      .catch(() => {})
      .finally(() => {
        phone = null;
      }));
  /** To wait for before the first step of signing in: the iPhone may answer the age question itself. A phone that says nothing is quick about it, and an answer after that comes as 'people'. */
  async function prepare() {
    if (API && native.app && !on() && !asked()) await Promise.race([askPhone(), new Promise(r => setTimeout(r, 500))]);
    if (entry() === 'email') human();
    return entry();
  }
  /** The answer to the question. month: 0 to 11, as in Date. The birthday itself isn't asked, so in the month of the 13th one the answer is still no. */
  function age(year, month) {
    const d = new Date(),
      y = +year,
      m = +month;
    if (
      year === '' ||
      month === '' ||
      year == null ||
      month == null ||
      !Number.isInteger(y) ||
      !Number.isInteger(m) ||
      m < 0 ||
      m > 11
    )
      throw refuse('Pick a month and a year first.');
    const months = (d.getFullYear() - y) * 12 + d.getMonth() - m;
    if (months < 0) throw refuse('That month hasn’t come yet.');
    aged13(months > 156);
    if (entry() === 'email') human();
    return entry();
  }

  /* ---------- talking to the server ---------- */
  const myKey = () =>
    (S().me.key ||= [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''));
  async function talk(url, body, extra) {
    // refusals carry .no, anything else is worth trying again later
    if (!API) throw refuse('There is no leaderboard here.');
    const stop = new AbortController(),
      t = setTimeout(() => stop.abort(), 14000),
      key = !young() && S().me.key,
      my = mark(),
      lost = status => Object.assign(new Error(ONLINE), { no: false, told: false, status }); // a young player only looks at the leaderboard
    try {
      const pass = native.app && on() ? await native.session() : null,
        own = native.app && { 'x-pepper-app': E.VERSION, ...(pass && { authorization: 'Bearer ' + pass }) },
        more = own && { credentials: 'omit' }; // the app has no cookies. A keychain that doesn't answer is like no connection
      const r = await fetch(
        url,
        body
          ? {
              method: 'POST',
              headers: own ? { ...own, ...extra } : extra,
              body: JSON.stringify(body),
              signal: stop.signal,
              ...more,
            }
          : { headers: { ...own, ...(key && { 'x-pepper-key': key }) }, signal: stop.signal, ...more },
      );
      const j = await r.json().catch(() => null);
      if (r.status === 426) old();
      if (!j || typeof j !== 'object') throw lost(r.status); // a hotel's sign-in page, say
      if (!r.ok) {
        if (r.status === 401 && on() && my === mark() && (!native.app || pass === (await native.session()))) lapsed();
        const told = r.status < 503 && !!j.error;
        throw Object.assign(new Error(r.status === 401 ? GONE : told ? j.error : ONLINE), {
          no: r.status >= 400 && r.status < 500 && r.status !== 429 && r.status !== 426,
          told,
          status: r.status,
        });
      }
      return j;
    } catch (e) {
      throw 'told' in e ? e : lost();
    } finally {
      clearTimeout(t);
    }
  }
  const board = body => talk(API, { ...body, key: myKey() }),
    account = (body, extra) => talk(ACCOUNT, body, extra);
  // Before a sign-in email goes out, the browser shows that it isn't a script. Without a ticket the server still sends a few a day.
  const HUMAN = !native.app && meta('pd-human');
  let guard = null;
  const human = () =>
    HUMAN
      ? (guard ??= import(new URL(HUMAN, document.baseURI).href).catch(() => {
          guard = null;
        }))
      : null;
  async function mailCode(email) {
    const slow = new Promise(r => setTimeout(r, 5000)),
      h = HUMAN && (await Promise.race([(async () => (await human())?.ticket())().catch(() => {}), slow]));
    return account({ do: 'code', email, over13: S().age.ok }, h || undefined);
  }
  let aged = false;
  const old = () => {
    if (!aged) {
      aged = true;
      toast(
        'There’s a newer PepperDoku in the App Store. Until you update, you can play on and your progress stays right here.',
        8000,
      );
    }
  }; // once a visit is enough
  const why = e => (e?.told && e.message) || ONLINE;
  function lapsed() {
    era++;
    ids.clear();
    boss = false;
    S().acct.on = false;
    if (native.app) native.keep(null);
    saveNow();
    show();
    toast(GONE, 4500);
    E.emit('lapsed');
  }

  /* ---------- the daily time ---------- */
  // From the day in "pd-dealt" on, the server deals the daily and hears every guess as it is made. The board never waits for an answer.
  const SINCE = document.querySelector('meta[name="pd-dealt"]')?.content || '9999',
    dealt = day => !!API && day >= SINCE,
    deal = day => board({ do: 'deal', day });
  let heard = { id: '', k: 0 },
    telling = null,
    latest = null;
  // Under 13, nothing goes out that only the leaderboard needs: the daily's puzzle and the chests come from the server, guesses, times and opened levels stay here.
  function tell(id, log) {
    if (!dealt(id) || young()) return;
    latest = { id, log };
    if (heard.id !== id) heard = { id, k: 0 };
    telling ??= (async () => {
      while (heard.k < latest.log.length) {
        const { id, log } = latest,
          h = heard,
          { have } = await board({ do: 'move', day: id, from: h.k, moves: log.slice(h.k, h.k + 100) });
        if (have === h.k) break;
        h.k = have;
      }
    })()
      .catch(() => {})
      .finally(() => {
        telling = null;
      }); // a lost one goes along with the next, or with the finished run
  }
  let begun = Promise.resolve(),
    posting = null;
  const begin = day => {
    if (API && !young()) begun = board({ do: 'start', day }).then(save, () => {});
  };
  /** The server's time of a daily is the one that counts, because it knows how long the board was left alone. It is kept with the day, so every screen says the same. */
  const timed = (id, total) => {
    const d = S().daily[id];
    if (!d || d.off || !Number.isInteger(total) || total === dayTime(id, d)) return;
    d.misses = daySlips(id, d);
    d.ms = Math.min(d.ms, total);
    d.added = total - d.ms;
    save();
    changed();
    E.emit('timed', id);
  };
  const post = () =>
    (posting ??= (async () => {
      // hands in the finished daily; kept until the server has answered
      const { id, ms, log, at } = S().post;
      if (young()) S().post = {};
      if (!API || !id || young()) return;
      await begun;
      await telling;
      if (young()) return; // the age may be answered meanwhile
      try {
        timed(id, (await board({ do: 'finish', day: id, ms, log, ago: at ? Math.max(0, Date.now() - at) : 0 })).total);
      } catch (e) {
        if (!e.no) return;
        if (S().daily[id]) S().daily[id].off = true;
      }
      if (S().post.id === id) S().post = {};
      save();
    })().finally(() => {
      posting = null;
    }));

  /* ---------- levels for the overall score ---------- */
  // Each solve waits here with its moves until the server has checked it, also while signed out or offline.
  // From the day in "pd-watched" on, only levels the server saw being opened earn points, so its clock can tell how long they took.
  const WATCH = document.querySelector('meta[name="pd-watched"]')?.content || '9999',
    seen = new Set();
  let opening = null,
    rest = 0;
  const watch = i => {
    if (API && !young() && !opening && navigator.onLine && !seen.has(i) && Date.now() > rest)
      opening = board({ do: 'open', lvl: i })
        .then(
          () => {
            seen.add(i);
            if (E.G?.mode === 'j' && E.G.id === i && !E.G.won && !E.G.lost) E.emit('tools');
          },
          () => {
            rest = Date.now() + 4000;
          },
        )
        .finally(() => {
          opening = null;
        });
  };
  const scores = i => !young() && (seen.has(i) || dayKey() < WATCH);
  const worthOf = (i, w) => {
    const n = k => w.log.filter(e => e[1] === k).length;
    return Math.min(
      levelPoints(+i, { misses: w.miss || 0, hints: n('h'), finds: n('f') }),
      w.prior ? levelPoints(+i, w.prior) : Infinity,
    );
  };
  function solved(i, n, ms, log, how) {
    // answers the points it will bring, or null when it brings none
    if (!API || !log) return null;
    const F = S().first;
    if (young()) {
      F[i] ??= how;
      return 0;
    }
    if (!scores(i)) {
      F[i] ??= how;
      return null;
    } // finished offline: a replay counts, but for no more than this first go
    const w = { n, ms, log, miss: how.misses, ...(F[i] && { prior: F[i] }) },
      W = S().wins;
    if (W[i]) return worthOf(i, W[i]); // the first solve is the one that counts
    W[i] = w;
    const all = Object.keys(W);
    if (all.length > 3000) delete W[all[0]];
    return worthOf(i, w);
  }
  let counting = null,
    batch = 40;
  const count = () =>
    (counting ??= (async () => {
      while (on()) {
        const W = S().wins,
          ids = Object.keys(W).slice(0, batch);
        if (!ids.length) break;
        const sent = ids.map(i => W[i]);
        const j = await board({
          do: 'solve',
          list: ids.map((i, k) => ({ i: +i, ms: sent[k].ms, log: sent[k].log, prior: sent[k].prior })),
        }).catch(e => {
          if (e.status === 413 && ids.length > 1) return 'less';
          if (e.no && e.status !== 401) return null;
          throw e;
        });
        if (j === 'less') {
          batch = Math.ceil(ids.length / 2);
          continue;
        } // long games: fewer at a time
        const later = new Set(j?.later);
        ids.forEach((i, k) => {
          if (S().wins[i] === sent[k] && !later.has(+i)) delete S().wins[i];
        });
        if (j) Object.assign(S().acct, { points: j.points, levels: j.levels });
        saveNow();
        if (later.size) break; // the server takes the rest another day
      }
    })()
      .catch(() => {})
      .finally(() => {
        counting = null;
        show();
      }));

  /* ---------- progress ---------- */
  const packed = s => ({
    lvl: s.lvl,
    stars: s.stars,
    best: s.best,
    daily: s.daily,
    late: s.late,
    won: s.endless.won,
    naps: s.naps,
    hints: s.hints,
    finds: s.finds,
    rushed: s.rushed,
    rushBest: s.rush.best,
    rushRuns: s.rush.runs,
    fast: s.fast,
    cards: s.cards,
    near: s.set.near,
    ...chosen(s),
    ...purse.packed(s),
  });
  const join = (a, b, pick) => {
    const o = { ...a };
    for (const k in b) o[k] = k in o ? pick(o[k], b[k]) : b[k];
    return o;
  };
  const whole = (v, d) => (Number.isFinite(v) && v >= 0 ? v : d),
    obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  function books(mine, theirs) {
    // two card books: the fuller one stays, the account's when they are alike. Treats spent on the other come back by themselves
    if (typeof theirs.seed !== 'string' || !SEED.test(theirs.seed) || typeof theirs.log !== 'string' || !theirs.log)
      return mine;
    const known = hasSeeds,
      first = b => String(b.keys).slice(0, 16),
      same =
        mine.seed === theirs.seed &&
        (!known(mine) || !known(theirs) || (mine.from === theirs.from && first(mine) === first(theirs))),
      long = (a, b) => (String(b.keys).length > String(a.keys).length ? b : a);
    const seeds = same ? (known(mine) && known(theirs) ? long(mine, theirs) : known(mine) ? mine : theirs) : null;
    if (seeds) {
      mine = { ...mine, from: seeds.from, keys: seeds.keys };
      theirs = { ...theirs, from: seeds.from, keys: seeds.keys };
    }
    const C = (!same && (known(mine) || known(theirs))) || bookOf(theirs).spent >= bookOf(mine).spent ? theirs : mine, // the server fills the account's chests, so a book from elsewhere can't take their place
      O = C === mine ? theirs : mine,
      F = whole(theirs.at, 0) > mine.at ? theirs : mine;
    if (O.log && !(O.seed === C.seed && C.log.startsWith(O.log)))
      toast('You had two card books, so one of them stayed. The treats spent on the other are back in your jar.', 6000);
    const b = bookOf(C);
    return {
      seed: C.seed,
      log: C.log,
      from: known(C) ? C.from : -1,
      keys: known(C) && typeof C.keys === 'string' ? C.keys : '',
      fav: F.at && !F.fav ? '' : favourite(F.fav, b) || favourite(C.fav, b),
      at: F.at || 0,
    }; // the favorite picked, or taken away, last
  }
  function absorb(k) {
    // brings the account's progress together with this device's, keeping the better of each
    const s = S();
    k = obj(k);
    if (!s.set.picked && whole(k.lvl, 0) > s.lvl) s.set.near = k.near === true;
    /* a new phone does what the player is used to */ s.lvl = Math.max(s.lvl, whole(k.lvl, 0));
    s.stars = join(s.stars, obj(k.stars), Math.max);
    s.best = join(s.best, obj(k.best), Math.min);
    s.daily = join(s.daily, obj(k.daily), (a, b) => (a?.ms === b?.ms && a?.added > (b?.added || 0) ? a : b));
    /* with the time away, when only one of them knows about it */ s.late = join(s.late, obj(k.late), (a, b) => ({
      ms: Math.min(whole(a?.ms, 1e12), whole(b?.ms, 1e12)),
      stars: Math.max(whole(a?.stars, 0), whole(b?.stars, 0)),
    }));
    s.endless.won = Math.max(s.endless.won, whole(k.won, 0));
    s.naps = Math.max(s.naps, whole(k.naps, 0));
    s.rushed = Math.max(s.rushed, whole(k.rushed, 0));
    s.rush.best = Math.max(s.rush.best, whole(k.rushBest, 0));
    s.rush.runs = Math.max(s.rush.runs, whole(k.rushRuns, 0));
    if (choose(s, k)) E.emit('chosen');
    s.fast = join(s.fast, obj(k.fast), (a, b) => Math.min(whole(a, 1e12), whole(b, 1e12)));
    s.cards = books(s.cards, obj(k.cards));
    if (purse.absorb(s, k)) toast(TWICE, 6000);
    const A = s.acct;
    const mine = A.sent[k.tag];
    if (Array.isArray(mine)) [A.had, A.hadF] = mine;
    A.sent = {}; // our own save, whose answer never arrived
    for (const [f, b] of [
      ['hints', 'had'],
      ['finds', 'hadF'],
    ]) {
      s[f] = Math.max(0, Math.min(99, whole(k[f], s[f]) + (A[b] >= 0 ? s[f] - A[b] : 0)));
      A[b] = whole(k[f], s[f]);
    } // the account's supply counts, plus what this phone earned or spent since it last agreed
  }
  // The server decides what is in the chests. It hands out the seeds for the next ones ahead of time, so they open offline too.
  let filling = null,
    filledFor = '';
  const fill = () =>
    (filling ??= (async () => {
      if (!API) return;
      const C = S().cards,
        who = S().acct.email,
        sent = C.log;
      const j = await board({ do: 'chest', seed: C.seed, log: sent, own: !hasSeeds(C) });
      if (
        S().cards !== C ||
        S().acct.email !== who ||
        typeof j.seed !== 'string' ||
        !SEED.test(j.seed) ||
        !hasSeeds(j) ||
        !Array.isArray(j.keys)
      )
        return;
      if (j.log.startsWith(C.log)) C.log = j.log;
      Object.assign(C, { seed: j.seed, from: j.from, keys: j.keys.join(' ') });
      filledFor = who + C.log.length;
      saveNow();
      g.labels();
      changed();
    })()
      .catch(() => {})
      .finally(() => {
        filling = null;
      }));
  const refill = () => {
    const C = S().cards;
    if (API && navigator.onLine && filledFor !== S().acct.email + C.log.length && (C.log || (!hasSeeds(C) && g.full())))
      fill();
  }; // only for players who have a chest, or treats enough for one
  // Five-card packs: seeds for the next ones, the free packs, and the treats brought along. Asked again until the account's saved game is there.
  /** The server's word on what this account owns. sure: see purse.settled. */
  function heed(j, sure) {
    const r = purse.settled(S(), j, sure);
    if (r.lost) toast(TWICE, 6000);
    if (r.given.length) E.emit('given', r.given);
  }
  let dealing = null,
    dealtFor = '';
  const packs = () =>
    (dealing ??= (async () => {
      if (!API || !S().jar?.on) return;
      if (on() && S().acct.dirty && !S().packs.keys) {
        await sync();
        if (S().acct.dirty) return;
      } // the first time, the server writes down the treats so far from the account's saved game, so that has to be up to date
      const s = S(),
        who = s.acct.email,
        log = s.packs.log,
        j = await board({ do: 'packs', log: log.slice(0, 60000) });
      if (S() !== s || s.acct.email !== who) return;
      const was = JSON.stringify([s.packs, s.jar.was]),
        done = purse.dealt(s, j);
      if (!done) return;
      if (done === 'anew') toast(TWICE, 6000);
      if (on()) heed(j, s.packs.log === log && !s.acct.dirty);
      if (j.ready) dealtFor = who + '|' + Math.floor(packsIn(log) / BATCH);
      if (JSON.stringify([s.packs, s.jar.was]) === was) return;
      saveNow();
      g.labels();
      if (on()) changed(); // only something new is worth saving, or asking and saving would go round and round
    })()
      .catch(() => {})
      .finally(() => {
        dealing = null;
      }));
  /**
   * Opens a pack, makes a card or takes something for stars, for an account. The server does it and writes it down before anybody sees it,
   * so it is safe the moment it is on the screen. Answers [[id, new?, treats back]], or null when another device was quicker and the
   * question has to be asked anew. A lost answer is asked for again: the same tap never opens two packs.
   */
  let stepping = null;
  const step = what =>
    (stepping ??= (async () => {
      const my = mark(),
        id = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('');
      for (let synced = false, lost = 0; ;) {
        const s = S(),
          rev = s.acct.rev,
          days = Object.fromEntries(Object.entries(s.jar.days).sort().slice(-10));
        let j;
        try {
          j = await account({
            do: 'open',
            id,
            at: packSteps(s.packs.log).length,
            step: what,
            rev,
            jar: { was: 0, days },
          });
        } catch (e) {
          if (e.no || lost++) throw e;
          await new Promise(r => setTimeout(r, 300));
          if (my !== mark()) throw e;
          continue;
        }
        if (my !== mark()) throw refuse(GONE);
        heed(j, true);
        if (j.ok) {
          const A = S().acct;
          if (j.near && A.rev === rev) A.rev = j.rev;
          saveNow();
          repack();
          return j.got;
        }
        saveNow();
        if (j.why === 'moved') return null;
        if ((j.why === 'save' || j.why === 'short') && !synced) {
          synced = true;
          S().acct.dirty = true;
          if (syncing) await syncing;
          await sync();
          if (my !== mark()) throw refuse(GONE);
          continue;
        } // the server hasn't seen the latest treats yet
        throw refuse(
          j.why === 'closed'
            ? 'That pack isn’t sold today.'
            : j.why === 'wait'
              ? 'That’s a lot of packs. Pepper needs a nap, so try again a bit later.'
              : 'Pepper counted your treats again, and there aren’t enough. Nothing was spent.',
        );
      }
    })().finally(() => {
      stepping = null;
    }));
  const repack = () => {
    const s = S();
    if (
      API &&
      s.jar?.on &&
      navigator.onLine &&
      (!purse.filled(s) || dealtFor !== s.acct.email + '|' + Math.floor(packsIn(s.packs.log) / BATCH))
    )
      packs();
  };
  let syncing = null,
    soon = 0;
  const sync = () =>
    (syncing ??= (async () => {
      for (let tries = 0; tries < 4 && on() && S().acct.dirty; tries++) {
        const A = S().acct,
          sent = { ...packed(S()), tag: 't' + Math.random().toString(36).slice(2) };
        A.dirty = false;
        const T = Object.keys(A.sent);
        if (T.length > 20) delete A.sent[T[0]];
        A.sent[sent.tag] = [sent.hints, sent.finds];
        saveNow();
        let j; // every try is remembered until one is answered, since any of them may have arrived
        try {
          j = await account({ do: 'sync', rev: A.rev, save: sent });
        } catch (e) {
          A.dirty = true;
          throw e;
        }
        A.rev = j.rev;
        if (!j.ok) {
          absorb(j.save);
          A.dirty = true;
        } else {
          A.had = sent.hints;
          A.hadF = sent.finds;
          A.sent = {};
          if (j.save) absorb(j.save);
          /* this device had lost something, and the account hadn't */ if (S().packs.log === sent.packs?.log)
            heed(j, true);
          repack();
        }
        saveNow();
      }
    })()
      .catch(() => {})
      .finally(() => {
        syncing = null;
      }));
  const changed = (wait = 1200) => {
    refill();
    repack();
    if (!on()) return;
    S().acct.dirty = true;
    clearTimeout(soon);
    soon = setTimeout(() => {
      sync();
      count();
    }, wait);
  };
  const tagOf = email => {
    let a = 0xdeadbeef,
      b = 0x41c6ce57;
    for (const c of email) {
      const x = c.codePointAt(0);
      a = Math.imul(a ^ x, 2654435761);
      b = Math.imul(b ^ x, 1597334677);
      a ^= b >>> 15;
      b ^= a >>> 13;
    }
    return `p${a >>> 0}-${b >>> 0}-${email.length}`;
  }; // names whose boards are waiting, without leaving the address on a shared phone
  let boss = false; // may this account look after the leaderboard? Asked anew on every visit
  function take(j) {
    const A = S().acct;
    boss = !!j.boss;
    A.suits = !!j.suits;
    const left = g.unpark(tagOf(j.email));
    if (left) {
      absorb(left);
      if (S().packs.log && !S().packs.keys && typeof left.keys === 'string') S().packs.keys = left.keys;
    }
    /* what they did here after the account had signed them out */ Object.assign(A, {
      on: true,
      email: j.email,
      points: j.points,
      levels: j.levels,
      rank: j.rank,
      days: j.days,
      best: j.best || 0,
      asks: j.asks || 0,
    });
    befriended(j.pals || 0);
    if (j.how) A.how = j.how;
    A.perfect = j.perfect || 0;
    S().me.name = j.name || '';
    if (j.save) {
      absorb(j.save);
    }
    if (j.rev !== A.rev) {
      A.rev = j.rev;
      A.dirty = true;
    }
  }
  function befriended(n) {
    const A = S().acct;
    if (A.pals >= 0 && n > A.pals) {
      if (E.G || E.R) return;
      toast('You have a new friend! See who under Friends.', 4500);
    }
    A.pals = n;
  } // somebody said yes. Never in the middle of a game, so then it waits
  async function refresh() {
    if (!on()) return;
    const my = mark();
    try {
      await post();
      await count();
      if (!on() || my !== mark()) return;
      const j = await account({ do: 'me', rev: S().acct.rev });
      if (!on() || my !== mark()) return;
      take(j);
      await sync();
      saveNow();
      show();
      pals.tidy();
    } catch {}
  }
  /** A browser that lost its saved game may still be signed in: only the server knows. Answers true when a player came back, with everything they had. */
  async function recall() {
    if (!API || native.app || on() || navigator.onLine === false) return false;
    const my = mark(),
      j = await account({ do: 'me', rev: -1 }).catch(() => null);
    if (!j?.email || my !== mark() || young()) return false;
    era++;
    ids.clear();
    Object.assign(S(), { age: { ok: true, under: 0 }, seen: E.VERSION, dealt: {}, shut: {} });
    S().me.key = '';
    S().acct.rev = -1;
    take(j);
    S().acct.dirty = true;
    saveNow();
    show();
    sync();
    count();
    filledFor = '';
    fill();
    return true;
  }
  const all = () => {
    post();
    refill();
    repack();
    if (on()) {
      count();
      sync();
    }
  };

  /* ---------- the leaderboards ---------- */
  /** span: 'best' this week, 'day' today, 'all', or 'last' for how last week ended among friends. Answers { rows, me, of, near, ends, day }: me is null when not on it, and me.held when Pepper is double-checking.
      Rows have points (which decide) and perfect. On a day they have total too, extra (what was added to it) and perfect as yes or no, and friends who haven't played have no total. rank is null for whoever has nothing yet.
      near: whoever is right above and below you, when the list ends before your place. ends: when the week is over. off: today's time stayed on this device. */
  async function standings(span = 'best', friends = false) {
    const none = { rows: [], me: null, of: 0, near: [], ends: 0, off: false },
      day = dayKey();
    if (friends && (!on() || young())) return none;
    const my = mark();
    if (S().post.id) await post();
    if (on() && Object.keys(S().wins).length) await count();
    if (friends && !on()) throw refuse(GONE, { status: 401 });
    const j = await talk(`${API}?day=${day}&span=${span}&v=2${friends ? '&of=friends' : ''}`);
    if (my === mark()) know([...j.rows, ...(j.near || [])].filter(r => !r.me).map(r => [r.name, r.id]));
    const seen = r => r.me || !S().blocked.includes(r.name),
      rows = j.rows.filter(seen);
    if (on() && my === mark()) {
      if (!j.me) refresh();
      if (span === 'all' && !friends) {
        S().acct.rank = j.me?.rank || 0;
        show();
      }
    }
    if (span === 'best' && friends && on() && my === mark()) {
      const m = j.me || rows.find(r => r.me);
      wk = {
        who: S().acct.email,
        ends: j.ends || 0,
        held: !!m?.held,
        points: m?.points || 0,
        pals: rows.filter(r => !r.me),
      };
    }
    if (span === 'day' && my === mark()) timed(day, (j.me || rows.find(r => r.me))?.total);
    return {
      day,
      rows,
      me: j.me || null,
      of: j.of || 0,
      near: (j.near || []).filter(seen),
      ends: j.ends || 0,
      off: span === 'day' && !!S().daily[day]?.off,
    };
  }
  let wk = null; /** Your week so far and your friends', as last heard: { points, pals, held, ends }, or null. */
  const week = () => (on() && wk && wk.who === S().acct.email && (!wk.ends || Date.now() < wk.ends) ? wk : null);
  /** A board was finished: what the server will say in a moment, so the poster after it needn't wait. */
  function tally(points) {
    const w = week();
    if (!w) return null;
    w.points += points;
    return w;
  }
  /** Levels the server hasn't counted yet, and the points they will bring. */
  const waiting = () => {
    const W = Object.entries(S().wins);
    return { levels: W.length, points: W.reduce((s, [i, w]) => s + worthOf(i, w), 0) };
  };
  /** Another player's page: { name, how, rank, points, levels, naps, rush, streak, own, shiny, fav }. */
  const book = (name, as = '') => talk(`${API}?book=${encodeURIComponent(name)}${as && `&as=${as}`}`); // as: your own page the way a 'friend' or 'anybody' gets it

  /* ---------- a player who shouldn't be up there ---------- */
  const report = twice('report', async (name, what) => {
    await board({ do: 'report', who: name, what: what === 'name' ? 'name' : 'other' });
  }); // to whoever looks after the leaderboard
  /** Something is wrong with the game. what: one of a few words. text: only from somebody with an account. */
  const trouble = twice('trouble', async (what, text = '') => {
    const u = navigator.userAgent,
      b = /Firefox|FxiOS/.test(u)
        ? 'Firefox'
        : /EdgA?\/|EdgiOS/.test(u)
          ? 'Edge'
          : /SamsungBrowser/.test(u)
            ? 'Samsung'
            : /Chrome|CriOS/.test(u)
              ? 'Chrome'
              : /Safari/.test(u)
                ? 'Safari'
                : 'Other',
      o = /iPhone|iPad/.test(u)
        ? 'iOS'
        : /Android/.test(u)
          ? 'Android'
          : /Mac/.test(u)
            ? 'Mac'
            : /Windows/.test(u)
              ? 'Windows'
              : 'Other';
    if (young()) return;
    await board({
      do: 'trouble',
      what,
      about: `${E.VERSION} ${innerWidth}x${innerHeight} ${b} ${o}`,
      ...(on() && text.trim() && { text: text.trim() }),
    });
  });
  function hide(name) {
    const s = S();
    if (!name || name === s.me.name) return;
    if (!s.blocked.includes(name)) s.blocked = [...s.blocked, name].slice(-500);
    if (ids.has(name)) {
      s.shut ??= {};
      s.shut[ids.get(name)] = name;
      const all = Object.keys(s.shut);
      if (all.length > 500) delete s.shut[all[0]];
    }
    saveNow();
    show();
    pals.shun(name);
  } // works offline, and the account hears of it
  function unhide(name) {
    const s = S();
    s.blocked = s.blocked.filter(n => n !== name);
    for (const id in s.shut) if (s.shut[id] === name) delete s.shut[id];
    pals.spare(name);
    saveNow();
    show();
  }

  const pals = createFriends({ E, native, board, on, young, show, refuse, twice, know, ids });
  const looks = createReview({ board, twice });

  /* ---------- signing in ---------- */
  /** Two taps on the same thing are one request, and both get its answer. */
  function twice(what, fn) {
    const going = new Map();
    return (...a) => {
      const k = what + JSON.stringify(a);
      if (!going.has(k))
        going.set(
          k,
          fn(...a).finally(() => {
            going.delete(k);
          }),
        );
      return going.get(k);
    };
  }
  const AGAIN = 30000;
  let mailed = { email: '', at: 0 },
    tries = 0; // mailed: who the last code went to, and when
  const wait = () => Math.max(0, Math.ceil((mailed.at + AGAIN - Date.now()) / 1000)),
    tooYoung = () => refuse('Let’s just play!', { young: true });
  /** Sends a code. The same address again within half a minute gets no second mail: sent is false, and the first code still works. wait: seconds until a new one can be asked for. */
  const sendCode = twice('code', async email => {
    const to = String(email ?? '').trim();
    if (!to) throw refuse('Type your email first.');
    if (young()) throw tooYoung();
    if (!S().age.ok) throw refuse('Pick a month and a year first.', { age: true });
    if (to === mailed.email && wait()) return { email: to, sent: false, wait: wait() };
    const my = ++tries;
    let pass;
    try {
      ({ pass } = await mailCode(to));
    } catch (e) {
      throw young() ? tooYoung() : e;
    }
    if (young()) throw tooYoung();
    if (my === tries) mailed = { email: to, at: Date.now(), pass };
    return { email: to, sent: true, wait: wait() }; // another address typed meanwhile is the one that counts
  });
  /** Signs in with the code. isNew: there is no nickname yet, so that is the next step. */
  const enterCode = twice('enter', async code => {
    const otp = String(code ?? '').replace(/\D/g, ''),
      { email, pass } = mailed;
    if (young()) throw tooYoung();
    if (!email) throw refuse('Type your email first.', { email: true });
    if (otp.length !== 6) throw refuse('Type the 6 digits from the email.');
    // When a session ran out by itself, that player's game is still here. It waits for them, and nothing of it goes to somebody else who signs in.
    const before = S().acct.email,
      other = !!before && before !== email.toLowerCase(),
      opened = packsIn(S().packs?.log || '');
    const j = await account({
      do: 'enter',
      email,
      otp,
      over13: S().age.ok,
      ...(pass && { pass }),
      ...(!other && { key: S().me.key || undefined, packs: opened, cards: !!S().cards.log }),
    }).catch(e => {
      throw young() ? tooYoung() : e;
    });
    if (young()) {
      account({ do: 'out' }, j.token && { authorization: 'Bearer ' + j.token }).catch(() => {});
      throw tooYoung();
    } // the phone may answer the age question while we wait. Then nothing here counts any more
    era++;
    ids.clear();
    const swap = !!before && before !== j.email;
    if (swap)
      E.reset(tagOf(before), { ...packed(S()), hints: undefined, finds: undefined, keys: S().packs?.keys || '' });
    else if (!before) S().shut = {};
    /* a guest knows the others by other words */ if (swap) {
    } else if (!before && S().packs?.keys)
      S().packs.keys = S()
        .packs.keys.split(' ')
        .slice(0, Math.ceil(opened / BATCH))
        .join(' ');
    /* the server deals the packs that aren't started yet anew */ if (native.app) native.keep(j.token);
    mailed = { email: '', at: 0 };
    S().acct.rev = -1;
    S().me.key = '';
    S().dealt = {};
    heard = { id: '', k: 0 };
    seen.clear();
    take(j);
    S().acct.dirty = true;
    saveNow();
    show();
    sync();
    count();
    filledFor = '';
    fill();
    return { isNew: j.isNew || !j.name, name: j.name || '', ...(swap && { other: true }) };
  });
  const setName = twice('name', async name => {
    const v = String(name ?? '').trim(),
      my = mark();
    if (!v) throw refuse('Type a nickname first.');
    if (!on()) throw refuse(GONE);
    const j = await account({ do: 'name', name: v });
    if (my !== mark()) throw refuse(GONE);
    S().me.name = j.name;
    saveNow();
    show();
    return j.name;
  });
  /** Signs out, once everything is safe on the account. Without a connection it can't be, so then the player stays signed in. */
  const signOut = twice('out', async () => {
    if (!on()) return;
    const still = () => {
      if (!on()) throw refuse(GONE, { status: 401 });
    };
    await post();
    await count();
    still();
    if (syncing) await syncing;
    S().acct.dirty = true;
    await sync();
    still();
    if (S().acct.dirty) throw Object.assign(new Error(ONLINE), { no: false, told: false });
    await account({ do: 'out' });
    leave();
  });
  /** Signs the account out on every other device, and tells how many that were. */
  const signOutOthers = twice('others', async () => {
    if (!on()) throw refuse(GONE);
    return (await account({ do: 'others' })).count;
  });
  /** Deletes the account and everything on it, for good. */
  const erase = twice('delete', async () => {
    if (!on()) throw refuse(GONE);
    clearTimeout(soon);
    if (syncing) await syncing;
    await account({ do: 'delete' });
    leave(true);
  });
  function leave(gone) {
    era++;
    ids.clear();
    boss = false;
    clearTimeout(soon);
    seen.clear();
    mailed = { email: '', at: 0 };
    const { email } = S().acct;
    S().acct.on = false;
    if (native.app) native.keep(null);
    E.reset(gone ? '' : tagOf(email));
    show();
  }

  if (API) {
    addEventListener('online', all);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) all();
      else refresh();
    });
    E.on('adopt', show);
    E.on('saved', () => {
      if (on() && noted(S())) changed();
    });
    shown = facts();
    if (native.app && !on() && !asked()) setTimeout(() => on() || asked() || askPhone(true), 300);
    setTimeout(refresh, 1500);
    setTimeout(() => {
      refill();
      repack();
    }, 2500);
  }
  return {
    api: !!API,
    duels: !!meta('pd-duel'),
    /* 1v1 is there: not in builds made with DUEL=0 */ race: (what, body) => board({ do: what, ...body }),
    on,
    young,
    me,
    why,
    show: unhide,
    entry,
    prepare,
    age,
    recall,
    sendCode,
    wait,
    enterCode,
    setName,
    signOut,
    signOutOthers,
    erase,
    standings,
    week,
    tally,
    waiting,
    book,
    report: (name, what) => report(name, what),
    trouble,
    hide,
    hiddenNames: () => [...S().blocked],
    pals: pals.pals,
    known: pals.known,
    is: pals.is,
    ask: pals.ask,
    answer: pals.answer,
    drop: pals.drop,
    newLink: pals.newLink,
    setShy: pals.setShy,
    setClosed: pals.setClosed,
    races: null /* the friends with their 1v1 scores, from duel.js */,
    linked: () => !!API && pals.linked(),
    invited: async () => (API ? pals.invited() : null),
    accept: pals.accept,
    decline: pals.decline,
    /** For an account that may try every outfit: all of them, or only the ones that were found. */
    lend(yes) {
      S().acct.plain = !yes;
      saveNow();
      show();
      E.emit('cards');
    },
    review: looks.review,
    judge: looks.judge,
    tell,
    watch,
    solved,
    begin,
    post,
    scores,
    dealt,
    deal,
    changed,
    refresh,
    fill,
    packs,
    step,
    forget: () => S().me.key && board({ do: 'leave' }).catch(() => {}),
    /** Whether there are treats enough for a pack, so its seeds are worth fetching. collection.js knows better than the old chests do. */
    set full(fn) {
      full = fn;
    },
  };
}
export const people = createPeople();
