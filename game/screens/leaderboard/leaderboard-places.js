// Sums with the rows of a list: whose row is mine, who is right before and behind me, and which rows a page shows. No page and no saved game in here.
import { byRun } from '../../rules/hardcore-ladder.js';
import { byPoints } from '../../rules/ranks.js';

/** This player's own row in an answer of the server, or null. */
export const myRow = list => list?.me || list?.rows.find(row => row.me) || null;
/** Whether somebody has anything to show for the time of this list. */
export const hasScore = row => row.points > 0 || row.boards > 0;
/** Whether anybody else is on the list. */
export const hasOthers = list => list.rows.some(row => !row.me);

const byTime = (a, b) => a.total - b.total;
/**
 * Who is right in front of me, and right behind.
 * @param {{ rows: object[], near?: object[] }} list
 * @param {object} me my own row
 * @param {string} span which list it is, see SPANS
 * @returns {{ up: ?object, down: ?object, even: ?object }} even: somebody on the same place
 */
export function neighbours(list, me, span) {
  const compare = span === 'day' ? byTime : span === 'hard' ? byRun : byPoints,
    others = [...list.rows, ...(list.near || [])].filter(row => !row.me && row.rank);
  let up = null,
    down = null,
    even = null;
  for (const row of others) {
    const distance = compare(row, me);
    if (distance < 0) {
      if (!up || compare(row, up) > 0) up = row;
    } else if (distance > 0) {
      if (!down || compare(row, down) < 0) down = row;
    } else even ??= row;
  }
  return { up, down, even };
}

const FEW_MORE = 3, // no second page for one or two
  AROUND_ME = 3; // rows that my own place takes on the first page
/**
 * Nobody scrolls through a long list, so a page has as many rows as fit. The first one has the best players and whoever is around me, the others everybody else.
 * @param {object} what
 * @param {object[]} what.rows the list
 * @param {?object} what.own my row, which may be missing in the list
 * @param {object[]} what.close the rows around my place, when the list ends before it
 * @param {number} what.fit how many rows fit
 * @param {number} what.page the page that is asked for
 * @returns {{ top: object[], between: number, around: object[], page: number, pages: number }} between: how many players are left out before `around`
 */
export function rowsOfPage({ rows, own, close, fit, page }) {
  const size = rows.length < fit + FEW_MORE ? fit + 2 : fit,
    at = rows.indexOf(own),
    isFar = own?.rank && (at < 0 || at >= size),
    onFirst = isFar ? Math.max(2, size - AROUND_ME) : size,
    rest = rows.filter(row => at >= 0 || row !== own),
    pages = 1 + Math.ceil(Math.max(0, rest.length - onFirst) / size),
    open = Math.min(page, pages - 1);
  if (open) {
    const from = onFirst + (open - 1) * size;
    return { top: rest.slice(from, from + size), between: 0, around: [], page: open, pages };
  }
  if (!isFar) return { top: rows.slice(0, size), between: 0, around: at < 0 && own ? [own] : [], page: open, pages };
  const around =
      at < 0
        ? [...close.filter(row => row.rank <= own.rank), own, ...close.filter(row => row.rank > own.rank)]
        : rows.slice(at - 1, at + 2),
    top = rows.slice(0, onFirst).filter(row => !around.includes(row)),
    between = around[0].rank - (top.at(-1)?.rank || 0) - 1;
  return { top, between, around, page: open, pages };
}
