// The friends table, who asks to be friends, adding a friend, and the page where the leaderboard is looked after. A player's page is in profile.js.
// Nicknames come from other players: they go through esc() or textContent, always.
import { E } from './engine.js';
import { people } from './account.js';
import { cards } from './collection.js';
import { DEAR, WEEK_BEST } from './points.js';
import * as ui from './ui.js';
import { postcard } from './postcard.js';
import { clock, fail, met, press, wears, who } from './profile.js';
import { join, num, typed, frame, wait, oops } from './signin.js';
const { $, VIEW, INK, go, home, sheet, closeSheet, row, toast, feel, each, esc, pep, cat, some, headOf, onShow } = ui;

const here = id => ui.cur.id === id, signedIn = () => people.on() && !!E.S.me.name;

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
E.on('hid', () => kept.clear());
E.on('people', () => { kept.forEach((_, k) => { if (!k.endsWith('|' + E.S.acct.email)) kept.delete(k); }); if (here('table') && $('#sheet').hidden) { const b = $('#table .acts button:last-child'), n = people.me().asks; if (b && people.on()) b.textContent = n ? `${num(n)} asking` : 'Requests'; } else if (here('asks') && !working) go('asks'); });

export { who };

/* ---------- who asks ---------- */
let working = false;
let from = 0, rowsOn = 0; onShow(id => { if (id === 'table' || id === 'home') from = 0; }); const SHY = () => Math.max(64, ui.large(19) * 2.3 + 16), fitting = () => { const H = ui.area(SHY())[1]; return Math.max(2, Math.floor(H / Math.max(74, ui.large(62)))); };
VIEW.asks = () => {
  if (!signedIn()) { setTimeout(() => join(() => go('asks'), () => go('table'))); return null; } const j = people.known(), n = j?.asks.length || 0, off = people.hiddenNames();
  const act = (b, fn, t) => press(b, async () => { working = true; try { await fn(); } finally { working = false; } if (here('asks')) go('asks'); toast(t); });
  const all = [...(j?.asks || []).map((name, i) => `<div class="rq" style="--c:${INK(['marigold', 'cobalt', 'pink', 'leaf', 'tomato', 'sky', 'violet'][i % 7])}"><img src="${headOf(wears({ wear: j.wears.get(name) }))}" alt=""><b>${esc(name)}</b><button data-y="${esc(name)}" aria-label="Yes to ${esc(name)}">Yes</button><button data-x="${esc(name)}" aria-label="No thanks, ${esc(name)}">No</button></div>`), ...(j?.sent || []).map(name => `<div class="rq off" style="--c:var(--paper)"><b>${esc(name)}</b><small>You asked. Waiting for an answer</small></div>`), ...(off.length ? [`<button class="rq off" style="--c:var(--paper)" data-off><b>Hidden players</b><small>${num(off.length)}</small></button>`] : [])];
  const per = rowsOn = fitting(), pages = Math.max(1, Math.ceil(all.length / per)), page = Math.min(pages - 1, from / per | 0), to = p => { from = p * per; go('asks'); };
  return { ink: 'leaf', cls: 'sign snug', title: !j ? 'One moment…' : n ? `${num(n)} asking` : 'All answered', note: `${n ? 'Say yes, and you’re friends.' : 'Nobody is waiting for you.'}${ui.pageOf(page, pages)}`, back: () => go('table'),
    body: `<div class="page"><div class="pg rqs" style="--c:var(--leaf);--r:${per}">${n ? '' : `<div class="hero"><span class="fit"><span>${j ? 'All done' : 'Hm…'}</span></span>${pep()}</div>`}${all.slice(page * per, (page + 1) * per).join('')}</div>
      <button class="line" role="switch" aria-checked="${!!j?.shy}" data-shy ${j ? '' : 'aria-disabled="true"'}><span>Only people with my link can ask</span><span class="sw"></span></button></div>`,
    acts: ui.arrows(page, pages, to, ['Add a friend', invite, 'go']),
    wire: s => {
      each(s, '[data-y]', e => act(e, () => people.answer(e.dataset.y, true), `${e.dataset.y} is your friend now.`)); each(s, '[data-x]', e => act(e, () => people.answer(e.dataset.x, false), 'Done. They won’t be told.')); each(s, '[data-off]', () => go('hidden')); ui.leaf(s, page, pages, to);
      each(s, '[data-shy]', e => press(e, async () => { const v = e.getAttribute('aria-checked') !== 'true'; e.setAttribute('aria-checked', v); working = true; try { await people.setShy(v); } catch (x) { e.setAttribute('aria-checked', !v); throw x; } finally { working = false; } }));
      if (!j || Date.now() - pulled > 15000) { pulled = Date.now(); people.pals().then(() => { if (!j && here('asks')) go('asks'); }, e => { if (!j && here('asks')) { s.querySelector('.slab i').textContent = people.why(e); s.querySelector('.slab b').textContent = 'Not here yet'; } }); }
    } };
};
ui.onResize(() => { if (here('asks') && $('#sheet').hidden && fitting() !== rowsOn) go('asks'); });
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
