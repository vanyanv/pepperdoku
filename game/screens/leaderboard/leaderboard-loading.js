// Fetches the open list and puts it on the page: after the page lies still, a few rows in every picture, and only those that say something else.
import { escapeHtml } from '../../lib/text.js';
import { people } from '../../state/account/account.js';
import { E } from '../../state/game.js';
import { isSignedIn } from '../../state/account/is-signed-in.js';
import { $ } from '../../lib/dom.js';
import { currentScreen } from '../../ui/current-screen.js';
import { onEach, swapButtons } from '../../ui/buttons.js';
import { fitTitle, makeRoomForNote } from '../../ui/text-fit.js';
import { fitNames } from '../../ui/name-fit.js';
import { toast } from '../../ui/toast.js';
import { frames, settled } from '../../ui/settled.js';
import { leaderboardButtons } from './leaderboard-buttons.js';
import { answerKey, answers, choice, isFriendsList, openAnswer } from './leaderboard-choice.js';
import { listHtml, pepperSays, whatWinsRow } from './leaderboard-rows.js';
import { wireShare } from './leaderboard-share.js';
import { standing } from './leaderboard-words.js';

const SAYS_SO_AFTER = 250, // ms until Pepper says that it takes a moment
  ROWS_AT_ONCE = 2; // rows in one picture
const isHere = () => currentScreen.id === 'table';

let asked = 0, // goes up with every question, so an old answer is known as one
  filling = 0, // the same for every list that is put on the page
  drawn = ''; // the rows that are on the page

/** The rows for the page, which count as being on it from now on. */
export function drawRows(list) {
  const made = listHtml(list);
  drawn = made.html;
  return made;
}
/** The last column is as wide as the longest number. Without rows it stays as it is. */
export function setColumn(ol, letters) {
  if (letters && ol.style.getPropertyValue('--nc') !== String(letters)) ol.style.setProperty('--nc', letters);
}
/** Nothing that is still being put on the page goes on. */
export const stopFilling = () => {
  filling++;
};

/** A row without what a finger leaves on it: a button that was pressed keeps an empty class. */
const bare = row => row.outerHTML.replace(/ class="(down)?"/g, '');
/** A new list over the one that is there, from the top down. */
async function fill(ol, list, isLive) {
  const before = drawn,
    my = ++filling,
    { html, letters } = drawRows(list);
  if (html === before && ol.querySelector('[data-how]')) return;
  const box = document.createElement('div');
  box.className = 'table';
  box.innerHTML = `<ol>${html}</ol>`;
  setColumn(ol, letters);
  const rows = [...box.firstChild.children];
  let sample = ol.querySelector('[data-n] b'); // a name on the page: the new ones are fitted like it, without being laid out to be measured
  if (sample) fitNames(box, sample);
  let put = 0;
  for (const [i, row] of rows.entries()) {
    const old = ol.children[i];
    if (old && bare(old) === bare(row)) continue;
    if (put === ROWS_AT_ONCE) {
      put = 0;
      await frames(1);
      if (!isLive() || my !== filling) return;
    }
    put++;
    if (old?.isConnected) old.replaceWith(row);
    else ol.append(row);
    if (!sample && (sample = row.querySelector('[data-n] b'))) {
      fitNames(row);
      fitNames(box, sample);
    }
  }
  while (ol.children.length > rows.length) ol.lastChild.remove();
}
/** The words in the slab and the buttons, when what came in changes them. */
function updateSlab(screen, list) {
  const [title, note] = standing(list),
    titleBox = screen.querySelector('.slab b'),
    noteBox = screen.querySelector('.slab i');
  swapButtons(screen, leaderboardButtons(list));
  wireShare(screen);
  if (titleBox.textContent === title && noteBox.textContent === note) return;
  titleBox.textContent = title;
  noteBox.textContent = note;
  fitTitle(titleBox);
  makeRoomForNote(screen, true);
}
function showProblem(screen, error) {
  const ol = screen.querySelector('ol'),
    note = screen.querySelector('.slab i'),
    text = error.told
      ? escapeHtml(error.message)
      : 'The leaderboard needs a connection. Everything else works without one.';
  ol.innerHTML = pepperSays('box', text, '<button data-again>Try again</button>');
  note.textContent = 'Pepper couldn’t fetch the list.';
  onEach(screen, '[data-again]', () => {
    ol.innerHTML = '';
    note.textContent = standing()[1];
    load(screen);
  });
}

/** Any answer that is still on its way is an old one. Returns whether that is still the last word. */
export function expectNew() {
  const my = ++asked;
  return () => my === asked;
}
/** Asks for the open list and shows it, or what went wrong. */
export async function load(screen) {
  const isLast = expectNew(),
    key = answerKey(),
    ol = screen.querySelector('ol'),
    isLive = () => isLast() && isHere() && key === answerKey();
  let hasAnswer = false;
  const slow = answers.has(key)
    ? 0
    : setTimeout(async () => {
        await settled();
        if (isLive() && !hasAnswer) ol.innerHTML = whatWinsRow() + pepperSays('curl', 'Waking Pepper up…');
      }, SAYS_SO_AFTER);
  // the link for "Add a friend", fetched ahead: phones only share right after a tap
  if (isSignedIn() && !people.known())
    settled()
      .then(() => people.pals())
      .catch(() => {});
  try {
    const list = await people.standings(choice.span, isFriendsList()).finally(() => {
      hasAnswer = true;
      clearTimeout(slow);
    });
    if (!isLive()) return;
    await settled();
    if (!isLive()) return;
    answers.set(key, list);
    await fill(ol, list, isLive);
    await frames(1);
    if (isLive()) updateSlab(screen, list);
  } catch (error) {
    await settled();
    if (!isLive()) return;
    if (answers.has(key)) toast(people.why(error), 4000);
    else showProblem(screen, error);
  }
}

// Somebody asked to be a friend, or this player signed in or out: other buttons
E.on('people', async () => {
  await settled();
  const screen = $('#table');
  if (!isHere() || !$('#sheet').hidden) return;
  swapButtons(screen, leaderboardButtons(openAnswer()));
  wireShare(screen);
});
