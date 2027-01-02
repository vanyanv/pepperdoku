// The long list of everything there is to find, written shorter for the website: it loads at the start, and every pack makes it longer.
import { isDeepStrictEqual } from 'node:util';
import { fail } from './output.js';

/** The list this is done to: path in the game */
export const LONG_LIST = 'data/piece-list.js';

const read = code => import('data:text/javascript;charset=utf-8,' + encodeURIComponent(code));

/** Neighbours that differ only in id and name become one line: what they share, then "id;name" of each. */
function toLines(pieces) {
  const lines = [];
  let last;
  for (const [id, name, ...rest] of pieces) {
    const shared = JSON.stringify(rest);
    if (shared !== last) lines.push([(last = shared)]);
    lines.at(-1).push(`${id};${name}`);
  }
  return lines.map(line => line.join('|')).join('\n');
}

/** The same module in fewer letters. The build stops when it isn't the same. */
export async function shortened(code) {
  const { PIECES, PRIZES } = await read(code),
    short = `export const PIECES = ${JSON.stringify(toLines(PIECES))}.split('\\n').flatMap(line => {
      const [shared, ...own] = line.split('|'), rest = JSON.parse(shared);
      return own.map(piece => [...piece.split(';'), ...rest]);
    });
    export const PRIZES = ${JSON.stringify(PRIZES)};`;
  if (!isDeepStrictEqual({ ...(await read(short)) }, { ...(await read(code)) }))
    fail(
      `${LONG_LIST} is not the same any more once it is shortened: does a name have a | or a ; in it, or is there a new list?`,
    );
  return short;
}
