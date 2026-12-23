create table if not exists players (pid text primary key, name text, at timestamptz not null default now());
create table if not exists runs (pid text not null references players on delete cascade, day date not null, at timestamptz not null, primary key (pid, day));
create table if not exists scores (pid text not null references players on delete cascade, day date not null, ms int not null, misses int not null, hints int not null, finds int not null, total int not null, at timestamptz not null default now(), primary key (pid, day));
create index if not exists scores_day on scores (day, total);
create table if not exists hits (k text primary key, slot bigint not null, c int not null);
