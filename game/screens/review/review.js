// The lookout: the page where the leaderboard is looked after. Only for the account the server allows, which checks it again on every request.
// What stands on it comes ready in words from state/account/reports.js.
import { escapeHtml } from '../../lib/text.js';
import { people } from '../../state/account/account.js';
import { pressButton } from '../../ui/press-button.js';
import { VIEW, openScreen } from '../../ui/open-screen.js';
import { currentScreen } from '../../ui/current-screen.js';
import { isSecondTap } from '../../ui/ask.js';
import { frames, settled } from '../../ui/settled.js';

const AT_ONCE = 8, // so many pieces are added at a time
  PICTURES_BETWEEN = 7, // and so many pictures are drawn in between
  LEAST_HEIGHT = 120; // about how high a piece is at least

const isHere = () => currentScreen.id === 'review';

/* ---------- the pieces of the page ---------- */
/** at: where the case is in the page, "part case". */
function caseHtml(row, at) {
  const reasons = [row.why, ...row.signs].filter(Boolean),
    buttons = row.acts.map((act, i) => `<button data-at="${at} ${i}">${escapeHtml(act.text)}</button>`);
  return `<div class="case ${row.odd}"><b>${escapeHtml(row.name)}</b>${reasons.map(text => `<em>${escapeHtml(text)}</em>`).join('')}<p>${escapeHtml(row.facts)}</p><div>${buttons.join('')}</div></div>`;
}
function partHtml(part, at) {
  const cases = part.list.map((row, i) => caseHtml(row, `${at} ${i}`));
  return [
    `<h2 class="part-h">${escapeHtml(part.title)}</h2>`,
    ...(cases.length ? cases : [`<p class="fine">${escapeHtml(part.none)}</p>`]),
  ];
}

/* ---------- what it does ---------- */
async function fetchPage(screen) {
  try {
    const page = await people.review();
    await settled();
    if (isHere()) openScreen('review', page);
  } catch (error) {
    if (isHere()) screen.querySelector('.fine').textContent = people.why(error);
  }
}
/** The pieces that weren't drawn at once. They cost little: the browser looks at one only when it comes near the screen, see .case in the styles. */
async function addRest(list, pieces) {
  for (;;) {
    await settled();
    await frames(PICTURES_BETWEEN);
    if (!pieces.length || !list.isConnected || !isHere()) return;
    list.insertAdjacentHTML('beforeend', pieces.splice(0, AT_ONCE).join(''));
  }
}
/** Does one thing and draws the page anew, with the same piece on top as before: how high those above it are is only a guess, so it goes by the piece. */
async function judge(act, list, drawnAtOnce) {
  const page = await people.judge(act),
    scrolled = list.scrollTop,
    top = [...list.children].findIndex(piece => piece.offsetTop + piece.offsetHeight > scrolled),
    intoIt = scrolled - list.children[top].offsetTop;
  if (!isHere()) return;
  const newList = openScreen('review', page, top + drawnAtOnce).querySelector('.list');
  newList.scrollTop = intoIt + (newList.children[top] || newList.lastChild).offsetTop;
}

/**
 * page: what people.review() answers. Without it the page fetches it.
 * drawnAtOnce: how many pieces to draw at once. The rest follows in a moment.
 */
VIEW.review = (page = null, drawnAtOnce = Math.ceil(innerHeight / LEAST_HEIGHT)) => {
  const pieces = page ? page.parts.flatMap(partHtml) : ['<p class="fine first" role="status">Fetching the list…</p>'];
  return {
    ink: 'violet',
    cls: 'sign',
    title: 'Lookout',
    note: 'Who waits for a look, and everybody on the board.',
    back: () => openScreen('account'),
    body: `<div class="list plain cases">${pieces.splice(0, drawnAtOnce).join('')}</div>`,
    wire: screen => {
      if (!page) {
        fetchPage(screen);
        return;
      }
      const list = screen.querySelector('.list');
      addRest(list, pieces);
      list.onclick = event => {
        const button = event.target.closest('[data-at]');
        if (!button) return;
        const [part, row, number] = button.dataset.at.split(' '),
          act = page.parts[part].list[row].acts[number];
        if (act.twice && !isSecondTap(button, 'Tap again to do it')) return;
        pressButton(button, () => judge(act, list, drawnAtOnce));
      };
    },
  };
};
