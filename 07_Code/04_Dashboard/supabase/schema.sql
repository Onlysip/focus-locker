-- Adaptive Focus Locker — Supabase schema, RLS, Realtime and seed.
-- Run on a fresh Supabase project (Database > SQL). Baseline (not migration-managed).
-- Protocol values mirror 06_Shared_Protocol/protocol.json and lib/protocol.ts.

create extension if not exists pgcrypto;

create table if not exists devices (
  id text primary key,
  owner_id uuid not null references auth.users(id),
  display_name text not null,
  mqtt_client_id text unique not null,
  firmware_version text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists device_memberships (
  device_id text references devices(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','operator','viewer')),
  primary key (device_id,user_id)
);

create table if not exists device_state (
  device_id text primary key references devices(id) on delete cascade,
  state text check (state in ('OPEN_IDLE','CLOSED_READY','SESSION_CONFIGURED','LOCKING','LOCKED_COUNTDOWN','READY_TO_UNLOCK','UNLOCKING','FEEDBACK_PENDING','SESSION_SAVED','ERROR','EMERGENCY_UNLOCK')),
  online boolean default false,
  remaining_seconds int default 0,
  last_seen_at timestamptz,
  payload jsonb default '{}'::jsonb
);

create table if not exists device_events (
  id uuid primary key default gen_random_uuid(),
  device_id text references devices(id) on delete cascade,
  event_type text not null,
  topic text not null,
  payload jsonb not null,
  created_at timestamptz default now()
);

create table if not exists commands (
  id uuid primary key,
  device_id text references devices(id),
  requested_by uuid references auth.users(id),
  type text not null check (type in ('GET_STATUS','START_SESSION','UNLOCK','EMERGENCY_UNLOCK')),
  status text default 'issued',
  expires_at timestamptz,
  created_at timestamptz default now()
);

create table if not exists focus_sessions (
  id uuid primary key default gen_random_uuid(),
  device_id text references devices(id),
  user_id uuid references auth.users(id),
  task_type text,
  difficulty text,
  energy text,
  goal text,
  selected_minutes int check (selected_minutes in (25,35,45,60)),
  completed boolean,
  distracted boolean,
  focus_score int check (focus_score between 1 and 5),
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz default now()
);

alter table devices enable row level security;
alter table device_memberships enable row level security;
alter table device_state enable row level security;
alter table device_events enable row level security;
alter table commands enable row level security;
alter table focus_sessions enable row level security;

create policy "users read own memberships" on device_memberships for select
  using (user_id = auth.uid());
create policy "owners manage memberships" on device_memberships for all
  using (exists(select 1 from devices d where d.id=device_memberships.device_id and d.owner_id=auth.uid()))
  with check (exists(select 1 from devices d where d.id=device_memberships.device_id and d.owner_id=auth.uid()));
create policy "members read devices" on devices for select
  using (owner_id=auth.uid() or exists(select 1 from device_memberships m where m.device_id=devices.id and m.user_id=auth.uid()));
create policy "owners update devices" on devices for update
  using (owner_id=auth.uid()) with check (owner_id=auth.uid());
create policy "members read state" on device_state for select
  using (exists(select 1 from device_memberships m where m.device_id=device_state.device_id and m.user_id=auth.uid()));
create policy "members read events" on device_events for select
  using (exists(select 1 from device_memberships m where m.device_id=device_events.device_id and m.user_id=auth.uid()));
create policy "members read commands" on commands for select
  using (requested_by=auth.uid() or exists(select 1 from device_memberships m where m.device_id=commands.device_id and m.user_id=auth.uid()));
create policy "members read sessions" on focus_sessions for select
  using (user_id=auth.uid() or exists(select 1 from device_memberships m where m.device_id=focus_sessions.device_id and m.user_id=auth.uid()));
create policy "users create own sessions" on focus_sessions for insert
  with check (user_id=auth.uid() and exists(select 1 from device_memberships m where m.device_id=focus_sessions.device_id and m.user_id=auth.uid()));

-- Device state/events/command status are written only by server-side service-role code
-- (which bypasses RLS) via the /api/iot/ingest webhook and /api/devices/.../commands route.

-- Indexes for multi-device fleet queries and history.
create index if not exists idx_memberships_user on device_memberships(user_id);
create index if not exists idx_memberships_device on device_memberships(device_id);
create index if not exists idx_events_device_created on device_events(device_id, created_at desc);
create index if not exists idx_commands_device_created on commands(device_id, created_at desc);
create index if not exists idx_sessions_user_created on focus_sessions(user_id, created_at desc);

-- Live Dashboard updates: publish device state/events to Supabase Realtime.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table device_state;
    alter publication supabase_realtime add table device_events;
  end if;
exception when duplicate_object then null;
end $$;

-- Seed data (demo). Idempotent; only inserts when the demo auth user exists.
-- Create the demo user (demo@afl.local) in Auth first, then (re)run this block.
do $$
declare
  demo_owner uuid;
begin
  select id into demo_owner from auth.users where email = 'demo@afl.local';
  if demo_owner is null then
    raise notice 'Seed skipped: demo@afl.local auth user not found. Create it in Auth, then re-run.';
    return;
  end if;

  insert into devices (id, owner_id, display_name, mqtt_client_id, firmware_version) values
    ('afl-a1b2c3', demo_owner, 'Locker Alpha', 'afl-a1b2c3', '0.2.0'),
    ('afl-d4e5f6', demo_owner, 'Locker Beta',  'afl-d4e5f6', '0.2.0'),
    ('afl-112233', demo_owner, 'Locker Gamma', 'afl-112233', '0.1.0')
  on conflict (id) do nothing;

  insert into device_memberships (device_id, user_id, role) values
    ('afl-a1b2c3', demo_owner, 'owner'),
    ('afl-d4e5f6', demo_owner, 'owner'),
    ('afl-112233', demo_owner, 'operator')
  on conflict (device_id, user_id) do nothing;

  insert into device_state (device_id, state, online, remaining_seconds, last_seen_at, payload) values
    ('afl-a1b2c3', 'CLOSED_READY', true,  0, now(),                                  '{"rssi":-49}'::jsonb),
    ('afl-d4e5f6', 'OPEN_IDLE',    true,  0, now(),                                  '{"rssi":-62}'::jsonb),
    ('afl-112233', 'OPEN_IDLE',    false, 0, now() - interval '1 hour',              '{"rssi":-88}'::jsonb)
  on conflict (device_id) do nothing;
end $$;
