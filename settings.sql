alter table venues add column if not exists description text not null default '';
alter table venues add column if not exists exceptions jsonb not null default '{}';
alter table venues add column if not exists lead_minutes int not null default 60 check(lead_minutes between 0 and 10080);
alter table venues add column if not exists horizon int not null default 30 check(horizon between 1 and 90);
alter table venues add column if not exists hold_minutes int not null default 30 check(hold_minutes between 5 and 120);
alter table venues add column if not exists duration int not null default 1 check(duration between 1 and 3);
alter table venues add column if not exists whatsapp boolean not null default true;
alter table venues add column if not exists settings_version int not null default 1;
create table if not exists venue_paths (
 path text primary key, venue text not null references venues(slug) on delete cascade,
 custom boolean not null, unique(venue,custom)
);
insert into venue_paths select slug,slug,false from venues on conflict do nothing;
create or replace function cy_venue_path() returns trigger language plpgsql as $$
begin
 insert into venue_paths values(new.slug,new.slug,false);
 return new;
end $$;
create or replace trigger cy_path after insert on venues for each row execute function cy_venue_path();
create table if not exists venue_images (
 venue text references venues(slug) on delete cascade,
 kind text not null check(kind in ('logo','cover','photo1','photo2','photo3')),
 image bytea not null, primary key(venue,kind)
);
alter table bookings add column if not exists duration int not null default 1 check(duration between 1 and 3 and hour+duration<=24);
alter table booking_history add column if not exists duration int not null default 1;
create extension if not exists btree_gist;
do $$
begin
 if not exists(select 1 from pg_constraint where conrelid='bookings'::regclass and conname='booking_no_overlap') then
 alter table bookings add constraint booking_no_overlap exclude using gist
 (court with =,day with =,int4range(hour,hour+duration) with &&)
 where (status in ('Pendiente','Confirmada','Bloqueada'));
 end if;
end $$;
create or replace function cy_history_duration() returns trigger language plpgsql as $$
begin
 select b.duration into new.duration from bookings b where b.id=new.booking;
 return new;
end $$;
create or replace trigger cy_duration before insert on booking_history for each row execute function cy_history_duration();
