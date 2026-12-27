// Pepper's outfits: look through them, try them on, wear one.
import { people } from './account.js';
import { cards } from './collection.js';
import { LIST, LOOKS, PLAIN, PRIZES, item } from './data.js';
import { kindOf, look, stamp } from './album.js';
import * as ui from './ui.js';
const { HIGH, INK, VIEW, after, cheer, dress, end, feel, fit, go, home, pep } = ui;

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
VIEW.wardrobe = (id = cards.wear, now = '') => {
  const L = shown(); if (!L.some(o => o.id === id)) id = 'none'; const f = facts(id), st = { at: id, to: null, luck: null };
  return {
    ink: f.o.ink, title: f.title, note: f.note, back: () => home(4),
    body: `<span class="fit"><span>${f.o.name}</span></span>${pep(id, now)}${mini(f.o)}<div class="rail" role="group" aria-label="Outfits">${L.map(o => { const own = cards.own(o.id); return `<button class="r${o.r} ${own ? 'own' : ''}" data-o="${o.id}" style="--c:${INK(o.ink)}" ${o.id === id ? 'aria-current="true"' : ''} aria-label="${o.name}${own ? ', yours' : ', not found yet'}"><img loading="lazy" fetchpriority="low" decoding="async" width="88" height="88" src="fit/${o.id}-${o.world ? 'w' : 'h'}.webp" alt=""></button>`; }).join('')}</div>`,
    acts: f.acts.map(([t, fn, c]) => [t, () => fn(st), c]),
    wire: s => {
      const rail = s.querySelector('.rail'), by = new Map([...rail.children].map(b => [b.dataset.o, b])), word = s.querySelector('.fit'), note = s.querySelector('.slab i'), title = s.querySelector('.slab b'), acts = s.querySelector('.acts'); let turn = 0;
      const corner = () => { const e = s.querySelector('.mini'); if (e) e.onclick = () => { feel('light', 1); const id = st.at; go('one', id, () => go('wardrobe', id)); }; }; corner();
      /** On the poster only what she wears moves and glows. Its ink stays as it is. */
      const glow = () => { const o = item(st.at); if (o.world && !ui.calm.matches) world().then(m => { const p = s.querySelector('.pep'); if (p?.isConnected && ui.cur === s && item(st.at) === o) m.live(p, o); }).catch(() => { }); };
      /** Called with the tap, before her picture is there: what moves gets ready next to it. */
      const wake = id => { const i = L.findIndex(o => o.id === id); if (!ui.calm.matches) world().then(m => { if (ui.cur === s && st.at === id) return m.ready(L[i], [1, -1].map(d => L[(i + d + L.length) % L.length]), L, () => ui.cur === s && s.isConnected); }).catch(() => { }); }; wake(id); glow();
      let way = 1, dice = ''; st.luck = () => { while (!dice || dice === st.at) dice = L[Math.random() * L.length | 0].id; return dice; }; // rolled before the tap, so that one is ready, too
      /** Reads ahead, two at a time so a tap never queues behind it: the small ones around her, the sharp ones that come next (first the way she is going), then every other small one. */
      let plan = 0; const near = async () => {
        const my = ++plan, n = L.length, i = L.findIndex(o => o.id === st.at), at = d => L[(i + d + n) % n].id, far = [...L.keys()].slice(1).map(k => k % 2 ? (k + 1) / 2 : -k / 2).map(at), low = far.map(id => () => tiny(id).wait), high = [at(way), at(-way), st.luck(), at(2 * way)].map(id => () => picture(id).wait);
        const q = [() => tiny(st.luck()).wait, ...low.splice(0, 8), ...high, ...(navigator.connection?.saveData ? [] : low)]; await Promise.all([1, 2].map(async () => { while (q.length && my === plan && s.isConnected && ui.cur === s) await q.shift()(); }));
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
