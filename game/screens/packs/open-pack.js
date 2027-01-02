// Opening a pack: paying, the opening in its frame, and then the five cards (haul-page.js).
// It is paid and written down before anything moves. Nothing ever waits for the frame: when it is late, broken or can't draw, the five cards are simply shown.
import { E } from '../../state/game.js';
import { people } from '../../state/account/account.js';
import { cards } from '../../state/collection/collection.js';
import { $ } from '../../lib/dom.js';
import { isPackStep, packSteps } from '../../rules/packs/pack-log.js';
import { packOfStep } from '../../rules/packs/replay.js';
import { SHELF } from '../../rules/piece-catalog.js';
import { night } from '../../ui/night-mode.js';
import { afterPaint } from '../../ui/after-paint.js';
import { currentScreen } from '../../ui/current-screen.js';
import { feel } from '../../ui/touch-feel.js';
import { openScreen, setBack } from '../../ui/open-screen.js';
import { showScreen } from '../../ui/show-screen.js';
import { toast } from '../../ui/toast.js';
import { prepareSoon, stopPreparing } from './opening-ahead.js';
import {
  cannotDraw,
  colorOpeningScreen,
  focusFrame,
  frameInsets,
  frameSize,
  isFrameOff,
  isFrameReady,
  loadFrame,
  onFrameWords,
  pieceForFrame,
  tellFrame,
} from './opening-iframe.js';
import { inQuiet, shop } from './pack-shop-state.js';
import { waitingWords } from './pack-words.js';

/** The frame gets so long to come, and then to start. After that the cards are shown without it. */
const COMES_WITHIN = 1200,
  STARTS_WITHIN = 2500;
/** With an account the server opens the pack. When that takes longer than so many milliseconds, the player is told. */
const SAY_WAIT_AFTER = 1200,
  WAIT_WORDS = 'One moment…';
const LONG_TOAST = 4000;
/** So much of the log's end is read for the pack that was opened last. */
const LAST_OF_LOG = 600;

/* ---------- ways to open one ---------- */

/** The big button under a pack: opens it, or leads to what is missing. next: how it goes on after the five cards, see shop.next. */
export function pressPack(pack, next) {
  shop.next = next;
  const why = cards.why(pack);
  if (why === 'free' || why === 'yes') openPack(pack);
  else if (why === 'empty') openScreen('treats');
  else toast(waitingWords(), LONG_TOAST);
}

/** The present after the third level: the frame is made ready while it is on the screen. */
export function prepareOpening() {
  if (isFrameOff()) loadFrame();
}
/** And one tap opens it, without the shelf in between. */
export const openPresent = () => pressPack(0, null);

/** The pack opened last that can be opened now, or else the first on the shelf that can, or that only has to be fetched. */
function packToOffer() {
  const lastOnes = packSteps(E.S.packs.log.slice(-LAST_OF_LOG))
      .filter(isPackStep)
      .map(packOfStep)
      .filter(pack => SHELF.includes(pack))
      .reverse(),
    packs = [...lastOnes, ...SHELF];
  return packs.find(pack => cards.can(pack)) ?? packs.find(pack => cards.why(pack) === 'wait') ?? SHELF[0];
}
/** From a row that says a pack is ready: that pack up close, with its price and the way to all the others. to: { main, back }, see shop.next. */
export function openFromRow(to) {
  const leave = Object.assign(() => to.back(), { main: to.main, isRow: true });
  openScreen('packs', packToOffer(), leave);
}

/** Opens a pack. */
export function openPack(pack) {
  if (shop.opening) return;
  shop.isPaying = true;
  let opened;
  try {
    opened = cards.open(pack);
  } finally {
    shop.isPaying = false;
  }
  if (opened?.then) {
    openOnServer(pack, opened);
    return;
  }
  if (!opened) {
    openScreen('packs', pack);
    return;
  }
  begin(pack);
  shop.haul = { pack, ...opened };
  if (cannotDraw()) {
    showHaul();
    return;
  }
  shop.opening = shop.haul;
  showOpening(pack);
  playWhenReady();
}

/** With an account the server opens the pack. The screen changes at once, and the cards come with the answer. */
async function openOnServer(pack, answer) {
  begin(pack);
  const mine = { pack, isAsked: true, isSkipped: false },
    sayWait = setTimeout(() => toast(WAIT_WORDS, 0), SAY_WAIT_AFTER);
  shop.opening = mine;
  if (!cannotDraw()) showOpening(pack);
  let opened = null,
    trouble = '';
  try {
    opened = await answer;
  } catch (error) {
    trouble = people.why(error);
  }
  clearTimeout(sayWait);
  if ($('#toast')?.textContent === WAIT_WORDS) toast('');
  if (shop.opening !== mine) return;
  shop.opening = null;
  if (!opened) {
    openScreen('packs', pack);
    if (trouble) toast(trouble, LONG_TOAST);
    return;
  }
  shop.haul = { pack, ...opened };
  if (cannotDraw() || mine.isSkipped) {
    showHaul();
    return;
  }
  shop.opening = shop.haul;
  playWhenReady();
}

/* ---------- from the tap to the five cards ---------- */

let late = 0; // shows the cards when the frame takes too long

function begin(pack) {
  shop.pack = pack;
  stopPreparing();
  feel('light', 1);
}
function showOpening(pack) {
  loadFrame();
  colorOpeningScreen(pack);
  setBack('open', showHaul);
  showScreen('open');
}
function playWhenReady() {
  if (isFrameReady()) play();
  else late = setTimeout(showHaul, COMES_WITHIN);
}

/** Somebody without a finger or a mouse sees from the start which button in the frame has the focus. */
let usesKeys = false;
for (const type of ['keydown', 'pointerdown'])
  addEventListener(
    type,
    () => {
      usesKeys = type === 'keydown';
    },
    { capture: true, passive: true },
  );

function play() {
  const { pack, got } = shop.opening;
  clearTimeout(late);
  late = setTimeout(showHaul, STARTS_WITHIN);
  tellFrame({
    do: 'open',
    p: pack,
    cards: got.map(piece => ({ ...pieceForFrame(piece), fresh: piece.fresh })),
    ...frameInsets(),
    mute: !E.S.set.sound,
    night: night(),
    buzz: E.S.set.buzz !== false,
    keys: usesKeys,
  });
  afterPaint(() => {
    if (currentScreen.id === 'open') focusFrame();
  });
}

/** The five cards. Every opening ends here, also one that couldn't be shown or that somebody skipped. */
function showHaul() {
  if (shop.opening?.isAsked) {
    shop.opening.isSkipped = true; // they are not here yet: as soon as the server has answered
    return;
  }
  if (!shop.haul) return;
  clearTimeout(late);
  const wasOpening = !!shop.opening;
  shop.opening = null;
  if (wasOpening) tellFrame({ do: 'stop' });
  openScreen('haul');
}

onFrameWords({
  ready() {
    if (!shop.opening) {
      tellFrame({ do: 'size', ...frameSize() });
      prepareSoon(shop.pack, 0);
    } else if (!shop.opening.isAsked) play();
  },
  plain() {
    if (shop.opening) showHaul();
  },
  playing() {
    clearTimeout(late);
    // counted now, or it waits for the tap that leads to the five cards
    setTimeout(() => inQuiet(() => shop.opening && cards.treats), 400);
  },
  opened() {
    if (shop.opening) showHaul(); // not when the player left it: the five cards are there already, and came a second time
  },
});
