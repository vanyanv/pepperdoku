// The page where the leaderboard is looked after: scores that wait for a look, and every player on it. In words, ready to be shown, without a page in here.
// Only for the account the server allows, and the server checks that again on every request.
import { dayInWords } from '../../lib/dates.js';
import { counted, formatNumber } from '../../lib/numbers.js';
import { createLine, shareSameCall } from './one-at-a-time.js';

/** Why a score was held back, by the server's word for it. */
const WHY_HELD = {
  fast: 'Played faster than people can',
  even: 'Every move at the same pace',
  unseen: 'The moves came in all at once',
  ahead: 'Far ahead of everyone else',
  hidden: 'You took this off',
};
/** What copied answers look like. Only a reason to look: good players can show one of these too. */
const SIGNS = {
  order: sign => `Peppers found line by line, like reading a list, on ${sign.c} of ${sign.of} boards`,
  burst: sign => `A long wait and then every Pepper at once, on ${sign.c} of ${sign.of} boards`,
  left: sign => `Left the game with a board open, came back and solved it at once, on ${sign.c} of ${sign.of} boards`,
  flat: sign => `Hard boards take no longer than easy ones, over ${sign.of} boards`,
};
/** What players can say is wrong with the game. */
const TROUBLES = {
  load: 'Something doesn’t load',
  board: 'The board acts up',
  cards: 'Cards or treats are missing',
  sign: 'Can’t sign in',
  look: 'It looks wrong',
  other: 'Something else',
};

/** Minutes and seconds without hours: 61:05. */
function clock(ms) {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

const isOff = row => row.odd === 'hidden';
const hasSigns = player => player.signs?.length > 0;
const quoted = text => `“${text}”`;

/* The buttons of a card: what it says, and the server's word for it. */
const putBackOrFine = row => [isOff(row) ? 'Put back' : 'Looks fine', 'ok'];
const takeOff = row => !isOff(row) && ['Take off the board', 'hide'];
const removeName = row => row.name && ['Remove nickname', 'name'];

/** What the server has to know beside the act: which game, which day, or which nickname was meant. */
function meant(row, act, day) {
  if (row.run) return { run: row.run };
  if (day) return { day };
  return act === 'name' ? { name: row.name || '' } : {};
}

/** day: for a score of one day, so that only that one is judged. */
function card(row, { odd = row.odd, facts, acts, signs = [], day }) {
  let looks = '';
  if (odd) looks = odd === 'hidden' ? 'off' : 'odd';
  return {
    name: row.name || 'No nickname',
    odd: looks,
    why: odd ? WHY_HELD[odd] || odd : '',
    signs: signs.map(sign => SIGNS[sign.why]?.(sign) || sign.why),
    facts,
    acts: acts.filter(Boolean).map(([text, act]) => ({
      text,
      act,
      id: row.id,
      ...meant(row, act, day),
      twice: act === 'hide' || act === 'name',
    })),
  };
}

function howTheyPlay(player) {
  if (hasSigns(player) || player.read == null) return '';
  if (player.more) return ` Too early to say how they play: ${counted(player.more, 'more board')} to go.`;
  return ` No signs of copied answers in ${counted(player.read, 'board')}.`;
}

function playerCard(player) {
  const { points, levels, today, typical, size } = player;
  const lately = today ? `, ${formatNumber(today)} in the last day` : '';
  const pace = typical ? ` Usually ${clock(typical)} a level, boards up to ${size} by ${size}.` : '';
  return card(player, {
    facts: `${counted(points, 'point')}, ${counted(levels, 'level')}${lately}.${pace}${howTheyPlay(player)}`,
    acts: [(player.odd || hasSigns(player)) && putBackOrFine(player), takeOff(player), removeName(player)],
    signs: player.signs,
  });
}

function dailyCard(time) {
  const slips = time.misses + time.hints + time.finds;
  const how = slips ? `${formatNumber(slips)} slips or hints` : 'no slips';
  return card(time, {
    facts: `Daily of ${dayInWords(time.day)}: ${clock(time.ms)}, ${how}.`,
    acts: [putBackOrFine(time), takeOff(time)],
    day: time.day,
  });
}

const hardcoreCard = run =>
  card(run, {
    facts: `Hardcore, week of ${dayInWords(run.day)}: ${counted(run.boards, 'board')} in ${clock(run.ms)}.`,
    acts: [putBackOrFine(run), takeOff(run)],
  });

function reportedCard(row) {
  const reasons = [
    row.names && `${formatNumber(row.names)} for the nickname`,
    row.others && `${formatNumber(row.others)} for something else`,
  ];
  const names = row.was?.length ? ` It was about ${row.was.map(quoted).join(', ')}.` : '';
  const off = isOff(row) ? ' Already off the board.' : '';
  return card(row, {
    odd: '',
    facts: `Reported by ${counted(row.total, 'player')}: ${reasons.filter(Boolean).join(', ')}.${names}${off}`,
    acts: [['Nothing wrong', 'seen'], removeName(row), takeOff(row)],
  });
}

function troubleCard(trouble) {
  const day = new Date(trouble.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const words = trouble.text ? `${quoted(trouble.text)} ` : '';
  return card(
    { ...trouble, name: trouble.name || 'A guest' },
    {
      odd: '',
      facts: `${TROUBLES[trouble.what] || trouble.what}, ${day}. ${words}Version ${trouble.about}.`,
      acts: [['Dealt with', 'done']],
    },
  );
}

/** One part of the page. none: what to say when the list is empty; without it an empty part is left out. */
function part(title, list, none = '') {
  if (!list.length) return none ? { title, none, list } : null;
  return { title: `${title} (${formatNumber(list.length)})`, none, list };
}

function sortIntoParts({ players, times, runs = [], reports = [], troubles = [] }) {
  // The server only sends times and runs that are held or off; of the players it sends everybody
  const scores = off => [
    ...times.filter(time => isOff(time) === off).map(dailyCard),
    ...runs.filter(run => isOff(run) === off).map(hardcoreCard),
    ...players.filter(player => player.odd && isOff(player) === off).map(playerCard),
  ];
  const fine = players.filter(player => !player.odd);
  return [
    part('What’s wrong with the game', troubles.map(troubleCard)),
    part('Reported by players', reports.map(reportedCard)),
    part(
      'Waiting for a look',
      scores(false),
      'Nothing is waiting. Pepper holds back scores that look scripted and shows them here.',
    ),
    part('Maybe copied answers', fine.filter(hasSigns).map(playerCard)),
    part('On the leaderboard, newest first', fine.filter(player => !hasSigns(player)).map(playerCard), 'Nobody yet.'),
    part('Taken off', scores(true)),
  ].filter(Boolean);
}

/**
 * review() and judge(act) both answer { at, parts: [{ title, none, list: [{ name, odd, why, signs, facts, acts }] }] }.
 * odd: '' or 'odd' or 'off', for how it looks. none: what to say when the list is empty.
 * acts: [{ text, act, id, day, run, name, twice }], any of them goes to judge(). twice: takes something away, so ask once more.
 */
export function createReview({ calls }) {
  /** When the server made the list on the page. Reports that came in later stay open. */
  let seen;
  const verdicts = createLine();

  function page(answer) {
    seen = answer.at;
    return { at: answer.at, parts: sortIntoParts(answer) };
  }

  const review = async () => page(await calls.board({ do: 'review' }));

  async function judge({ id, act, day, run, name }) {
    const which = { ...(day && { day }), ...(run && { run }), ...(name && { name }) };
    return verdicts.add(async () => page(await calls.board({ do: 'judge', id, act, seen, ...which })));
  }

  return { review, judge: shareSameCall(judge) };
}
