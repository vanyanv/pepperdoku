// The album, one card on its own, and what a card looks like at every size.
import { E } from './engine.js';
import { cards } from './collection.js';
import { LIST, LOOKS, PRIZES, item, secret } from './data.js';
import { KIND, PACKS } from './packs.js';
import * as ui from './ui.js';
const { $, INK, PAW, VIEW, calm, feel, go, home, share, show, some, toast, wipe } = ui, tick = () => new Promise(requestAnimationFrame);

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
/** Some cards move. The film comes from memory, because the page's rules allow no other kind. It is fetched while the card slides in, and starts once that lies still. */
async function film(k, t) {
  if (t.art !== 'v' || calm.matches || navigator.connection?.saveData) return;
  const still = new Promise(r => setTimeout(r, LIES)); try {
    const r = await fetch(`l/${t.id}.mp4`); if (!r.ok) return; const b = await r.blob(); await still; if (!k.isConnected) return; const u = URL.createObjectURL(b), v = document.createElement('video'), off = () => { v.remove(); URL.revokeObjectURL(u); }; if (!k.isConnected) return off();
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
const then = (k, id) => id && Promise.allSettled([...k.querySelectorAll('img')].map(i => i.decode())).then(() => setTimeout(() => k.isConnected && ahead(id), 300));
/** A large card that tilts, and moves if it can: an element for a .deal box. */
export function bigCard(id) { const t = item(id), k = document.createElement('div'); k.className = `kard big pop ${look(t)} ${t.art === 'e' ? 'edge' : ''}`; k.innerHTML = large(t); k.of = id; const her = k.querySelector('.her'); if (her) her.onerror = () => { her.parentElement.outerHTML = stamp(t); }; /* offline, and never seen this large: the small one */ k.setAttribute('role', 'img'); k.setAttribute('aria-label', `${t.name}, ${kindOf(t)}`); together(k, t); lean(k); requestAnimationFrame(() => { if (k.isConnected) { ui.squeeze(k.parentElement); const s = k.closest('#one'); s ? tight(s) : shrink(k.querySelector('.band>span')); film(k, t); alive(k, t); } }); return k; }

/** A title that is too long even at its narrowest gets smaller, and so does the name on a card. */
const shrink = e => { for (let i = 0; e && i < 4; i++) { const W = e.clientWidth, w = e.scrollWidth; if (!W || w <= W + 1) return; e.style.fontSize = `${Math.floor(parseFloat(getComputedStyle(e).fontSize) * W / w * 9.8) / 10}px`; } };
const NAME = ':is(.deal,.haul) .band>span:first-child';
export const tight = s => { shrink(s.querySelector('.slab b')); s.querySelectorAll(NAME).forEach(shrink); };
ui.onResize(() => { const s = ui.cur, b = s.querySelector('.slab b'); if (s.id === 'one' || s.id === 'treats') { for (const e of [b, ...s.querySelectorAll(NAME)]) e.style.fontSize = ''; ui.head(b); ui.squeeze(s); tight(s); } });

/* ---------- the album ---------- */
const CARDS = LIST.filter(t => !t.outfit), SECRETS = CARDS.filter(secret).length, PACK = LOOKS.map((_, p) => CARDS.filter(t => t.pack === p)), WON = PRIZES.filter(t => !t.outfit);
const small = t => { const n = cards.own(t.id), p = t.pack; return `<button class="kard sm r${t.kind} ${n ? '' : 'no'}" data-id="${t.id}" aria-label="${n || !secret(t) ? t.name : 'Secret card'}, ${kindOf(t)}${n > 1 ? `, you have ${n}` : n ? '' : ', not found yet'}"><span class="pic">${n ? `<img loading="lazy" decoding="async" width="300" height="400" src="t/${t.id}.webp" alt="">` : turned(Math.max(0, p))}</span><span class="band"><i class="mk k${t.kind}"></i></span>${n > 1 ? `<em>${n}</em>` : ''}</button>`; };
/** Fifteen at a time, five rows of three or three of five, with their height known: what is out of sight costs nothing. They start empty; the cards are put in below. */
const rows = (l, put) => { let h = ''; for (let i = 0; i < l.length; i += 15) { const part = l.slice(i, i + 15), n = part.length; put.push(part); h += `<div class="three batch" style="--r3:${Math.ceil(n / 3)};--r5:${Math.ceil(n / 5)}"></div>`; } return h; };
/** What is in sight at once, the rest when the screen has stopped sliding, or ahead of a finger that is quicker. Resolves when all is there. */
async function fill(s, l, put) {
  if (!put.some(Boolean)) return;
  const b = [...l.querySelectorAll('.batch')], one = i => { if (put[i]) { b[i].innerHTML = put[i].map(small).join(''); put[i] = null; } }, near = n => { const y = l.scrollTop, h = l.clientHeight; b.map((e, i) => put[i] && e.offsetTop < y + h * n && e.offsetTop + e.offsetHeight > y - h * (n - 1) ? i : -1).forEach(i => i < 0 || one(i)); };
  near(1); l.onscroll = () => near(2); await new Promise(r => setTimeout(r, ui.moves.on ? 900 : 260)); // the cards in sight are still landing, and the screen under it is put away
  for (let i = 0; i < b.length; i++) if (put[i]) { await tick(); await tick(); if (!l.isConnected || ui.cur !== s) return; /* a card was tapped: it goes on when that is closed */ one(i); } l.onscroll = null;
}
/** The first cards of the album come ahead while somebody looks at the packs, so that it isn't empty when it opens. */
let warm = null; ui.onShow(id => { if (id === 'packs' && !warm && !navigator.connection?.saveData) setTimeout(() => { warm ||= PACK[0].slice(0, 15).filter(t => cards.own(t.id)).map(t => Object.assign(new Image(), { fetchPriority: 'low', src: `t/${t.id}.webp` })); }, 1500); });
let touch = 0;
VIEW.album = (at = 0) => {
  const put = [], all = cards.set(), won = WON.filter(t => cards.prizes || cards.own(t.id));
  return {
    ink: 'k', title: `${all.have} of ${all.all}`, note: `And ${SECRETS} secrets nobody can see until they find one.`, back: () => home(3),
    body: `<div class="list">${LOOKS.map((k, p) => { const { have, all } = cards.set(p); return `<section style="--c:${INK(k.ink)}"><div class="set"><h2 class="fit"><span>${k.name}</span></h2><small>${have} of ${all} found</small><img loading="lazy" decoding="async" src="t/w${k.file}.webp" alt=""></div>${rows(PACK[p], put)}</section>`; }).join('')}${won.length ? `<section style="--c:var(--paper)"><div class="set"><h2 class="fit"><span>Earned</span></h2><small>${won.filter(t => cards.own(t.id)).length} of ${won.length} won by playing</small></div>${rows(won, put)}</section>` : ''}</div>`,
    acts: [['Open a pack', () => go('packs', at, () => go('album', at)), 'go'], ['Stars', () => go('stars')]],
    wire: s => { s.ariaHidden = null; s.style.transform = ''; /* see aside() in arrive.js */ const l = s.querySelector('.list'); l.onpointerdown = e => { const b = e.target.closest('.kard:not(.no)'); clearTimeout(touch); if (b) touch = setTimeout(ahead, 50, b.dataset.id); }; l.onpointercancel = () => clearTimeout(touch); /* the finger is still down: a head start for the large picture, unless it scrolls */ l.onclick = e => { const b = e.target.closest('.kard'); if (b) go('one', b.dataset.id, () => { const now = item(b.dataset.id); if (b.isConnected) { if (cards.own(now.id) && b.classList.contains('no')) b.outerHTML = small(now); show('album', true); fill(s, l, put); setTimeout(() => { if (ui.cur === s) s.querySelector(`[data-id="${now.id}"]`)?.focus({ preventScroll: true }); }, ui.calm.matches ? 0 : 280); /* once it lies in its place */ } else go('album', now.pack); }); }; if (at > 0) l.scrollTop = l.children[at]?.offsetTop || 0; fill(s, l, put); },
  };
};

/* ---------- one card ---------- */
VIEW.one = function (id, back = () => go('album', Math.max(0, item(id)?.pack ?? 0))) {
  const t = item(id); if (!t || t.pack < 0 && !cards.own(id) && !cards.prizes) { queueMicrotask(() => go('album')); return null; } if (t.outfit) return suit(t, arguments[1]);
  const r = t.kind, p = t.pack, n = cards.own(id), hid = secret(t), from = p < 0 ? 'Won by playing' : LOOKS[p].name, cost = cards.price(id), wish = cards.wish(id);
  const following = () => { const l = [...CARDS, ...WON].filter(c => cards.own(c.id)), i = l.findIndex(c => c.id === id); return l.length < 2 ? null : l[(i + 1) % l.length].id; }, next = () => { const to = following(); if (!to) return toast('This is your only card so far.'); wipe('var(--k)', () => go('one', to, back)); };
  const shelf = cards.fav().includes(id), put = b => { if (cards.fav().includes(id)) return toast('She’s on your shelf.'); cards.setFav([id, ...cards.fav()].slice(0, 3)); feel('success', 1); toast('On your shelf. Friends see your three best.'); b.textContent = 'On your shelf'; };
  const make = () => { if (cards.treats < cost) return toast(`You have ${some(cards.treats, 'treat')}. ${cost - cards.treats} to go.`); if (cards.make(id)) { feel('success', 1); go('one', id, back); } };
  return {
    ink: n ? INKS[r] : p < 0 ? 'paper' : LOOKS[p].ink, cls: n && hid ? 'sec' : '', back, title: n || !hid ? t.name : 'Nobody knows',
    note: n ? `${kindOf(t)}, ${from}.${n > 1 ? ` You have ${n}.` : ''}` : p < 0 ? `${t.by}, and she’s yours.` : hid ? `A secret. Find her in a pack, or wish for her with ${wish} stars.` : `Not found yet. ${kindOf(t)}, ${from}.${cards.why(p) === 'closed' && PACKS[p].season ? ` ${opens(p)}.` : ''}`,
    body: `<span class="fit rword"><span>${hid ? kindOf(t).split(' ')[0] : p < 0 ? 'Earned' : `No. ${t.n}`}</span></span><div class="deal">${n ? '' : `<div class="kard no r${r}" style="--pi:${INK(p < 0 ? 'paper' : LOOKS[p].ink)}" role="img" aria-label="A card face down"><span class="pic"><img class="turned" src="open/a/back${Math.max(0, p)}.webp" alt=""></span><span class="band"><span>${hid ? kindOf(t) : 'Not found yet'}</span>${marks(r)}</span></div>`}</div>`,
    acts: n ? [['Next', next, 'go'], [shelf ? 'On your shelf' : 'Put on shelf', put], ['Share', () => share(`${t.name}, ${kindOf(t)}. My PepperDoku card.`)]]
      : p < 0 ? [['Go play', () => home(0), 'go']] : hid ? [['Open a pack', () => go('packs', p, () => go('one', id, back)), 'go'], [`${wish} stars`, () => go('stars')]] : [[`Make her, ${cost} treats`, make, cards.treats >= cost ? 'go' : 'off'], ['Find in packs', () => go('packs', p, () => go('one', id, back))]],
    wire: s => { if (!n) tight(s); else { const k = bigCard(id); s.querySelector('.deal').replaceChildren(k); then(k, following()); } },
  };
};
/** An outfit as a card. */
const SUITS = [...LIST, ...PRIZES].filter(t => t.outfit), INKS = ['leaf', 'cobalt', 'tomato', 'leaf', 'marigold', 'marigold', 'pink', 'paper', 'violet', 'marigold'];
function suit(t, back = () => go('wardrobe', t.id)) {
  const id = t.id, n = cards.own(id), won = t.pack < 0, wish = cards.wish(id), on = cards.wear === id, try_ = () => go('wardrobe', id);
  const following = () => { const l = SUITS.filter(c => cards.own(c.id)); return l.length < 2 ? null : l[(l.indexOf(t) + 1) % l.length].id; }, next = () => { const to = following(); if (!to) return toast('This is her only outfit so far.'); wipe('var(--k)', () => go('one', to, back)); };
  return {
    ink: INKS[t.r], back, title: t.name, note: n ? `${kindOf(t)}, ${won ? 'won by playing' : LOOKS[t.pack].name}.${on ? ' She’s wearing it.' : n > 1 ? ` You have ${n}.` : ''}` : won ? `${t.by}, and it’s yours.` : `${kindOf(t)}. Hiding in ${LOOKS[t.pack].name}, or yours for ${wish} stars.`,
    body: `<span class="fit rword"><span>${kindOf(t).replace(' outfit', '')}</span></span><div class="deal"></div>`,
    acts: n ? [on ? ['Her wardrobe', try_, 'go'] : ['Wear it', () => ui.need('wardrobe').then(m => m?.wear(id)), 'go'], ['Next', next], ['Share', () => share(`${t.name}, ${kindOf(t)}. Pepper’s wearing it in PepperDoku.`)]]
      : won ? [['Go play', () => home(0), 'go'], ['Try it on', try_]] : [cards.stars >= wish ? [`${wish} stars`, () => go('stars'), 'go'] : ['Find in packs', () => go('packs', t.pack, () => go('one', id, back)), 'go'], ['Try it on', try_]],
    wire: s => { const k = bigCard(id); s.querySelector('.deal').replaceChildren(k); if (n) then(k, following()); },
  };
}
E.on('adopt', () => { for (const i of ['album', 'one']) if (ui.cur.id !== i) $('#' + i)?.replaceChildren(); }); // another player's album doesn't linger
