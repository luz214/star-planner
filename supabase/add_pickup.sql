-- Run once in Supabase > SQL Editor. Safe to run again.
-- 1) Piano ticks (same as add_piano.sql)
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
