// What a finished board brings, and what happens when a board is lost.
import { isBig, isHard } from '../data/hard-levels.js';
import { JOURNEY_PICTURES } from '../data/journey-pictures.js';
import { localDay } from '../lib/dates.js';
import { DAILY_TREATS } from '../rules/packs/treats.js';
import { DAILY as POINTS_OF_A_DAILY, dayPoints, worth } from '../rules/points.js';

const MOST_HELP = 9; // hints, and finds, that can be saved up
const HINT_EVERY = 3; // new levels
const WEEK = 7; // days in a row that bring something extra
const NO_TIME = 1e12; // longer than any board: for "the best of this and nothing"
const now = () => performance.now();

export function createEnding(game) {
  const { emit } = game.events;
  const { isRace, isHardcore } = game.boards;

  /** Treats for a board. They are paid by collection.js, which keeps to what a day may bring. */
  const pay = (...what) => Math.max(0, Number(game.cards.pay?.(...what)) || 0);

  /** Gives a hint, and a find with it, and says so. */
  function giveHelp(withFind) {
    const { progress } = game;
    const got = [];
    if (progress.hints < MOST_HELP) {
      progress.hints++;
      got.push('a hint');
    }
    if (withFind && progress.finds < MOST_HELP) {
      progress.finds++;
      got.push('a Find Pepper');
    }
    return got.length ? `You earned ${got.join(' and ')}` : '';
  }

  /** A whole week in a row brings two more hints and a find. */
  function giveForWeek(days) {
    const { progress } = game;
    const { hints, finds } = progress;
    progress.hints = Math.max(hints, Math.min(MOST_HELP, hints + 2));
    progress.finds = Math.max(finds, Math.min(MOST_HELP, finds + 1));
    const isMore = progress.hints > hints || progress.finds > finds;
    return `${days} days in a row! ${isMore ? 'Pepper brought extra hints and a find.' : 'Your hints and finds are full.'}`;
  }

  /* ---------- one for each way to play. They change the save, and fill in `result` ---------- */
  function finishLevel(board, result) {
    const { progress, people, save } = game;
    const { id } = board;
    const { ms, stars } = result;
    if (id < game.levels.total()) {
      const how = { misses: game.perfectPaws.wrongGuesses(), hints: board.hints, finds: board.finds };
      const points = people.solved(id, board.n, ms, board.log, how);
      if (people.api && board.log && board.slot === 'j') {
        if (points == null) result.away = true;
        else Object.assign(result, { points, counts: true });
      }
    }
    const best = progress.best[id];
    result.best = best != null && ms < best;
    save.setNumber('best', id, Math.min(ms, best ?? NO_TIME));
    save.setNumber('stars', id, Math.max(stars, progress.stars[id] || 0));
    if (id !== progress.lvl) return; // only a first solve pays
    progress.lvl++;
    if (progress.lvl % HINT_EVERY === 0) result.earn = giveHelp(false);
    const picture = JOURNEY_PICTURES.findIndex(([level]) => level === progress.lvl);
    if (picture >= 0) result.pic = picture;
    result.hard = isHard(id);
    result.big = isBig(id);
    result.treats = pay(result.big ? 'big' : result.hard ? 'hard' : 'level', stars, localDay());
  }

  function finishDaily(board, result) {
    const { progress, people } = game;
    const { id, hints, finds, log } = board;
    const { ms, stars } = result;
    if (!progress.daily[id]) {
      const isFirst = !progress.late[id]; // a day already solved from the calendar has no time to hand in
      if (isFirst) result.earn = giveHelp(true);
      const { misses } = game.prices.spent();
      progress.daily[id] = { ms, stars, hints, finds, misses, added: board.added };
      const days = game.daily.streak();
      if (isFirst && days && days % WEEK === 0) result.earn = giveForWeek(days);
      if (isFirst) result.treats = pay('daily', stars, id); // for the day of the puzzle, which past midnight is no longer today
      if (people.api) {
        if (log && isFirst) {
          progress.post = { id, ms, log, at: Date.now() };
          people.post();
        } else progress.daily[id].off = true;
      }
    }
    const kept = progress.daily[id];
    if (people.api && !kept.off && kept.ms === ms) {
      result.counts = true;
      result.points = dayPoints({ misses: game.perfectPaws.wrongGuesses(), hints, finds });
    }
  }

  function finishLateDay({ id }, result) {
    const { late } = game.progress;
    const before = game.daily.streak();
    late[id] = {
      ms: Math.min(result.ms, late[id]?.ms ?? NO_TIME),
      stars: Math.max(result.stars, late[id]?.stars || 0),
    };
    const after = game.daily.streak();
    if (after > before) result.mended = after;
  }

  function finishEndless(board, result) {
    game.progress.endless.won++;
    result.treats = pay('endless', result.stars, localDay());
  }

  const FINISH = { j: finishLevel, d: finishDaily, l: finishLateDay, e: finishEndless };

  /* ---------- the end of a board ---------- */
  /** Was this board solved before? */
  function wasSolved({ mode, slot, id }) {
    if (mode === 'j') return slot !== 'j';
    return /[dl]/.test(mode) && !!(game.progress.daily[id] || game.progress.late[id]);
  }
  /** Is its time one for "quickest find"? Not on a board known by heart. */
  function isNewToPlayer({ mode, losses, id }) {
    const { stars, daily, late } = game.progress;
    if (losses) return false;
    if (mode === 'j') return stars[id] == null;
    return mode === 'e' || (!daily[id] && !late[id]);
  }

  /** at: when the last one was found, as it was noted down. A hardcore board stops at that very moment, because it is what the run's time is added up from. */
  function win(at) {
    const { board } = game;
    if (game.rushRun) return game.rush.cleared();
    if (isRace()) {
      board.won = now();
      game.clock.stop();
      return emit('raced', game.clock.elapsed());
    }
    if (isHardcore()) {
      board.won = board.zero + at;
      game.clock.stop();
      game.save.write();
      return emit('safe', game.clock.elapsed());
    }
    board.added = game.prices.added();
    board.won = now();
    game.clock.stop();
    finish(board);
  }

  function finish(board) {
    const { progress } = game;
    const { mode, id, n, hints, finds, losses } = board;
    const ms = Math.round(board.ms);
    const stars = Math.max(1, Math.min(board.treats, losses || hints + finds ? 2 : 3));
    const again = wasSolved(board);
    const had = { hints: progress.hints, finds: progress.finds };
    const isQuickest = isNewToPlayer(board) && !hints && !finds; // with help, it is no quickest find either
    const result = {
      ms,
      stars,
      best: false, // the best time on this level
      pic: null, // a new picture
      earn: '', // hints and finds, in words
      gifts: { hints: 0, finds: 0 }, // and how many
      points: 0,
      counts: false, // for the leaderboard
      mended: 0, // days in a row, when a missed day joined them again
      away: false, // it would have counted, had the server seen the level being opened
      treats: 0,
      hard: false,
      big: false,
    };
    FINISH[mode](board, result);
    for (const what in had) result.gifts[what] = progress[what] - had[what];
    if (isQuickest) progress.fast[n] = Math.min(ms, progress.fast[n] ?? NO_TIME);
    game.people.changed();
    game.save.write();
    if (game.board !== board) return; // another tab had moved on
    emit('win', {
      ...result,
      mode,
      id,
      added: board.added,
      time: ms + board.added, // what is shown
      perfect: !game.perfectPaws.hasSlipped(),
      ...game.prices.spent(),
      losses,
      again,
      seventh: mode === 'd' && result.treats > DAILY_TREATS, // the bowl counts every seventh nap, the streak only naps in a row
      worth: mode === 'j' ? worth(id) : POINTS_OF_A_DAILY,
      bowl: game.cards.today || 0,
      first: board.slot === 'j',
    });
  }

  function lose() {
    if (!game.board) return;
    game.board.lost = true;
    game.clock.stop();
    if (isHardcore()) {
      game.save.writeSoon();
      return emit('fallen');
    }
    if (game.rushRun) return game.rush.end();
    emit('lose');
  }

  return { pay, win, lose };
}
