// The album, one card on its own, and what a card looks like at every size.
import { E } from './engine.js';
import { people } from './account.js';
import { audio } from './audio.js';
import { cards } from './collection.js';
import { LIST, LOOKS, PRIZES, item, secret } from './data.js';
import { KIND, PACKS } from './packs.js';
import { postcard } from './postcard.js';
import * as ui from './ui.js';
const { $, FISH, INK, PAW, VIEW, calm, feel, go, home, show, some, toast, wipe } = ui;

/* ---------- a card ---------- */
/** The ground a card stands on, by how rare it is. */
export const INKS = ['leaf', 'cobalt', 'tomato', 'leaf', 'marigold', 'marigold', 'pink', 'paper', 'violet', 'marigold'];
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
export function bigCard(id) { const t = item(id), k = document.createElement('div'); k.className = `kard big pop ${look(t)} ${t.art === 'e' ? 'edge' : ''}`; k.innerHTML = large(t); k.of = id; const her = k.querySelector('.her'); if (her) her.onerror = () => { her.parentElement.outerHTML = stamp(t); }; /* offline, and never seen this large: the small one */ k.setAttribute('role', 'img'); k.setAttribute('aria-label', `${t.name}, ${kindOf(t)}`); together(k, t); lean(k); requestAnimationFrame(() => { if (k.isConnected) { ui.squeeze(k.parentElement); const s = k.closest('#one,#shared'); s ? tight(s) : shrink(k.querySelector('.band>span')); film(k, t); alive(k, t); } }); return k; }

/** A title that is too long even at its narrowest gets smaller, and so does the name on a card. */
const shrink = e => { for (let i = 0; e && i < 4; i++) { const W = e.clientWidth, w = e.scrollWidth; if (!W || w <= W + 1) return; e.style.fontSize = `${Math.floor(parseFloat(getComputedStyle(e).fontSize) * W / w * 9.8) / 10}px`; } };
const NAME = ':is(.deal,.haul) .band>span:first-child';
export const tight = s => { shrink(s.querySelector('.slab b')); s.querySelectorAll(NAME).forEach(shrink); };
ui.onResize(() => { const s = ui.cur, b = s.querySelector('.slab b'); if (/^(one|treats|shared)$/.test(s.id)) { for (const e of [b, ...s.querySelectorAll(NAME)]) e.style.fontSize = ''; ui.head(b); ui.squeeze(s); tight(s); } });

/* ---------- sharing a card, an outfit or a whole pack ---------- */
/** A picture, words and a link. send() for the tap, ahead(button) so the picture is drawn while the finger is down. */
const post = (what, text, to) => { const p = postcard(what); return { ahead: p.ahead, send: () => p.send(text, to) }; }, packed = p => `the ${LOOKS[p].name} pack`;
/** One card or outfit that is hers. fresh: it just came out of a pack. A secret keeps its name and its picture, whoever gets the link should still find it. */
export function parcel(id, fresh) {
  const t = item(id), won = t.pack < 0, by = `${kindOf(t)}, ${won ? 'won by playing' : `${LOOKS[t.pack].name} pack`}`, from = `${kindOf(t)}${t.outfit ? '' : ' card'}, ${won ? 'won by playing' : `from ${packed(t.pack)}`}.`, on = cards.wear === id;
  if (secret(t)) return post({ ink: 'violet', big: 'Shhh!', title: 'A secret card', by: 'Nobody sees it until they find one' }, 'I found a secret card in PepperDoku.', 'secret'); if (t.outfit) return post({ ink: t.ink, big: on ? 'Ta-da!' : 'Look!', title: t.name, by, wear: id }, `${t.name}! ${from} ${on ? 'Pepper’s wearing it in PepperDoku.' : 'It hangs in Pepper’s wardrobe in PepperDoku.'}`, id);
  return post({ ink: INKS[t.kind], big: fresh ? 'Found her' : 'Mine!', title: t.name, by, card: id }, `${fresh ? 'I just found' : 'She’s in my album:'} “${t.name}” in PepperDoku. ${from}`, id);
}
/** A whole pack, with its rarest card in front. */
export const whole = p => { const l = PACK[p].filter(t => !secret(t)), n = l.length; return post({ ink: LOOKS[p].ink, big: `All ${n}!`, title: LOOKS[p].name, by: 'Every card of the pack is mine', card: byWorth(l)[0].id }, `All ${n} cards of ${packed(p)} are mine in PepperDoku.`, byWorth(l)[0].id); };

/* ---------- the album: what is yours, and the empty places for the rest ---------- */
const CARDS = LIST.filter(t => !t.outfit), SECRETS = CARDS.filter(secret), PACK = LOOKS.map((_, p) => CARDS.filter(t => t.pack === p)), WON = PRIZES.filter(t => !t.outfit);
/** A card that is there. tag: "New", or a tick on a friend's page. */
const small = (t, n = cards.own(t.id), tag = cards.fresh.has(t.id) ? '<strong>New</strong>' : '') => `<button class="kard sm named r${t.kind}" data-id="${t.id}" aria-label="${t.name}, ${kindOf(t)}${n > 1 ? `, you have ${n}` : ''}"><span class="pic"><img decoding="async" width="300" height="400" src="t/${t.id}.webp" alt=""></span><span class="band"><span>${t.name}</span><i class="mk k${t.kind}"></i></span>${tag}${n > 1 ? `<em>x${n}</em>` : ''}</button>`;
/** The place of a card that isn't: no picture and no frame, so it can't be taken for one. The color is how rare it is. */
const place = t => { const s = secret(t), n = cards.price(t.id); return `<button class="place r${t.kind}" data-id="${t.id}" aria-label="${s ? 'Secret card' : t.name}, ${kindOf(t)}, not found yet"><b>${s ? '?' : t.n || '?'}</b><span>${s ? 'Secret' : t.name}</span>${n ? `<small>${FISH}${n}</small>` : ''}</button>`; };
/** How many cards a page takes, and how tall they may get: the pair of columns and rows that comes closest to a card of 125 by 185 px and leaves the least empty. */
function fits([W, H]) {
  let best = null; for (let n = 3; n < 8; n++) for (let r = 1; r < 6; r++) { const w = (W - 20 - 8 * (n - 1)) / n, h = (H - 20 - 8 * (r - 1)) / r, k = h / w; if (w < 78 || k < 1.12) continue; const bad = Math.abs(Math.log(k / 1.5)) + .6 * Math.abs(Math.log(w / 125)) - .12 * Math.log(n * r); if (!best || bad < best.bad) best = { bad, n, r, h: Math.round(Math.min(h, w * 1.75)) }; }
  best ??= { n: 3, r: 1, h: 150 }; return { ...best, per: best.n * best.r };
}
const grid = (f, l) => `<div class="pg-grid${f.h < 150 ? ' bare' : f.h < 178 ? ' low' : ''}" style="--n:${f.n};--r:${f.r};--h:${f.h}px">${l.join('')}</div>`;
const nobody = (word, pose) => `<div class="nothing"><span class="fit"><span>${word}</span></span>${ui.cat(...pose)}</div>`;
/** Every pack on one screen, the newest on top, and what was won by playing at the end. l: [pack, ink, name, what it says, how much of it is there]. */
const shelf = l => `<div class="pg-shelf${l.length % 2 ? '' : ' even'}">${l.map(([p, ink, name, says, k]) => `<button data-pack="${p}" style="--c:${INK(ink)}"><img decoding="async" src="${p < PACK.length ? `t/w${LOOKS[p].file}.webp` : ui.poseOf('party')}" alt=""><b>${name}</b><small>${says}</small><i class="pg-bar"><i style="width:${Math.round(k * 100)}%"></i></i></button>`).join('')}</div>`;
const SORTS = [['new', 'Newest'], ['rare', 'Rarest'], ['pack', 'Packs']], WORTH = [0, 1, 2, 3, 4, 5, 6, 0, 8, 9], byWorth = l => [...l].sort((a, b) => WORTH[b.kind] - WORTH[a.kind]), sorts = (l, on, name = 'Order') => `<div class="seg sorts" role="group" aria-label="${name}">${l.map(([k, t]) => `<button data-k="${k}" aria-pressed="${k === on}">${t}</button>`).join('')}</div>`;
const TABS = () => ui.large(16) + 40, SEG = () => Math.max(48, ui.large(17) * 1.3) + 5;
/** The pictures of the page after this one, once this one is there. */
let soon = 0; const next = l => { clearTimeout(soon); if (l.length && !navigator.connection?.saveData) soon = setTimeout(() => l.forEach(t => { if (!secret(t) || cards.own(t.id)) new Image().src = `t/${t.id}.webp`; }), 450); };
/** The first cards of the album come ahead while somebody looks at the packs, so that it isn't empty when it opens. */
let warm = null; ui.onShow(id => { if (id === 'packs' && !warm && !navigator.connection?.saveData) setTimeout(() => { warm ||= cards.newest.map(item).filter(t => t && !t.outfit).slice(0, 12).map(t => Object.assign(new Image(), { fetchPriority: 'low', src: `t/${t.id}.webp` })); }, 1500); });
const EARNED = PACK.length; /* the group after the last pack */ const nine = n => ['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][n] || String(n);
// Where somebody was: the order, the pack that is open (-1: the shelf), and the first card on the page. It stays until home. A turned phone fits another number of cards, so the card is what is kept, not the page.
let touch = 0, was = { sort: 'new', pack: -1, first: 0 }, size = ''; ui.onShow(id => { if (id === 'home') was = { sort: 'new', pack: -1, first: 0 }; });
/** at: the pack to open, -1 for where it was, -2 for the newest cards, -3 for the packs. gaps: what is missing instead of what is there. */
VIEW.album = (at = -1, gaps = false) => {
  if (at >= 0) was = { sort: 'pack', pack: at, first: 0 }; else if (at === -3) was = { sort: 'pack', pack: -1, first: 0 }; else if (at === -2) was = { sort: 'new', pack: -1, first: 0 };
  const all = cards.set(), mine = cards.newest.map(item).filter(t => t && !t.outfit), extra = mine.filter(secret).length, left = all.all - all.have, hid = SECRETS.length - extra, won = WON.filter(t => cards.prizes || cards.own(t.id)), none = !gaps && !mine.length;
  const of = p => p === EARNED ? won : PACK[p], some_ = p => of(p).filter(t => !cards.own(t.id) === gaps), again = g => go('album', -1, g ?? gaps), pack = gaps || was.sort === 'pack' ? was.pack : -1, open = pack >= 0 && !none && of(pack)?.length, seg = !gaps && !none, room = ui.area(TABS() + (seg ? SEG() : 0)), f = fits(room), put = gaps ? place : t => small(t);
  const shut = () => ui.turnTo(() => { was.pack = -1; was.first = 0; again(); }, -1), start = p => ui.turnTo(() => { was.pack = p; was.first = 0; again(); }, 1), name = p => p === EARNED ? 'Earned' : LOOKS[p].name, ink = p => p === EARNED ? 'paper' : LOOKS[p].ink; size = f.per + '|' + room;
  const full = open && !gaps && pack !== EARNED && cards.set(pack).have === cards.set(pack).all && whole(pack);
  let body, color = gaps ? 'char' : 'pink', title = gaps ? left ? `${left} to find` : 'All found' : `${all.have} of ${all.all}`, note, page = 0, pages = 1, turn, l = [], acts = [['Open a pack', () => go('packs'), 'go'], ['Use stars', () => go('stars')]];
  if (none) { body = nobody('Empty', ['box', 100, 0]); note = 'Open a pack to get your first cards.'; }
  else if (open) {
    l = some_(pack); pages = Math.max(1, Math.ceil(l.length / f.per)); page = Math.min(pages - 1, was.first / f.per | 0); turn = n => { was.first = n * f.per; again(); }; const plain = l.filter(t => !secret(t)).length, m = l.length - plain, total = of(pack).filter(t => !secret(t)).length;
    title = name(pack); if (!gaps) color = ink(pack); body = l.length ? grid(f, l.slice(page * f.per, (page + 1) * f.per).map(put)) : gaps ? nobody('All yours', ['party', 84, 2]) : nobody('Not yet', ['box', 100, 0]);
    note = (gaps ? plain ? `${plain} still to find${m ? ` and ${some(m, 'secret')}` : ''}.` : m ? `Only ${some(m, 'secret')} left.` : 'There is nothing left to find.' : plain ? `${plain} of ${total} are yours${m ? ` and ${some(m, 'secret')}` : ''}.` : `None of ${total} yet.`) + ui.pageOf(page, pages);
    acts = ui.arrows(page, pages, turn, ['All packs', shut, 'go'], ...(full ? [['Share', () => full.send()]] : pages < 2 && pack !== EARNED ? [['Open a pack', () => go('packs', pack, () => again())]] : []));
  } else if (gaps || was.sort === 'pack') {
    body = shelf([...PACK.map((_, p) => p), ...(won.length ? [EARNED] : [])].map(p => { const { have, all: n } = p === EARNED ? { have: won.filter(t => cards.own(t.id)).length, all: won.length } : cards.set(p), hide = p === EARNED ? 0 : of(p).filter(t => secret(t) && !cards.own(t.id)).length; return [p, ink(p), name(p), !gaps ? `${have} of ${n}` : n > have ? `${n - have} to find` : hide ? some(hide, 'secret') : 'All yours', have / n]; }));
    note = gaps ? `${left ? 'Tap a pack to see what is missing.' : 'You found them all.'}${hid ? ` ${some(hid, 'secret')} to find as well.` : ''}` : 'Tap a pack to see its cards.';
  } else { l = was.sort === 'rare' ? byWorth(mine) : mine; const n = Math.min(l.length, f.per); body = grid(f, l.slice(0, n).map(put)); note = l.length <= f.per ? 'Every card here is yours.' : was.sort === 'rare' ? `Your ${nine(n)} rarest.` : `The ${nine(n)} you found last.`; if (extra) note += ` And ${some(extra, 'secret card')}.`; l = []; }
  return {
    ink: gaps ? 'k' : 'pink', cls: gaps ? 'gone' : '', back: open ? shut : () => home(3), title, note, acts,
    body: `${ui.tabRow([['Mine', 'pink', all.have], ['Missing', 'ash', left]], gaps ? 1 : 0, 'Which cards')}<div class="pg-box">${seg ? sorts(SORTS, was.sort) : ''}<div class="pg" style="--c:${INK(color)}">${body}</div></div>`,
    wire: s => {
      s.ariaHidden = null; s.style.transform = ''; /* see aside() in arrive.js */ const g = s.querySelector('.pg'); if (full) full.ahead([...s.querySelectorAll('.acts button')].find(b => b.textContent === 'Share'));
      ui.onTabs(s, i => ui.turnTo(() => { was.first = 0; again(!!i); }, i ? 1 : -1)); ui.each(s, '[data-k]', e => { const k = e.dataset.k, i = SORTS.findIndex(o => o[0] === k), j = SORTS.findIndex(o => o[0] === was.sort); if (i === j && !open) return; ui.turnTo(() => { was = { sort: k, pack: -1, first: 0 }; again(); }, Math.sign(i - j) || -1); }); ui.each(s, '[data-pack]', e => start(+e.dataset.pack));
      if (turn) { ui.leaf(s, page, pages, turn); next(l.slice((page + 1) * f.per, (page + 2) * f.per)); }
      g.onpointerdown = e => { const b = e.target.closest('.kard'); clearTimeout(touch); if (b) touch = setTimeout(ahead, 50, b.dataset.id); }; g.onpointercancel = () => clearTimeout(touch); /* the finger is still down: a head start for the large picture, unless it swipes */
      g.onclick = e => { const b = e.target.closest('[data-id]'); if (b) go('one', b.dataset.id, () => { const now = item(b.dataset.id); if (b.isConnected && size && b.matches('.place') === !cards.own(now.id)) { show('album', true); setTimeout(() => { if (ui.cur === s) b.focus({ preventScroll: true }); }, ui.calm.matches ? 0 : 280); /* once it lies in its place */ } else { const p = now.pack < 0 ? EARNED : now.pack; was = { sort: 'pack', pack: p, first: Math.max(0, of(p).filter(t => cards.own(t.id)).indexOf(now)) }; go('album', -1, false); } }); };
    },
  };
};
/** What a friend has. p: from theirs() in social.js, with p.has: { id: 1 }. at: 0 all of them, 1 the ones you lack, 2 their outfits. st: the order, the open pack and the first card on the page. */
VIEW.theirs = (p, back = () => home(5), at = 0, st = { sort: 'rare', pack: -1, first: 0 }) => {
  const has = l => l.filter(t => Object.hasOwn(p.has, t.id)), all = byWorth(has([...LIST, ...PRIZES].filter(t => !t.outfit))), news = all.filter(t => !cards.own(t.id)), suits = has(SUITS), n = ui.esc(p.name); at = +at; if (at === 1 && !news.length || at === 2 && !suits.length) at = 0;
  const card = t => { const i = cards.own(t.id); return !i && secret(t) ? `<div class="kard sm named r${t.kind}" role="img" aria-label="A secret card"><span class="pic secret"><b>?</b></span><span class="band"><span>A secret</span><i class="mk k${t.kind}"></i></span></div>` : small(t, 1, i ? '<u role="img" aria-label="You have it too"></u>' : ''); }, suit_ = t => `<span class="pg-suit" style="--c:${INK(t.ink)}"><img decoding="async" src="t/o_${t.id}.webp" alt=""><small>${t.name}</small>${cards.own(t.id) ? '<u role="img" aria-label="You have it too"></u>' : ''}</span>`;
  const tabs = [['Theirs', 'tomato', all.length], ...(news.length ? [['New to you', 'pink', news.length]] : []), ...(suits.length ? [['Outfits', 'leaf', suits.length]] : [])], where = tabs.findIndex(t => t[0] === ['Theirs', 'New to you', 'Outfits'][at]), room = ui.area(TABS() + (at ? 0 : SEG()), true), f = fits(room), again = (o, i = at) => go('theirs', p, back, i, { ...st, ...o }), packs = !at && st.sort === 'pack', open = packs && st.pack >= 0, WONS = has(WON), of = q => q === EARNED ? WONS : has(PACK[q]); size = f.per + '|' + room;
  const l = at === 2 ? suits : at ? news : open ? of(st.pack) : all, paged = at || open, pages = paged ? Math.max(1, Math.ceil(l.length / f.per)) : 1, page = Math.min(pages - 1, st.first / f.per | 0), turn = i => again({ first: i * f.per }), shut = () => ui.turnTo(() => again({ pack: -1, first: 0 }), -1), color = open ? st.pack === EARNED ? 'paper' : LOOKS[st.pack].ink : tabs[where][1];
  const body = !l.length ? nobody('Not yet', ['box', 100, 0]) : packs && !open ? shelf([...PACK.map((_, q) => q), ...(WONS.length ? [EARNED] : [])].map(q => { const m = of(q), k = q === EARNED ? WONS.length : PACK[q].filter(t => !secret(t)).length, h = q === EARNED ? k : m.filter(t => !secret(t)).length; return [q, q === EARNED ? 'paper' : LOOKS[q].ink, q === EARNED ? 'Earned' : LOOKS[q].name, q === EARNED ? some(k, 'card') : `${h} of ${k}`, h / k]; })) : grid(f, l.slice(page * f.per, (page + 1) * f.per).map(at === 2 ? suit_ : card));
  const note = !l.length ? open ? 'None of this pack yet.' : `${n} has no cards yet.` : at === 2 ? `Their outfits. A tick: you have it, too.${ui.pageOf(page, pages)}` : at ? `Cards you don’t have yet.${ui.pageOf(page, pages)}` : open ? `${st.pack === EARNED ? 'Won by playing' : LOOKS[st.pack].name}. A tick: you have it, too.${ui.pageOf(page, pages)}` : packs ? 'Tap a pack to see their cards.' : `${l.length > f.per ? `The ${nine(f.per)} rarest. ` : ''}A tick: you have it, too.`;
  return {
    ink: 'tomato', back: open ? shut : back, title: n, note, acts: open ? ui.arrows(page, pages, turn, ['All packs', shut, 'go']) : ui.arrows(page, pages, turn, ['My cards', () => go('album'), 'go']),
    body: `${ui.tabRow(tabs, where, 'Which cards')}<div class="pg-box">${at || !all.length ? '' : sorts(SORTS.slice(1), st.sort)}<div class="pg" style="--c:${INK(color)}">${body}</div></div>`,
    wire: s => {
      ui.onTabs(s, i => { const to = ['Theirs', 'New to you', 'Outfits'].indexOf(tabs[i][0]); ui.turnTo(() => again({ first: 0 }, to), i > where ? 1 : -1); }); ui.each(s, '[data-k]', e => { const k = e.dataset.k; if (k === st.sort && !open) return; ui.turnTo(() => again({ sort: k, pack: -1, first: 0 }), k === 'pack' && !open ? 1 : -1); }); ui.each(s, '[data-pack]', e => ui.turnTo(() => again({ pack: +e.dataset.pack, first: 0 }), 1));
      ui.leaf(s, page, pages, turn); if (paged && at !== 2) next(l.slice((page + 1) * f.per, (page + 2) * f.per));
      s.querySelector('.pg').onclick = e => { const b = e.target.closest('.kard'), t = b && item(b.dataset.id); if (b && !t) toast('A secret. You see it when you find one.'); if (t) toast(cards.own(t.id) ? `${t.name}. You have it too.` : `${t.name}, from ${t.pack < 0 ? 'playing' : LOOKS[t.pack].name}.`); };
      s.turned = () => again({});
    },
  };
};
// Turned, or a window of another size: as many cards as fit now.
ui.onResize(() => { const s = ui.cur; if (s.id !== 'album' && s.id !== 'theirs') { size = ''; return; } const old = size, r = ui.area(TABS() + (s.querySelector('.sorts') ? SEG() : 0)); if (fits(r).per + '|' + r === old) return; if (s.id === 'theirs') s.turned?.(); else go('album', -1, s.classList.contains('gone')); });

/* ---------- one card ---------- */
VIEW.one = function (id, back = () => go('album', -1, !cards.own(id))) {
  const t = item(id); if (!t || t.pack < 0 && !cards.own(id) && !cards.prizes) { queueMicrotask(() => go('album')); return null; } if (t.outfit) return suit(t, arguments[1]);
  const r = t.kind, p = t.pack, n = cards.own(id), hid = secret(t), from = p < 0 ? 'Won by playing' : LOOKS[p].name, cost = cards.price(id), wish = cards.wish(id);
  const following = () => { const l = [...CARDS, ...WON].filter(c => cards.own(c.id)), i = l.findIndex(c => c.id === id); return l.length < 2 ? null : l[(i + 1) % l.length].id; }, next = () => { const to = following(); if (!to) return toast('This is your only card so far.'); wipe('var(--k)', () => go('one', to, back)); };
  const mail = n && parcel(id), shelf = cards.fav().includes(id), put = b => { if (cards.fav().includes(id)) return toast('She’s on your shelf.'); cards.setFav([id, ...cards.fav()].slice(0, 3)); feel('success', 1); toast('On your shelf. Friends see your three best.'); b.textContent = 'On your shelf'; };
  let busy = false; const make = async () => { if (cards.treats < cost) return toast(`You have ${some(cards.treats, 'treat')}. ${cost - cards.treats} to go.`); if (busy) return; busy = true; let r; try { r = await cards.make(id); } catch (e) { toast(people.why(e), 4000); } busy = false; if (r && ui.cur.id === 'one') { feel('success', 1); go('one', id, back); const { have, all } = cards.set(p); if (have === all && !hid) { audio.play('unlock'); toast(`Set complete! All ${all} of ${from} are yours.`, 4000); } } };
  return {
    ink: n ? INKS[r] : 'k', cls: n && hid ? 'sec' : '', back, title: n || !hid ? t.name : 'Nobody knows',
    note: n ? `${t.n ? `No. ${t.n}. ` : ''}${kindOf(t)}, ${from}.${n > 1 ? ` You have ${n}.` : ''}` : p < 0 ? `${t.by}, and she’s yours.` : hid ? `A secret. Find her in a pack, or wish for her with ${wish} stars.` : `Not found yet. ${kindOf(t)}, ${from}.${cards.why(p) === 'closed' && PACKS[p].season ? ` ${opens(p)}.` : ''}`,
    body: `<span class="fit rword"><span>${n ? 'Yours' : 'Missing'}</span></span><div class="deal">${n ? '' : `<div class="place big r${r}" role="img" aria-label="An empty place"><b>${hid ? '?' : t.n || '?'}</b><span>Empty place</span>${marks(r)}</div>`}</div>`,
    acts: n ? [['Next', next, 'go'], [shelf ? 'On your shelf' : 'Put on shelf', put], ['Share', () => mail.send()]]
      : p < 0 ? [['Go play', () => home(0), 'go']] : hid ? [['Open a pack', () => go('packs', p, () => go('one', id, back)), 'go'], [`${wish} stars`, () => go('stars')]] : [[`Make her, ${cost} treats`, make, cards.treats >= cost ? 'go' : 'off'], ['Find in packs', () => go('packs', p, () => go('one', id, back))]],
    wire: s => { if (!n) tight(s); else { const k = bigCard(id); s.querySelector('.deal').replaceChildren(k); then(k, following()); mail.ahead(s.querySelector('.acts button:last-child')); } },
  };
};
/** An outfit as a card. */
const SUITS = [...LIST, ...PRIZES].filter(t => t.outfit);
function suit(t, back = () => go('wardrobe', t.id)) { // an outfit that isn't hers stands on gray
  const id = t.id, n = cards.own(id), won = t.pack < 0, wish = cards.wish(id), on = cards.wear === id, mail = n && parcel(id), try_ = () => go('wardrobe', id);
  const following = () => { const l = SUITS.filter(c => cards.own(c.id)); return l.length < 2 ? null : l[(l.indexOf(t) + 1) % l.length].id; }, next = () => { const to = following(); if (!to) return toast('This is her only outfit so far.'); wipe('var(--k)', () => go('one', to, back)); };
  return {
    ink: n ? INKS[t.r] : 'ash', back, title: t.name, note: n ? `${kindOf(t)}, ${won ? 'won by playing' : LOOKS[t.pack].name}.${on ? ' She’s wearing it.' : n > 1 ? ` You have ${n}.` : ''}` : won ? `${t.by} to get it.` : `${kindOf(t)}. Find it in ${LOOKS[t.pack].name} packs, or get it for ${wish} stars.`,
    body: `<span class="fit rword"><span>${n ? 'Hers' : 'Missing'}</span></span><div class="deal"></div>`,
    acts: n ? [on ? ['Her wardrobe', try_, 'go'] : ['Wear it', () => ui.need('wardrobe').then(m => m?.wear(id)), 'go'], ['Next', next], ['Share', () => mail.send()]]
      : won ? [['Go play', () => home(0), 'go'], ['Try it on', try_]] : [cards.stars >= wish ? [`${wish} stars`, () => go('stars'), 'go'] : ['Find in packs', () => go('packs', t.pack, () => go('one', id, back)), 'go'], ['Try it on', try_]],
    wire: s => { const k = bigCard(id); s.querySelector('.deal').replaceChildren(k); if (n) { then(k, following()); mail.ahead(s.querySelector('.acts button:last-child')); } },
  };
}
E.on('adopt', () => { for (const i of ['album', 'one']) if (ui.cur.id !== i) $('#' + i)?.replaceChildren(); }); // another player's album doesn't linger
