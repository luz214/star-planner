-- Run once in Supabase > SQL Editor (adds the Piano daily tick).
create table if not exists practice_log (
  family_id uuid not null references families on delete cascade,
  day date not null,
  activity text not null,
  primary key (family_id, day, activity)
);
alter table practice_log enable row level security;
create policy prc on practice_log for all
  using (family_id in (select my_families()))
  with check (family_id in (select my_families()));
alter publication supabase_realtime add table practice_log;
