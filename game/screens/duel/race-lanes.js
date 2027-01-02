// What stands around the board during a race: the two lanes on top, the rounds, and one line about how it goes.
import { $ } from '../../lib/dom.js';
import { numberWord } from '../../lib/numbers.js';
import { escapeHtml } from '../../lib/text.js';
import { LOST_MS } from '../../rules/duel-timing.js';
import { inWords, stuckFor } from '../../rules/modes.js';
import { E } from '../../state/game.js';
import { audio } from '../../sound/game-sounds.js';
import { FISH } from '../../ui/icons.js';
import { inkColor } from '../../ui/app-element.js';
import { headAddress, outfitWorn } from '../../parts/pepper-pictures.js';
import { now } from '../../parts/mode-pieces.js';
import { duelState } from './duel-state.js';
import { inkOf, outfitOf } from './duel-words.js';

/** Somebody who wasn't heard of for so long is shown as gone. After LOST_MS the server ends the race. */
const GONE_MS = 5000;
const START_WORDS = 'Go! One in each row, column and color.';

/** Puts words above the board. Nothing for '', and nothing when they are there already. */
function say(text) {
  const line = $('#word');
  if (line && text && line.textContent !== text) line.textContent = text;
}

/* ---------- the lanes ---------- */
/** One lane: a step for every Pepper, the goal, and who runs there. */
function laneHtml({ side, name, outfit, ink, size, says = '' }) {
  const bubble = says ? `<span class="says">${says}</span>` : '<span class="says" hidden></span>';
  return `<div class="lane ${side}" style="--c:${inkColor(ink)};--n:${size}">${'<i></i>'.repeat(size)}<span class="goal">${FISH}</span><b>${escapeHtml(name)}</b><img src="${headAddress(outfit)}" alt="">${bubble}</div>`;
}

let lanesFor = ''; // the lanes are made once for each round, behind the countdown, and then only move
function makeLanes(race, size) {
  const box = $('#track .lanes'),
    key = `${race.id}${race.round}${outfitWorn()}`;
  if (lanesFor === key) return box;
  lanesFor = key;
  const { them, run } = race,
    [mine, theirs] = race.view.wins;
  box.innerHTML =
    laneHtml({
      side: 'they',
      name: them.name,
      outfit: outfitOf(them),
      ink: inkOf(them),
      size,
      says: run === 'run' && !race.friend?.noAnswer ? 'Zzz' : '',
    }) + laneHtml({ side: 'me', name: 'You', outfit: outfitWorn(), ink: 'paper', size });
  $('#score').textContent = `${mine}–${theirs}`;
  $('#score').setAttribute('aria-label', `Rounds: you ${mine}, ${them.name} ${theirs}`);
  return box;
}

/** Everything around the board, made ready behind the countdown. */
export function prepareLanes(race) {
  $('#play').classList.add('duel');
  makeLanes(race, race.view.n);
  say(START_WORDS);
}

const reached = new WeakMap(); // how many steps each lane shows
function moveLane(lane, found, isTheirs) {
  if (reached.get(lane) === found) return;
  reached.set(lane, found);
  lane.querySelector('img').style.setProperty('--k1', found); // on her alone: the whole lane would hear of it
  lane.querySelectorAll('i').forEach((step, place) => step.classList.toggle('on', place < found));
  if (isTheirs && found) audio.play('untap');
}

/** Moves both to where they are now. */
export function updateLanes() {
  const { race } = duelState,
    board = E.G;
  if (!race || board?.mode !== 'v') return;
  const { view, them } = race,
    mine = board.found,
    theirs = view.round === race.round ? view.found || 0 : 0,
    box = makeLanes(race, board.n);
  moveLane(box.querySelector('.they'), theirs, true);
  moveLane(box.querySelector('.me'), mine, false);
  const standing = `You have ${mine} of ${board.n}${
    race.run === 'run' ? `. ${them.name} races later.` : `, ${them.name} has ${theirs}.`
  }`;
  if (box.ariaLabel !== standing) box.ariaLabel = standing;
  box.classList.toggle('gone', view.away > GONE_MS);
  box.querySelector('.they').classList.toggle('yarn', !!view.stuck);
}

/* ---------- the line of words ---------- */
/** Is this page without a connection? A question can also hang for long, without failing. */
export const isCutOff = race => race.fails > 1 || (isLive(race) && now() - race.reachedAt > GONE_MS);
/** Only somebody who races live can be given up as gone. */
const isLive = race => !race.run && !race.isPractice;
/** How many seconds until somebody who was heard of so many ms ago has lost. Both sides count the same. */
const secondsLeft = ms => Math.max(0, Math.ceil((LOST_MS - ms) / 1000));

/** To the one who lost the connection. Also said before the board is there: see tick in race.js. */
export function cutOffWords(race) {
  if (!isLive(race)) return 'Your connection is gone. Trying again…';
  const seconds = secondsLeft(now() - race.reachedAt);
  return seconds ? `Your connection is gone. ${seconds} s to get back.` : 'Too long without a connection.';
}

function allFoundWords(race) {
  if (isCutOff(race)) return isLive(race) ? cutOffWords(race) : 'All found! Reaching for the connection…';
  return race.run === 'run' ? 'All found! Saving your run…' : 'All found! Checking who was first…';
}

/** Who is ahead, and how many are left. */
function standingWords(mine, theirs, size) {
  if (!mine && !theirs) return START_WORDS;
  const ahead = mine - theirs,
    left = `${numberWord(size - mine)} to go.`;
  if (!ahead) return `Neck and neck. ${left}`;
  return ahead > 0
    ? `You’re ${numberWord(ahead).toLowerCase()} ahead. ${left}`
    : `${numberWord(-ahead)} behind. ${left}`;
}

/** What is most worth saying now. */
function raceWords(race, board) {
  const { view } = race;
  if (board.won) return allFoundWords(race);
  if (isCutOff(race)) return cutOffWords(race);
  if (E.stuck()) return `Not there. Next time: ${inWords(stuckFor(E.slips() + 1, board.t))}.`;
  if (race.run === 'run') {
    const { found, n: size } = board;
    return found ? `${numberWord(found)} found. ${numberWord(size - found)} to go.` : START_WORDS;
  }
  if (view.away > GONE_MS) return `They lost the connection. Waiting ${secondsLeft(view.away)} s.`;
  if (view.stuck) return 'They guessed wrong and must wait. Go!';
  return standingWords(board.found, view.found || 0, board.n);
}

/** One line about how it stands. */
export function updateWords() {
  const { race } = duelState,
    board = E.G;
  if (race?.stage === 'race' && board?.mode === 'v') say(raceWords(race, board));
}

/** The last look at the board, before the score. view: the race as the server sees it after the round. */
export function sayRoundOver(view) {
  const { solo, won, why, them } = view,
    round = view.log.at(-1);
  if (solo === 'run') say('That’s your run!');
  else if (solo) say(won === 'me' ? 'Faster! You win.' : `${them.name} was faster.`);
  else if (round && !why) say(round.won === 'me' ? 'First! That round is yours.' : `${them.name} found them all.`);
}

/* ---------- a meow or a hiss ---------- */
const BUBBLE_MS = 2200,
  timers = {};
/** side: 'me' or 'they'. what: 'meow' or 'hiss'. */
export function showBubble(side, what) {
  const bubble = $(`#track .${side} .says`);
  if (!bubble) return;
  clearTimeout(timers[side]);
  bubble.textContent = what === 'hiss' ? 'Hiss!' : 'Meow!';
  bubble.hidden = false;
  timers[side] = setTimeout(() => {
    bubble.hidden = true;
  }, BUBBLE_MS);
}
/** What it sounds like. */
export const soundOf = what => (what === 'hiss' ? 'zoom' : 'meow');
