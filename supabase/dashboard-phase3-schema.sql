-- Swalekhani Creative Director dashboard — Phase 3 schema (2026-12-12)
-- Profile fields, data-support tickets, relationship-manager notes.
-- Owner-only RLS throughout.

alter table public.cd_profiles add column if not exists phone text not null default '';
alter table public.cd_profiles add column if not exists organisation text not null default '';
alter table public.cd_profiles add column if not exists role_title text not null default '';
alter table public.cd_profiles add column if not exists city text not null default '';

create table if not exists public.cd_support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category text not null default 'general',
  subject text not null,
  message text not null,
  status text not null default 'open',
  admin_reply text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists cd_support_tickets_user_idx
  on public.cd_support_tickets (user_id, created_at desc);

create table if not exists public.cd_people_notes (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  database_id uuid references public.cd_databases (id) on delete cascade,
  person_key text not null,
  person_name text not null default '',
  note text not null,
  created_at timestamptz not null default now()
);
create index if not exists cd_people_notes_user_idx
  on public.cd_people_notes (user_id, person_key, created_at desc);

alter table public.cd_support_tickets enable row level security;
alter table public.cd_people_notes enable row level security;

drop policy if exists "cd_support_tickets owner all" on public.cd_support_tickets;
create policy "cd_support_tickets owner all" on public.cd_support_tickets
  for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "cd_people_notes owner all" on public.cd_people_notes;
create policy "cd_people_notes owner all" on public.cd_people_notes
  for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
