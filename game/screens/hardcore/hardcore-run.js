// A hardcore run while it is on: what is known about it, the guesses on their way to whoever deals, and the way onto the next board.
// The server deals the boards, keeps the clock and checks every guess (site/server/hardcore/). The board itself is the play screen in mode 'h'.
import { $ } from '../../lib/dom.js';
import { step } from '../../rules/hardcore-ladder.js';
import { E } from '../../state/game.js';
import { people } from '../../state/account/account.js';
import { audio } from '../../sound/game-sounds.js';
import { feel } from '../../ui/touch-feel.js';
import { openScreen } from '../../ui/open-screen.js';
import { toast } from '../../ui/toast.js';
import { prelay } from '../../board/layout-ahead.js';
import { risk } from '../../board/board-slots.js';
import { canCompete, isOpen, now } from '../../parts/mode-pieces.js';
import { guestDealer } from './guest-dealer.js';

const SLOW_MS = 400, // whoever waits longer is told so
  WAITING_WORDS = 'One moment…',
  RETRY_MS = { first: 1500, most: 20000 };

const serverDealer = {
  look: () => people.race('hard'),
  go: startOver => people.race('hardgo', { anew: startOver }),
  guess: guesses => people.race('hardguess', guesses),
};
/** Who deals: the server, or this device for whoever has no account. */
const dealer = () => (canCompete() ? serverDealer : guestDealer);

const saved = () => E.S.hard;
const save = () => E.save();

/* ---------- what is known ---------- */
let standing = null, // the last answer: { week, ever, ends, run }
  standingOf = ''; // the account it was for

/** How it stands, as far as this account knows, or null. */
export const knownStanding = () => (standing && isKnownForThisAccount() ? standing : null);
export const isKnownForThisAccount = () => standingOf === E.S.acct.email;
export const forgetStanding = () => {
  standing = null;
};

function keepStanding(answer) {
  standing = answer;
  standingOf = E.S.acct.email;
  const hardcore = saved(),
    best = answer.ever?.boards || 0,
    hasRun = !!answer.run,
    isBoardOpen = !!answer.run?.r; // then its clock runs
  if (hardcore.best !== best || hardcore.wait !== hasRun || hardcore.open !== isBoardOpen) {
    hardcore.best = best;
    hardcore.wait = hasRun;
    hardcore.open = isBoardOpen;
    save();
  }
  return answer;
}

/** Asks how it stands, after all guesses have arrived. */
export async function updateStanding() {
  await sendGuesses();
  keepStanding(await dealer().look());
}

/* ---------- the board that is being played ---------- */
let played = null; // { id: of the run, cleared: boards before this one, ms: how long those took }
export const playedBoard = () => played;
export const forgetBoard = () => {
  played = null;
};
/** Away from the board, if one is open. */
export function leaveBoard() {
  if (E.G) E.quit();
  forgetBoard();
}

/* ---------- guesses on their way ---------- */
// saved().sent is { id, k, have, moves, own }: the run, its board, how many guesses have arrived, all of them, and whether this device deals.
// They wait in the save until they have arrived, also when the page is closed meanwhile.
let sending = null,
  retryTimer = 0,
  retries = 0;

const dropGuesses = () => {
  saved().sent = {};
  save();
};

/** The board on this screen isn't the one that counts any more, for example after playing on another device: back to the page before a run, which shows how it stands. */
function goAstray(words) {
  dropGuesses();
  if (!played || !isOpen('play') || E.G?.mode !== 'h' || E.over) return;
  forgetBoard();
  E.quit();
  toast(words, 5000);
  openScreen('hardcore');
}

/** Is the board of these guesses still open, and word for word what was found here? */
const isSameBoard = (run, sent, count) =>
  run?.id === sent.id &&
  run.boards === sent.k &&
  run.trail?.length === count &&
  run.trail.every(([, square], place) => square === sent.moves[place][1]);

async function sendAll() {
  clearTimeout(retryTimer);
  for (let sent = saved().sent; sent.id && sent.moves.length > sent.have; sent = saved().sent) {
    const count = sent.moves.length,
      answer = await (sent.own ? guestDealer : serverDealer).guess({
        run: sent.id,
        at: sent.k,
        from: sent.have,
        moves: sent.moves.slice(sent.have),
      });
    if (saved().sent !== sent) return;
    keepStanding(answer);
    retries = 0;
    if (!isSameBoard(answer.run, sent, count)) {
      // or this board is done, and then the screen knows it too
      goAstray('You played on somewhere else. This is how it stands.');
      return;
    }
    sent.have = count;
    save();
  }
}

function onSendingFailed(error) {
  if (error.status === 400 || error.status === 404) {
    goAstray('Pepper lost count. The board is as she knows it.');
    return;
  }
  if (error.status === 401) dropGuesses();
  else retryTimer = setTimeout(sendQuietly, Math.min(RETRY_MS.most, RETRY_MS.first * 2 ** retries++));
  throw error;
}

/** Brings the guesses to whoever deals. Called again meanwhile, it is the same errand. */
export const sendGuesses = () =>
  (sending ??= sendAll()
    .catch(onSendingFailed)
    .finally(() => {
      sending = null;
    }));
/** The same where nobody waits for it: what fails is tried again later. */
const sendQuietly = () => {
  sendGuesses().catch(() => {});
};

addEventListener('online', () => {
  if (saved().sent.id) sendQuietly();
});
E.on('risk', ([ms, square]) => {
  const { sent } = saved();
  if (!played || sent.id !== played.id || sent.k !== played.cleared) return;
  sent.moves.push([Math.max(ms, sent.moves.at(-1)?.[0] || 0), square]);
  save();
  sendQuietly();
});

/* ---------- onto the next board ---------- */
let isOpening = false;
/** Is a board on its way? */
export const isOpeningBoard = () => isOpening;

/** Opens the board that the answer is about. False when there is none. */
function openBoard({ run }, isGuest) {
  if (!run?.r) return false;
  played = { id: run.id, cleared: run.boards, ms: run.ms };
  saved().sent = {
    id: run.id,
    k: run.boards,
    have: run.have,
    moves: run.trail.map(([ms, square]) => [ms, square]),
    ...(isGuest && { own: true }),
  };
  risk.sum = run.ms;
  const isThere = E.brave({
    id: `${run.id}.${run.boards}`,
    n: run.n,
    r: run.r,
    zero: now() + run.left,
    trail: run.trail,
  });
  if (!isThere) forgetBoard();
  return isThere;
}

async function findBoard({ startOver, onlyGoOn }) {
  await sendGuesses();
  const deals = dealer();
  if (onlyGoOn && !keepStanding(await deals.look()).run) {
    toast('That run has ended.', 4000);
    openScreen('hardcore');
    return;
  }
  if (!openBoard(keepStanding(await deals.go(startOver)), deals === guestDealer)) {
    openScreen('hardcore');
    return;
  }
  audio.play('star', { step: 1 });
  feel('success');
}

/** how: { startOver } for a new run, also when there is one. { onlyGoOn } only for the run that waits. Else whichever there is. */
async function openRun({ startOver = false, onlyGoOn = false }) {
  if (isOpening) return;
  isOpening = true;
  audio.unlock?.();
  const slow = setTimeout(() => toast(WAITING_WORDS, 0), SLOW_MS);
  try {
    await findBoard({ startOver, onlyGoOn });
  } catch (error) {
    clearTimeout(slow);
    toast(people.why(error), 4500);
  } finally {
    clearTimeout(slow);
    if ($('#toast').textContent === WAITING_WORDS) toast('');
    isOpening = false;
  }
}
/** The run that is on, or a first one. */
export const startRun = () => openRun({});
export const startNewRun = () => openRun({ startOver: true });
export const goOnWithRun = () => openRun({ onlyGoOn: true });

/* ---------- the next board, laid out before it is needed ---------- */
let layTimer = 0;
/**
 * Lays out the next board while the screen `id` lies still: its squares and the words around it. How it is sewn is only known once its clock runs, and that is quickly put on.
 * cleared: how many boards come before it, when that isn't known from the last answer yet.
 */
export function layNextBoard(id, ms, cleared) {
  clearTimeout(layTimer);
  const isQuiet = () => isOpen(id) && !E.G && !isOpening;
  layTimer = setTimeout(() => {
    if (!isQuiet()) return;
    const at = cleared ?? knownStanding()?.run?.boards ?? 0,
      { n: size } = step(at),
      stripes = [...'abcdefghijkl'.slice(0, size)].map(letter => letter.repeat(size)).join('');
    prelay(
      { n: size, r: stripes },
      'h',
      `next.${at}`,
      () => 'k',
      isQuiet,
      () => $('#play').classList.add('hc'),
    );
  }, ms);
}
