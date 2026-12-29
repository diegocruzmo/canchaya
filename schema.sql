create table if not exists accounts (
 id uuid primary key default gen_random_uuid(), email text unique not null,
 password text not null, admin boolean default false, active boolean default true
);
create table if not exists sessions (
 token text primary key, account uuid references accounts on delete cascade, expires timestamptz not null
);
create table if not exists venues (
 slug text primary key, owner uuid not null references accounts, name text not null,
 city text not null, address text not null, phone text not null, hours jsonb not null,
 active boolean default true
);
create table if not exists courts (
 id uuid primary key default gen_random_uuid(), venue text not null references venues,
 name text not null, kind text not null, surface text not null, price int not null check(price>0),
 rules jsonb not null default '[]', active boolean default true, photo text not null,
 unique(venue,name)
);
create table if not exists bookings (
 id uuid primary key default gen_random_uuid(), court uuid not null references courts,
 day text not null, hour int not null check(hour between 0 and 23),
 customer text not null, phone text not null, amount int not null,
 status text not null check(status in ('Pendiente','Confirmada','Cancelada','Bloqueada','Expirada')),
 created timestamptz default now(), expires timestamptz
);
create unique index if not exists one_slot on bookings(court,day,hour)
 where status in ('Pendiente','Confirmada','Bloqueada');
create index if not exists by_day on bookings(day);
create table if not exists attempts (key text primary key, count int not null, until_at timestamptz not null);
