// Everything that needs the website's server: the leaderboard, signing in, and keeping progress on an account.
// The game never waits for any of it. Without the page's "pd-api" address this file does nothing.
import { createReview } from './review.js';
import { createFriends } from './friends.js';
import { BATCH, SEED, bookOf, favourite, hasSeeds } from './cards.js';
import { packsIn } from './packs.js';
import * as purse from './purse.js';
import { DEAR, RULE, WEEK_BEST, levelPoints, pointsBy } from './points.js';

const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const num = n => (n || 0).toLocaleString('en-US');

export function createAccount(g) {
  const { $, audio, toast, save, saveNow, pose, clock, dayKey, calm, tap } = g;
  const API = document.querySelector('meta[name="pd-api"]')?.content || '', ACCOUNT = API.replace(/board$/, 'account');
  const S = () => g.state, on = () => !!API && S().acct.on, ONLINE = 'That did not go through. Check your connection and try again.';

  /* ---------- talking to the server ---------- */
  const myKey = () => S().me.key ||= [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  async function talk(url, body, extra) { // refusals carry .no, anything else is worth trying again later
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 14000), key = S().me.key;
    try {
      const r = await fetch(url, body ? { method: 'POST', headers: extra, body: JSON.stringify(body), signal: stop.signal } : { headers: key ? { 'x-pepper-key': key } : {}, signal: stop.signal }), j = await r.json();
      if (!r.ok) { if (r.status === 401 && on()) lapsed(); throw Object.assign(new Error(j.error || ''), { no: r.status >= 400 && r.status < 500 && r.status !== 429, told: r.status < 503 && !!j.error, status: r.status }); } return j;
    } finally { clearTimeout(t); }
  }
  const board = body => talk(API, { ...body, key: myKey() }), account = (body, extra) => talk(ACCOUNT, body, extra);
  // Before a sign-in email goes out, the browser shows that it isn't a script. Without a ticket the server still sends a few a day.
  const HUMAN = document.querySelector('meta[name="pd-human"]')?.content; let guard = null;
  const human = () => HUMAN ? guard ??= import(new URL(HUMAN, document.baseURI).href).catch(() => { guard = null; }) : null;
  async function mailCode(email) { const slow = new Promise(r => setTimeout(r, 5000)), h = HUMAN && await Promise.race([(async () => (await human())?.ticket())().catch(() => { }), slow]); return account({ do: 'code', email }, h || undefined); }
  const why = e => e.told ? e.message : ONLINE;
  function lapsed() { S().acct.on = false; saveNow(); show(); toast('You are signed out on this device. Your progress is still here.', 4500); }

  /* ---------- the daily time ---------- */
  // From the day in "pd-dealt" on, the server deals the daily and hears every guess as it is made. The board never waits for an answer.
  const SINCE = document.querySelector('meta[name="pd-dealt"]')?.content || '9999', dealt = day => !!API && day >= SINCE, deal = day => board({ do: 'deal', day });
  let heard = { id: '', k: 0 }, telling = null, latest = null;
  function tell(id, log) {
    if (!dealt(id)) return; latest = { id, log }; if (heard.id !== id) heard = { id, k: 0 };
    telling ??= (async () => { while (heard.k < latest.log.length) { const { id, log } = latest, h = heard, { have } = await board({ do: 'move', day: id, from: h.k, moves: log.slice(h.k, h.k + 100) }); if (have === h.k) break; h.k = have; } })().catch(() => { }).finally(() => { telling = null; }); // a lost one goes along with the next, or with the finished run
  }
  let begun = Promise.resolve(), posting = null;
  const begin = day => { if (API) begun = board({ do: 'start', day }).then(save, () => { }); };
  const post = () => posting ??= (async () => { // hands in the finished daily; kept until the server has answered
    const { id, ms, log, at } = S().post; if (!API || !id) return; await begun; await telling;
    try { await board({ do: 'finish', day: id, ms, log, ago: at ? Math.max(0, Date.now() - at) : 0 }); } catch (e) { if (!e.no) return; if (S().daily[id]) S().daily[id].off = true; }
    if (S().post.id === id) S().post = {}; save();
  })().finally(() => { posting = null; });

  /* ---------- levels for the overall score ---------- */
  // Each solve waits here with its moves until the server has checked it, also while signed out or offline.
  // From the day in "pd-watched" on, only levels the server saw being opened earn points, so its clock can tell how long they took.
  const WATCH = document.querySelector('meta[name="pd-watched"]')?.content || '9999', seen = new Set(); let opening = null, rest = 0;
  const watch = i => { if (API && !opening && navigator.onLine && !seen.has(i) && Date.now() > rest) opening = board({ do: 'open', lvl: i }).then(() => { seen.add(i); g.opened?.(i); }, () => { rest = Date.now() + 4000; }).finally(() => { opening = null; }); };
  const scores = i => seen.has(i) || dayKey() < WATCH;
  const worthOf = (i, w) => { const n = k => w.log.filter(e => e[1] === k).length; return Math.min(pointsBy(w.rule, +i, w.n, { misses: w.miss || 0, hints: n('h'), finds: n('f') }), w.prior ? levelPoints(w.n, w.prior) : Infinity); };
  function solved(i, n, ms, log, how) { // answers the points it will bring, or null when it brings none
    if (!API || !log) return null; const F = S().first; if (!scores(i)) { F[i] ??= how; return null; } // finished offline: a replay counts, but for no more than this first go
    const w = { n, ms, log, miss: how.misses, rule: RULE, ...(F[i] && { prior: F[i] }) }, W = S().wins; if (W[i]) return worthOf(i, W[i]); // the first solve is the one that counts
    W[i] = w; const all = Object.keys(W); if (all.length > 3000) delete W[all[0]]; return worthOf(i, w);
  }
  let counting = null, batch = 40;
  const count = () => counting ??= (async () => {
    while (on()) {
      const W = S().wins, ids = Object.keys(W).slice(0, batch); if (!ids.length) break; const sent = ids.map(i => W[i]);
      const j = await board({ do: 'solve', list: ids.map((i, k) => ({ i: +i, ms: sent[k].ms, log: sent[k].log, rule: sent[k].rule, prior: sent[k].prior })) }).catch(e => { if (e.status === 413 && ids.length > 1) return 'less'; if (e.no && e.status !== 401) return null; throw e; }); if (j === 'less') { batch = Math.ceil(ids.length / 2); continue; } // long games: fewer at a time
      const later = new Set(j?.later); ids.forEach((i, k) => { if (S().wins[i] === sent[k] && !later.has(+i)) delete S().wins[i]; }); if (j) Object.assign(S().acct, { points: j.points, levels: j.levels }); saveNow(); if (later.size) break; // the server takes the rest another day
    }
  })().catch(() => { }).finally(() => { counting = null; show(); });

  /* ---------- progress ---------- */
  const packed = s => ({ lvl: s.lvl, stars: s.stars, best: s.best, daily: s.daily, late: s.late, won: s.endless.won, naps: s.naps, hints: s.hints, finds: s.finds, rushed: s.rushed, rushBest: s.rush.best, fast: s.fast, cards: s.cards, ...purse.packed(s) });
  const join = (a, b, pick) => { const o = { ...a }; for (const k in b) o[k] = k in o ? pick(o[k], b[k]) : b[k]; return o; };
  const whole = (v, d) => Number.isFinite(v) && v >= 0 ? v : d, obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  function books(mine, theirs) { // two card books: the fuller one stays, the account's when they are alike. Treats spent on the other come back by themselves
    if (typeof theirs.seed !== 'string' || !SEED.test(theirs.seed) || typeof theirs.log !== 'string' || !theirs.log) return mine;
    const known = hasSeeds, first = b => String(b.keys).slice(0, 16), same = mine.seed === theirs.seed && (!known(mine) || !known(theirs) || mine.from === theirs.from && first(mine) === first(theirs)), long = (a, b) => String(b.keys).length > String(a.keys).length ? b : a;
    const seeds = same ? (known(mine) && known(theirs) ? long(mine, theirs) : known(mine) ? mine : theirs) : null; if (seeds) { mine = { ...mine, from: seeds.from, keys: seeds.keys }; theirs = { ...theirs, from: seeds.from, keys: seeds.keys }; }
    const C = !same && (known(mine) || known(theirs)) || bookOf(theirs).spent >= bookOf(mine).spent ? theirs : mine, // the server fills the account's chests, so a book from elsewhere can't take their place
      O = C === mine ? theirs : mine, F = whole(theirs.at, 0) > mine.at ? theirs : mine;
    if (O.log && !(O.seed === C.seed && C.log.startsWith(O.log))) toast('You had two card books, so one of them stayed. The treats spent on the other are back in your jar.', 6000);
    const b = bookOf(C); return { seed: C.seed, log: C.log, from: known(C) ? C.from : -1, keys: known(C) && typeof C.keys === 'string' ? C.keys : '', fav: F.at && !F.fav ? '' : favourite(F.fav, b) || favourite(C.fav, b), at: F.at || 0 }; // the favorite picked, or taken away, last
  }
  function absorb(k) { // brings the account's progress together with this device's, keeping the better of each
    const s = S(); k = obj(k); s.lvl = Math.max(s.lvl, whole(k.lvl, 0)); s.stars = join(s.stars, obj(k.stars), Math.max); s.best = join(s.best, obj(k.best), Math.min);
    s.daily = join(s.daily, obj(k.daily), (_, b) => b); s.late = join(s.late, obj(k.late), (a, b) => ({ ms: Math.min(whole(a?.ms, 1e12), whole(b?.ms, 1e12)), stars: Math.max(whole(a?.stars, 0), whole(b?.stars, 0)) })); s.endless.won = Math.max(s.endless.won, whole(k.won, 0)); s.naps = Math.max(s.naps, whole(k.naps, 0));
    s.rushed = Math.max(s.rushed, whole(k.rushed, 0)); s.rush.best = Math.max(s.rush.best, whole(k.rushBest, 0)); s.fast = join(s.fast, obj(k.fast), (a, b) => Math.min(whole(a, 1e12), whole(b, 1e12))); s.cards = books(s.cards, obj(k.cards));
    if (purse.absorb(s, k)) toast('You had opened packs in two places, so one set stayed. The treats spent on the other are back in your jar.', 6000);
    const A = s.acct; const mine = A.sent[k.tag]; if (Array.isArray(mine)) [A.had, A.hadF] = mine; A.sent = {}; // our own save, whose answer never arrived
    for (const [f, b] of [['hints', 'had'], ['finds', 'hadF']]) { s[f] = Math.max(0, Math.min(99, whole(k[f], s[f]) + (A[b] >= 0 ? s[f] - A[b] : 0))); A[b] = whole(k[f], s[f]); } // the account's supply counts, plus what this phone earned or spent since it last agreed
  }
  // The server decides what is in the chests. It hands out the seeds for the next ones ahead of time, so they open offline too.
  let filling = null, filledFor = '';
  const fill = () => filling ??= (async () => {
    if (!API) return; const C = S().cards, who = S().acct.email, sent = C.log; const j = await board({ do: 'chest', seed: C.seed, log: sent, own: !hasSeeds(C) });
    if (S().cards !== C || S().acct.email !== who || typeof j.seed !== 'string' || !SEED.test(j.seed) || !hasSeeds(j) || !Array.isArray(j.keys)) return;
    if (j.log.startsWith(C.log)) C.log = j.log; Object.assign(C, { seed: j.seed, from: j.from, keys: j.keys.join(' ') }); filledFor = who + C.log.length; saveNow(); g.labels(); changed();
  })().catch(() => { }).finally(() => { filling = null; });
  const refill = () => { const C = S().cards; if (API && navigator.onLine && filledFor !== S().acct.email + C.log.length && (C.log || !hasSeeds(C) && g.full())) fill(); }; // only for players who have a chest, or treats enough for one
  // Five-card packs: seeds for the next ones, the free packs, and the treats brought along. Asked again until the account's saved game is there.
  let dealing = null, dealtFor = '';
  const packs = () => dealing ??= (async () => {
    if (!API || !S().jar?.on) return; const s = S(), who = s.acct.email, log = s.packs.log, j = await board({ do: 'packs', log }); if (S() !== s || s.acct.email !== who || !purse.dealt(s, j)) return;
    if (j.ready) dealtFor = who + '|' + Math.floor(packsIn(log) / BATCH); saveNow(); g.labels(); if (on()) changed();
  })().catch(() => { }).finally(() => { dealing = null; });
  const repack = () => { const s = S(); if (API && s.jar?.on && navigator.onLine && (!purse.filled(s) || dealtFor !== s.acct.email + '|' + Math.floor(packsIn(s.packs.log) / BATCH))) packs(); };
  let syncing = null, soon = 0;
  const sync = () => syncing ??= (async () => {
    for (let tries = 0; tries < 4 && on() && S().acct.dirty; tries++) {
      const A = S().acct, sent = { ...packed(S()), tag: 't' + Math.random().toString(36).slice(2) }; A.dirty = false; const T = Object.keys(A.sent); if (T.length > 20) delete A.sent[T[0]]; A.sent[sent.tag] = [sent.hints, sent.finds]; saveNow(); let j; // every try is remembered until one is answered, since any of them may have arrived
      try { j = await account({ do: 'sync', rev: A.rev, save: sent }); } catch (e) { A.dirty = true; throw e; }
      A.rev = j.rev; if (!j.ok) { absorb(j.save); A.dirty = true; } else { A.had = sent.hints; A.hadF = sent.finds; A.sent = {}; repack(); } saveNow();
    }
  })().catch(() => { }).finally(() => { syncing = null; });
  const changed = (wait = 1200) => { refill(); repack(); if (!on()) return; S().acct.dirty = true; clearTimeout(soon); soon = setTimeout(() => { sync(); count(); }, wait); };
  const tagOf = email => { let a = 0xdeadbeef, b = 0x41c6ce57; for (const c of email) { const x = c.codePointAt(0); a = Math.imul(a ^ x, 2654435761); b = Math.imul(b ^ x, 1597334677); a ^= b >>> 15; b ^= a >>> 13; } return `p${a >>> 0}-${b >>> 0}-${email.length}`; }; // names whose boards are waiting, without leaving the address on a shared phone
  let boss = false; // may this account look after the leaderboard? Asked anew on every visit
  function take(j) { const A = S().acct; boss = !!j.boss; g.unpark(tagOf(j.email)); Object.assign(A, { on: true, email: j.email, points: j.points, levels: j.levels, rank: j.rank, days: j.days, best: j.best || 0, asks: j.asks || 0 }); befriended(j.pals || 0); if (j.how) A.how = j.how; S().me.name = j.name || ''; if (j.save) { absorb(j.save); } if (j.rev !== A.rev) { A.rev = j.rev; A.dirty = true; } }
  function befriended(n) { const A = S().acct; if (A.pals >= 0 && n > A.pals) { if (g.screen !== 'home') return; toast('You have a new friend! See who under Leaderboard.', 4500); } A.pals = n; } // somebody said yes. News for the home screen, never in the middle of a game
  async function refresh() { if (!on()) return; try { await post(); await count(); take(await account({ do: 'me', rev: S().acct.rev })); await sync(); saveNow(); show(); g.labels(); } catch { } }
  const all = () => { post(); refill(); repack(); if (on()) { count(); sync(); } };

  /* ---------- home ---------- */
  function show() {
    if (!API) return; const A = S().acct; $('meT').textContent = on() ? S().me.name || 'My account' : 'Sign up or log in'; $('bMe').setAttribute('aria-label', on() ? 'My account' : 'Sign up or log in');
    const asks = on() ? A.asks : 0; $('bLead').classList.toggle('new', !!asks); $('nPals').hidden = !asks; $('nPals').textContent = asks; $('bPals').setAttribute('aria-label', asks ? `My friends, ${asks} waiting for your answer` : 'My friends');
    $('tLead').textContent = asks ? 'Friend request' : on() && A.rank && A.points ? `You’re number ${num(A.rank)}` : 'Who’s on top';
  }

  /* ---------- the leaderboard ---------- */
  let tab = 'best', asks = 0;
  const TABS = [['best', 'This week'], ['day', 'Today'], ['all', 'All time']], sums = () => tab !== 'day';
  function leaders(t = 'best') { g.quit(); tab = t; g.show('leaders'); tabs(); }
  const near = () => S().acct.near; // only friends, or everyone
  function tabs() { $('rankWho').innerHTML = [[0, 'Everyone'], [1, 'Friends']].map(([v, t]) => `<button data-v="${v}" aria-pressed="${!!v === near()}">${t}</button>`).join(''); $('rankTabs').innerHTML = TABS.map(([v, t]) => `<button data-v="${v}" aria-pressed="${v === tab}">${t}</button>`).join(''); standings(); }
  const wide = (art, text) => { const li = el('li', null, 'wide'), i = el('img'); i.alt = ''; li.append(i, el('span', text)); pose(i, art); return li; };
  const place = j => `Number ${num(j.me.rank)}${near() && j.of > 1 ? `\u00a0of\u00a0${num(j.of)}` : ''}`;
  function mine(j) {
    const A = S().acct, b = $('rankMe'), btn = $('rankGo'), wait = Object.keys(S().wins).length; let head, line; btn.hidden = on();
    if (!on() && near()) { head = 'Race your friends'; line = 'Sign up or log in to add friends and get a leaderboard of your own.'; }
    else if (!on()) { head = sums() ? wait ? `${num(Object.entries(S().wins).reduce((s, [i, w]) => s + worthOf(i, w), 0))} points waiting` : 'Put your name up here' : j?.me ? `Number ${num(j.me.rank)} so far` : 'Put your name up here'; line = 'Sign up or log in to join the leaderboard and keep your progress.'; }
    else if (sums()) { head = j?.me ? place(j) : tab === 'best' ? 'No points this week' : 'No points yet'; line = j?.me?.held ? 'Pepper is double-checking your score. Until then only you can see it.' : j?.me ? `${num(j.me.points)} points, ${num(j.me.levels)} ${j.me.levels === 1 ? 'level' : 'levels'} ${tab === 'best' ? 'counted' : 'solved'}` : 'Solve a level to get on the board.'; if (wait) line += `, ${num(wait)} more to count`; }
    else { head = j?.me ? place(j) : 'Not on this one yet'; line = j?.me ? j.me.held ? 'Pepper is double-checking your time. Until then only you can see it.' : `Your time is ${clock(j.me.total)}.` : 'Finish today’s nap to get a time.'; }
    $('rankH').textContent = head; $('rankP').textContent = line; b.style.setProperty('--f', on() ? '#f7b32f' : '#f7aecb'); pose($('rankCat'), on() ? 'trophy' : 'peek');
  }
  function person(r) { // a name on the overall board opens that player's cards
    if (!sums() && g.screen === 'leaders') return el('span', r.name, 'who'); const b = el('button', null, 'who'), c = r.fav && g.card(r.fav); if (c) b.append(c); b.append(el('span', r.name)); b.setAttribute('aria-label', `${r.name}, see how they’re doing`);
    b.onclick = async () => { audio.play('button'); if (b.disabled) return; b.disabled = true; const my = asks, at = g.screen; try { const j = await talk(`${API}?book=${encodeURIComponent(r.name)}`); if (my === asks && g.screen === at) { from = at; g.visit(j); } } catch (e) { if (my === asks && g.screen === at) toast(why(e), 4000); } b.disabled = false; }; return b;
  }
  let from = 'leaders'; // where another player's page was opened
  function alone() { const li = wide('yarn', S().acct.pals > 0 ? 'None of your friends are up here yet. Tell them to get going.' : 'Just you so far. Add a friend and race them.'), b = el('button', 'Add a friend', 'btn'); b.onclick = () => { audio.play('button'); pals.open(); }; li.append(b); return li; }
  async function standings() {
    const my = ++asks, k = dayKey(), box = $('rows'), live = () => my === asks && g.screen === 'leaders', slow = setTimeout(() => { if (live()) box.replaceChildren(wide('sleep', 'Waking Pepper up…')); }, 250); $('boardT').textContent = ''; mine(); const only = near();
    if (only && !on()) { clearTimeout(slow); return box.replaceChildren(wide('party', 'Only you and the friends you add, side by side.')); }
    try {
      if (S().post.id) await post(); if (on() && Object.keys(S().wins).length) await count(); if (!live()) return;
      const j = await talk(`${API}?day=${k}&span=${tab}${only ? '&of=friends' : ''}`); clearTimeout(slow); if (!live()) return; mine(j); if (on() && !j.me) refresh(); if (on() && tab === 'all' && !only) { Object.assign(S().acct, { rank: j.me?.rank || 0 }); show(); }
      box.replaceChildren(...j.rows.map(r => {
        const li = el('li', null, (sums() ? 'pts' : '') + (r.me ? ' me' : '')), n = el('b', num(r.rank), r.rank < 4 ? 'medal m' + r.rank : ''); li.append(n, person(r));
        if (sums()) li.append(el('small', `${num(r.levels)} ${r.levels === 1 ? 'level' : 'levels'}`), el('span', num(r.points))); else li.append(el('small', r.helps ? `+${clock(r.helps * 20000)}` : ''), el('span', clock(r.total))); return li;
      }));
      if (only && !j.rows.some(r => !r.me)) box.append(alone());
      else if (!j.rows.length) box.replaceChildren(wide('yarn', sums() ? 'Nobody is up here yet. Be the first.' : 'Nobody yet. Finish today’s nap and be the first.'));
      $('boardT').textContent = sums() ? (tab === 'best' ? `Your best ${WEEK_BEST} levels this week and all your dailies. It starts fresh every Monday. ` : 'Every level you have ever solved, and every daily. ') + 'Bigger boards are worth more. Each hint or wrong guess halves a level’s points, and the 8-ball leaves a quarter. Only your first solve counts. Dailies add up to 100.' : (S().daily[k]?.off ? 'Today’s time stayed on this device. A time only counts when you are online from the first tap to the last. ' : '') + (k < DEAR ? 'Each wrong guess, hint or find adds 20 seconds.' : 'Each wrong guess or hint adds 2 minutes, and the 8-ball 4.') + ' Time away from the puzzle counts too, up to 5 minutes.';
    } catch { clearTimeout(slow); if (live()) box.replaceChildren(wide('box', 'The leaderboard needs a connection. Everything else works without one.')); }
  }

  const pals = createFriends({
    api: !!API, $, audio, toast, pose, tap, buzz: g.buzz, board, why, on, person, quit: () => g.quit(), home: () => g.home(), join: then => open(null, then), leaders: () => { S().acct.near = true; leaders(); },
    get state() { return S(); }, get screen() { return g.screen; }, guest: () => g.guest(), show: id => id ? g.show(id) : show(),
  });
  const looks = createReview({ $, audio, toast, clock, board, why });
  tap('meR', () => { close(); g.quit(); g.show('review'); looks(); });

  /* ---------- signing in ---------- */
  // One patch of quilt per step, and Pepper reacts to what is being typed.
  let step = '', email = '', isNew = false, busy = false, resend = 0, after = null, either = null, sure = 0; // either: runs when the sheet closes, signed in or not
  const STEPS = {
    email: { f: '#f7b32f', cat: 'wave', h: 'Pepper says hi', p: 'Sign up or log in, and your levels, cards and streak follow you to any phone.', label: 'Your email', go: 'Send my code', note: 'New or coming back, it’s the same step. No password, and other players only ever see your nickname, your scores and your Pepper cards.' },
    code: { f: '#7fcbed', cat: 'mail', h: 'You’ve got mail', p: () => `Pepper carried 6 digits to ${email}`, label: 'The 6 digits', go: 'Let me in', note: 'Nothing there? Check the junk folder.' },
    name: { f: '#f7aecb', cat: 'hat', h: 'What should we call you?', p: 'This is the name on the leaderboard.', label: 'Your nickname', go: 'That’s me' },
    party: { f: '#bfda4b', cat: 'party', h: () => `Hi, ${S().me.name}!`, p: () => isNew ? 'Your progress is safe with Pepper now.' : 'Welcome back. Everything you’ve done is here.', go: 'Let’s play' },
    me: { f: '#ab9df0', cat: 'trophy', h: () => S().me.name || 'My account', p: () => S().acct.email, go: 'See the leaderboard' },
  };
  const cat = $('meCat'), input = $('meIn'), stage = $('stage'), val = v => typeof v === 'function' ? v() : v;
  const hop = (k = 1) => { if (!calm.matches) cat.animate([{ transform: 'none' }, { transform: `scale(${1 + .05 * k},${1 - .07 * k})` }, { transform: `translateY(${-7 * k}%) scale(${1 - .03 * k},${1 + .05 * k})` }, { transform: 'none' }], { duration: 300, easing: 'ease-out' }); };
  const face = (name, k) => { if (cat.dataset.pose === name) return; pose(cat, name); hop(k); };
  function confetti() {
    if (calm.matches) return; const cols = ['#f7b32f', '#f57c6e', '#7fcbed', '#fff6e0', '#ab9df0', '#dc2f45'];
    for (let i = 0; i < 26; i++) { const b = el('i', null, 'bit'), a = Math.random() * 6.28, r = 90 + Math.random() * 130; b.style.background = cols[i % 6]; stage.append(b); b.animate([{ transform: 'translate(0,0) scale(.4)', opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r * .7 - 50}px) rotate(${r * 3}deg)`, opacity: 1, offset: .55 }, { transform: `translate(${Math.cos(a) * r * 1.2}px,${Math.sin(a) * r * .7 + 130}px) rotate(${r * 6}deg)`, opacity: 0 }], { duration: 1100 + Math.random() * 500, easing: 'cubic-bezier(.15,.7,.4,1)' }).finished.then(() => b.remove(), () => b.remove()); }
  }
  function go(to) {
    step = to; const T = STEPS[to], asks = !!T.label, order = ['email', 'code', 'name'], at = to === 'party' ? 3 : order.indexOf(to); $('dMe').dataset.step = to; stage.style.setProperty('--f', T.f); cat.style.setProperty('--x', '0%');
    $('meH').textContent = val(T.h); $('meP').textContent = val(T.p); $('meGo').textContent = T.go; $('meNote').textContent = T.note || ''; $('meNote').hidden = !T.note; $('meErr').textContent = '';
    $('steps').hidden = to === 'me' || (at > 1 && !isNew); $('steps').innerHTML = order.map((_, i) => `<i class="${i < at ? 'y' : i === at ? 'at' : ''}"></i>`).join('');
    $('meAsk').hidden = !asks; $('meL').textContent = T.label || ''; $('digits').hidden = to !== 'code'; input.value = to === 'email' ? email : to === 'name' ? S().me.name : '';
    Object.assign(input, { type: to === 'email' ? 'email' : 'text', inputMode: to === 'email' ? 'email' : to === 'code' ? 'numeric' : 'text', autocomplete: to === 'email' ? 'email' : to === 'code' ? 'one-time-code' : 'nickname', maxLength: to === 'email' ? 200 : to === 'code' ? 7 : 14, autocapitalize: to === 'name' ? 'words' : 'off', placeholder: to === 'email' ? 'you@example.com' : '' });
    $('meMore').hidden = !['code', 'me'].includes(to); $('meA').hidden = false; $('meC').hidden = to !== 'me'; $('meR').hidden = to !== 'me' || !boss; sure = 0;
    if (to === 'code') { $('meA').textContent = 'Use another email'; $('meB').textContent = 'Send a new code'; }
    if (to === 'me') { $('meA').textContent = 'Change nickname'; $('meB').textContent = 'Sign out'; $('meC').textContent = 'Delete my account'; }
    digits(); pose(cat, T.cat); if (!calm.matches) stage.animate([{ transform: 'rotateX(80deg) scale(.94)' }, { transform: 'rotateX(-10deg) scale(1.02)', offset: .6 }, { transform: 'none' }], { duration: 340, easing: 'ease-out' });
    if (asks) input.focus({ preventScroll: true }); else $('meGo').focus({ preventScroll: true });
    if (to === 'party') { audio.play('win'); g.buzz([20, 50, 40]); confetti(); setTimeout(() => step === 'party' && hop(1.4), 350); }
  }
  function digits() { const v = input.value.replace(/\D/g, '').slice(0, 6); $('digits').replaceChildren(...Array.from({ length: 6 }, (_, i) => el('i', v[i] || '', i === v.length ? 'at' : v[i] ? 'y' : ''))); }
  function wrong(t) { $('meErr').textContent = t; if (step === 'code') { input.value = ''; digits(); } face('puzzled'); audio.play('wrong'); g.buzz([30, 40, 30]); if (!calm.matches) $('meAsk').animate([{ transform: 'none' }, { transform: 'translateX(-9px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(-5px)' }, { transform: 'none' }], { duration: 300 }); input.focus({ preventScroll: true }); }
  input.addEventListener('input', () => {
    $('meErr').textContent = ''; const n = input.value.length;
    if (step === 'email') { face(n ? 'peek' : 'wave'); cat.style.setProperty('--x', Math.min(9, n * .75 - 9) * !!n + '%'); }
    if (step === 'code') { digits(); const d = input.value.replace(/\D/g, '').length; face(d ? 'shy' : 'mail'); if (d) audio.play('tap', { step: d - 1 }); if (d === 6) submit(); }
    if (step === 'name' && n) hop(.5);
  });
  async function submit() {
    if (busy) return; const v = input.value.trim(), to = step; if (to === 'party') { close(); return either ? 0 : after ? after() : g.home(); } if (to === 'me') { close(); return leaders(); }
    if (!v) return wrong(to === 'email' ? 'Type your email first.' : to === 'code' ? 'Type the 6 digits from the email.' : 'Type a nickname first.');
    busy = true; const b = $('meGo'), text = b.textContent; b.textContent = to === 'email' ? 'Sending…' : 'One moment…'; b.disabled = true; let next = '';
    try {
      if (to === 'email') { await mailCode(v); email = v; resend = Date.now() + 30000; next = 'code'; audio.play('place', { step: 2, of: 6 }); }
      else if (to === 'code') { const j = await account({ do: 'enter', email, otp: v, key: S().me.key || undefined }); isNew = j.isNew || !j.name; S().acct.rev = -1; S().me.key = ''; S().dealt = {}; heard = { id: '', k: 0 }; seen.clear(); take(j); S().acct.dirty = true; saveNow(); g.labels(); sync(); count().then(show); filledFor = ''; fill(); next = j.name ? 'party' : 'name'; }
      else { S().me.name = (await account({ do: 'name', name: v })).name; saveNow(); show(); next = isNew ? 'party' : 'me'; audio.play('star', { step: 2 }); }
    } catch (e) { wrong(why(e)); }
    busy = false; b.disabled = false; b.textContent = text; if (next && $('dMe').open) go(next); else if (next && next !== 'code') show();
  }
  $('meForm').addEventListener('submit', e => { e.preventDefault(); submit(); });
  const close = () => { if ($('dMe').open) $('dMe').close(); };
  function open(then, whatever) { if (!API) return; after = then || null; either = whatever || null; isNew = false; if (!$('dMe').open) $('dMe').showModal(); fit(); if (!on()) human(); go(on() ? S().me.name ? 'me' : 'name' : 'email'); if (on()) { if (!S().me.name) isNew = true; refresh().then(() => { $('meR').hidden = step !== 'me' || !boss; }); } }
  $('dMe').addEventListener('close', () => { step = ''; input.blur(); show(); if (g.screen === 'leaders') standings(); const f = either; either = null; f?.(); });
  tap('meA', () => { if (step === 'code') go('email'); else { isNew = false; go('name'); } });
  tap('meB', async () => {
    if (busy) return; busy = true;
    try {
      if (step === 'code') { const s = Math.ceil((resend - Date.now()) / 1000); if (s > 0) $('meErr').textContent = `You can ask for another in ${s} seconds.`; else { await mailCode(email); resend = Date.now() + 30000; $('meErr').textContent = 'A new code is on its way.'; face('mail'); } }
      else { await post(); await count(); S().acct.dirty = true; await sync(); if (S().acct.dirty) throw new Error(); await account({ do: 'out' }); leave('Signed out. Your progress is waiting on your account.'); }
    } catch (e) { $('meErr').textContent = why(e); } busy = false;
  });
  tap('meC', async () => {
    if (busy) return; if (!sure) { sure = 1; $('meC').textContent = 'Tap again to delete everything for good'; face('puzzled'); return; } busy = true;
    try { await account({ do: 'delete' }); leave('Your account, score and progress are gone.', true); } catch (e) { $('meErr').textContent = why(e); } busy = false;
  });
  function leave(t, gone) { boss = false; clearTimeout(soon); seen.clear(); S().acct.on = false; close(); g.reset(gone ? '' : tagOf(S().acct.email)); show(); toast(t, 4500); }
  // Phones draw the keyboard over the page, so the sheet follows the part that is still visible.
  const vv = window.visualViewport; function fit() { if (!vv || !$('dMe').open) return; const s = $('dMe').style; s.height = vv.height + 'px'; s.top = vv.offsetTop + 'px'; $('dMe').classList.toggle('small', vv.height < 560); }
  vv?.addEventListener('resize', fit); vv?.addEventListener('scroll', fit);

  if (API) {
    $('bMe').hidden = $('bLead').hidden = false; $('menu').classList.add('api'); tap('bMe', () => on() && S().me.name ? g.stats() : open()); tap('bLead', () => leaders()); tap('rankGo', () => open(() => leaders(tab)));
    $('rankTabs').onclick = e => { const v = e.target.closest('button')?.dataset.v; if (v) { audio.play('tap'); tab = v; tabs(); } };
    $('rankWho').onclick = e => { const v = e.target.closest('button')?.dataset.v; if (v) { audio.play('tap'); S().acct.near = v === '1'; save(); tabs(); } };
    addEventListener('online', all); document.addEventListener('visibilitychange', () => { if (document.hidden) all(); else refresh(); }); show(); setTimeout(refresh, 1500); setTimeout(() => { refill(); repack(); }, 2500);
  }
  return { api: !!API, on, fill, packs, begin, dealt, deal, tell, post, watch, scores, solved, changed, leaders, back: () => from === 'friends' ? pals.open() : leaders(tab), pal: name => pals.badge(name), linked: () => !!API && pals.linked(), invited: () => API ? pals.arrive() : null, open, refresh, show, forget: () => S().me.key && board({ do: 'leave' }).catch(() => { }) };
}
