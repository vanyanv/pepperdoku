// A real Postgres in memory with our tables in it, for the tests of the server. What it needs is installed in site/, so it is fetched from there.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { PGlite } from '../../site/node_modules/@electric-sql/pglite/dist/index.js';

/** What is installed for the server: fromSite('obscenity'). */
export const fromSite = createRequire(new URL('../../site/package.json', import.meta.url));
/** site/server/schema.sql. It can be run again and again on the same database. */
export const schema = readFileSync(new URL('../../site/server/schema.sql', import.meta.url), 'utf8');

/** A database with nothing in it. */
export const emptyDatabase = () => new PGlite();
/** A database with all tables, and with the one of the sign-in service that ours point to. Returns { db, sql }: sql`...` is used like the server's. */
export async function createDatabase() {
  const db = emptyDatabase();
  await db.exec('create schema neon_auth; create table neon_auth."user" (id uuid primary key)');
  await db.exec(schema);
  const sql = async (strings, ...values) =>
    (
      await db.query(
        strings.reduce((all, text, i) => all + '$' + i + text),
        values,
      )
    ).rows;
  return { db, sql };
}
