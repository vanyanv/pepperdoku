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
create index if not exists players_points on players (points desc);
-- The server's own role may not touch the sign-in records, except to remove one player's when they delete their account.
create or replace function public.forget_user(who uuid) returns void language sql security definer set search_path = '' as 'delete from neon_auth."user" where id = $1';
revoke all on function public.forget_user(uuid) from public;
