// Whose save this is: what stays and what goes when a player signs out, comes back, or erases everything.
import { localDay } from '../lib/dates.js';
import { HIDDEN_PLAYERS_MOST } from '../rules/limits.js';
import { freshSave } from './save-format.js';

const MOST_LEFT_BEHIND = 5; // players whose uncounted progress waits here
const FREE_HELP = 5; // what somebody new has of hints and finds

export function createSaveOwners(game) {
  const { emit } = game.events;

  /**
   * Signed out, or the account is gone. Open boards, and levels the server hasn't counted yet, wait for the same player, so signing out is not a fresh try.
   * who: their email. more: progress that the account doesn't have yet, which waits, too
   */
  function reset(who, more) {
    game.boards.quit();
    game.save.forgetSpare();
    const { seen, age, join, met, set, blocked, shut, hid, cur, parked, held, wins, left } = game.progress;
    if (who && more) {
      left[who] = more;
      const all = Object.keys(left);
      if (all.length > MOST_LEFT_BEHIND) delete left[all[0]];
    }
    game.progress = Object.assign(freshSave(), {
      seen,
      age,
      left,
      join: { ...join, lvl: true },
      met,
      set,
      hid: who && blocked.length ? { ...hid, [who]: { blocked, shut } } : hid,
      parked: who ? { ...parked, [who]: cur } : parked,
      held: who && Object.keys(wins).length ? { ...held, [who]: wins } : held,
    });
    game.save.write();
    emit('adopt', { why: 'reset', had: false });
  }

  /** The player is back: what waited for them is theirs again. Answers the progress that their account doesn't have yet. */
  function unpark(who) {
    const { progress } = game;
    const boards = progress.parked[who];
    if (boards) {
      progress.cur = { ...progress.cur, ...boards };
      delete progress.parked[who];
    }
    if (progress.held[who]) {
      progress.wins = { ...progress.wins, ...progress.held[who] };
      delete progress.held[who];
    }
    const hidden = progress.hid[who];
    if (hidden) {
      if (Array.isArray(hidden.blocked)) {
        const names = hidden.blocked.filter(name => typeof name === 'string');
        progress.blocked = [...new Set([...progress.blocked, ...names])].slice(-HIDDEN_PLAYERS_MOST);
      }
      progress.shut = { ...progress.shut, ...hidden.shut };
      delete progress.hid[who];
    }
    const more = progress.left[who];
    delete progress.left[who];
    return more;
  }

  /** Erasing is not a second go at today's puzzle, or a refill. */
  function erase() {
    game.boards.quit();
    game.save.forgetSpare();
    const { seen, age, join, met, set, hints, finds, daily, late, cur, me, post, blocked, shut, hid, left } =
      game.progress;
    const today = localDay();
    const lateSlot = 'l' + today;
    game.people.forget?.();
    const progress = (game.progress = Object.assign(freshSave(), {
      seen,
      age,
      join,
      met,
      set,
      blocked,
      shut,
      hid,
      left,
      me,
      post,
      hints: Math.min(FREE_HELP, hints),
      finds: Math.min(FREE_HELP, finds),
    }));
    if (daily[today]) progress.daily[today] = daily[today];
    if (late[today]) progress.late[today] = late[today];
    if (cur.d?.id === today) progress.cur.d = cur.d;
    if (cur[lateSlot]) progress.cur[lateSlot] = cur[lateSlot];
    game.save.write();
    emit('adopt', { why: 'erase', had: false });
  }

  return { reset, unpark, erase };
}
