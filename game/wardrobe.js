// Pepper's outfits: look through them, try them on, wear one.
import { people } from './account.js';
import { cards } from './collection.js';
import { LIST, LOOKS, PLAIN, PRIZES, item } from './data.js';
import { kindOf, look, stamp } from './album.js';
import * as ui from './ui.js';
const { $, HIGH, INK, VIEW, after, cheer, dress, end, feel, fit, go, home, pep } = ui;

const WON = PRIZES.filter(t => t.outfit), SUITS = [PLAIN, ...LIST.filter(t => t.outfit)], shown = () => [...SUITS, ...WON.filter(t => cards.prizes || cards.own(t.id))];
/** Her pictures, ready to be drawn, so an outfit is there the moment somebody asks for it. The sharp ones take 8 MB each once decoded: only a few
 * stay. The small ones (fit/<id>-s.webp, 7 KB) all stay: one of them shows in the same frame as the tap, until the sharp one can be drawn. */
const kept = new Map(), small = new Map();
function load(id, src, how, all) { const i = new Image(), p = { i, ready: false }; i.decoding = how.now ? 'sync' : 'async'; i.fetchPriority = how.first ? 'high' : 'low'; i.alt = ''; p.wait = new Promise((yes, no) => { i.onload = yes; i.onerror = p.no = no; }).then(() => i.decode()).then(() => p.ready = true, () => { if (all.get(id) === p) all.delete(id); return false; }); i.src = src; return p; }
function picture(id, first) { const p = kept.get(id) || load(id, `fit/${id}.webp`, { first }, kept); kept.delete(id); kept.set(id, p); while (kept.size > 6) kept.delete(kept.keys().next().value); return p; }
function tiny(id, first) { let p = small.get(id); if (!p) small.set(id, p = load(id, `fit/${id}-s.webp`, { first, now: true }, small)); return p; }
/** What was on its way and nobody waits for any more makes room on a slow line. (decode() of a picture that is taken back never ends in Chrome, and then it leaks: so load first.) */
const drop = id => { for (const [k, p] of kept) if (k !== id && !p.i.complete) { p.i.removeAttribute('src'); p.no(); } };

/** What makes the finest outfits move. Fetched when nothing else is going on, so nobody waits for it later. */
let moves = null; const world = () => moves ||= import('./world.js').catch(e => { moves = null; throw e; }); (window.requestIdleCallback || setTimeout)(() => world().catch(() => { }));
/** The outfit as a card, in the corner. It opens the card. */
const mini = o => o.id === 'none' ? '' : `<button class="mini kard ${look(o)}" aria-label="${o.name} as a card">${stamp(o)}</button>`;
const facts = id => {
  const o = item(id), own = !!cards.own(id), on = cards.wear === id, cost = cards.wish(id);
  return { o, own, on, title: on ? 'Wearing it' : own ? 'Yours' : 'Not found yet', note: on ? 'On every screen, and on the board.' : own ? 'Wear it and the whole game changes ink.' : o.by ? `${o.by}, and it’s yours.` : `${kindOf(o).replace(' outfit', '')}. Hiding in ${LOOKS[o.pack].name}, or yours for ${cost} stars.`,
    acts: [on ? ['Go play', () => home(0), 'go'] : own ? ['Wear it', () => wear(id), 'go'] : o.by ? ['Go play', () => home(0), 'go'] : ['Find it in packs', () => go('packs', o.pack, () => go('wardrobe', id)), 'go'], ...(own || o.by ? [] : [[`${cost} stars`, () => go('stars')]]), ['Random', s => s.to(s.luck())]] };
};
/** The grid's pictures (t/o_<id>.webp, 7 KB), all of them fetched and drawn once as soon as nothing else is going on, and then kept: the grid is whole in the first frame. */
const tiles = new Map(), tile = id => { let i = tiles.get(id); if (!i) { i = new Image(180, 240); i.alt = ''; i.decoding = 'sync'; i.onerror = () => { if (tiles.get(id) === i) tiles.delete(id); }; i.src = `t/o_${id}.webp`; tiles.set(id, i); } return i; };
const early = async () => { if (navigator.connection?.saveData) return; for (const o of shown()) { const i = tile(o.id); await i.decode().catch(() => { }); } }; (window.requestIdleCallback || setTimeout)(() => early());

/** Every outfit at once: go('wardrobe'). One of them up close: go('wardrobe', 'pirate'). */
VIEW.wardrobe = (id, now) => id == null ? all() : one(id, now);

/* All outfits on one screen. What she wears comes first and is as wide as it takes to fill the last row; then hers, then those still to find, the rarest first. */
const COLS = 5;
const order = () => { const on = item(cards.wear), l = shown().filter(o => o !== on); return [on, ...l.filter(o => cards.own(o.id)), ...l.filter(o => !cards.own(o.id))]; };
/** The grid stays in the page while one outfit is up close, laid out and drawn, just beside the screen: so neither the way in nor the way back has to build it. It is made again when something on it has changed. */
let grid = null; const keyOf = L => L.map(o => o.id + +!!cards.own(o.id)).join();
function field(L = order()) {
  const key = keyOf(L); if (grid?.key === key) return grid; grid?.e.remove(); const e = document.createElement('div'), g = e.appendChild(document.createElement('div')), wide = COLS - (L.length - 1) % COLS; e.className = 'in'; g.className = 'suits'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Outfits');
  return grid = { key, e, g, on: true, /* the next few, until none is left */ more(most) { const at = g.childElementCount, l = L.slice(at, at + most); g.insertAdjacentHTML('beforeend', l.map((o, k) => { const i = at + k, mine = cards.own(o.id), w = i ? 1 : wide; return `<button class="${mine ? 'own' : 'no'} ${w > 1 ? 'wide' : ''}" ${this.on ? '' : 'tabindex="-1"'} data-o="${o.id}" style="--c:${INK(o.ink)};grid-column:span ${w}" aria-label="${o.name}${i ? mine ? ', yours' : ', not found yet' : ', wearing it'}">${w > 1 ? `<em>Wearing<br>${o.name}</em>` : `<small>${o.name}</small>`}</button>`; }).join(''));
    for (const b of [...g.children].slice(at)) { b.prepend(tile(b.dataset.o)); b.onclick = () => { if (!this.on) return; feel('light', 1); closer(b); }; b.onpointerdown = () => { if (!this.on) return; tiny(b.dataset.o, true); picture(b.dataset.o, true); }; } return at + most < L.length; },
    /** In use, or waiting beside the screen, where neither a key nor a screen reader finds it. Not `inert`, which styles everything in it anew. */
    use(on) { g.querySelector('.floor')?.remove(); e.querySelectorAll('.floor').forEach(h => h.remove()); if (this.on === on) return; this.on = on; if (on) { g.classList.remove('waits', 'ghost'); g.style.cssText = ''; e.removeAttribute('aria-hidden'); } else e.setAttribute('aria-hidden', 'true'); for (const b of g.children) if (on) b.removeAttribute('tabindex'); else b.tabIndex = -1; } };
}
function all() {
  const L = order(), n = L.length, own = L.filter(o => o !== PLAIN && cards.own(o.id)).length, left = L.filter(o => !cards.own(o.id)).length, f = field(L); while (f.more(99)); f.use(true);
  return {
    ink: 'k', cls: 'grid', title: left ? `${own} of ${n - 1}` : `All ${n - 1}`, note: `${left ? own ? 'Ticked ones are hers. ' : 'They all hide in packs. ' : 'She has every single one. '}Tap one to try it on.`, back: () => home(4), keep: f.e,
  };
}
/* The way in and out: the ink of the tapped outfit grows over the grid and Pepper grows with it. Going back, both shrink to her place. Only transforms and
 * opacity move, each in a layer of its own, so the page has nothing to do between the first picture and the last, at 60 or at 120 pictures a second. */
const ZOOM = { duration: 260, delay: -16, easing: 'cubic-bezier(.3,.7,.1,1)', fill: 'both' };
/** Over when nothing zooms. Until then nothing is drawn, built or read ahead. */
let still = Promise.resolve(), living = null; const world_ = () => still.then(world);
/** A block of ink over the grid, and how it lies on one outfit. */
const block = (r, b, ink) => { const e = document.createElement('i'); e.className = 'inkb'; e.style.cssText = `background:${INK(ink)};height:${b.height}px`; return [e, `translate(${r.left - b.left}px,${r.top - b.top}px) scale(${r.width / b.width},${r.height / b.height})`]; };
/** From her place on the poster to her place in the grid. The middle of her is .44 down the large picture. */
const from = (r, b) => { const w = Math.min(r.width, r.height * .9); return `translate(${r.left + w / 2 - b.left - b.width / 2}px,${r.top + r.height / 2 - b.top - b.height * .44}px) scale(${w / b.width * 1.35})`; };
function closer(e) {
  const id = e.dataset.o, r = e.getBoundingClientRect(), g = e.closest('.suits'), b = g.getBoundingClientRect(), high = b.height; let over; still = new Promise(r => { over = r; }); g.classList.add('ghost'); g.style.cssText = `bottom:auto;height:${high}px`; const s = go('wardrobe', id); const wait = () => { if (g.classList.contains('ghost')) g.classList.replace('ghost', 'waits'); }; if (ui.calm.matches || !s?.querySelector) { wait(); return over(); } ui.hush(180);
  const p = s.querySelector('.pep'), pb = p.getBoundingClientRect(), [k, small] = block(r, b, item(id).ink); g.parentNode.after(k);
  p.style.transformOrigin = '50% 44%'; p.animate([{ transform: from(r, pb) }, { transform: 'none' }], ZOOM).onfinish = a => { a.target.cancel(); p.style.transformOrigin = ''; };
  s.querySelectorAll('.in>.fit,.mini,.rail,.zoom').forEach(e => e.animate([{ opacity: 0 }, { opacity: 0, offset: .35 }, { opacity: 1 }], { duration: ZOOM.duration }));
  k.animate([{ transform: small }, { transform: 'none' }], ZOOM).onfinish = () => { if (k.isConnected) wait(); k.remove(); over(); if (p.isConnected && ui.cur === s) ui.moves.wake?.(); }; setTimeout(over, 600);
}
function back(id) {
  living?.stop(); living = null; ui.moves.rest?.(); // she holds still while she shrinks
  const was = $('#wardrobe .pep'), { width, height, left, bottom } = getComputedStyle(was), pb = was.getBoundingClientRect(), s = go('wardrobe'), e = s.querySelector(`[data-o="${id}"]`), g = s.querySelector('.suits'); if (!e) return; e.focus({ preventScroll: true }); if (g.scrollHeight > g.clientHeight) e.scrollIntoView({ block: 'nearest' }); if (ui.calm.matches) return; ui.hush(180);
  const r = e.getBoundingClientRect(), b = g.getBoundingClientRect(), [k, small] = block(r, b, item(id).ink), h = Object.assign(document.createElement('div'), { className: 'suits ghost floor' }); h.inert = true; h.style.height = b.height + 'px'; was.classList.remove('now'); Object.assign(was.style, { width, height, left, bottom: 'auto', top: pb.top - b.top + 'px', transformOrigin: '50% 44%' }); h.append(k, was); g.after(h);
  was.animate([{ transform: 'none' }, { transform: from(r, pb) }], ZOOM); k.animate([{ transform: 'none' }, { transform: small }], ZOOM); h.animate([{ opacity: 1 }, { opacity: 1, offset: .7 }, { opacity: 0 }], { duration: ZOOM.duration }).onfinish = () => h.remove();
}

const one = (id, now = '') => {
  const L = order(); if (!L.some(o => o.id === id)) id = 'none'; const f = facts(id), st = { at: id, to: null, luck: null }; if (grid?.e.isConnected) { grid.use(false); if (!grid.g.classList.contains('ghost')) grid.g.classList.add('waits'); }
  return {
    ink: f.o.ink, title: f.title, note: f.note, back: () => back(st.at),
    keep: grid?.e.isConnected ? grid.e : null, body: `<span class="fit"><span>${f.o.name}</span></span>${pep(id, now)}${mini(f.o)}<button class="zoom" data-all><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M1 1h6v10H1zM9 1h6v10H9zM17 1h6v10h-6zM1 13h6v10H1zM9 13h6v10H9zM17 13h6v10h-6z"/></svg>All outfits</button><div class="rail" role="group" aria-label="Outfits">${L.map(o => { const own = cards.own(o.id); return `<button class="r${o.r} ${own ? 'own' : ''}" data-o="${o.id}" style="--c:${INK(o.ink)}" ${o.id === id ? 'aria-current="true"' : ''} aria-label="${o.name}${own ? ', yours' : ', not found yet'}"><img loading="lazy" fetchpriority="low" decoding="async" width="88" height="88" src="fit/${o.id}-${o.world ? 'w' : 'h'}.webp" alt=""></button>`; }).join('')}</div>`,
    acts: f.acts.map(([t, fn, c]) => [t, () => fn(st), c]),
    wire: s => {
      const rail = s.querySelector('.rail'), by = new Map([...rail.children].map(b => [b.dataset.o, b])), word = s.querySelector('.fit'), note = s.querySelector('.slab i'), title = s.querySelector('.slab b'), acts = s.querySelector('.acts'); let turn = 0;
      const corner = () => { const e = s.querySelector('.mini'); if (e) e.onclick = () => { feel('light', 1); const id = st.at; go('one', id, () => go('wardrobe', id)); }; }; corner(); s.querySelector('[data-all]').onclick = () => { feel('light', 1); back(st.at); };
      /** On the poster only what she wears moves and glows. Its ink stays as it is. */
      const glow = () => { const o = item(st.at); if (o.world && !ui.calm.matches) world_().then(m => { const p = s.querySelector('.pep'); if (p?.isConnected && ui.cur === s && rail.isConnected && item(st.at) === o) living = m.live(p, o); }).catch(() => { }); };
      /** Called with the tap, before her picture is there: what moves gets ready next to it. */
      const wake = id => { const i = L.findIndex(o => o.id === id); if (!ui.calm.matches) world_().then(m => { if (ui.cur === s && rail.isConnected && st.at === id) return m.ready(L[i], [1, -1].map(d => L[(i + d + L.length) % L.length]), L, () => ui.cur === s && s.isConnected); }).catch(() => { }); }; wake(id); glow();
      let way = 1, dice = ''; st.luck = () => { while (!dice || dice === st.at) dice = L[Math.random() * L.length | 0].id; return dice; }; // rolled before the tap, so that one is ready, too
      /** Reads ahead, two at a time so a tap never queues behind it: the small ones around her, the sharp ones that come next (first the way she is going), then every other small one. */
      let plan = 0; const near = async () => {
        const my = ++plan, n = L.length, i = L.findIndex(o => o.id === st.at), at = d => L[(i + d + n) % n].id, far = [...L.keys()].slice(1).map(k => k % 2 ? (k + 1) / 2 : -k / 2).map(at), low = far.map(id => () => tiny(id).wait), high = [at(way), at(-way), st.luck(), at(2 * way)].map(id => () => picture(id).wait);
        const q = [() => tiny(st.luck()).wait, ...low.splice(0, 8), ...high, ...(navigator.connection?.saveData ? [] : low)]; await still; await Promise.all([1, 2].map(async () => { while (q.length && my === plan && rail.isConnected && ui.cur === s) await q.shift()(); }));
      };
      const middle = (b, smooth) => rail.scrollTo({ left: b.offsetLeft - (rail.clientWidth - b.offsetWidth) / 2, behavior: smooth && !ui.calm.matches ? 'smooth' : 'instant' });
      /** Everything but the picture changes at once; the picture, too: the small one when the sharp one is not there yet. The old outfit only stays while neither is. */
      st.to = async to => {
        if (to === st.at) return; const my = ++turn; plan++; const was = by.get(st.at), b = by.get(to), f = facts(to), q = tiny(to, true); if (!kept.get(to)?.ready) drop(to); const p = picture(to, true), a = L.findIndex(o => o.id === st.at), z = L.findIndex(o => o.id === to), k = (z - a + L.length) % L.length; way = k * 2 > L.length ? -1 : 1; st.at = to; feel('selection', 1); wake(to);
        const box = [word.clientWidth, word.clientHeight], [wide] = ui.heads(title, [f.title]); if (box[0]) middle(b, true); // reads first: a look at a box after the ink and the words have changed is one more layout
        was.removeAttribute('aria-current'); b.setAttribute('aria-current', 'true'); s.style.setProperty('--ink', INK(f.o.ink)); ui.around(f.o.ink); note.textContent = f.note; title.textContent = f.title; title.style.fontStretch = wide; fit(word, f.o.name, box);
        acts.replaceChildren(...f.acts.map(([t, fn, c = '']) => { const e = document.createElement('button'); e.textContent = t; e.className = c; e.onclick = () => { feel('light', 1); fn(st); }; return e; })); s.style.setProperty('--an', f.acts.length); ui.roomy(s);
        if (!p.ready && !q.ready) await new Promise(r => { for (const w of [p.wait, q.wait]) w.then(ok => ok && r()); Promise.all([p.wait, q.wait]).then(r); }); if (my !== turn || !s.isConnected) return;
        const old = s.querySelector('.pep'), e = document.createElement('span'); e.className = 'pep now'; e.dataset.pep = ''; if (q.ready) e.append(q.i); if (p.ready || !q.ready) e.append(p.i); old.replaceWith(e); old.replaceChildren(); if (ui.moves.on) ui.moves.dress(e); s.querySelector('.mini')?.remove(); e.insertAdjacentHTML('afterend', mini(f.o)); corner(); glow();
        if (!await p.wait || my !== turn) return; if (p.i.parentNode !== e) q.i.after(p.i); await p.i.decode().catch(() => { }); requestAnimationFrame(() => { if (my === turn) { q.i.remove(); e.dataset.sharp = ''; near(); } }); // the small one leaves when the sharp one covers it
      };
      /** Somebody who came here another way goes to the grid later, too. A few at a time. */
      const ahead = () => { if (!rail.isConnected || ui.cur !== s || turn) return; const f = field(); if (!f.e.isConnected) { f.use(false); f.g.classList.add('waits'); s.prepend(f.e); } if (f.more(6)) later(ahead); }, later = fn => (window.requestIdleCallback || setTimeout)(fn); if (!navigator.connection?.saveData) setTimeout(() => still.then(() => later(ahead)), 700);
      rail.onclick = e => { const b = e.target.closest('button'); if (b) st.to(b.dataset.o); }; middle(by.get(id));
      rail.onpointerdown = e => { const id = e.target.closest('button')?.dataset.o; if (id && id !== st.at) { tiny(id, true); picture(id, true); } }; // the finger is down: half of the wait is over before it lifts
      { const i = s.querySelector('.pep img'), q = tiny(id, true); if (!i.complete) q.wait.then(ok => { if (ok && !turn && !i.complete) i.before(q.i); }); i.decode().catch(() => { }).then(() => { if (!turn) { q.i.remove(); near(); } }); }
      let x = null; const step = d => { const i = L.findIndex(o => o.id === st.at); st.to(L[(i + d + L.length) % L.length].id); };
      s.onpointerdown = e => { x = e.target.closest('button,.rail,.slab') ? null : e.clientX; }; s.onpointerup = e => { if (x !== null && Math.abs(e.clientX - x) > 40) step(e.clientX < x ? 1 : -1); x = null; }; s.onpointercancel = () => { x = null; };
      s.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); const in_ = rail.contains(document.activeElement); step(d); if (in_) by.get(st.at).focus({ preventScroll: true }); } };
    },
  };
};
export function wear(id) {
  if (!cards.setWear(id)) return ui.toast('Your phone couldn’t save that. Check that it has room left.', 4000); feel('success', 1); after(dress); const o = item(id); // home and the board change behind the poster, after it has been drawn
  end({ ink: o.ink, big: 'Ta-da', art: cheer(0), numb: HIGH, word: 'All dressed', main: 'Show me', note: `${id === 'none' ? 'Just Pepper, as she is.' : `${o.name} is on.`}${people.on?.() ? ' Your friends see it too.' : ''}`, go: () => home(0), tabs: [['Change', () => go('wardrobe')]], back: () => go('wardrobe') });
}
