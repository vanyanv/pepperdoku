// The daily: which board a day has, going on with it, missed days, and days in a row.
import { dayNumber, localDay } from '../lib/dates.js';
import { isHome } from '../rules/board-logic.js';
import { solve } from '../rules/board-solver.js';
import { dailyPlace } from '../rules/calendar.js';
import { plan } from '../rules/daily-rhythm.js';
import { running } from '../rules/ranks.js';
import { nextTurn } from '../rules/turned-board.js';

const MOST_DEALT = 40; // dailies from the server that are kept

/**
 * A day already begun, on another phone or before this one was erased, goes on from the guesses the server has heard.
 * Answers a kept board, see open-board.js, or null when the server has heard nothing.
 */
function boardFromMoves({ n, s, trail }) {
  if (!trail?.length) return null;
  let misses = 0;
  const spent = { hints: 0, finds: 0 };
  let used = { hints: 0, finds: 0 }; // in the last try
  for (const [, kind, square] of trail) {
    const help = { h: 'hints', f: 'finds' }[kind];
    if (help) {
      spent[help]++;
      used[help]++;
    } else if (!isHome(s, n, square)) {
      misses++;
      if (misses % 3 === 0) used = { hints: 0, finds: 0 };
    }
  }
  const losses = Math.floor(misses / 3);
  return {
    st: '0'.repeat(n * n),
    log: trail,
    ms: trail.at(-1)[0],
    treats: 3 - (misses % 3),
    losses,
    turn: losses ? nextTurn(0, n) : 0,
    ...spent,
    used,
  };
}

export function createDaily(game) {
  /** Before the server dealt the dailies, they came from a list, over and over. The server picks the same way, in site/server/play/puzzles.js. */
  function oldDaily(day) {
    const list = game.levels.oldDailies();
    return list[dailyPlace(day, list.length)];
  }

  /** The board of a day. The server's are kept once dealt, so a started day also plays offline. */
  async function boardOf(day) {
    if (!game.people.dealt(day)) return oldDaily(day);
    let board = game.progress.dealt[day];
    if (!board) {
      const { n, r, t, trail } = await game.people.deal(day);
      const { dealt } = game.progress;
      dealt[day] = { n, r, t };
      const days = Object.keys(dealt).sort();
      if (days.length > MOST_DEALT) delete dealt[days[0]];
      game.save.writeSoon();
      board = { n, r, t, trail };
    }
    return { ...board, s: solve(board.n, board.r) };
  }

  /** Today's board when it is here, else null. */
  function peekToday() {
    const day = localDay();
    return game.people.dealt(day) ? game.progress.dealt[day] || null : oldDaily(day);
  }

  /** What is known about today's board before it is opened: { n, t }, its size and kind of clue. */
  function today() {
    const day = localDay();
    if (game.people.dealt(day)) {
      const [n, t] = plan(dayNumber(day));
      return game.progress.dealt[day] || { n, t };
    }
    return game.levels.isReady() ? oldDaily(day) : null;
  }

  async function playToday() {
    const day = localDay();
    const board = await game.loading.load(() => boardOf(day));
    if (!board || !game.boards.settle()) return false;
    const { progress, boards } = game;
    const open = progress.cur.d;
    if (open && open.id !== day) {
      // an unfinished day keeps its board, also when the phone's date moves back and forth
      progress.cur['l' + open.id] = open;
      delete progress.cur.d;
    }
    const lateSlot = 'l' + day;
    const kept =
      boards.keptIn('d', day, board) ||
      boards.keptIn(lateSlot, day, board) ||
      (progress.daily[day] ? null : boardFromMoves(board));
    delete progress.cur[lateSlot];
    if (!boards.start('d', day, board, kept)) return false;
    if (!game.progress.daily[day] && !game.people.dealt(day)) game.people.begin(day);
    return true;
  }

  /** A missed day, from the calendar. */
  async function playMissed(day) {
    const board = await game.loading.load(() => boardOf(day));
    if (!board || !game.boards.settle()) return false;
    const { cur } = game.progress;
    if (cur.d?.id === day) {
      cur['l' + day] = cur.d;
      delete cur.d;
    }
    return game.boards.start('l', day, board, game.boards.keptFor('l', day, board, 'l'));
  }

  /** Any day, from a calendar or a link: today's puzzle, or a missed one. */
  const playDay = day => (day === localDay() ? playToday() : playMissed(day));

  const row = () => running(dayNumber(localDay()), game.progress.daily, game.progress.late);
  const streak = () => row().days;
  /** A missed day that would join the streak again when it is found in the calendar: { day, days }, or null. */
  function mend() {
    const { gap, mend: days } = row();
    return days ? { day: gap, days } : null;
  }

  /** Does leaving the daily of this day not stop its clock? The server adds the time away to a first try that counts, 5 minutes at most. Nobody under 13 has one there. */
  function clockGoesOn(day) {
    const { people, progress } = game;
    return !!people.api && !people.young() && !progress.daily[day] && !progress.late[day];
  }

  return { peekToday, today, playToday, playMissed, playDay, streak, mend, clockGoesOn };
}
