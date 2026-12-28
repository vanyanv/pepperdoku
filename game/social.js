// The friends table, a player's page, everything Pepper has counted, who asks to be friends, and the page where the leaderboard is looked after.
// Nicknames come from other players: they go through esc() or textContent, always.
import { E } from './engine.js';
import { people } from './account.js';
import { cards } from './collection.js';
import { PLAIN, item } from './data.js';
import { TITLES, longest, nextTitle, titleOf } from './ranks.js';
import { DEAR, WEEK_BEST } from './points.js';
import * as ui from './ui.js';
import { marks } from './album.js';
import { postcard } from './postcard.js';
import { join, num, owned, sure, typed, frame, wait, oops } from './signin.js';
const { $, VIEW, INK, go, home, sheet, closeSheet, row, toast, feel, each, esc, pep, cat, some, headOf, onShow } = ui;

const clock = ms => { const s = Math.floor(ms / 1000); return `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; };
const outfit = id => { const o = item(id); return o?.outfit ? o : PLAIN; }, CARD = id => { const c = item(String(id).replace('*', '')); return c?.outfit ? null : c; }, here = id => ui.cur.id === id;
const wears = r => outfit(r?.wear).id, signedIn = () => people.on() && !!E.S.me.name;
const fail = e => { feel('error', 1); toast(people.why(e), 4500); };
/** Runs one request for a button that was pressed: it goes quiet meanwhile, and a mistake is said at the top. */
async function press(b, fn) { if (b.getAttribute('aria-disabled') === 'true') return; b.setAttribute('aria-disabled', 'true'); try { await fn(); } catch (e) { fail(e); } if (b.isConnected) b.removeAttribute('aria-disabled'); }

/* ---------- the table ---------- */
const SPANS = [['best', 'Week'], ['day', 'Today'], ['all', 'All time']], kept = new Map(); // kept: the last answer for each table, so coming back to one shows something at once
let span = 'best', asked = 0, spot = 0;
let once = null; onShow(id => { if (id !== 'table') once = null; }); // the side a link asked for, for this visit only
/** Somebody with friends starts on their side, until they pick the other one. near: how 2.7 and older kept that pick. */
const wants = () => { const A = E.S.acct; return once ?? (A.side ? A.side === 'friends' : A.near || A.pals > 0); }, near = () => people.on() && !people.young() && wants(), key = () => `${span}|${near()}|${E.S.acct.email}`;
const place = me => `${num(me.rank)}${['th', 'st', 'nd', 'rd'][me.rank % 100 > 10 && me.rank % 100 < 14 ? 0 : me.rank % 10] || 'th'}`;
function standing(j) { // the line in the slab
  const w = people.waiting(), more = w.levels ? ` ${some(w.levels, 'level')} still to count.` : '';
  if (people.young()) return 'These are other players. Your own page is under More.';
  if (!people.on()) return span !== 'day' && w.points ? `${some(w.points, 'point')} waiting for you. Sign up to put them up here.` : 'Sign up to join in and race your friends.';
  if (!j) return 'Waking Pepper up…'; const me = j.me;
  if (j.off) return 'Today’s time stayed on this device. It counts when you’re online from the first tap to the last.';
  if (!me) return span === 'day' ? 'Finish today’s board to get on this one.' : `Solve a level to get on this one.${more}`;
  if (me.held) return 'Pepper is double-checking your score. Until then only you can see it.';
  return span === 'day' ? `You are ${place(me)} with ${clock(me.total)}.` : `You are ${place(me)} with ${some(me.points, 'point')}.${more}`;
}
const line = r => { const me = r.me, day = span === 'day'; return `<li class="${me ? 'me' : ''}"><button data-n="${esc(r.name)}" aria-label="${num(r.rank)}. ${esc(r.name)}${me ? ', you' : ''}, ${day ? clock(r.total) : some(r.points, 'point')}"><span><i class="${r.rank > 999 ? 'far' : ''}">${num(r.rank)}</i><img src="${headOf(me ? cards.wear : wears(r))}" alt="" loading="lazy" decoding="async"><b>${esc(r.name)}</b><em>${day ? clock(r.total) : num(r.points)}</em></span></button></li>`; }; // the <span>: what slides in is one piece and not four
const frames = n => new Promise(r => { const f = () => n-- > 0 ? requestAnimationFrame(f) : r(); f(); });
/** Resolves when the screen has stopped sliding in, and the one under it is away. What takes the browser long waits for that. */
const settled = async s => { const a = s.getAnimations(); if (a.length) { await Promise.all(a.map(a => a.finished.catch(() => { }))); await frames(3); } };
// A long list is drawn in boxes of five rows, your own row outside them so it can stick to the edge. What is in sight comes at once. The other boxes stand empty at their size and are filled one every other frame, up to three screens ahead of the finger, and the rest one after the other (a screen reader wants them all). All of them right away was a second in which nothing else ran smoothly.
/** A moment, or until somebody scrolls. */
const scrolls = e => new Promise(r => { e.addEventListener('scroll', r, { once: true, passive: true }); setTimeout(() => { e.removeEventListener('scroll', r); r(); }, 150); });
const BOX = 5, ROW = 87; let todo = [], filling = 0; // ROW: the height in social.css with its line. todo: the rows of the empty boxes, in order
function boxes(l, few) { // few: only the first box, where nothing is sliding in that should be full already
  todo = []; const g = []; for (const r of l) if (r.me) g.push(r); else if (g.at(-1)?.length < BOX) g.at(-1).push(r); else g.push([r]);
  let y = 0; return g.map(x => { if (x.me) { y += ROW; return line(x); } const at = y; y += x.length * ROW; const now = at < (few && !spot ? 1 : spot + innerHeight) && y > spot - ROW; if (!now) todo.push(x); return `<div class="g" style="--n:${x.length}">${now ? x.map(line).join('') : ''}</div>`; }).join('');
}
async function fill(s) {
  const my = ++filling, ol = s.querySelector('ol'), H = innerHeight, live = () => my === filling && here('table'), e = ol.querySelectorAll('.g:empty'); let rest = todo.map((l, i) => ({ l, e: e[i] })), calm = false; todo = []; if (!rest.length) return; await settled(s);
  const near = n => rest.filter(({ e, l }) => { const y = e.offsetTop - ol.offsetTop; return y < spot + H * n && y + l.length * ROW > spot - H * (n - 1); }), put = l => { for (const g of l) g.e.innerHTML = g.l.map(line).join(''); rest = rest.filter(g => !l.includes(g)); };
  while (rest.length) {
    await frames(2); if (!live()) return; const seen = near(1.2); if (seen.length) { const l = seen.slice(0, calm ? 9 : 1); put(l); l.forEach(g => ui.names(g.e)); continue; } if (!calm) { calm = true; await new Promise(r => setTimeout(r, 400)); continue; } // what can't be seen waits until everything else has come in
    const close = near(3)[0], next = close || rest[0]; put([next]); ui.names(next.e, ol.querySelector('b')); if (!close) await scrolls(ol);
  }
}
const says = (n, t, extra = '') => `<li class="says">${cat(n, 50, 0)}<p>${t}</p>${extra}</li>`;
function rows(j, few) {
  if (!j) return ''; const l = [...j.rows]; if (j.me && !l.some(r => r.me) && signedIn()) l.push({ ...j.me, name: E.S.me.name, me: true }); // further down than the list goes
  const alone = near() && !l.some(r => !r.me); return boxes(l, few) + (alone ? says('box', people.me().pals ? 'None of your friends are up here yet. Tell them to get going.' : 'Just you so far. Add a friend and race them.') : !l.length ? says('yarn', people.young() ? 'Nobody is up here yet.' : span === 'day' ? 'Nobody yet. Finish today’s board and be the first.' : 'Nobody is up here yet. Be the first.') : '') + '<li class="how"><button data-how>How points work</button></li>';
}
/** when: 'best', 'day' or 'all', for a button that promises one of them. */
VIEW.table = (when, side) => {
  if (side) once = side === 'friends';
  if (when && when !== span) { span = when; spot = 0; }
  const young = people.young(), on = people.on(), n = on ? people.me().asks : 0, out = !on && !young && wants(), j = kept.get(key()), mine = near() || out;
  return { ink: 'tomato', cls: 'list-on', title: mine ? 'Friends' : 'Everyone', note: standing(j), back: () => home(5),
    body: `<div class="table">${young ? '' : `<div class="seg" role="group" aria-label="Who">${['Friends', 'Everyone'].map((t, i) => `<button data-side="${i}" aria-pressed="${!mine === !!i}">${t}</button>`).join('')}</div>`}<div class="seg" role="group" aria-label="When">${SPANS.map(([k, t]) => `<button data-span="${k}" aria-pressed="${span === k}">${t}</button>`).join('')}</div><ol tabindex="-1">${out ? says('party', 'Only you and the friends you add, side by side. Sign up or log in first.') : rows(j)}</ol></div>`,
    acts: young ? [['Play', () => home(0), 'go']] : on ? [...(people.duels ? [['1v1', () => go('rivals'), 'go']] : []), ['Add a friend', invite, people.duels ? '' : 'go'], [n ? `${num(n)} asking` : 'Requests', () => go('asks')]] : [['Sign up or log in', () => join(() => go('table'), () => go('table')), 'go']],
    wire: s => {
      each(s, '[data-side]', e => { once = null; E.S.acct.side = e.dataset.side === '0' ? 'friends' : 'all'; E.save(); turn(s); }); each(s, '[data-span]', e => { span = e.dataset.span; turn(s); });
      const ol = s.querySelector('ol'); ol.onscroll = () => { spot = ol.scrollTop; }; if (spot) ol.scrollTop = spot; wireRows(s); fill(s); if (out) asked++; else load(s);
    } };
};
/** Another list on the same screen. In place, because go() would ignore the next tap for a moment, and somebody who looks around taps quickly. */
function turn(s) {
  feel('selection'); if (spot) s.querySelector('ol').scrollTop = 0; spot = 0; const v = VIEW.table(), t = document.createElement('div'); t.innerHTML = v.body;
  t.querySelectorAll('.seg button').forEach((b, i) => s.querySelectorAll('.seg button')[i].setAttribute('aria-pressed', b.getAttribute('aria-pressed')));
  s.querySelector('ol').replaceChildren(...t.querySelector('ol').childNodes); s.querySelector('.slab b').textContent = v.title; s.querySelector('.slab i').textContent = v.note; ui.refit(s, true); v.wire(s);
}
function wireRows(s) { s.querySelector('ol').onclick = e => { const b = e.target.closest('[data-n],[data-how]'); if (b) b.dataset.n == null ? how() : who(b.dataset.n, () => go('table')); }; }
async function load(s) {
  const my = ++asked, k = key(), ol = s.querySelector('ol'), live = () => my === asked && here('table') && k === key(), slow = kept.has(k) ? 0 : setTimeout(() => { if (live()) ol.innerHTML = says('curl', 'Waking Pepper up…'); }, 250);
  if (people.on() && !people.known() && signedIn()) people.pals().catch(() => { }); // the link for "Add a friend", fetched ahead: phones only share right after a tap
  try { const j = await people.standings(span, near()); clearTimeout(slow); if (!live()) return; const same = kept.has(k) && JSON.stringify(kept.get(k)) === JSON.stringify(j), note = s.querySelector('.slab i'); kept.set(k, j); await settled(s); if (!live()) return; // the same list again stays as it is
    if (!same) { const at = spot; ol.innerHTML = rows(j, true); if (at) ol.scrollTop = at; ui.names(ol); fill(s); await frames(1); if (!live()) return; } if (note.textContent !== standing(j)) { note.textContent = standing(j); ui.roomy(s); } }
  catch (e) { clearTimeout(slow); if (!live()) return; const say = e.told ? esc(e.message) : 'The leaderboard needs a connection. Everything else works without one.'; if (kept.has(k)) return toast(people.why(e), 4000); ol.innerHTML = says('box', say, '<button data-again>Try again</button>'); s.querySelector('.slab i').textContent = 'Pepper couldn’t fetch the list.'; each(s, '[data-again]', () => { ol.innerHTML = ''; s.querySelector('.slab i').textContent = standing(); load(s); }); }
}
const how = () => sheet(`<h2 class="ask2">How points work</h2><p>${span === 'day' ? `The fastest find of today’s board. Each wrong guess or hint adds ${E.dayKey() < DEAR ? '20 seconds' : '2 minutes, and Find Pepper 4'}. Time away from the board counts too, up to 5 minutes. A time only counts when you’re online from the first tap to the last.` : `${span === 'best' ? `Your best ${WEEK_BEST} levels this week and all your dailies. It starts fresh every Monday.` : 'Every level you have ever solved, and every daily.'} Bigger boards are worth more. The first wrong guess takes a fifth of a level’s points. Each one after that halves them, and so does a hint. Find Pepper leaves a quarter. Only your first solve counts. Dailies add up to 100.`}</p>${row('n', 'Got it', '', 'go')}`, { n: closeSheet });
E.on('people', () => { kept.forEach((_, k) => { if (!k.endsWith('|' + E.S.acct.email)) kept.delete(k); }); if (here('table') && $('#sheet').hidden) { const b = $('#table .acts button:last-child'), n = people.me().asks; if (b && people.on()) b.textContent = n ? `${num(n)} asking` : 'Requests'; } else if (here('asks') && !working) go('asks'); });

/* ---------- a player's page ---------- */
/** Your own numbers. With an account, the server's count of first solves; without one, the stars kept on this device. */
function own() {
  const s = E.S, on = people.on(), m = people.me(), here = [3, 2, 1].map(k => Object.values(s.stars).filter(v => v === k).length), sent = [m.how.perfect || 0, m.how.one || 0, m.how.more || 0], how = on && sent.some(Boolean) ? sent : here, all = how.reduce((a, b) => a + b);
  return { me: true, on, name: s.me.name || 'You', how, some: on && s.lvl > all, naps: s.naps, rank: on && m.points && s.me.name ? m.rank : 0, points: m.points, levels: s.lvl, streak: Math.max(longest(Object.keys(s.daily)), E.streak()), rush: s.rush.best, endless: s.endless.won, cards: owned(), wear: cards.wear, favs: cards.fav() }; // levels played offline, or before the account, may not be counted
}
const theirs = j => ({ on: true, name: String(j.name), how: [j.how?.perfect || 0, j.how?.one || 0, j.how?.more || 0], naps: j.naps || 0, rank: j.rank || 0, points: j.points || 0, levels: j.levels || 0, streak: j.streak || 0, rush: j.rush || 0, cards: Object.keys(j.found || { ...j.own, ...j.shiny }).filter(CARD).length, wear: wears(j), favs: (j.card || j.fav || '').split(' ').filter(Boolean), has: j.found || { ...j.own, ...j.shiny } });
const three = p => (p.favs || []).map(CARD).filter(Boolean).slice(0, 3);
const tiny = c => `<button class="kard sm r${c.r}" data-c="${c.id}" aria-label="${esc(c.name)}"><span class="pic"><img src="t/${c.id}.webp" alt="" decoding="async"></span><span class="band">${marks(c.r)}</span></button>`;
let looking = 0;
/** Opens somebody's page: at once with their name, and the rest when it is here. */
export async function who(name, back = () => go('table')) {
  if (name === E.S.me.name && signedIn()) return go('who', null, back); const my = ++looking; go('who', { name }, back);
  const live = () => my === looking && here('who'); if (people.on() && !people.known() && signedIn()) people.pals().then(() => live() && $('#sheet').hidden && got && go('who', got, back), () => { }); let got = null;
  try { got = theirs(await people.book(name)); if (live()) go('who', got, back); } catch (e) { if (live()) { back(); toast(people.why(e), 4000); } }
}
/** Without a player it is your own page: what your friends see. */
VIEW.who = (p = null, back = () => home()) => {
  const mine = !p || p.me; if (mine) p = own(); const there = !!p.how, o = outfit(p.wear), n = esc(p.name), k = mine ? '' : people.is(p.name), title = there ? titleOf(p.how[0]).name : 'One moment…', f = there ? three(p) : [];
  const facts = there ? [[num(p.how.reduce((a, b) => a + b) || p.levels), 'levels solved'], [num(p.streak), 'best day streak'], [num(p.how[0]), 'perfect boards']] : [];
  const again = () => go('who', p, back), ask = b => { if (!signedIn()) return join(again, again); press(b, async () => { const r = await (k === 'asks' ? people.answer(p.name, true) : people.ask(p.name)); if (here('who')) again(); met(k === 'asks' ? { name: p.name, now: true } : r); }); };
  const numbers = ['Numbers', () => go('stats', mine ? null : p, again)], more = ['More', () => sheet(`<h2 class="ask2">${n}</h2>${k === 'friend' ? (people.duels ? row('num', 'Numbers') : '') + row('near', 'The table', 'You and your friends') + row('drop', 'Remove', 'As a friend') : ''}${row('rep', 'Report')}${row('hide', 'Hide', 'For both of you')}${row('n', 'Never mind', '', 'go')}`, { n: closeSheet, num: () => { closeSheet(); go('stats', p, again); }, near: () => { closeSheet(); go('table', null, 'friends'); }, drop: () => remove(p.name, back), rep: () => report(p.name), hide: () => hide(p.name) })];
  return { ink: mine || there ? o.ink : 'tomato', cls: 'player', title, back,
    note: mine ? p.on ? 'This is what other players see.' : 'Only you can see this page.' : !there ? 'Pepper is fetching their page.' : k === 'friend' ? `${n} is your friend. ${some(p.points, 'point')} so far.` : k === 'sent' ? `${n} has to say yes first.` : k === 'asks' ? `${n} wants to be friends.` : `${p.rank ? `${place(p)} of everyone, with ` : ''}${some(p.points, 'point')}.`,
    body: `<div class="page"><div class="hero"><span class="fit"><span>${n}</span></span>${pep(o.id)}</div><div class="facts ${f.length ? '' : 'alone'}"><dl>${facts.map(([a, b]) => `<div><dt>${b}</dt><dd>${a}</dd></div>`).join('')}</dl>${f.length ? `<div class="fan">${f.map(tiny).join('')}</div>` : mine ? '<button class="pickfav" data-pick>Pick three favorite cards</button>' : ''}</div></div>`,
    acts: mine ? [['Change outfit', () => go('wardrobe'), 'go'], numbers, ['My cards', () => go('album')]] : !there ? [['One moment…', () => { }, 'go off']] : people.young() || k === null ? [numbers, more] : k === 'friend' ? people.duels ? [['1v1', () => go('rivals', p.name), 'go'], ['Their cards', () => go('theirs', p, again)], more] : [['Their cards', () => go('theirs', p, again), 'go'], numbers, more] : [[k === 'sent' ? 'Asked' : k === 'asks' ? 'Yes, friends' : 'Ask to be friends', ask, k === 'sent' ? 'go off' : 'go'], numbers, more],
    wire: s => { each(s, '[data-c]', e => mine ? go('one', e.dataset.c, () => go('who', null, back)) : toast(CARD(e.dataset.c).name)); each(s, '[data-pick]', () => go('album')); } };
};
const met = j => { feel('success', 1); toast(j.now ? `You and ${j.name} are friends now.` : `Pepper is off to ask ${j.name}.`, 4000); };
const remove = (name, back) => sure(`Remove ${esc(name)} from your friends?`, `${esc(name)} won’t be told.`, 'Remove', 'Keep', async () => { await people.drop(name); back(); toast('Removed.'); }, 'sure');
const report = name => { const send = what => async b => press(b, async () => { await people.report(name, what); closeSheet(); toast('Thank you. A person will take a look.', 4000); }); sheet(`<h2 class="ask2">What’s wrong?</h2>${row('name', 'The name is rude')}${row('else', 'Something else')}${row('n', 'Never mind', '', 'go')}`, { name: send('name'), else: send('other'), n: closeSheet }); };
const hide = name => { people.hide(name); kept.clear(); go('table'); toast(`${name} is hidden. You can undo that in Settings.`, 4000); };

/* ---------- everything Pepper has counted ---------- */
const SIZES = '5556666666777777777777777777777788878888788887888'; // the boards of levels 1 to 49: their best times are older than the list of quickest times
function quickest() { const F = {}, add = (n, ms) => { if (n >= 5 && n <= 12 && Number.isFinite(ms) && ms > 0) F[n] = Math.min(ms, F[n] ?? 1e12); }; for (const n in E.S.fast) add(+n, E.S.fast[n]); [...SIZES].forEach((n, i) => { if (!(n in E.S.fast)) add(+n, E.S.best[i]); }); return Object.entries(F); }
function remarks(p, quick) {
  const [a, b, c] = p.how, all = a + b + c, times = n => n === 1 ? 'once' : `${num(n)} times`, n = esc(p.name); if (!p.me) return [`${n} has found me ${times(p.naps)}.`, a ? `${some(a, 'level')} without any help. Not bad at all.` : 'We’re still getting to know each other.'];
  return [!all ? 'We haven’t played yet. I’ll go and hide.' : a / all >= .9 && a > 9 ? 'You hardly ever need help. I should hide better.' : a / all >= .6 ? `You found me without help ${times(a)}. I’m impressed.` : 'You’re getting warmer. I’ll be napping right here.',
    p.naps && `${some(p.naps, 'nap')}, all interrupted by you.`, quick.length && `Your quickest find took ${clock(Math.min(...quick.map(q => q[1])))}. I had barely closed my eyes.`, p.rush ? `${some(p.rush, 'board')} in one Rush. I need a lie-down.` : 'You haven’t tried Rush yet. I’ll run if you will.', p.streak > 2 && `${num(p.streak)} days in a row at best. I set my clock by you.`].filter(Boolean);
}
VIEW.stats = (p = null, back = () => go('who')) => {
  const mine = !p || p.me; if (mine) p = own(); const [a, b, c] = p.how, all = a + b + c, pc = all ? Math.floor(a / all * 100) : 0, up = nextTitle(a), quick = mine ? quickest() : [], says = remarks(p, quick), o = outfit(p.wear), l = (t, v, small = '') => `<div class="line two2"><span>${t}${small ? `<small>${small}</small>` : ''}</span><b>${v}</b></div>`;
  const T = Date.parse(E.dayKey()), days = mine ? Array.from({ length: 14 }, (_, i) => { const k = new Date(T - (13 - i) * 864e5).toISOString().slice(0, 10), d = E.S.daily[k]; return { d: d && Number.isFinite(d.ms) ? d : null, at: new Date(k).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }) }; }) : [], got = days.filter(x => x.d).map(x => x.d.ms), top = Math.max(...got, 1);
  const tell = ({ d, at }) => `${at}: ${d ? `${clock(d.ms)}, ${d.stars > 2 ? 'perfect' : 'with a slip or help'}` : 'not played'}`;
  return { ink: o.ink, cls: 'sign', title: titleOf(a).name, note: says[0], back,
    body: `<div class="list plain"><button class="acchead" data-cat aria-label="Hear what Pepper says" style="--c:${INK(o.ink)}"><span class="fit"><span>${pc}%</span></span>${pep(o.id)}</button>
      ${l('Perfect', num(a), all ? `Of ${num(all)} ${p.some ? 'counted ' : ''}${all === 1 ? 'level' : 'levels'}, with no slips, hints or finds` : 'Solve a level with no slips, hints or finds')}<div class="part" aria-hidden="true">${all ? [a, b, c].map((n, i) => n ? `<i class="w${i}" style="flex:${n}"></i>` : '').join('') : ''}</div>${l('One slip or hint', num(b))}${l('More help', num(c))}
      ${mine ? `<p class="fine">${up ? `${some(up.at - a, 'more perfect board', 'more perfect boards')} and Pepper makes you ${up === TITLES.at(-1) ? '' : 'a '}${up.name}.` : 'That’s the top title. Pepper is saving you the warm spot.'}</p>` : ''}
      ${l('Naps found', num(p.naps))}${p.on ? l('Place', p.rank ? num(p.rank) : 'None yet', 'Among everyone, all time') + l('Points', num(p.points)) : l('Levels done', num(p.levels))}${mine ? l('Endless boards', num(p.endless)) : ''}${l('Best day streak', num(p.streak))}${l('Best Rush', num(p.rush))}${mine ? `<button class="line two2" data-album><span>Cards</span><b>${num(p.cards)}</b></button>` : l('Cards', num(p.cards))}
      ${mine ? `<h2 class="part-h">Daily, the last 14 days</h2><div class="days">${days.map((x, i) => `<button data-i="${i}" class="${x.d ? x.d.stars > 2 ? 'p' : 'y' : ''}" aria-label="${tell(x)}"><i style="height:${x.d ? Math.max(8, x.d.ms / top * 100) : 3}%"></i></button>`).join('')}</div><p class="fine" data-day role="status">${got.length ? `${got.length} of 14 days. Best ${clock(Math.min(...got))}${got.length > 1 ? `, on average ${clock(got.reduce((x, y) => x + y) / got.length)}` : ''}.` : 'None in the last 14 days. There’s a new one every day.'}</p>` : ''}
      ${quick.length ? `<h2 class="part-h">Your quickest finds</h2>${quick.map(([n, ms]) => l(`${n} by ${n}`, clock(ms))).join('')}` : ''}</div>`,
    wire: s => { let i = 0; const note = s.querySelector('.slab i'), chart = s.querySelector('.days'); if (chart) chart.scrollLeft = 1e4; /* today first */ each(s, '[data-cat]', () => { i = (i + 1) % says.length; note.innerHTML = says[i]; feel('selection', 1); ui.roomy(s); }); each(s, '[data-album]', () => go('album')); each(s, '[data-i]', (e, i) => { s.querySelector('[data-day]').textContent = tell(days[i]); s.querySelectorAll('[data-i]').forEach((b, k) => b.setAttribute('aria-pressed', k === i)); feel('selection'); }); if (mine && people.on() && !stale) { stale = true; people.refresh(); setTimeout(() => { stale = false; }, 20000); } } };
};
let stale = false;

/* ---------- who asks ---------- */
let working = false;
VIEW.asks = () => {
  if (!signedIn()) { setTimeout(() => join(() => go('asks'), () => go('table'))); return null; } const j = people.known(), n = j?.asks.length || 0, off = people.hiddenNames();
  const act = (b, fn, t) => press(b, async () => { working = true; try { await fn(); } finally { working = false; } if (here('asks')) go('asks'); toast(t); });
  return { ink: 'paper', cls: 'sign', title: !j ? 'One moment…' : n ? `${num(n)} asking` : 'All answered', note: 'Nobody becomes a friend until you say yes.', back: () => go('table'),
    body: `<div class="list plain">${n ? j.asks.map((name, i) => `<div class="ask" style="--c:${INK(['marigold', 'cobalt', 'pink', 'leaf'][i % 4])}">${pep(wears({ wear: j.wears.get(name) })).replaceAll('<img ', i > 2 ? '<img loading="lazy" decoding="async" ' : '<img ')}<p><b>${esc(name)}</b> wants to be friends</p><div><button data-y="${esc(name)}" aria-label="Yes to ${esc(name)}">Yes</button><button data-x="${esc(name)}" aria-label="No thanks, ${esc(name)}">No thanks</button></div></div>`).join('') : `<div class="ask" style="--c:${INK('leaf')}">${pep()}<p>${j ? 'No one is waiting' : 'Fetching the list…'}</p></div>`}
      <button class="line" role="switch" aria-checked="${!!j?.shy}" data-shy ${j ? '' : 'aria-disabled="true"'}><span>Only people with my link can ask</span><span class="sw"></span></button>${(j?.sent || []).map(name => `<div class="line"><span>${esc(name)}</span><small>Waiting for an answer</small></div>`).join('')}${off.length ? `<button class="line" data-off><span>Hidden players</span><small>${num(off.length)}</small></button>` : ''}</div>`,
    acts: [['Add a friend', invite, 'go']],
    wire: s => {
      each(s, '[data-y]', e => act(e, () => people.answer(e.dataset.y, true), `${e.dataset.y} is your friend now.`)); each(s, '[data-x]', e => act(e, () => people.answer(e.dataset.x, false), 'Done. They won’t be told.')); each(s, '[data-off]', () => go('hidden'));
      each(s, '[data-shy]', e => press(e, async () => { const v = e.getAttribute('aria-checked') !== 'true'; e.setAttribute('aria-checked', v); working = true; try { await people.setShy(v); } catch (x) { e.setAttribute('aria-checked', !v); throw x; } finally { working = false; } }));
      if (!j || Date.now() - pulled > 15000) { pulled = Date.now(); people.pals().then(() => { if (!j && here('asks')) go('asks'); }, e => { if (!j && here('asks')) { s.querySelector('.ask p').textContent = people.why(e); s.querySelector('.slab b').textContent = 'Not here yet'; } }); }
    } };
};
let pulled = 0;

/* ---------- adding a friend ---------- */
export function invite() {
  if (!signedIn()) return join(() => { go('table'); invite(); }, () => go('table')); if (!people.known()?.link) people.pals().catch(() => { });
  const card = postcard({ ink: 'cobalt', big: 'Meow!', title: E.S.me.name, by: 'wants to play PepperDoku with you' });
  /** Some apps keep the picture and lose the words, and the link is what matters, so it is copied as well. */
  const post = async link => { let kept = false; if (card.goes) try { navigator.clipboard?.writeText(link).then(() => { kept = true; }, () => { }); } catch { } await card.send(`Be my friend on PepperDoku, the puzzle where you find Pepper the napping cat! ${link}`); if (kept) toast('Your link is copied too, in case only the picture arrives.', 4500); };
  const p = sheet(`<h2 class="ask2">Add a friend</h2><p>Send your link. They ask, you say yes, and then you see each other’s scores.</p>${row('new', 'New link', 'The old one stops working')}${row('name', 'Ask by nickname')}${row('send', 'Send my link', '', 'go')}`, {
    send: b => { const link = people.known()?.link; if (link) return post(link); press(b, async () => { const j = await people.pals(); if (!j?.link) throw Object.assign(new Error('Your link isn’t here yet. Try again in a moment.'), { told: true }); await post(j.link); }); },
    name: () => { closeSheet(); go('seek'); },
    new: b => { if (b.dataset.sure) return press(b, async () => { await people.newLink(); closeSheet(); toast('You have a new link. The old one no longer works.', 4000); }); b.dataset.sure = 1; b.classList.add('sure'); b.firstElementChild.textContent = 'Yes, change it'; } });
  card.ahead(p.querySelector('[data-a=send]'));
}
VIEW.seek = () => {
  const send = () => { const s = $('#seek'), i = s.querySelector('input'), n = i.value.trim(); if (!n) return oops(s, 'Type their nickname first.', i); wait(s, 'One moment…', async () => { const j = await people.ask(n); if (here('seek')) go('table'); met(j); }, i); };
  return { ink: 'pink', cls: 'sign', title: 'Who is it?', note: 'Pepper asks them first. After a yes, you share a table.', back: () => go('table'),
    body: frame('Ask away', cat('wave', 108, -52), '<label class="big"><span class="vh">Their nickname</span><input name="friend" maxlength="40" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="send" placeholder="Their nickname"></label>'),
    acts: [['Ask them', send, 'go']], wire: s => { typed(s, send); } };
};
/** Somebody opened a friend's link. True when Pepper has something to ask or say about it. Everything stays in the link until it is answered, also through a reload. */
export async function arrive() {
  let j; try { j = await people.invited(); } catch (e) { toast(people.why(e), 5000); return false; } if (!j) return false;
  if (j.me) { toast('That’s your own link. Send it to a friend.', 4500); return false; } if (j.friends) { toast(`You and ${j.name} are friends already.`, 4000); return false; }
  const ask = async () => { closeSheet(); home(5); try { met(await people.accept()); } catch (e) { fail(e); } }, ready = signedIn(); ask.quiet = () => people.accept().then(met, fail); feel('success', 1);
  sheet(`<h2 class="ask2">Be friends with ${esc(j.name)}?</h2><p>Pepper asks ${esc(j.name)} first. After a yes, you two share a table and see how the other one is doing.</p>${row('n', 'No thanks')}${row('y', ready ? 'Ask to be friends' : 'Sign up and ask', '', 'go')}`, { n: () => { people.decline(); closeSheet(); }, y: () => ready ? ask() : join(ask, () => home()) }, { ink: 'cobalt', shut: () => people.decline() });
  $('#sheet .out').innerHTML = `<div class="duo">${pep(wears(j))}</div>`; return true;
}

/* ---------- looking after the leaderboard ---------- */
/** far: how many pieces to draw at once. The rest follows, a few every other frame, three screens ahead of whoever scrolls, and then more slowly. */
VIEW.review = (page = null, far = Math.ceil(innerHeight / 120)) => {
  const all = page ? page.parts.flatMap((p, i) => [`<h2 class="part-h">${esc(p.title)}</h2>`, ...p.list.length ? p.list.map((r, k) => `<div class="case ${r.odd}"><b>${esc(r.name)}</b>${[r.why, ...r.signs].filter(Boolean).map(t => `<em>${esc(t)}</em>`).join('')}<p>${esc(r.facts)}</p><div>${r.acts.map((a, n) => `<button data-at="${i} ${k} ${n}">${esc(a.text)}</button>`).join('')}</div></div>`) : [`<p class="fine">${esc(p.none)}</p>`]]) : ['<p class="fine first" role="status">Fetching the list…</p>'];
  return { ink: 'violet', cls: 'sign', title: 'Lookout', note: 'Who waits for a look, and everybody on the board.', back: () => go('account'), body: `<div class="list plain cases">${all.splice(0, far).join('')}</div>`,
  wire: s => {
    if (!page) return void people.review().then(async j => { await settled(s); if (here('review')) go('review', j); }, e => { if (here('review')) s.querySelector('.fine').textContent = people.why(e); });
    const list = s.querySelector('.list'), more = async () => { while (await frames(2), all.length && list.isConnected && here('review')) if (list.scrollHeight - list.scrollTop < innerHeight * 4) list.insertAdjacentHTML('beforeend', all.splice(0, 3).join('')); else { await scrolls(list); if (all.length && list.isConnected) list.insertAdjacentHTML('beforeend', all.splice(0, 3).join('')); } }; setTimeout(more, 400);
    list.onclick = e => { const b = e.target.closest('[data-at]'); if (!b) return; const [i, k, n] = b.dataset.at.split(' '), a = page.parts[i].list[k].acts[n]; if (a.twice && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to do it'; b.classList.add('sure'); return; } const y = list.scrollTop; press(b, async () => { const j = await people.judge(a); if (here('review')) go('review', j, [...list.children].filter(c => c.offsetTop < y + innerHeight).length).querySelector('.list').scrollTop = y; }); };
  } };
};
