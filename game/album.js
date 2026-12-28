// The album, one card on its own, and what a card looks like at every size.
import { E } from './engine.js';
import { people } from './account.js';
import { audio } from './audio.js';
import { cards } from './collection.js';
import { LIST, LOOKS, PRIZES, item, secret } from './data.js';
import { KIND, PACKS } from './packs.js';
import * as ui from './ui.js';
const { $, FISH, INK, PAW, VIEW, calm, feel, go, home, share, show, some, toast, wipe } = ui, tick = () => new Promise(requestAnimationFrame);

/* ---------- a card ---------- */
const MOON = '<svg viewBox="0 0 20 20" aria-hidden="true"><path fill="#0f0d0e" d="M12 1L6 4 3 10l3 6 6 3 6-3-5-1-3-5 1-5z"/></svg>', STAR = '<svg viewBox="0 0 20 20" aria-hidden="true"><path fill="#0f0d0e" d="M10 0l3 7h7l-5 5 2 8-7-5-7 5 2-8-5-5h7z"/></svg>';
const PRINTS = [PAW, PAW + PAW, PAW + PAW + PAW, STAR, STAR + STAR, STAR + STAR + STAR, MOON, STAR, STAR.repeat(4), STAR.repeat(5)];
/** One to three paws, then one to five stars: how rare a card is, also without its color. */
export const marks = r => `<span class="paws">${PRINTS[r]}</span>`;
/** "Rare", "Secret Baby", "Rare outfit". */
export const kindOf = t => t.kind === 6 ? 'Secret Baby' : KIND[t.kind];
const MONTH = 'January February March April May June July August September October November December'.split(' ');
/** "Back December 1", for a pack with a season. */
export const opens = p => { const [m, d] = PACKS[p].season[0].split('-').map(Number); return `Back ${MONTH[m - 1]} ${d}`; };
/** A card nobody has yet lies face down: Pepper's back, her tail a question mark. */
export const turned = p => `<img class="turned" loading="lazy" decoding="async" src="t/back${p}.webp" alt="">`;
const band = t => `<span class="band"><span>${t.name}</span>${marks(t.r)}</span>`;
/** What a card's element is called. An outfit is as rare as a card with the same marks. */
export const look = t => `r${t.r}${t.outfit ? ' suit' : ''}`;
/** What the rarest kinds have around them: a frame with a gleam running over it, and for the two rarest a sun behind the card. */
const frame = t => (t.r > 7 ? '<i class="rays"></i>' : '') + (t.r > 7 || t.outfit && t.r ? '<i class="rim"></i>' : ''), pi = t => t.outfit ? `style="--pi:${INK(t.ink)}"` : '';
/** A card or an outfit as in a pack: one picture, for the size of a palm. */
export const face = t => `${frame(t)}<span class="pic" ${pi(t)}><img decoding="async" src="m/${t.outfit ? 'o_' : ''}${t.id}.webp" alt=""></span>${band(t)}`;
/** The same as a stamp, with nothing written on it. */
export const stamp = t => `<span class="pic" ${pi(t)}><img decoding="async" width="180" height="240" src="t/o_${t.id}.webp" alt=""></span>`;
/** The same, large: a room, and Pepper in front of it. t.art says what there is: f her on her own, e the same but she touches the edge, d where she is in the picture, v a film. */
const large = t => {
  const i = t.id, a = t.art; if (t.outfit) return `${frame(t)}<span class="pic" ${pi(t)}>${t.world ? `<span class="wall" style="background-image:url(t/o_${i}.webp)"><img decoding="async" src="l/o_${i}-b.webp" alt=""></span>` : ''}<img class="cat her" decoding="async" src="l/o_${i}-f.webp" alt=""></span>${band(t)}`;
  return `${frame(t)}<span class="pic" style="background:url(t/${i}.webp) center/cover"><img class="back" decoding="async" src="l/${i}-b.webp" alt="">${a === 'f' || a === 'e' ? `<img class="cat" decoding="async" src="l/${i}-f.webp" alt="">` : a === 'd' ? `<img class="cat near" decoding="async" src="l/${i}-b.webp" alt="" style="-webkit-mask-image:url(l/${i}-d.webp);mask-image:url(l/${i}-d.webp)">` : ''}</span>${band(t)}`;
};

/** Tilting a card moves Pepper more than the room behind her. */
function lean(k) {
  if (calm.matches) return; const f = k.querySelector('.cat'), far = f?.matches('.near') ? 1.6 : 4; let from = null, x = 0, y = 0, due = 0; const born = performance.now();
  const draw = () => { due = 0; k.style.transform = x || y ? `rotateY(${(x * 13).toFixed(2)}deg) rotateX(${(-y * 10).toFixed(2)}deg)` : ''; if (f) { f.style.setProperty('--mx', `${(x * far).toFixed(2)}%`); f.style.setProperty('--my', `${(y * far * .75).toFixed(2)}%`); } k.moves?.tilt(x, y); }, one = v => Math.max(-1, Math.min(1, v / 130));
  k.onpointerdown = e => { from = [e.clientX, e.clientY]; try { k.setPointerCapture(e.pointerId); } catch { } k.classList.add('held'); if (performance.now() - born > 600) k.classList.add('came'); /* the way in is over: while it is still in the list, the page would have to do the way back from a tilt */ };
  k.onpointermove = e => { if (!from) return; x = one(e.clientX - from[0]); y = one(e.clientY - from[1]); due ||= requestAnimationFrame(draw); };
  k.onpointerup = k.onpointercancel = () => { from = null; x = y = 0; k.classList.remove('held'); due ||= requestAnimationFrame(draw); };
}
const LIES = 560; /* ms until a card that comes in lies still: nothing is built before that */
/** Films on their way, and the last two that came: the one behind "Next" is here before the tap. */
const films = new Map(), hush = id => { for (const [k, f] of films) if (k !== id && !f.here) { films.delete(k); f.stop.abort(); } }; // one that nobody waits for any more makes room on a slow line
function reel(id, priority) {
  let f = films.get(id); if (!f) { const stop = new AbortController(); f = { stop, here: false, film: fetch(`l/${id}.mp4`, { signal: stop.signal, priority }).then(r => { if (!r.ok) throw Error(r.status); return r.blob(); }) }; f.film.then(() => { f.here = true; }, () => { if (films.get(id) === f) films.delete(id); }); }
  films.delete(id); films.set(id, f); if (films.size > 2) { const [k, old] = films.entries().next().value; films.delete(k); if (!old.here) old.stop.abort(); } return f.film;
}
const moving = t => t.art === 'v' && !calm.matches && !navigator.connection?.saveData;
/** Some cards move. The film comes from memory, because the page's rules allow no other kind. It is fetched while the card slides in, and starts once that lies still. */
async function film(k, t) {
  hush(t.id); if (!moving(t)) return; k.reel = reel(t.id, 'high').catch(() => { });
  const still = new Promise(r => setTimeout(r, LIES)); try {
    const b = await k.reel; await still; if (!b || !k.isConnected) return; const u = URL.createObjectURL(b), v = document.createElement('video'), off = () => { v.remove(); URL.revokeObjectURL(u); }; if (!k.isConnected) return off();
    Object.assign(v, { muted: true, loop: true, playsInline: true, className: 'film', src: u, onerror: off }); v.setAttribute('aria-hidden', 'true'); k.querySelector('.pic').append(v); await v.play(); if (!k.isConnected) return off(); k.classList.add('live');
    const seen = new IntersectionObserver(([e]) => { if (!k.isConnected) { seen.disconnect(); off(); } else if (e.isIntersecting) v.play().catch(() => { }); else v.pause(); }); seen.observe(k);
  } catch { }
}
/** The finest outfits are alive: their place, their light and their clothes move. */
export async function alive(k, t) { if (!t.world || calm.matches) return; try { const lies = new Promise(r => setTimeout(r, LIES)), { live, over } = await import('./world.js'); over(); await lies; if (k.isConnected && k.closest('.scr') === ui.cur) k.moves = live(k.querySelector('.pic'), t, { card: true }); } catch { } }
/** The room and Pepper come together: until both are here the small picture stands. Else a slow phone shows a room without her, or an empty card. */
function together(k, t) {
  const l = [...k.querySelectorAll('.pic img')]; let s; if (l.length < 2 && !t.outfit) return; if (t.outfit && !t.world) { s = new Image(); s.src = `t/o_${t.id}.webp`; s.alt = ''; k.querySelector('.pic').prepend(s); }
  k.classList.add('wait'); Promise.allSettled(l.map(i => i.decode())).then(() => { k.classList.remove('wait'); s?.remove(); });
}
const got = new Set(); /** Fetches the large pictures of a card that is likely to be next. */
function ahead(id) { const t = item(id); if (!t || got.has(id) || navigator.connection?.saveData) return; got.add(id); for (const x of t.outfit ? [t.world && 'o_%-b', 'o_%-f'] : ['%-b', /[ef]/.test(t.art) && '%-f', t.art === 'd' && '%-d']) if (x) new Image().src = `l/${x.replace('%', id)}.webp`; }
/** The one behind "Next", once this one is there. */
const then = (k, id) => id && Promise.allSettled([...k.querySelectorAll('img')].map(i => i.decode())).then(() => setTimeout(async () => { if (!k.isConnected) return; ahead(id); await k.reel; /* its own film first */ const t = item(id); if (t && k.isConnected && moving(t) && !/[23]g/.test(navigator.connection?.effectiveType)) reel(id, 'low').catch(() => { }); }, 300));
/** A large card that tilts, and moves if it can: an element for a .deal box. */
export function bigCard(id) { const t = item(id), k = document.createElement('div'); k.className = `kard big pop ${look(t)} ${t.art === 'e' ? 'edge' : ''}`; k.innerHTML = large(t); k.of = id; const her = k.querySelector('.her'); if (her) her.onerror = () => { her.parentElement.outerHTML = stamp(t); }; /* offline, and never seen this large: the small one */ k.setAttribute('role', 'img'); k.setAttribute('aria-label', `${t.name}, ${kindOf(t)}`); together(k, t); lean(k); requestAnimationFrame(() => { if (k.isConnected) { ui.squeeze(k.parentElement); const s = k.closest('#one'); s ? tight(s) : shrink(k.querySelector('.band>span')); film(k, t); alive(k, t); } }); return k; }

/** A title that is too long even at its narrowest gets smaller, and so does the name on a card. */
const shrink = e => { for (let i = 0; e && i < 4; i++) { const W = e.clientWidth, w = e.scrollWidth; if (!W || w <= W + 1) return; e.style.fontSize = `${Math.floor(parseFloat(getComputedStyle(e).fontSize) * W / w * 9.8) / 10}px`; } };
const NAME = ':is(.deal,.haul) .band>span:first-child';
export const tight = s => { shrink(s.querySelector('.slab b')); s.querySelectorAll(NAME).forEach(shrink); };
ui.onResize(() => { const s = ui.cur, b = s.querySelector('.slab b'); if (s.id === 'one' || s.id === 'treats') { for (const e of [b, ...s.querySelectorAll(NAME)]) e.style.fontSize = ''; ui.head(b); ui.squeeze(s); tight(s); } });

/* ---------- the album: what is yours, and the empty places for the rest ---------- */
const CARDS = LIST.filter(t => !t.outfit), SECRETS = CARDS.filter(secret), PACK = LOOKS.map((_, p) => CARDS.filter(t => t.pack === p)), WON = PRIZES.filter(t => !t.outfit);
/** A card that is there. tag: "New", or a tick on a friend's page. */
const small = (t, n = cards.own(t.id), tag = cards.fresh.has(t.id) ? '<strong>New</strong>' : '') => `<button class="kard sm named r${t.kind}" data-id="${t.id}" aria-label="${t.name}, ${kindOf(t)}${n > 1 ? `, you have ${n}` : ''}"><span class="pic"><img loading="lazy" decoding="async" width="300" height="400" src="t/${t.id}.webp" alt=""></span><span class="band"><span>${t.name}</span><i class="mk k${t.kind}"></i></span>${tag}${n > 1 ? `<em>x${n}</em>` : ''}</button>`;
/** The place of a card that isn't: no picture and no frame, so it can't be taken for one. The color is how rare it is. */
const place = t => { const s = secret(t), n = cards.price(t.id); return `<button class="place r${t.kind}" data-id="${t.id}" aria-label="${s ? 'Secret card' : t.name}, ${kindOf(t)}, not found yet"><b>${s ? '?' : t.n || '?'}</b><span>${s ? 'Secret' : t.name}</span>${n ? `<small>${FISH}${n}</small>` : ''}</button>`; };
/** Fifteen in a box, five rows of three or three of five, with their height known: what is out of sight costs nothing. They start empty; the cards are put in below. */
const rows = (l, put, make = small) => { let h = ''; for (let i = 0; i < l.length; i += 15) { const part = l.slice(i, i + 15), n = part.length; put.push(part.map(t => make(t))); h += `<div class="three batch ${make === place ? 'gaps' : ''}" style="--r3:${Math.ceil(n / 3)};--r5:${Math.ceil(n / 5)}"></div>`; } return h; };
/** What is in sight at once; the rest a second later, one box at a time, so opening and filling never fall together, or ahead of a finger that is quicker. Resolves when all is there. */
async function fill(s, l, put) {
  if (!put.some(Boolean)) return;
  const b = [...l.querySelectorAll('.batch')], done = b.map(e => e.childElementCount), wide = l.clientWidth >= 560 ? 5 : 3; let go_;
  const more = (i, n) => { const h = put[i]; if (!h || n < 1) return; b[i].insertAdjacentHTML('beforeend', h.slice(done[i], done[i] + n).join('')); done[i] += n; if (done[i] >= h.length) put[i] = null; };
  const near = n => { const y = l.scrollTop, h = l.clientHeight; b.map((e, i) => put[i] && e.offsetTop < y + h * n && e.offsetTop + e.offsetHeight > y - h * (n - 1) ? [i, Math.ceil((y + h * n - e.offsetTop) / (e.offsetHeight / Math.ceil(put[i].length / wide))) * wide - done[i]] : 0).forEach(x => x && more(...x)); };
  near(1); l.onscroll = () => { near(1.6); go_?.(); }; const nap = ms => new Promise(r => { go_ = r; setTimeout(r, ms); }); await Promise.all(s.getAnimations().map(a => a.finished.catch(() => { })));
  for (let i = 0; i < b.length; i++) if (put[i]) { await nap(i ? 120 : 900); await tick(); if (!l.isConnected || ui.cur !== s) return; /* a card was tapped: it goes on when that is closed */ more(i, 15); } l.onscroll = null;
}
const two = (l, on) => `<div class="halves" role="group" aria-label="Which cards">${l.map(([t, n], i) => `<button data-t="${i}" aria-pressed="${i === on}">${t}<b>${n}</b></button>`).join('')}</div>`;
const part = (p, small, body) => `<section style="--c:${INK(LOOKS[p].ink)}"><div class="set"><h2 class="fit"><span>${LOOKS[p].name}</span></h2><small>${small}</small><img loading="lazy" decoding="async" src="t/w${LOOKS[p].file}.webp" alt=""></div>${body}</section>`;
const SORTS = [['new', 'Newest'], ['rare', 'Rarest'], ['pack', 'By pack']], WORTH = [0, 1, 2, 3, 4, 5, 6, 0, 8, 9];
/** The first cards of the album come ahead while somebody looks at the packs, so that it isn't empty when it opens. */
let warm = null; ui.onShow(id => { if (id === 'packs' && !warm && !navigator.connection?.saveData) setTimeout(() => { warm ||= cards.newest.map(item).filter(t => t && !t.outfit).slice(0, 15).map(t => Object.assign(new Image(), { fetchPriority: 'low', src: `t/${t.id}.webp` })); }, 1500); });
let touch = 0, sort = 'new';
/** at: the pack to show, or -1. gaps: what is missing instead of what is there. */
VIEW.album = (at = -1, gaps = false) => {
  const put = [], all = cards.set(), mine = cards.newest.map(item).filter(t => t && !t.outfit), extra = mine.filter(secret).length, left = all.all - all.have, hid = SECRETS.length - extra; if (at >= 0 && !gaps) sort = 'pack';
  const won = WON.filter(t => cards.prizes || cards.own(t.id)), again = (g, p = -1) => go('album', p, g); let body;
  if (gaps) body = PACK.map((l, p) => { const m = l.filter(t => !cards.own(t.id)), n = m.filter(t => !secret(t)).length; return part(p, n ? `${n} still to find` : 'All of them are yours', m.length ? rows(m, put, place) : ''); }).join('') + (won.some(t => !cards.own(t.id)) ? `<section style="--c:var(--paper)"><div class="set"><h2 class="fit"><span>Earned</span></h2><small>Won by playing</small></div>${rows(won.filter(t => !cards.own(t.id)), put, place)}</section>` : '');
  else if (!mine.length) body = `<div class="nothing"><span class="fit"><span>Empty</span></span>${ui.cat('box', 100, 0)}</div>`;
  else body = `<div class="seg sorts" role="group" aria-label="Order">${SORTS.map(([k, t]) => `<button data-k="${k}" aria-pressed="${k === sort}">${t}</button>`).join('')}</div>` + (sort === 'pack' ? PACK.map((l, p) => { const m = l.filter(t => cards.own(t.id)), { have, all } = cards.set(p); return part(p, have ? `${have} of ${all} are yours` : `None of ${all} yet`, rows(m, put)); }).join('') + (won.some(t => cards.own(t.id)) ? `<section style="--c:var(--paper)"><div class="set"><h2 class="fit"><span>Earned</span></h2><small>Won by playing</small></div>${rows(won.filter(t => cards.own(t.id)), put)}</section>` : '')
    : `<section style="--c:var(--pink)">${rows(sort === 'rare' ? [...mine].sort((a, b) => WORTH[b.kind] - WORTH[a.kind]) : mine, put)}</section>`);
  return {
    ink: gaps ? 'k' : 'pink', cls: gaps ? 'gone' : '', back: () => home(3), title: gaps ? left ? `${left} to find` : 'All found' : `${all.have} of ${all.all}`,
    note: gaps ? left ? `Tap a place to make that card or find its pack.${hid ? ` ${some(hid, 'secret')} on top.` : ''}` : hid ? `Only ${some(hid, 'secret')} left.` : 'There is nothing left to find.' : !mine.length ? 'Your first pack fills this page.' : `Every card here is yours.${extra ? ` ${some(extra, 'secret')} on top.` : ''}`,
    body: `${two([['Mine', all.have], ['Missing', left]], gaps ? 1 : 0)}<div class="list">${body}</div>`,
    acts: [['Open a pack', () => at >= 0 ? go('packs', at, () => again(gaps, at)) : go('packs'), 'go'], ['Stars', () => go('stars')]],
    wire: s => {
      s.ariaHidden = null; s.style.transform = ''; /* see aside() in arrive.js */ const l = s.querySelector('.list'); ui.each(s, '[data-t]', (e, i) => { feel('selection', 1); if (!!i !== gaps) again(!!i); }); ui.each(s, '[data-k]', e => { feel('selection', 1); sort = e.dataset.k; again(false); });
      l.onpointerdown = e => { const b = e.target.closest('.kard'); clearTimeout(touch); if (b) touch = setTimeout(ahead, 50, b.dataset.id); }; l.onpointercancel = () => clearTimeout(touch); /* the finger is still down: a head start for the large picture, unless it scrolls */
      l.onclick = e => { const b = e.target.closest('[data-id]'); if (b) go('one', b.dataset.id, () => { const now = item(b.dataset.id); if (b.isConnected && b.matches('.place') === !cards.own(now.id)) { show('album', true); fill(s, l, put); setTimeout(() => { if (ui.cur === s) b.focus({ preventScroll: true }); }, ui.calm.matches ? 0 : 280); /* once it lies in its place */ } else go('album', -1, false); }); };
      if (at > 0) l.scrollTop = l.querySelectorAll('section')[at]?.offsetTop || 0; fill(s, l, put);
    },
  };
};
/** What a friend has. p: from theirs() in social.js, with p.has: { id: 1 }. */
VIEW.theirs = (p, back = () => home(5), fresh = false) => {
  const put = [], has = l => l.filter(t => Object.hasOwn(p.has, t.id)), all = [...has([...LIST, ...PRIZES].filter(t => !t.outfit))].sort((a, b) => WORTH[b.kind] - WORTH[a.kind]), news = all.filter(t => !cards.own(t.id)), suits = has(SUITS), l = fresh ? news : all, n = ui.esc(p.name);
  const card = t => { const i = cards.own(t.id); return !i && secret(t) ? `<div class="kard sm named r${t.kind}" role="img" aria-label="A secret card"><span class="pic secret"><b>?</b></span><span class="band"><span>A secret</span><i class="mk k${t.kind}"></i></span></div>` : small(t, 1, i ? '<u role="img" aria-label="You have it too"></u>' : ''); };
  return {
    ink: 'tomato', back, title: n, note: `${some(all.length, 'card')} and ${some(suits.length, 'outfit')}.${news.length ? ` You don’t have ${news.length} of the cards.` : ''}`,
    body: `${two([['Theirs', all.length], ['New to you', news.length]], fresh ? 1 : 0)}<div class="list"><section style="--c:var(--tomato)">${fresh ? '' : '<p class="legend"><u></u>You have this one too</p>'}${rows(l, put, card)}</section>${suits.length && !fresh ? `<section style="--c:var(--leaf)"><h2 class="wish">Outfits</h2><div class="closet">${suits.map(t => `<span style="--c:${INK(t.ink)}"><img decoding="async" loading="lazy" src="t/o_${t.id}.webp" alt=""><small>${t.name}</small>${cards.own(t.id) ? '<u role="img" aria-label="You have it too"></u>' : ''}</span>`).join('')}</div></section>` : ''}</div>`,
    wire: s => { ui.each(s, '[data-t]', (e, i) => { feel('selection', 1); if (!!i !== fresh) go('theirs', p, back, !!i); }); const l = s.querySelector('.list'); l.onclick = e => { const b = e.target.closest('.kard'), t = b && item(b.dataset.id); if (b && !t) toast('A secret. You see it when you find one.'); if (t) toast(cards.own(t.id) ? `${t.name}. You have it too.` : `${t.name}, from ${t.pack < 0 ? 'playing' : LOOKS[t.pack].name}.`); }; fill(s, l, put); },
  };
};

/* ---------- one card ---------- */
VIEW.one = function (id, back = () => go('album', -1, !cards.own(id))) {
  const t = item(id); if (!t || t.pack < 0 && !cards.own(id) && !cards.prizes) { queueMicrotask(() => go('album')); return null; } if (t.outfit) return suit(t, arguments[1]);
  const r = t.kind, p = t.pack, n = cards.own(id), hid = secret(t), from = p < 0 ? 'Won by playing' : LOOKS[p].name, cost = cards.price(id), wish = cards.wish(id);
  const following = () => { const l = [...CARDS, ...WON].filter(c => cards.own(c.id)), i = l.findIndex(c => c.id === id); return l.length < 2 ? null : l[(i + 1) % l.length].id; }, next = () => { const to = following(); if (!to) return toast('This is your only card so far.'); wipe('var(--k)', () => go('one', to, back)); };
  const shelf = cards.fav().includes(id), put = b => { if (cards.fav().includes(id)) return toast('She’s on your shelf.'); cards.setFav([id, ...cards.fav()].slice(0, 3)); feel('success', 1); toast('On your shelf. Friends see your three best.'); b.textContent = 'On your shelf'; };
  let busy = false; const make = async () => { if (cards.treats < cost) return toast(`You have ${some(cards.treats, 'treat')}. ${cost - cards.treats} to go.`); if (busy) return; busy = true; let r; try { r = await cards.make(id); } catch (e) { toast(people.why(e), 4000); } busy = false; if (r && ui.cur.id === 'one') { feel('success', 1); go('one', id, back); const { have, all } = cards.set(p); if (have === all && !hid) { audio.play('unlock'); toast(`Set complete! All ${all} of ${from} are yours.`, 4000); } } };
  return {
    ink: n ? INKS[r] : 'k', cls: n && hid ? 'sec' : '', back, title: n || !hid ? t.name : 'Nobody knows',
    note: n ? `${t.n ? `No. ${t.n}. ` : ''}${kindOf(t)}, ${from}.${n > 1 ? ` You have ${n}.` : ''}` : p < 0 ? `${t.by}, and she’s yours.` : hid ? `A secret. Find her in a pack, or wish for her with ${wish} stars.` : `Not found yet. ${kindOf(t)}, ${from}.${cards.why(p) === 'closed' && PACKS[p].season ? ` ${opens(p)}.` : ''}`,
    body: `<span class="fit rword"><span>${n ? 'Yours' : 'Missing'}</span></span><div class="deal">${n ? '' : `<div class="place big r${r}" role="img" aria-label="An empty place"><b>${hid ? '?' : t.n || '?'}</b><span>Empty place</span>${marks(r)}</div>`}</div>`,
    acts: n ? [['Next', next, 'go'], [shelf ? 'On your shelf' : 'Put on shelf', put], ['Share', () => share(`${t.name}, ${kindOf(t)}. My PepperDoku card.`)]]
      : p < 0 ? [['Go play', () => home(0), 'go']] : hid ? [['Open a pack', () => go('packs', p, () => go('one', id, back)), 'go'], [`${wish} stars`, () => go('stars')]] : [[`Make her, ${cost} treats`, make, cards.treats >= cost ? 'go' : 'off'], ['Find in packs', () => go('packs', p, () => go('one', id, back))]],
    wire: s => { if (!n) tight(s); else { const k = bigCard(id); s.querySelector('.deal').replaceChildren(k); then(k, following()); } },
  };
};
/** An outfit as a card. */
const SUITS = [...LIST, ...PRIZES].filter(t => t.outfit), INKS = ['leaf', 'cobalt', 'tomato', 'leaf', 'marigold', 'marigold', 'pink', 'paper', 'violet', 'marigold'];
function suit(t, back = () => go('wardrobe', t.id)) { // an outfit that isn't hers stands on gray
  const id = t.id, n = cards.own(id), won = t.pack < 0, wish = cards.wish(id), on = cards.wear === id, try_ = () => go('wardrobe', id);
  const following = () => { const l = SUITS.filter(c => cards.own(c.id)); return l.length < 2 ? null : l[(l.indexOf(t) + 1) % l.length].id; }, next = () => { const to = following(); if (!to) return toast('This is her only outfit so far.'); wipe('var(--k)', () => go('one', to, back)); };
  return {
    ink: n ? INKS[t.r] : 'ash', back, title: t.name, note: n ? `${kindOf(t)}, ${won ? 'won by playing' : LOOKS[t.pack].name}.${on ? ' She’s wearing it.' : n > 1 ? ` You have ${n}.` : ''}` : won ? `${t.by}, and it’s yours.` : `${kindOf(t)}. Hiding in ${LOOKS[t.pack].name}, or yours for ${wish} stars.`,
    body: `<span class="fit rword"><span>${n ? 'Hers' : 'Missing'}</span></span><div class="deal"></div>`,
    acts: n ? [on ? ['Her wardrobe', try_, 'go'] : ['Wear it', () => ui.need('wardrobe').then(m => m?.wear(id)), 'go'], ['Next', next], ['Share', () => share(`${t.name}, ${kindOf(t)}. Pepper’s wearing it in PepperDoku.`)]]
      : won ? [['Go play', () => home(0), 'go'], ['Try it on', try_]] : [cards.stars >= wish ? [`${wish} stars`, () => go('stars'), 'go'] : ['Find in packs', () => go('packs', t.pack, () => go('one', id, back)), 'go'], ['Try it on', try_]],
    wire: s => { const k = bigCard(id); s.querySelector('.deal').replaceChildren(k); if (n) then(k, following()); },
  };
}
E.on('adopt', () => { for (const i of ['album', 'one']) if (ui.cur.id !== i) $('#' + i)?.replaceChildren(); }); // another player's album doesn't linger
