-- Current state is the baseline for bookings created before this migration.
alter table bookings add column if not exists serial_no bigint generated always as identity;
create unique index if not exists booking_number on bookings(serial_no);
alter table bookings add column if not exists revision int not null default 1;
alter table bookings add column if not exists changed_by text;
alter table bookings add column if not exists reason text;

create table if not exists booking_history (
 booking uuid not null references bookings(id), revision int not null,
 occurred timestamptz not null default clock_timestamp(),
 event text not null, actor text not null, reason text,
 court_name text not null, day text not null, hour int not null,
 amount int not null, status text not null,
 primary key(booking,revision)
);
insert into booking_history(booking,revision,event,actor,court_name,day,hour,amount,status)
 select b.id,b.revision,'Estado inicial','Sistema',c.name,b.day,b.hour,b.amount,
 case when b.status='Pendiente' and b.expires<=now() then 'Expirada' else b.status end
 from bookings b join courts c on c.id=b.court
 where not exists(select 1 from booking_history h where h.booking=b.id)
 on conflict do nothing;

create or replace function cy_log_booking() returns trigger language plpgsql as $$
declare label text;
begin
 if tg_when='BEFORE' then
  new.revision:=old.revision+1;
  return new;
 end if;
 label:=case when tg_op='INSERT' then 'Creación'
  when new.status=old.status then 'Reprogramación'
  when new.status='Cancelada' and old.status='Bloqueada' then 'Desbloqueo'
  when new.status='Cancelada' and old.status='Pendiente' and new.changed_by='Propietario' then 'Rechazo'
  else new.status end;
 insert into booking_history(booking,revision,occurred,event,actor,reason,court_name,day,hour,amount,status)
 values(new.id,new.revision,case when new.status='Expirada' then new.expires else clock_timestamp() end,
 label,coalesce(new.changed_by,case when new.expires is null then 'Propietario' else 'Jugador' end),new.reason,
 (select name from courts where id=new.court),new.day,new.hour,new.amount,new.status);
 return new;
end $$;
create or replace trigger cy_revision before update on bookings for each row execute function cy_log_booking();
create or replace trigger cy_history after insert or update on bookings for each row execute function cy_log_booking();
