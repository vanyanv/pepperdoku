// Pepper asks a player without an account to join: once after level 3, and when a chest held something rare or shiny.
// "Not now" is always there, and the game goes on either way.
import { CARDS } from './cards.js';
import { GIFT_UNTIL } from './news.js';

const LEVELS = 3, RARE = 3; // from this many levels on she asks, and this many rare finds at most, one a day

export function createJoin(g) {
  const { $, audio, calm, tap, dayKey, saveNow, people, cards } = g, S = () => g.state;
  const can = () => people.api && !people.on() && !people.young() && navigator.onLine !== false && !document.querySelector('dialog[open]');
  const J = () => S().join, today = () => J().day === dayKey();
  /** Whether leaving this win sheet is the moment for the one ask about levels. Never on the same day as one about a card. */
  const due = () => people.api && !people.on() && !people.young() && navigator.onLine !== false && !J().lvl && S().lvl >= LEVELS && !today();
  const some = (n, w) => `${n.toLocaleString('en-US')} ${w}${n === 1 ? '' : 's'}`;

  let then = null, yes = false;
  function ask(kind, h, p, go, next) {
    $('dJoin').dataset.kind = kind;     $('joinH').textContent = h; $('joinP').textContent = p; $('joinGo').textContent = go; then = next || null; yes = false;
    $('dJoin').returnValue = ''; $('dJoin').showModal(); g.pose($('joinCat'), 'peek'); $('joinGo').focus({ preventScroll: true }); audio.play('unlock'); g.buzz(14);
  }
  function level(next) { // true when she asks; next runs once the player is done with her, signed in or not
    if (!due() || !can()) return false; J().lvl = true; saveNow(); const n = cards.count(), t = cards.jar();
    const keep = [[`Level ${(S().lvl + 1).toLocaleString('en-US')}`, '#f7b32f'], t && [some(t, 'treat'), '#7ed6a5'], n && [some(n, 'card'), '#f7aecb']].filter(Boolean);
    $('joinKeep').replaceChildren(...keep.map(([text, f], i) => { const b = document.createElement('b'); b.textContent = text; b.style.cssText = `--f:${f};--i:${i}`; return b; }));
    ask('level', 'Shall I guard these for you?', 'Right now they only live on this device. Join me and I’ll sit on them, so they’re safe if you switch or lose your phone.' + (Date.now() < GIFT_UNTIL ? ' Join by January 1 and you also get 10 packs of my new cards when they come out.' : ''), 'Yes, guard them', next); return true;
  }
  function card(id) { // id as in the card book, with a * for a shiny one
    if (!can() || today() || J().rare >= RARE) return false; const c = CARDS.find(c => c.id === id.replace('*', '')), shiny = id.endsWith('*'); if (!c) return false; J().rare++; J().day = dayKey(); saveNow();
    const d = cards.thumb(id); d.className = 'pcard'; $('joinKeep').replaceChildren(d);
    ask('card', shiny ? 'Ooh, a shiny me!' : c.r > 1 ? 'A legendary me!' : 'That’s a rare me!', `“${c.name}” only lives on this device. Join me and I’ll keep all your cards safe, even on a new phone.`, 'Yes, keep it safe'); return true;
  }
  tap('joinGo', () => { yes = true; $('dJoin').close(); });
  $('joinNo').onclick = () => { // she ducks back down behind the edge
    if ($('joinNo').disabled) return; audio.play('tap'); if (calm.matches) return $('dJoin').close(); $('joinNo').disabled = true; $('dJoin').classList.add('bye'); setTimeout(() => $('dJoin').close(), 240);
  };
  $('dJoin').addEventListener('close', () => { const f = then; then = null; $('joinNo').disabled = false; $('dJoin').classList.remove('bye'); $('joinKeep').replaceChildren(); if (yes) people.open(null, f || (() => { })); else f?.(); });
  return { due, level, card };
}
