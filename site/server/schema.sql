create table if not exists players (pid text primary key, name text, at timestamptz not null default now());
create table if not exists runs (pid text not null references players on delete cascade, day date not null, at timestamptz not null, primary key (pid, day));
create table if not exists scores (pid text not null references players on delete cascade, day date not null, ms int not null, misses int not null, hints int not null, finds int not null, total int not null, at timestamptz not null default now(), primary key (pid, day));
create index if not exists scores_day on scores (day, total);
create table if not exists hits (k text primary key, slot bigint not null, c int not null);
alter table hits add column if not exists at timestamptz not null default now();
create table if not exists accounts (uid text primary key, pid text not null unique references players on delete cascade, email text not null, save jsonb, rev int not null default 0, at timestamptz not null default now());
create table if not exists sessions (token text primary key, uid text not null references accounts on delete cascade, at timestamptz not null);
create index if not exists sessions_uid on sessions (uid);
alter table players add column if not exists points int not null default 0, add column if not exists levels int not null default 0;
create table if not exists solves (pid text not null references players on delete cascade, lvl int not null, points int not null, ms int not null, at timestamptz not null default now(), primary key (pid, lvl));
alter table solves add column if not exists misses int, add column if not exists hints int, add column if not exists finds int; -- empty for solves from before 1.16.0
create index if not exists solves_at on solves (at);
create index if not exists players_points on players (points desc);
-- The server's own role may not touch the sign-in records, except to remove one player's when they delete their account.
create or replace function public.forget_user(who uuid) returns void language sql security definer set search_path = '' as 'delete from neon_auth."user" where id = $1';
revoke all on function public.forget_user(uuid) from public;
-- Dailies dealt by the server: the puzzle is made on its first request and kept here, never in the repository or on the site.
create table if not exists dailies (day date primary key, n int not null, r text not null, s text not null, t int not null);
alter table runs add column if not exists turn int not null default 0, add column if not exists trail jsonb not null default '[]'; -- trail: every guess and hint with the moment it arrived
alter table scores add column if not exists odd text; -- why a time is held back until somebody has looked at it
-- Levels: when each one was opened, by the server's clock. A solve takes its mark along.
create table if not exists plays (pid text not null references players on delete cascade, lvl int not null, at timestamptz not null, primary key (pid, lvl));
alter table solves add column if not exists opened timestamptz;
alter table solves add column if not exists misses int, add column if not exists hints int, add column if not exists finds int; -- how the first solve went; empty for solves from before 1.13.0
-- The site signs in as board_app, which only needs: grant select, insert on dailies to board_app; grant select, insert, delete on plays to board_app;
-- Looking after the leaderboard. odd: why a player is kept off it. okay: when somebody last looked and found nothing wrong. boss: may open the review page, set by hand.
alter table players add column if not exists odd text, add column if not exists okay timestamptz;
alter table accounts add column if not exists boss boolean not null default false;
-- way: when each Pepper was found and where, [[ms, row, column], ...], so copied answers can be told from solved ones. Empty for boards from before 1.18.0
alter table solves add column if not exists way jsonb;
alter table scores add column if not exists way jsonb;
-- Chests. luck: the secret a player's chests are made from. old: the book as it was when the server took over. steps: how long the card log was at most while Christmas chests could still arrive.
alter table players add column if not exists luck text, add column if not exists old jsonb, add column if not exists steps int not null default 0;
-- Friends. One row for each pair: a asked b. state: asked, yes, or no when b turned a down or removed them. players.friend: the code in a player's own link.
create table if not exists friends (a text not null references players on delete cascade, b text not null references players on delete cascade, state text not null default 'asked' check (state in ('asked', 'yes', 'no')), at timestamptz not null default now(), check (a <> b));
create unique index if not exists friends_pair on friends (least(a, b), greatest(a, b));
create index if not exists friends_a on friends (a);
create index if not exists friends_b on friends (b);
alter table players add column if not exists friend text unique, add column if not exists shy boolean not null default false; -- shy: only takes requests by link
-- board_app also needs: grant select, insert, update, delete on friends to board_app;
-- Reports from players, one per reporter and player. name: the nickname at the time. done: somebody has looked. The site needs: grant select, insert, update on reports to board_app;
create table if not exists reports (pid text not null references players on delete cascade, by text not null references players on delete cascade, what text not null, name text not null, at timestamptz not null default now(), done boolean not null default false, primary key (pid, by));
create index if not exists reports_by on reports (by);
alter table players add column if not exists barred jsonb not null default '[]'; -- nicknames taken away from this player, as lookOf writes them
-- Five-card packs. jar: { was, from }, the treats an account had when it first met them and that day. Nothing before that day is counted again.
alter table players add column if not exists jar jsonb;
-- opened: the player's chests or packs have been opened, so what they are made from stays for good. kept: so many batches of packs come from before signing up, the later ones have their own secret. snow: how many steps the pack log had at most while Christmas packs were sold.
alter table players add column if not exists opened boolean not null default false, add column if not exists kept int, add column if not exists snow int not null default 0;
update players p set opened = true from accounts a where a.pid = p.pid and not p.opened and (coalesce(a.save->'cards'->>'log', '') <> '' or coalesce(a.save->'packs'->>'log', '') <> '');
-- look: the nickname as lookOf writes it, to find a player by. looked: the nickname it was worked out from.
alter table players add column if not exists look text, add column if not exists looked text;
create index if not exists players_look on players (look);
create index if not exists players_name on players (name);
-- shown: what others see of a player's cards and outfit, worked out when the game is saved, so nobody else's page needs the saved game.
alter table accounts add column if not exists shown jsonb;
-- 1v1. One row for each race: a asked b. trail_a and trail_b: the guesses of the round that is on. seen_a and seen_b: when each was last heard of. say_a and say_b: the last meow or hiss. log: how the rounds went.
create table if not exists races (id text primary key, a text not null references players on delete cascade, b text not null references players on delete cascade, n int not null, tier int not null, state text not null default 'asked' check (state in ('asked', 'on', 'done', 'no')), at timestamptz not null,
  round int not null default 0, start timestamptz, boards jsonb not null default '[]', trail_a jsonb not null default '[]', trail_b jsonb not null default '[]', wins_a int not null default 0, wins_b int not null default 0, seen_a timestamptz, seen_b timestamptz, say_a jsonb, say_b jsonb, log jsonb not null default '[]', won text, why text, check (a <> b));
create index if not exists races_a on races (a, state);
create index if not exists races_b on races (b, state);
alter table players add column if not exists here timestamptz, add column if not exists calm timestamptz; -- here: when somebody was last around, for their friends. calm: no 1v1s until then
-- board_app also needs: grant select, insert, update, delete on races to board_app;
-- What players say is wrong with the game. pid: only of somebody with an account. Thrown away once it is dealt with, or after half a year.
create table if not exists troubles (id text primary key, pid text references players on delete cascade, what text not null, about text not null, text text not null default '', at timestamptz not null default now());
create index if not exists troubles_at on troubles (at); create index if not exists troubles_pid on troubles (pid);
-- board_app also needs: grant select, insert, delete on troubles to board_app;
-- What a player with an account owns, see books.js. books.log: every pack, card and wish in order, it only gets longer. last: the last tap and what it brought, so a lost answer never opens a second pack.
create table if not exists books (pid text primary key references players on delete cascade, log text not null, last jsonb, at timestamptz not null default now());
-- One row for each card and outfit. how: chest, pack, made, stars or gift. Rows are never taken away, except with the whole account.
create table if not exists owned (pid text not null references players on delete cascade, item text not null, n int not null, how text not null, at timestamptz not null default now(), primary key (pid, item));
-- Things to give to a player: a purchase or a present. id: the order's number, so nothing counts twice. taken: when it arrived in the book.
create table if not exists gifts (id text primary key, pid text not null references players on delete cascade, item text not null, why text not null default '', at timestamptz not null default now(), taken timestamptz);
create index if not exists gifts_pid on gifts (pid) where taken is null;
-- Older saved games, one a day, the last seven that somebody played.
create table if not exists copies (pid text not null references players on delete cascade, day date not null, save jsonb not null, primary key (pid, day));
-- board_app may do anything with a new table until it is taken away: revoke all on books, owned, gifts, copies from board_app; grant select, insert, update on books, owned to board_app; grant select, update on gifts to board_app; grant select, insert, delete on copies to board_app;
-- In one transaction, so that a level solved while the weeks are first filled waits for it and isn't missed.
begin;
-- The week's list, always added up: what each player's best 40 levels first solved in a week (WEEK_BEST in game/points.js) and its dailies are worth. monday: the week's first day. The database keeps it by itself, whoever changes a solve or a time.
create table if not exists weeks (monday date not null, pid text not null references players on delete cascade, points int not null, levels int not null, primary key (monday, pid));
create index if not exists weeks_best on weeks (monday, points desc);
create index if not exists weeks_pid on weeks (pid);
create or replace function public.add_week(who text, first date) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare p int; n int;
begin
  perform 1 from players where pid = who for no key update; if not found then return; end if; -- one at a time for each player, and nothing for somebody who is just being deleted
  select coalesce(sum(points), 0), count(*) into p, n from (select points from solves where pid = who and at >= first::timestamp at time zone 'UTC' and at < (first + 7)::timestamp at time zone 'UTC' order by points desc, at limit 40) x;
  p := p + coalesce((select sum(50 + greatest(0, 50 - total / 6000)) from scores where pid = who and day >= first and day < first + 7 and odd is null), 0);
  if p > 0 then insert into weeks (monday, pid, points, levels) values (first, who, p, n) on conflict (monday, pid) do update set points = excluded.points, levels = excluded.levels; else delete from weeks where monday = first and pid = who; end if;
end $$;
revoke all on function public.add_week(text, date) from public;
create or replace function public.week_solves() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare r record;
begin for r in select distinct pid, date_trunc('week', at at time zone 'UTC')::date as first from changed order by 1, 2 loop perform add_week(r.pid, r.first); end loop; return null; end $$;
create or replace function public.week_scores() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare r record;
begin for r in select distinct pid, date_trunc('week', day::timestamp)::date as first from changed order by 1, 2 loop perform add_week(r.pid, r.first); end loop; return null; end $$;
create or replace trigger week_in after insert on solves referencing new table as changed for each statement execute function week_solves();
create or replace trigger week_new after update on solves referencing new table as changed for each statement execute function week_solves();
create or replace trigger week_old after update on solves referencing old table as changed for each statement execute function week_solves();
create or replace trigger week_out after delete on solves referencing old table as changed for each statement execute function week_solves();
create or replace trigger week_in after insert on scores referencing new table as changed for each statement execute function week_scores();
create or replace trigger week_new after update on scores referencing new table as changed for each statement execute function week_scores();
create or replace trigger week_out after delete on scores referencing old table as changed for each statement execute function week_scores();
insert into weeks (monday, pid, points, levels) select first, pid, sum(points), sum(n) from (
  select first, pid, sum(points) as points, count(*) as n from (select date_trunc('week', at at time zone 'UTC')::date as first, pid, points, row_number() over (partition by pid, date_trunc('week', at at time zone 'UTC') order by points desc, at) as k from solves) s where k <= 40 group by first, pid
  union all select date_trunc('week', day::timestamp)::date, pid, sum(50 + greatest(0, 50 - total / 6000)), 0 from scores where odd is null group by 1, 2) x group by first, pid having sum(points) > 0
  on conflict (monday, pid) do update set points = excluded.points, levels = excluded.levels;
create index if not exists players_listed on players (points desc) where name is not null and odd is null;
commit;
-- board_app may do anything with a new table until it is taken away: revoke all on weeks from board_app; grant select on weeks to board_app;
-- closed: only friends can open this player's page.
alter table players add column if not exists closed boolean not null default false;
-- Perfect boards decide the lists: levels and dailies without a wrong guess, a hint or a find. The week counts every level now. The row of the day 1970-01-01 is not a week but everything a player ever did.
begin;
lock table solves, scores in share row exclusive mode; -- first of all, so nothing new comes in until the filling is done and no save waits in a circle
alter table weeks add column if not exists perfect int not null default 0;
create index if not exists weeks_perfect on weeks (monday, perfect desc, points desc);
create or replace function public.add_week(who text, first date) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare p int; n int; f int; p2 int; f2 int; a timestamptz := case when first = '1970-01-01' then '-infinity' else first::timestamp at time zone 'UTC' end; b timestamptz := case when first = '1970-01-01' then 'infinity' else (first + 7)::timestamp at time zone 'UTC' end;
begin
  perform 1 from players where pid = who for no key update; if not found then return; end if; -- one at a time for each player, and nothing for somebody who is just being deleted
  select coalesce(sum(points), 0), count(*), count(*) filter (where coalesce(misses + hints + finds, case when points >= 30 + lvl / 50 then 0 else 1 end) = 0) into p, n, f from solves where pid = who and at >= a and at < b;
  select coalesce(sum(50 + greatest(0, 50 - total / 6000)), 0), count(*) filter (where misses + hints + finds = 0) into p2, f2 from scores where pid = who and (first = '1970-01-01' or day >= first and day < first + 7) and odd is null;
  if p + p2 > 0 then insert into weeks (monday, pid, points, levels, perfect) values (first, who, p + p2, n, f + f2) on conflict (monday, pid) do update set points = excluded.points, levels = excluded.levels, perfect = excluded.perfect; else delete from weeks where monday = first and pid = who; end if;
end $$;
create or replace function public.week_solves() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare r record;
begin for r in select pid, date_trunc('week', at at time zone 'UTC')::date as first from changed union select pid, '1970-01-01' from changed order by 1, 2 loop perform add_week(r.pid, r.first); end loop; return null; end $$;
create or replace function public.week_scores() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare r record;
begin for r in select pid, date_trunc('week', day::timestamp)::date as first from changed union select pid, '1970-01-01' from changed order by 1, 2 loop perform add_week(r.pid, r.first); end loop; return null; end $$;
with x as (
  select date_trunc('week', at at time zone 'UTC')::date as first, pid, points, 1 as n, (coalesce(misses + hints + finds, case when points >= 30 + lvl / 50 then 0 else 1 end) = 0)::int as f from solves
  union all select date_trunc('week', day::timestamp)::date, pid, 50 + greatest(0, 50 - total / 6000), 0, (misses + hints + finds = 0)::int from scores where odd is null)
insert into weeks (monday, pid, points, levels, perfect) select coalesce(first, '1970-01-01'), pid, sum(points), sum(n), sum(f) from x group by grouping sets ((first, pid), (pid)) having sum(points) > 0
  on conflict (monday, pid) do update set points = excluded.points, levels = excluded.levels, perfect = excluded.perfect;
commit;
-- 1v1 against a friend who is asleep, see runs.js. a raced first, b races that run later. at: when it came into this state. done_a, done_b: their times in ms. told: a has heard how it ended.
create table if not exists turns (id text primary key, a text not null references players on delete cascade, b text not null references players on delete cascade, n int not null, tier int not null, state text not null default 'run' check (state in ('run', 'left', 'turn', 'done', 'no')), board jsonb, at timestamptz not null, start timestamptz not null, seen timestamptz not null,
  trail_a jsonb not null default '[]', trail_b jsonb not null default '[]', done_a int, done_b int, won text, why text, told boolean not null default false, check (a <> b));
create index if not exists turns_a on turns (a, state); create index if not exists turns_b on turns (b, state); create unique index if not exists turns_one on turns (a) where state = 'run'; -- one board at a time
-- board_app: revoke all on turns from board_app; grant select, insert, update, delete on turns to board_app;

-- Hardcore, see hardcore.js. One row for the run a player is in, and one for their best run of each week. boards: how many it has cleared, ms: how long those took. board: the one that is open or comes next. start: when its clock began, none between two boards. trail: the guesses on it. odd: why it doesn't look like a person played it; such a run only its player sees.
create table if not exists hardcore (id text primary key, pid text not null references players on delete cascade, monday date not null, state text not null default 'on' check (state in ('on', 'done')), at timestamptz not null, boards int not null default 0, ms int not null default 0, board jsonb, start timestamptz, trail jsonb not null default '[]', odd text);
create unique index if not exists hardcore_on on hardcore (pid) where state = 'on';
create index if not exists hardcore_week on hardcore (monday, boards desc, ms) where boards > 0;
create index if not exists hardcore_pid on hardcore (pid, monday);
-- board_app may do anything with a new table until it is taken away: revoke all on hardcore from board_app; grant select, insert, update, delete on hardcore to board_app;
