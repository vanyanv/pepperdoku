// What is shared of a finished board: the picture, the words and the link. Never where she was.
import { dayInWords, formatClock } from '../../lib/dates.js';
import { counted, formatNumber } from '../../lib/numbers.js';
import { capitalize } from '../../lib/text.js';
import { dayRun, went } from '../../rules/points.js';
import { E } from '../../state/game.js';
import { signed } from '../../board/after-board.js';
import { view } from '../../board/board-state.js';

/** What counts of a finished board. A daily goes by its first try, however often it is played again. */
export const countedRun = d => {
  const r = /^[dl]$/.test(d.mode) && E.S.daily[d.id];
  return r?.ms > 0
    ? dayRun(d.id, r)
    : { time: d.time ?? d.ms, perfect: d.perfect, misses: d.misses, hints: d.hints, finds: d.finds, again: d.again };
};

const dated = k => `${dayInWords(k)}${k.slice(0, 4) === E.dayKey().slice(0, 4) ? '' : `, ${k.slice(0, 4)}`}`;
const levelNo = d => formatNumber(d.id + 1);

/** What was played, for whoever hears of it. */
const whatWasPlayed = d =>
  d.mode === 'j'
    ? `level ${levelNo(d)}`
    : d.mode === 'e'
      ? `Endless, ${view.size} by ${view.size}`
      : `daily, ${dated(d.id)}`;

const inRow = d => (d.mode === 'd' && E.streak() > 1 ? `${counted(E.streak(), 'day')} in a row` : '');
const kindOf = d => (d.mode !== 'j' ? '' : E.isHard(d.id) ? 'a hard one' : E.isBig(d.id) ? 'a Big quilt' : '');

/** The picture, for postcard(). round: is the number of levels done a round one? */
export function shareCard(d, ink, round) {
  const r = countedRun(d),
    t = formatClock(r.time),
    well = r.perfect ? 'Perfect paws' : 'Found them all',
    kind = kindOf(d),
    row = inRow(d);
  if (round)
    return {
      ink,
      big: `${levelNo(d)}!`,
      title: `Levels done${r.perfect ? ', perfect paws' : ''}`,
      by: signed(`the last one${kind && `, ${kind},`} in ${t}`),
    };
  return {
    ink,
    big: t,
    title: d.best
      ? `New best time${r.perfect ? ', perfect paws' : ''}`
      : kind
        ? `${r.perfect ? well : 'Found her'} on ${kind}`
        : row
          ? r.perfect
            ? `${well}, ${row}`
            : capitalize(row)
          : well,
    by: signed(whatWasPlayed(d)),
  };
}

/** Where the link goes, see screens/shared-link/. */
export const shareLink = d => {
  const s = Math.floor(countedRun(d).time / 1000);
  return d.mode === 'j' ? `level#${d.id + 1}.${s}` : d.mode === 'e' ? 'endless' : `daily#${d.id}.${s}`;
};

/** The words that go with it. */
export function shareText(d, round) {
  const r = countedRun(d),
    t = `${formatClock(r.time)}${went(r)}`,
    kind = kindOf(d),
    row = inRow(d),
    ask = 'Can you beat it?';
  if (round) return `PepperDoku: ${levelNo(d)} levels done! The last one${kind && `, ${kind},`} took ${t}. ${ask}`;
  return `PepperDoku ${whatWasPlayed(d)}${r.again ? ', once more' : ''}: ${t}. ${d.best ? 'My new best time. ' : ''}${kind ? `${capitalize(kind)}! ` : ''}${row ? `${row}. ` : ''}${ask}`;
}
