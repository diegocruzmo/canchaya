alter table courts add column if not exists maintenance boolean not null default false;
alter table courts add column if not exists version integer not null default 1;
do $$
begin
 if not exists(select 1 from pg_constraint where conrelid='courts'::regclass and conname='court_status_valid') then
  alter table courts add constraint court_status_valid check(not maintenance or active is false);
 end if;
end $$;
