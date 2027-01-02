// The poster after a solved board: level, daily, missed day or endless. The numbers are in won-facts.js, the small print in won-words.js, the news in won-news.js.
import { formatClock } from '../../lib/dates.js';
import { formatNumber } from '../../lib/numbers.js';
import { native } from '../../platform/iphone.js';
import { audio } from '../../sound/game-sounds.js';
import { E } from '../../state/game.js';
import { app } from '../../ui/app-element.js';
import { openScreen } from '../../ui/open-screen.js';
import { endPoster } from '../../parts/end-poster.js';
import { pepperCheering, ABOVE_CHEERING } from '../../parts/pepper-pictures.js';
import { fitText, makeRoomForNote } from '../../ui/text-fit.js';
import { currentScreen } from '../../ui/current-screen.js';
import { moves } from '../../ui/motion-slot.js';
import { wideWindow } from '../../ui/display-mode.js';
import { postcard } from '../../parts/share-picture.js';
import { newsTag, wireNews, wireTreats } from '../../parts/treat-row.js';
import { earned, offer } from '../../board/after-board.js';
import { ownInk } from '../../board/board-cloth.js';
import { playScreen } from '../../board/board-markup.js';
import { view } from '../../board/board-state.js';
import { layOut, layoutKey } from '../../board/layout-ahead.js';
import { leave, useWholeWindow } from './play-window.js';
import { shareCard, shareLink, shareText } from './share-texts.js';
import { askAfterLevel } from '../../parts/join.js';
import { wonFacts } from './won-facts.js';
import { comparedToUsual, leaveTo, rememberNews, showPlaceToday, wonNews } from './won-news.js';
import { wonNote } from './won-words.js';

/** From this level on the iPhone app may ask for a review. */
const REVIEW_LEVEL = 15;

/** Writes the time on the poster again, which is there: (day) => {} */
let rewriteTime = null;
E.on('timed', day => rewriteTime?.(day));

/** What the big button does for each way to play, and what it says. */
function nextStep(d, level) {
  const play = innerWidth < 300 && app.classList.contains('large') ? 'Level' : 'Play level',
    nextLevel = [`${play} ${formatNumber(level + 1)}`, () => E.play(level)]; // the next new one, also after an old one
  return {
    j: nextLevel,
    d: nextLevel,
    l: [
      'Calendar',
      () => {
        E.quit();
        openScreen('month', d.id.slice(0, 7));
      },
    ],
    e: ['Another board', () => E.playEndless(true)],
  }[d.mode];
}

/** The very first win with something in it: there is only one way from here. */
const showPresentPoster = d =>
  endPoster({
    ink: 'marigold',
    art: pepperCheering(),
    numb: ABOVE_CHEERING,
    big: E.S.intro ? 'Yay' : formatClock(d.ms),
    word: 'You did it',
    note: 'She left you something.',
    main: 'See what',
    go: () => openScreen('gift'),
    tabs: [],
    back: () => openScreen('gift'),
  });

/** The server has added the time away: the poster says it, too. */
function writeTimeAgain(screen, poster, d, facts) {
  const time = poster.querySelector('.fit'),
    timeWas = time.textContent,
    button = screen.querySelector('.poster'),
    usual = [...screen.querySelectorAll('.extras span')].find(e => /your usual/i.test(e.textContent)),
    note = screen.querySelector('.slab i'),
    noteWas = note.textContent,
    timeNow = formatClock(facts.time());
  fitText(time, timeNow);
  note.textContent = wonNote(d, facts);
  button.setAttribute(
    'aria-label',
    button.getAttribute('aria-label').replace(timeWas, timeNow).replace(noteWas, note.textContent),
  );
  if (usual) usual.textContent = comparedToUsual(facts);
  makeRoomForNote(screen);
}

/** The next level, laid out behind the poster like the first one behind the home screen: once the poster stands still, or while a faster finger is still down. */
function layOutNextLevel(screen, next) {
  const game = view.game,
    isHere = () => currentScreen === screen && view.game === game;
  let done = false;
  const layItOut = () => {
    const board = !done && isHere() && playScreen.hidden && E.peek(next);
    if (!board) return;
    done = true;
    layOut(board, layoutKey(board), ownInk(), isHere, 'j', next);
  };
  setTimeout(layItOut, 1700);
  screen.addEventListener('pointerdown', () => setTimeout(layItOut, 30), { once: true, passive: true });
}

/** Once a version, when things went well. Apple decides whether it shows. */
function askForReview(screen) {
  setTimeout(() => {
    if (currentScreen !== screen || document.hidden) return;
    E.S.set.rated = E.VERSION;
    E.save();
    native.review();
  }, 1600);
}

function headline(d, facts) {
  if (facts.isBeginner) return 'You found them all';
  if (facts.isRoundNumber) return `${formatNumber(facts.level)} levels`;
  return d.perfect ? 'Perfect paws' : 'Found them';
}

/** d: what the engine says about the solved board. */
export function showWon(d) {
  const facts = wonFacts(d),
    { isDaily, isNewLevel, isBeginner, level } = facts,
    ink = ownInk() === 'marigold' ? 'cobalt' : 'marigold',
    remembered = rememberNews(d);
  if (!moves.on || !wideWindow.matches) useWholeWindow(false); // else the window stays wide until the next screen: win-moment.js
  if (facts.bringsPresent) return showPresentPoster(d);

  const [main, next] = nextStep(d, level),
    homePoster = isDaily || d.mode === 'l' ? 1 : d.mode === 'e' ? 2 : 0,
    orJoinFirst = go => () => {
      if (!isNewLevel || !askAfterLevel(go)) go();
    },
    onward = orJoinFirst(next),
    away = orJoinFirst(() => leave(homePoster)),
    { told, kind, markHeard } = wonNews(d, facts, remembered);

  const isReplay = d.mode === 'j' && d.again,
    canShare = !isBeginner && !(isReplay && !d.perfect); // then Play again and All levels are enough
  let card = null;
  const picture = () => (card ??= postcard(shareCard(d, ink, facts.isRoundNumber)));
  const screen = endPoster({
    ink,
    art: pepperCheering(),
    numb: ABOVE_CHEERING,
    big: isBeginner ? 'Yay' : formatClock(facts.time()),
    word: headline(d, facts),
    note: wonNote(d, facts),
    main,
    extra: earned(facts.treats) + newsTag(told),
    go: onward,
    back: away,
    tabs: [
      ...(d.mode === 'j' && !d.perfect ? [['Play again', orJoinFirst(() => E.play(d.id))]] : []),
      ...(!canShare ? [] : [['Share', () => picture().send(shareText(d, facts.isRoundNumber), shareLink(d))]]),
      isReplay ? ['All levels', leaveTo(() => openScreen('levels', d.id))] : ['Home', away],
    ],
  });
  if (canShare) offer(screen, picture);

  const poster = screen.firstChild;
  rewriteTime = day => {
    if (day !== d.id || !isDaily || screen.firstChild !== poster) return;
    card = null; // what is shared says it, too
    if (!d.again) writeTimeAgain(screen, poster, d, facts);
  };
  markHeard();
  if (facts.hasFriendsToday) showPlaceToday(screen, told);
  if (d.mode === 'j' || isDaily) layOutNextLevel(screen, level);
  wireTreats(screen, [main, onward]);
  wireNews(screen, told);
  if (d.perfect) screen.classList.add('perfect');
  for (let i = 0; i < Math.min(3, d.stars || 0); i++) setTimeout(() => audio.play('star', { step: i }), 170 + i * 140);
  if (kind === 'pic') setTimeout(() => audio.play('unlock'), 700);
  if (
    native.app &&
    isNewLevel &&
    d.perfect &&
    !facts.asksToJoin &&
    level >= REVIEW_LEVEL &&
    E.S.set.rated !== E.VERSION
  )
    askForReview(screen);
}
