-- Kids planner schema. Paste into Supabase > SQL Editor and run once.

create table families (
  id uuid primary key default gen_random_uuid(),
  child_name text not null default 'My child',
  created_at timestamptz default now()
);

-- Who may use a family. Parents are added by email; the first login links user_id.
create table members (
  family_id uuid references families on delete cascade,
  email text not null,
  user_id uuid references auth.users on delete set null,
  role text not null default 'parent' check (role in ('parent','child')),
  primary key (family_id, email)
);

-- kind: homework | class | event | library | pickup
-- Repeating items set weekday (0=Sun..6=Sat) and optional start_date/end_date; one-off items set on_date.
create table items (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families on delete cascade,
  kind text not null check (kind in ('homework','class','event','library','pickup')),
  title text not null,
  notes text default '',
  on_date date,
  weekday smallint check (weekday between 0 and 6),
  start_date date,                       -- repeating items: first day (optional)
  end_date date,                         -- repeating items: last day (optional)
  start_time time,
  end_time time,
  skip_dates date[] default '{}',     -- repeating items: dates removed from the series
  bring text[] default '{}',
  source text default 'manual',          -- manual | gmail
  created_at timestamptz default now()
);

-- One row per item per day it was checked off (weekly classes repeat).
create table done (
  item_id uuid references items on delete cascade,
  day date not null,
  primary key (item_id, day)
);

-- Suggestions found in Gmail, waiting for a parent to Add or Ignore.
create table inbox (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families on delete cascade,
  gmail_id text not null,
  sender text, subject text, snippet text,
  suggestion jsonb not null,               -- same shape as an items row
  status text not null default 'pending' check (status in ('pending','added','ignored')),
  created_at timestamptz default now(),
  unique (family_id, gmail_id)
);

-- Daily reading: one row per book read. photo is a small JPEG data URL (about 40 KB).
create table reading_log (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families on delete cascade,
  day date not null,
  language text not null check (language in ('English','Mandarin','Both')),
  title text default '',
  pages smallint check (pages between 1 and 999),
  photo text,
  created_at timestamptz default now()
);

-- Seesaw homework check: one row per subject per week (week_start = the Thursday it was posted).
create table seesaw_check (
  family_id uuid not null references families on delete cascade,
  week_start date not null,
  subject text not null,
  done boolean not null default false,
  note text default '',
  primary key (family_id, week_start, subject)
);

-- Daily practice ticks (Piano for now): one row per activity per day.
create table practice_log (
  family_id uuid not null references families on delete cascade,
  day date not null,
  activity text not null,
  primary key (family_id, day, activity)
);
alter table practice_log enable row level security;
create policy prc on practice_log for all using (family_id in (select my_families())) with check (family_id in (select my_families()));

-- Link a signed-in user to every family that invited their email.
create or replace function claim_membership() returns void
language sql security definer set search_path = public as $$
  update members set user_id = auth.uid()
  where lower(email) = lower(auth.jwt()->>'email') and user_id is null;
$$;

create or replace function my_families() returns setof uuid
language sql stable security definer set search_path = public as $$
  select family_id from members where user_id = auth.uid();
$$;

alter table families enable row level security;
alter table members  enable row level security;
alter table items    enable row level security;
alter table done     enable row level security;
alter table inbox    enable row level security;
alter table reading_log enable row level security;
alter table seesaw_check enable row level security;

create policy fam on families for all using (id in (select my_families()));
create policy mem on members  for select using (family_id in (select my_families()));
create policy itm on items    for all using (family_id in (select my_families())) with check (family_id in (select my_families()));
create policy dn  on done     for all using (item_id in (select id from items where family_id in (select my_families())))
                             with check (item_id in (select id from items where family_id in (select my_families())));
create policy inb on inbox    for all using (family_id in (select my_families()));
create policy ssw on seesaw_check for all using (family_id in (select my_families())) with check (family_id in (select my_families()));
create policy rdg on reading_log for all using (family_id in (select my_families())) with check (family_id in (select my_families()));

-- Realtime so Mom, Dad and the iPad update each other instantly.
alter publication supabase_realtime add table items, done, inbox, reading_log, seesaw_check, practice_log;
