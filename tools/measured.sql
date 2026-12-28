-- How each level went for players with an account, for tools/measured.mjs. Only reads. Set the moment the boards of level 201 onwards went live in "live".
-- Everybody is measured against themselves: pace is the logarithm of a level's time over the median of the player's twenty solves before it. left_: opened over a day ago and never finished.
with live as (select '2026-12-28T00:51:00Z'::timestamptz as t),
  s as (select s.*, row_number() over (partition by s.pid order by s.lvl) as k from solves s, live where s.ms > 0 and (s.lvl < 200 or s.opened >= live.t)),
  p as (select s.*, m.n, case when m.n >= 8 then ln(s.ms / m.mid) end as pace from s cross join lateral (select count(*) as n, percentile_cont(.5) within group (order by q.ms) as mid from s q where q.pid = s.pid and q.k between s.k - 20 and s.k - 1) m),
  a as (select lvl, count(*) as solved, sum((misses > 0)::int) as slipped, sum((hints + finds > 0)::int) as helped, sum(misses / 3) as lost, count(pace) as paced, coalesce(sum(pace), 0) as pace, coalesce(sum(pace * pace), 0) as pace2 from p group by lvl),
  l as (select x.lvl, count(*) as left_ from plays x join accounts using (pid), live where x.at < now() - interval '1 day' and (x.lvl < 200 or x.at >= live.t) group by x.lvl)
select json_agg(json_build_array(lvl, coalesce(solved, 0), coalesce(left_, 0), coalesce(slipped, 0), coalesce(helped, 0), coalesce(lost, 0), coalesce(paced, 0), round(coalesce(pace, 0)::numeric, 3), round(coalesce(pace2, 0)::numeric, 3)) order by lvl) as rows from a full join l using (lvl);
