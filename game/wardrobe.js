// Pepper's outfits: look through them, try them on, wear one.
import { people } from './account.js';
import { cards } from './collection.js';
import { LIST, LOOKS, PLAIN, PRIZES, item } from './data.js';
import { kindOf, look, stamp } from './album.js';
import * as ui from './ui.js';
const { HIGH, INK, VIEW, cheer, dress, end, feel, fit, go, head, home, pep } = ui;

const WON = PRIZES.filter(t => t.outfit), SUITS = [PLAIN, ...LIST.filter(t => t.outfit)], shown = () => [...SUITS, ...WON.filter(t => cards.prizes || cards.own(t.id))];
/** Her picture, ready to be drawn, so the next outfit is there the moment somebody asks for it. */
const kept = new Map();
function picture(id) { let p = kept.get(id); if (!p) { const i = new Image(); i.decoding = 'async'; i.src = `fit/${id}.webp`; i.alt = ''; p = { i, ready: false }; p.wait = i.decode().then(() => { p.ready = true; }, () => { kept.delete(id); }); } kept.delete(id); kept.set(id, p); while (kept.size > 5) kept.delete(kept.keys().next().value); return p; }

/** What makes the finest outfits move. Fetched when nothing else is going on, so nobody waits for it later. */
let moves = null; const world = () => moves ||= import('./world.js').catch(e => { moves = null; throw e; }); (window.requestIdleCallback || setTimeout)(() => world().catch(() => { }));
/** The outfit as a card, in the corner. It opens the card. */
const mini = o => o.id === 'none' ? '' : `<button class="mini kard ${look(o)}" aria-label="${o.name} as a card">${stamp(o)}</button>`;
const facts = id => {
  const o = item(id), own = !!cards.own(id), on = cards.wear === id, cost = cards.wish(id);
  return { o, own, on, title: on ? 'Wearing it' : own ? 'Yours' : 'Not found yet', note: on ? 'On every screen, and on the board.' : own ? 'Wear it and the whole game changes ink.' : o.by ? `${o.by}, and it’s yours.` : `${kindOf(o).replace(' outfit', '')}. Hiding in ${LOOKS[o.pack].name}, or yours for ${cost} stars.`,
    acts: [on ? ['Go play', () => home(0), 'go'] : own ? ['Wear it', () => wear(id), 'go'] : o.by ? ['Go play', () => home(0), 'go'] : ['Find it in packs', () => go('packs', o.pack, () => go('wardrobe', id)), 'go'], ...(own || o.by ? [] : [[`${cost} stars`, () => go('stars')]]), ['Random', s => { const l = shown().filter(q => q.id !== s.at); s.to(l[Math.random() * l.length | 0].id); }]] };
};
VIEW.wardrobe = (id = cards.wear, now = '') => {
  const L = shown(); if (!L.some(o => o.id === id)) id = 'none'; const f = facts(id), st = { at: id, to: null };
  return {
    ink: f.o.ink, title: f.title, note: f.note, back: () => home(4),
    body: `<span class="fit"><span>${f.o.name}</span></span>${pep(id, now)}${mini(f.o)}<div class="rail" role="group" aria-label="Outfits">${L.map(o => { const own = cards.own(o.id); return `<button class="r${o.r} ${own ? 'own' : ''}" data-o="${o.id}" style="--c:${INK(o.ink)}" ${o.id === id ? 'aria-current="true"' : ''} aria-label="${o.name}${own ? ', yours' : ', not found yet'}"><img loading="lazy" decoding="async" width="88" height="88" src="fit/${o.id}-${o.world ? 'w' : 'h'}.webp" alt=""></button>`; }).join('')}</div>`,
    acts: f.acts.map(([t, fn, c]) => [t, () => fn(st), c]),
    wire: s => {
      const rail = s.querySelector('.rail'), by = new Map([...rail.children].map(b => [b.dataset.o, b])), word = s.querySelector('.fit'), note = s.querySelector('.slab i'), title = s.querySelector('.slab b'), acts = s.querySelector('.acts'); let turn = 0;
      const corner = () => { const e = s.querySelector('.mini'); if (e) e.onclick = () => { feel('light', 1); const id = st.at; go('one', id, () => go('wardrobe', id)); }; }; corner();
      /** On the poster only what she wears moves and glows. Its ink stays as it is. */
      const glow = () => { const o = item(st.at); if (o.world && !ui.calm.matches) world().then(m => { const p = s.querySelector('.pep'); if (p?.isConnected && ui.cur === s && item(st.at) === o) m.live(p, o); }).catch(() => { }); };
      /** Called with the tap, before her picture is there: what moves gets ready next to it. */
      const wake = id => { const i = L.findIndex(o => o.id === id); if (!ui.calm.matches) world().then(m => { if (ui.cur === s && st.at === id) return m.ready(L[i], [1, -1].map(d => L[(i + d + L.length) % L.length]), L, () => ui.cur === s && s.isConnected); }).catch(() => { }); }; wake(id); glow();
      const near = i => { for (const d of [1, -1]) picture(L[(i + d + L.length) % L.length].id); };
      const middle = (b, smooth) => rail.scrollTo({ left: b.offsetLeft - (rail.clientWidth - b.offsetWidth) / 2, behavior: smooth && !ui.calm.matches ? 'smooth' : 'instant' });
      /** Everything but the picture changes at once; the picture follows as soon as it can be drawn, which for a neighbor is at once too. */
      st.to = async to => {
        if (to === st.at) return; const my = ++turn, was = by.get(st.at), b = by.get(to), f = facts(to), p = picture(to); st.at = to; feel('selection', 1); wake(to);
        const box = [word.clientWidth, word.clientHeight]; if (box[0]) middle(b, true); // reads first
        was.removeAttribute('aria-current'); b.setAttribute('aria-current', 'true'); s.style.setProperty('--ink', INK(f.o.ink)); ui.around(f.o.ink); note.textContent = f.note; head(title, f.title); fit(word, f.o.name);
        acts.replaceChildren(...f.acts.map(([t, fn, c = '']) => { const e = document.createElement('button'); e.textContent = t; e.className = c; e.onclick = () => { feel('light', 1); fn(st); }; return e; })); s.style.setProperty('--an', f.acts.length); ui.roomy(s);
        if (!p.ready) await Promise.race([p.wait, new Promise(r => setTimeout(r, 900))]); if (my !== turn || !s.isConnected) return;
        const old = s.querySelector('.pep'), e = document.createElement('span'); e.className = 'pep now'; e.dataset.pep = ''; e.append(p.i.isConnected ? p.i.cloneNode() : p.i); old.replaceWith(e); s.querySelector('.mini')?.remove(); e.insertAdjacentHTML('afterend', mini(f.o)); corner(); glow(); setTimeout(() => { if (my === turn) near(L.findIndex(o => o.id === to)); }, 120);
      };
      rail.onclick = e => { const b = e.target.closest('button'); if (b) st.to(b.dataset.o); }; middle(by.get(id)); setTimeout(() => near(L.findIndex(o => o.id === id)), 300);
      let x = null; const step = d => { const i = L.findIndex(o => o.id === st.at); st.to(L[(i + d + L.length) % L.length].id); };
      s.onpointerdown = e => { x = e.target.closest('button,.rail,.slab') ? null : e.clientX; }; s.onpointerup = e => { if (x !== null && Math.abs(e.clientX - x) > 40) step(e.clientX < x ? 1 : -1); x = null; }; s.onpointercancel = () => { x = null; };
      s.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); const in_ = rail.contains(document.activeElement); step(d); if (in_) by.get(st.at).focus({ preventScroll: true }); } };
    },
  };
};
export function wear(id) {
  if (!cards.setWear(id)) return ui.toast('Your phone couldn’t save that. Check that it has room left.', 4000); feel('success', 1); dress(); const o = item(id);
  end({ ink: o.ink, big: 'Ta-da', art: cheer(0), numb: HIGH, word: 'All dressed', main: 'Show me', note: `${id === 'none' ? 'Just Pepper, as she is.' : `${o.name} is on.`}${people.on?.() ? ' Your friends see it too.' : ''}`, go: () => home(0), tabs: [['Change', () => go('wardrobe')]], back: () => go('wardrobe') });
}
