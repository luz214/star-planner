-- Run in Supabase > SQL Editor. Safe to run more than once. Includes every update so far.
-- 1) Piano ticks 
create table if not exists practice_log (
  family_id uuid not null references families on delete cascade,
  day date not null,
  activity text not null,
  primary key (family_id, day, activity)
);
alter table practice_log enable row level security;
drop policy if exists prc on practice_log;
create policy prc on practice_log for all using (family_id in (select my_families())) with check (family_id in (select my_families()));
do $$ begin
  alter publication supabase_realtime add table practice_log;
exception when duplicate_object then null; end $$;

-- 2) Pickup items
alter table items drop constraint if exists items_kind_check;
alter table items add constraint items_kind_check check (kind in ('homework','class','event','library','pickup'));

-- 3) Repeat with a date range (From / Until) for any item
alter table items add column if not exists start_date date;
alter table items add column if not exists end_date date;

-- 4) End time for activities
alter table items add column if not exists end_time time;

-- 5) Change or delete one date of a repeating item
alter table items add column if not exists skip_dates date[] default '{}';
