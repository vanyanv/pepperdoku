// What every part of the server works with. Tests hand in their own database and a clock that they can move.
import { limiter } from './limiter.js';
import { oneAtATime } from './one-at-a-time.js';
import { withParts } from './sql-parts.js';
import { isoTime } from './iso-time.js';

/**
 * sql: asks the database. salt: the secret that all ids and marks are made with. now: the clock. list: everything the packs hold.
 * Adds stamp(ms): a moment for the database, now when none is given. limit: see limiter.js. single(what, fn): see one-at-a-time.js.
 */
export function createContext({ sql: ask, salt = '', now = () => Date.now(), list = [] }) {
  const sql = withParts(ask);
  return {
    sql,
    salt,
    now,
    list,
    stamp: (ms = now()) => isoTime(ms),
    limit: limiter({ sql, salt, now }),
    single: (what, fn) => oneAtATime({ sql, salt, now }, what, fn),
  };
}
