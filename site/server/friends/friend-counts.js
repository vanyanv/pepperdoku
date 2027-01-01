// For the number beside Friends, which the account's own profile brings along.
import { friendOf } from '../lib/sql-parts.js';

/** How many players are waiting for an answer, and how many friends there are. */
export const countFriends = async (sql, pid) =>
  (
    await sql`select count(*) filter (where f.state = 'asked' and f.b = ${pid})::int as asks, count(*) filter (where f.state = 'yes')::int as pals
  from friends f join players p on p.pid = ${friendOf(pid)} where (f.a = ${pid} or f.b = ${pid}) and p.name is not null`
  )[0];
