// Who asks to be friends, whom this player has asked, and who may ask. One load of this file brings everything about friends along.
// Nicknames come from other players: they go through escapeHtml() or textContent, always.
import { formatNumber } from '../../lib/numbers.js';
import { escapeHtml } from '../../lib/text.js';
import { people } from '../../state/account/account.js';
import { E } from '../../state/game.js';
import { press, wears } from '../profile/profile.js';
import { inviteFriend } from '../../parts/invite-friend.js';
import { isSignedIn, join } from '../../parts/join.js';
import {
  $,
  INK,
  VIEW,
  area,
  arrows,
  cur,
  each,
  go,
  headOf,
  large,
  leaf,
  onResize,
  onShow,
  pageOf,
  pep,
  toast,
} from '../../ui/screens.js';
import { settled } from '../../ui/settled.js';
import './ask-by-name.js';
import '../review/review.js'; // until routes.js knows it as a screen of its own

export { arrive } from './friend-link.js';
// Temporary, until everybody imports these from where they are:
export { who } from '../profile/profile.js';
export { inviteFriend as invite } from '../../parts/invite-friend.js';

const INKS = ['marigold', 'cobalt', 'pink', 'leaf', 'tomato', 'sky', 'violet'], // one after another
  FRESH_MS = 15000; // a list that is younger isn't asked for again

const isHere = () => cur.id === 'asks';
let isBusy = false, // an answer is on its way, which draws the page itself
  drawn = '', // what the page says now
  first = 0, // the row the page begins with
  rowsDrawn = 0,
  askedAt = 0;

/* ---------- when it changes by itself ---------- */
const wordsOf = view => view && [view.title, view.note, view.body, ...view.acts.map(act => act[0])].join('|');
/** The page anew, once it lies still, and only when it says something else: whoever is about to tap keeps what is under the finger. */
async function refresh() {
  await settled();
  if (!isHere() || isBusy) return;
  if (!isSignedIn() || wordsOf(VIEW.asks()) !== drawn) go('asks');
}
E.on('people', () => {
  if (isHere() && !isBusy) refresh();
});
onShow(id => {
  if (id === 'table' || id === 'home') first = 0;
});
onResize(() => {
  if (isHere() && $('#sheet').hidden && rowsThatFit() !== rowsDrawn) go('asks');
});

/* ---------- the rows ---------- */
/** How high the switch below the rows is, and a row. The same sizes as .line and .rq in the styles. */
const switchHeight = () => Math.max(64, large(19) * 2.3 + 16),
  rowHeight = () => Math.max(74, large(62));
function rowsThatFit() {
  const [, height] = area(switchHeight());
  return Math.max(2, Math.floor(height / rowHeight()));
}
function askRow(name, i, outfit) {
  const html = escapeHtml(name),
    hasLongWord = /\S{11}/.test(name);
  return `<div class="rq${hasLongWord ? ' wide' : ''}" style="--c:${INK(INKS[i % INKS.length])}"><img src="${headOf(wears({ wear: outfit }))}" alt=""><b>${html}</b><button data-y="${html}" aria-label="Yes to ${html}">Yes</button><button data-x="${html}" aria-label="No thanks, ${html}">No</button></div>`;
}
const sentRow = name =>
  `<div class="rq off" style="--c:var(--paper)"><b>${escapeHtml(name)}</b><small>You asked. Waiting for an answer</small></div>`;
const hiddenRow = count =>
  `<button class="rq off" style="--c:var(--paper)" data-off><b>Hidden players</b><small>${formatNumber(count)}</small></button>`;
/** known: from people.known(), or null while the list isn't here. */
function allRows(known) {
  const hidden = people.hiddenNames().length;
  return [
    ...(known?.asks || []).map((name, i) => askRow(name, i, known.wears.get(name))),
    ...(known?.sent || []).map(sentRow),
    ...(hidden ? [hiddenRow(hidden)] : []),
  ];
}

/* ---------- what a tap does ---------- */
const answer = (button, name, isYes) =>
  press(button, async () => {
    isBusy = true;
    try {
      await people.answer(name, isYes);
    } finally {
      isBusy = false;
    }
    if (isHere()) go('asks');
    toast(isYes ? `${name} is your friend now.` : 'Done. They won’t be told.');
  });
/** Who may ask: everybody, or only people with the link. Goes back when it couldn't be saved. */
const switchShy = button =>
  press(button, async () => {
    const isOn = button.getAttribute('aria-checked') !== 'true';
    button.setAttribute('aria-checked', isOn);
    isBusy = true;
    try {
      await people.setShy(isOn);
    } catch (error) {
      button.setAttribute('aria-checked', !isOn);
      throw error;
    } finally {
      isBusy = false;
      if (isHere()) drawn = wordsOf(VIEW.asks());
    }
  });
async function askServer(screen, isKnown) {
  if (isKnown && Date.now() - askedAt <= FRESH_MS) return;
  askedAt = Date.now();
  try {
    if (isKnown) await settled();
    await people.pals();
    if (!isKnown && isHere()) refresh();
  } catch (error) {
    if (isKnown || !isHere()) return;
    screen.querySelector('.slab i').textContent = people.why(error);
    screen.querySelector('.slab b').textContent = 'Not here yet';
  }
}

/* ---------- the page ---------- */
VIEW.asks = () => {
  if (!isSignedIn()) {
    setTimeout(() =>
      join(
        () => go('asks'),
        () => go('table'),
      ),
    );
    return null;
  }
  const known = people.known(),
    asking = known?.asks.length || 0,
    rows = allRows(known),
    perPage = rowsThatFit(),
    pages = Math.max(1, Math.ceil(rows.length / perPage)),
    page = Math.min(pages - 1, Math.floor(first / perPage)),
    turnTo = to => {
      first = to * perPage;
      go('asks');
    };
  rowsDrawn = perPage;
  const pepper = asking
    ? ''
    : `<div class="hero"><span class="fit"><span>${known ? 'All done' : 'Hm…'}</span></span>${pep()}</div>`;
  const view = {
    ink: 'leaf',
    cls: 'sign snug',
    title: !known ? 'One moment…' : asking ? `${formatNumber(asking)} asking` : 'All answered',
    note: `${asking ? 'Say yes, and you’re friends.' : 'Nobody is waiting for you.'}${pageOf(page, pages)}`,
    back: () => go('table'),
    body: `<div class="page"><div class="pg rqs" style="--c:var(--leaf);--r:${perPage}">${pepper}${rows.slice(page * perPage, (page + 1) * perPage).join('')}</div>
      <button class="line" role="switch" aria-checked="${!!known?.shy}" data-shy ${known ? '' : 'aria-disabled="true"'}><span>Only people with my link can ask</span><span class="sw"></span></button></div>`,
    acts: arrows(page, pages, turnTo, ['Add a friend', inviteFriend, 'go']),
    wire: screen => {
      drawn = wordsOf(view);
      each(screen, '[data-y]', button => answer(button, button.dataset.y, true));
      each(screen, '[data-x]', button => answer(button, button.dataset.x, false));
      each(screen, '[data-off]', () => go('hidden'));
      each(screen, '[data-shy]', switchShy);
      leaf(screen, page, pages, turnTo);
      askServer(screen, !!known);
    },
  };
  return view;
};
