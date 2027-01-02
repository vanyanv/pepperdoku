// What a player has done in all.

// The overall score: every level counts once, at its first solve, and each daily adds a smaller bonus.
export const addUpPoints = (sql, pid) => sql`
  update players p set points = coalesce(v.points, 0) + coalesce(d.points, 0), levels = coalesce(v.n, 0)
  from (select sum(points)::int as points, count(*)::int as n from solves where pid = ${pid}) v, (select sum(50 + greatest(0, 50 - total / 6000))::int as points from scores where pid = ${pid} and odd is null) d where p.pid = ${pid} returning p.levels`;
/** How a player's levels went at the first solve: perfect, one slip or hint, or more. Solves from before slips were kept are read back from their points. */
export const howSolved = async (sql, pid) =>
  (
    await sql`
  select count(*) filter (where h = 0)::int as perfect, count(*) filter (where h = 1)::int as one, count(*) filter (where h > 1)::int as more
  from (select coalesce(misses + hints + finds, case when points >= 30 + lvl / 50 then 0 when points >= .7 * (30 + lvl / 50) then 1 else 2 end) as h from solves where pid = ${pid}) s`
  )[0];
