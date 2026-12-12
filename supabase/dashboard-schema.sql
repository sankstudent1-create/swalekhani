-- Swalekhani Creative Director dashboard — Phase 1 schema
-- Project: shared swremote Supabase (parabykqdtdkvkcroecx)
-- Run once in the Supabase SQL editor. Safe to re-run (IF NOT EXISTS /
-- DROP POLICY IF EXISTS). Every table is owner-only via RLS:
-- a signed-in user can touch only rows where user_id = auth.uid().

create extension if not exists pgcrypto;

-- ── Profile (one per auth user) ────────────────────────────────
create table if not exists public.cd_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  photo_url text not null default '',
  plan text not null default 'free',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ── Login / action log (welcome card) ──────────────────────────
create table if not exists public.cd_login_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  event text not null default 'login',
  created_at timestamptz not null default now()
);
create index if not exists cd_login_logs_user_idx
  on public.cd_login_logs (user_id, created_at desc);

-- ── Communication (sender / mailer) profiles ───────────────────
create table if not exists public.cd_communication_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null default '',
  designation text not null default '',
  organisation text not null default '',
  email text not null default '',
  phone text not null default '',
  address text not null default '',
  header_text text not null default '',
  footer_text text not null default '',
  signature_name text not null default '',
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists cd_comm_profiles_user_idx
  on public.cd_communication_profiles (user_id, created_at desc);

-- ── People databases (imported CSV/XLSX) ───────────────────────
-- columns: [{key,label,type}] · rows: [{colKey: value, ...}]
create table if not exists public.cd_databases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null default 'Untitled database',
  source text not null default 'csv',
  columns jsonb not null default '[]'::jsonb,
  rows jsonb not null default '[]'::jsonb,
  row_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists cd_databases_user_idx
  on public.cd_databases (user_id, created_at desc);

-- ── Campaigns ──────────────────────────────────────────────────
create table if not exists public.cd_campaigns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null default 'Untitled campaign',
  subject text not null default '',
  body text not null default '',
  comm_profile_id uuid references public.cd_communication_profiles (id) on delete set null,
  database_id uuid references public.cd_databases (id) on delete set null,
  filters jsonb not null default '[]'::jsonb,
  status text not null default 'draft',
  recipient_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists cd_campaigns_user_idx
  on public.cd_campaigns (user_id, created_at desc);

-- ── Usage events (analytics / plan counts) ──────────────────────
create table if not exists public.cd_usage_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  count integer not null default 1,
  created_at timestamptz not null default now()
);
create index if not exists cd_usage_user_idx
  on public.cd_usage_events (user_id, created_at desc);

-- ── Row Level Security: owner-only on every table ──────────────
alter table public.cd_profiles enable row level security;
alter table public.cd_login_logs enable row level security;
alter table public.cd_communication_profiles enable row level security;
alter table public.cd_databases enable row level security;
alter table public.cd_campaigns enable row level security;
alter table public.cd_usage_events enable row level security;

drop policy if exists cd_profiles_owner on public.cd_profiles;
create policy cd_profiles_owner on public.cd_profiles
  for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists cd_login_logs_owner on public.cd_login_logs;
create policy cd_login_logs_owner on public.cd_login_logs
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists cd_comm_profiles_owner on public.cd_communication_profiles;
create policy cd_comm_profiles_owner on public.cd_communication_profiles
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists cd_databases_owner on public.cd_databases;
create policy cd_databases_owner on public.cd_databases
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists cd_campaigns_owner on public.cd_campaigns;
create policy cd_campaigns_owner on public.cd_campaigns
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists cd_usage_owner on public.cd_usage_events;
create policy cd_usage_owner on public.cd_usage_events
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
