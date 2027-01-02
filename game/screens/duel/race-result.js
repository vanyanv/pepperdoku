// How a race ended: the poster, what it pays, and what there is to share.
import { escapeHtml } from '../../lib/text.js';
import { numberWord } from '../../lib/numbers.js';
import { RUN_WAIT_MS } from '../../rules/duel-timing.js';
import { RACE_TREATS } from '../../rules/packs/treats.js';
import { E } from '../../state/game.js';
import { audio } from '../../sound/game-sounds.js';
import { ABOVE_CHEERING, pepperCheering, poseAddress, placedPicture } from '../../parts/pepper-pictures.js';
import { endPoster } from '../../parts/end-poster.js';
import { feel } from '../../ui/touch-feel.js';
import { openScreen } from '../../ui/open-screen.js';
import { refreshHome } from '../../ui/home-slot.js';
import { earned, offer, signed } from '../../board/after-board.js';
import { pictureOnDemand } from '../../parts/mode-pieces.js';
import { wireTreats } from '../../parts/treat-row.js';
import { duelState, friendRow } from './duel-state.js';
import { canRace, gapInWords, raceTime, recordInWords, roundGap } from './duel-words.js';
import { challenge, showReady } from './race-start.js';
import { updateRunPoster } from './run-news.js';
import { leaveDuel } from './way-back.js';

/** A race lost by less was a good one, and only those are offered to share. */
const CLOSE_MS = 10000;

/* ---------- pieces of the posters ---------- */
/** What Share sends after a race: { picture, button }. The other one is always "a friend": their name is theirs to tell. */
function shareOf({ big, title, text, ink = 'marigold', by = '1v1' }) {
  const picture = pictureOnDemand(() => ({ ink, big, title, by: signed(by) }));
  return { picture, button: ['Share', () => picture().send(`PepperDoku 1v1: ${text}`, 'duel')] };
}

/** The headline of a race that was lost. A longer name would not fit it on a small phone, and the note names them anyway. */
const theyWin = name => (name.length > 12 ? 'They win' : `${escapeHtml(name)} wins`);

/** How the two stand over all their races, as such a fact. friend: the row of the list, if there is one. */
const recordFacts = friend =>
  friend ? [`<span class="stands">${recordInWords(friend).trim().replace(/\.$/, '')}</span>`] : [];

/** One or more facts in a row under the words. */
const factsHtml = facts =>
  facts.length ? `<div class="extras">${facts.map(fact => `<span>${fact}</span>`).join('')}</div>` : '';

const WON = () => ({ ink: 'marigold', art: pepperCheering(), numb: ABOVE_CHEERING });
/** Pepper in the yarn. */
const LOST = () => ({
  ink: 'paper',
  art: placedPicture(
    poseAddress('yarn'),
    '1100/1086',
    'min(118cqw,60cqh)',
    'calc(50cqw - var(--w)*.526)',
    'calc(var(--slab) - 6cqw)',
  ),
  numb: 'calc(var(--slab) + min(94cqw,48cqh))',
});
/** Pepper curled up: now it's the friend's turn. */
const SAVED = () => ({
  ink: 'leaf',
  art: placedPicture(
    poseAddress('curl'),
    '1/1',
    'min(112cqw,56cqh)',
    'calc(50cqw - var(--w)*.5)',
    'calc(var(--slab) - 6cqw)',
  ),
  numb: ABOVE_CHEERING,
});

const toRivals = () => openScreen('rivals');
const homeButton = () => ['Home', leaveDuel];

function soundOfEnd(isWon) {
  audio.play(isWon ? 'win' : 'lose');
  feel(isWon ? 'success' : 'warning');
}

/** Shows the poster, with everything that hangs on it. again: [words, what it does] of the main button. share: see shareOf, or null. */
function showPoster(poster, again, share) {
  const screen = endPoster({ ...poster, main: again[0], go: again[1], back: leaveDuel });
  wireTreats(screen, again);
  if (share) offer(screen, share.picture);
}

/* ---------- my run is saved, and waits for a friend ---------- */
/** Who could be raced next: first whoever has left a run, then whoever is awake. */
const nextFriend = notThisId =>
  duelState.friendList?.friends
    .filter(friend => friend.id !== notThisId && canRace(friend))
    .sort((a, b) => !!b.theirs - !!a.theirs || b.awake - a.awake)[0];

function showRunSaved(view, friend) {
  const time = raceTime(view.log.at(-1)?.me || 0);
  if (friend) friend.mine = RUN_WAIT_MS;
  const next = nextFriend(view.them.id);
  audio.play('win');
  feel('success');
  const share = shareOf({
    big: time,
    title: 'My run is in',
    text: `I found all ${view.n} in ${time}. Now it’s a friend’s turn. Race me, too?`,
    ink: 'leaf',
    by: `1v1, ${view.n} by ${view.n}`,
  });
  const screen = endPoster({
    ...SAVED(),
    big: time,
    word: 'Run saved',
    note: `${escapeHtml(view.them.name)} has 3 days to beat it. We’ll tell you here.`,
    main: next ? `Race ${escapeHtml(next.name)}` : 'Other players',
    go: next ? () => showReady(next) : toRivals,
    back: leaveDuel,
    tabs: [share.button, next ? ['Players', toRivals] : homeButton()],
    extra: factsHtml([`A win brings ${RACE_TREATS} treats`]),
  });
  offer(screen, share.picture);
}

/* ---------- I have raced a friend's run ---------- */
function shareOfTurn(isWon, time, gap) {
  if (isWon)
    return shareOf({
      big: time,
      title: 'I beat a friend’s run',
      text: `${time}${gap ? `, ${gapInWords(gap)} faster than a friend` : ' beats a friend’s run'}. Who’s next?`,
    });
  if (!gap || gap >= CLOSE_MS) return null;
  return shareOf({
    big: time,
    title: 'So close',
    text: `${time}, only ${gapInWords(gap)} behind a friend. Who’s next?`,
  });
}

/** found: how many Peppers I had when it ended. */
function showTurnResult(view, friend, found) {
  const { them } = view,
    name = escapeHtml(them.name),
    isWon = view.won === 'me',
    round = view.log.at(-1) || {},
    gap = roundGap(round),
    paid = isWon ? E.prize() : 0;
  if (friend) {
    friend.theirs = null;
    friend[isWon ? 'won' : 'lost']++;
  }
  if (duelState.friendList) {
    updateRunPoster();
    refreshHome();
  }
  soundOfEnd(isWon);
  const share = shareOfTurn(isWon, raceTime(round.me), gap),
    facts = factsHtml(recordFacts(friend)),
    tabs = [['Other players', toRivals], ...(share ? [share.button] : []), homeButton()],
    again = ['Race back', () => showReady({ ...(friend || {}), ...them, theirs: null })];
  if (isWon) {
    const faster = gapInWords(gap).replace('a w', 'A w');
    showPoster(
      {
        ...WON(),
        big: raceTime(round.me),
        word: 'You win',
        note: `${faster} faster than ${name}’s run.`,
        tabs,
        extra: earned(paid) + facts,
      },
      again,
      share,
    );
    return;
  }
  let how = found ? `You had found ${numberWord(found).toLowerCase()}.` : 'You had not found one yet.';
  if (gap) how = `You were ${gapInWords(gap)} behind.`;
  showPoster(
    {
      ...LOST(),
      big: raceTime(round.them || 0),
      word: gap && gap < CLOSE_MS ? 'So close' : theyWin(them.name),
      note: `That was ${name}’s time. ${how}`,
      tabs,
      extra: facts,
    },
    again,
    share,
  );
}

/* ---------- a live race, best of three ---------- */
/** Why it ended early, or ''. */
function whyItEnded(view, isWon) {
  const name = escapeHtml(view.them.name);
  if (view.why === 'away') return isWon ? `${name} lost the connection.` : 'Your connection was gone too long.';
  if (view.why === 'left') return isWon ? `${name} left the race.` : 'You left the race.';
  return '';
}

/** How the last round went. */
function lastRoundWords(name, isWon, gap) {
  if (isWon) return gap ? `By ${gapInWords(gap)} in the last round.` : `${name} was still looking.`;
  return gap ? `${name} won the last round by ${gapInWords(gap)}.` : `${name} was faster this time.`;
}

function shareOfLive(isWon, score, best, gap) {
  if (isWon)
    return shareOf({
      big: score,
      title: 'I beat a friend',
      text: `I won ${score} against a friend.${best < Infinity ? ` My best round took ${raceTime(best)}.` : ''} Who’s next?`,
    });
  if (!gap || gap >= CLOSE_MS) return null;
  return shareOf({
    big: score,
    title: 'So close',
    text: `${score} against a friend, and only ${gapInWords(gap)} behind. Who’s next?`,
  });
}

function showLiveResult(race, view) {
  const { isPractice, friend } = race,
    { log, them } = view,
    [mine, theirs] = view.wins,
    isWon = view.won === 'me',
    isWhole = !view.why, // nobody left
    name = escapeHtml(them.name),
    gap = roundGap(log.at(-1)),
    best = Math.min(...log.map(round => round.me || Infinity)),
    score = `${mine}–${theirs}`,
    paid = isWon && isWhole && !isPractice ? E.prize() : 0,
    row = isPractice ? null : friendRow(them.id);
  if (row) row[isWon ? 'won' : 'lost']++;
  soundOfEnd(isWon);
  const share = isPractice || !isWhole ? null : shareOfLive(isWon, score, best, gap),
    tabs = [[share ? 'Players' : 'Other players', toRivals], ...(share ? [share.button] : []), homeButton()],
    again = ['Rematch', () => challenge({ ...(friend || {}), ...them, bot: isPractice }, view)],
    common = {
      big: score,
      note: `You ${mine}, ${name} ${theirs}. ${whyItEnded(view, isWon) || lastRoundWords(name, isWon, gap)}`,
      tabs,
    };
  if (!isWon) {
    showPoster({ ...LOST(), ...common, word: theyWin(them.name), extra: factsHtml(recordFacts(row)) }, again, share);
    return;
  }
  let facts = ['Practice pays no treats'];
  if (!isWhole) facts = ['No treats for an unfinished race', ...recordFacts(row)];
  else if (!isPractice) facts = [...(best < Infinity ? [`Best round ${raceTime(best)}`] : []), ...recordFacts(row)];
  showPoster(
    {
      ...WON(),
      ...common,
      word: 'You win',
      extra: (isWhole && !isPractice ? earned(paid) : '') + factsHtml(facts),
    },
    again,
    share,
  );
}

/** What comes after a race. view: the race as the server sees it at the end. */
export function showRaceResult(race, view) {
  const found = E.G?.found;
  if (E.G) E.quit();
  if (!race.run) {
    showLiveResult(race, view);
    return;
  }
  const friend = friendRow(view.them.id);
  if (race.run === 'run') showRunSaved(view, friend);
  else showTurnResult(view, friend, found);
}
