// The page where the leaderboard is looked after: scores that wait for a look, and every player on it. In words, ready to be shown, without a page in here.
// Only for the account the server allows, and the server checks that again on every request.
import { shareSameCall } from './one-at-a-time.js';

const WHY = {
  fast: 'Played faster than people can',
  even: 'Every move at the same pace',
  unseen: 'The moves came in all at once',
  ahead: 'Far ahead of everyone else',
  hidden: 'You took this off',
};
// What copied answers look like. Only a reason to look: good players can show one of these too.
const SIGN = {
  order: s => `Peppers found line by line, like reading a list, on ${s.c} of ${s.of} boards`,
  burst: s => `A long wait and then every Pepper at once, on ${s.c} of ${s.of} boards`,
  left: s => `Left the game with a board open, came back and solved it at once, on ${s.c} of ${s.of} boards`,
  flat: s => `Hard boards take no longer than easy ones, over ${s.of} boards`,
};
const num = n => (n || 0).toLocaleString('en-US'),
  many = (n, w) => `${num(n)} ${w}${n === 1 ? '' : 's'}`,
  clock = ms => {
    const s = Math.floor(ms / 1000);
    return `${(s / 60) | 0}:${String(s % 60).padStart(2, '0')}`;
  };

/** review() and judge(act) both answer { at, parts: [{ title, none, list: [{ name, odd, why, signs, facts, acts }] }] }.
 *  odd: '' or 'odd' or 'off', for how it looks. none: what to say when the list is empty. acts: [{ text, act, id, day, run, twice }], any of them goes to judge(). twice: takes something away, so ask once more. */
export function createReview({ calls }) {
  const { board } = calls;
  const card = (r, odd, facts, acts, signs = []) => ({
    name: r.name || 'No nickname',
    odd: !odd ? '' : odd === 'hidden' ? 'off' : 'odd',
    why: odd ? WHY[odd] || odd : '',
    signs: signs.map(s => SIGN[s.why]?.(s) || s.why),
    facts,
    acts: acts.filter(Boolean).map(([text, act, day]) => ({
      text,
      act,
      id: r.id,
      ...(r.run ? { run: r.run } : day ? { day } : act === 'name' && { name: r.name || '' }),
      twice: act === 'hide' || act === 'name',
    })),
  });
  const player = p =>
    card(
      p,
      p.odd,
      `${many(p.points, 'point')}, ${many(p.levels, 'level')}${p.today ? `, ${num(p.today)} in the last day` : ''}.${p.typical ? ` Usually ${clock(p.typical)} a level, boards up to ${p.size} by ${p.size}.` : ''}${p.signs?.length || p.read == null ? '' : p.more ? ` Too early to say how they play: ${many(p.more, 'more board')} to go.` : ` No signs of copied answers in ${many(p.read, 'board')}.`}`,
      [
        (p.odd || p.signs?.length) && [p.odd === 'hidden' ? 'Put back' : 'Looks fine', 'ok'],
        p.odd !== 'hidden' && ['Take off the board', 'hide'],
        p.name && ['Remove nickname', 'name'],
      ],
      p.signs,
    );
  const time = t => {
    const slips = t.misses + t.hints + t.finds;
    return card(
      t,
      t.odd,
      `Daily of ${new Date(t.day + 'T12:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}: ${clock(t.ms)}, ${slips ? `${num(slips)} slips or hints` : 'no slips'}.`,
      [
        [t.odd === 'hidden' ? 'Put back' : 'Looks fine', 'ok', t.day],
        t.odd !== 'hidden' && ['Take off the board', 'hide', t.day],
      ],
    );
  };
  const hard = r =>
    card(
      r,
      r.odd,
      `Hardcore, week of ${new Date(r.day + 'T12:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}: ${many(r.boards, 'board')} in ${clock(r.ms)}.`,
      [[r.odd === 'hidden' ? 'Put back' : 'Looks fine', 'ok'], r.odd !== 'hidden' && ['Take off the board', 'hide']],
    );
  const told = r =>
    card(
      r,
      '',
      `Reported by ${many(r.total, 'player')}: ${[r.names && `${num(r.names)} for the nickname`, r.others && `${num(r.others)} for something else`].filter(Boolean).join(', ')}.${r.was?.length ? ` It was about ${r.was.map(n => `“${n}”`).join(', ')}.` : ''}${r.odd === 'hidden' ? ' Already off the board.' : ''}`,
      [
        ['Nothing wrong', 'seen'],
        r.name && ['Remove nickname', 'name'],
        r.odd !== 'hidden' && ['Take off the board', 'hide'],
      ],
    );
  const WRONG = {
    load: 'Something doesn’t load',
    board: 'The board acts up',
    cards: 'Cards or treats are missing',
    sign: 'Can’t sign in',
    look: 'It looks wrong',
    other: 'Something else',
  };
  const wrong = t =>
    card(
      t,
      '',
      `${WRONG[t.what] || t.what}, ${new Date(t.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}. ${t.text ? `“${t.text}” ` : ''}Version ${t.about}.`,
      [['Dealt with', 'done']],
    );
  function sorted({ players, times, runs = [], reports = [], troubles = [], at }) {
    const part = (title, list, none) => ({ title: list.length ? `${title} (${num(list.length)})` : title, none, list });
    const wait = [
        ...times.filter(t => t.odd !== 'hidden').map(time),
        ...runs.filter(r => r.odd !== 'hidden').map(hard),
        ...players.filter(p => p.odd && p.odd !== 'hidden').map(player),
      ],
      off = [
        ...times.filter(t => t.odd === 'hidden').map(time),
        ...runs.filter(r => r.odd === 'hidden').map(hard),
        ...players.filter(p => p.odd === 'hidden').map(player),
      ],
      look = players.filter(p => !p.odd && p.signs?.length).map(player),
      on = players.filter(p => !p.odd && !p.signs?.length).map(player);
    return {
      at,
      parts: [
        troubles.length &&
          part(
            'What’s wrong with the game',
            troubles.map(t => wrong({ ...t, name: t.name || 'A guest' })),
            '',
          ),
        reports.length && part('Reported by players', reports.map(told), ''),
        part(
          'Waiting for a look',
          wait,
          'Nothing is waiting. Pepper holds back scores that look scripted and shows them here.',
        ),
        look.length && part('Maybe copied answers', look, ''),
        part('On the leaderboard, newest first', on, 'Nobody yet.'),
        off.length && part('Taken off', off, ''),
      ].filter(Boolean),
    };
  }
  let seen,
    line = Promise.resolve(); // seen: when the server made this list. Reports that came in later stay open. line: one thing at a time
  const page = j => {
    seen = j.at;
    return sorted(j);
  };
  return {
    review: async () => page(await board({ do: 'review' })),
    judge: shareSameCall(async ({ id, act, day, run, name }) => {
      const go = line
        .then(() =>
          board({ do: 'judge', id, act, seen, ...(day && { day }), ...(run && { run }), ...(name && { name }) }),
        )
        .then(page);
      line = go.catch(() => {});
      return go;
    }),
  };
}
