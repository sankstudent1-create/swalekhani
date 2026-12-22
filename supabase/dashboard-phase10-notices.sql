-- Phase 10: Public Notices + Press Releases (customer portal).
-- One table, type = 'notice' | 'press'. Owner CRUD via RLS;
-- the public (anon) can read ONLY published rows, which powers
-- /notices and /notices/[slug]. Team members with the campaigns
-- permission can read/write their owner's notices (same spirit as
-- phase 6 campaign access). Idempotent: safe to re-run.

create table if not exists public.cd_public_notices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  type text not null default 'notice' check (type in ('notice', 'press')),
  title text not null default '',
  category text not null default 'General',
  body text not null default '',
  organisation text not null default '',
  profile_id uuid,
  image_url text not null default '',
  lang text not null default 'en',
  slug text not null,
  status text not null default 'draft' check (status in ('draft', 'published')),
  notice_date date not null default current_date,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists cd_public_notices_slug_idx
  on public.cd_public_notices (slug);
create index if not exists cd_public_notices_user_idx
  on public.cd_public_notices (user_id, type, created_at desc);
create index if not exists cd_public_notices_public_idx
  on public.cd_public_notices (status, type, notice_date desc);

alter table public.cd_public_notices enable row level security;

-- Owner: full CRUD on own rows.
drop policy if exists cd_public_notices_owner_all on public.cd_public_notices;
create policy cd_public_notices_owner_all on public.cd_public_notices
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Public: read published only (anon + signed-in visitors).
drop policy if exists cd_public_notices_public_read on public.cd_public_notices;
create policy cd_public_notices_public_read on public.cd_public_notices
  for select to anon, authenticated
  using (status = 'published');

-- Team members: campaigns permission in the owner's workspace.
-- Guarded so the file still runs if phase 4/5 helpers are absent.
do $$
begin
  if exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'cd_member_access'
  ) then
    execute 'drop policy if exists cd_public_notices_team_select on public.cd_public_notices';
    execute 'create policy cd_public_notices_team_select on public.cd_public_notices
      for select to authenticated
      using (public.cd_member_access(user_id, ''campaigns'', null, false))';
    execute 'drop policy if exists cd_public_notices_team_insert on public.cd_public_notices';
    execute 'create policy cd_public_notices_team_insert on public.cd_public_notices
      for insert to authenticated
      with check (public.cd_member_access(user_id, ''campaigns'', null, true))';
    execute 'drop policy if exists cd_public_notices_team_update on public.cd_public_notices';
    execute 'create policy cd_public_notices_team_update on public.cd_public_notices
      for update to authenticated
      using (public.cd_member_access(user_id, ''campaigns'', null, true))
      with check (public.cd_member_access(user_id, ''campaigns'', null, true))';
    execute 'drop policy if exists cd_public_notices_team_delete on public.cd_public_notices';
    execute 'create policy cd_public_notices_team_delete on public.cd_public_notices
      for delete to authenticated
      using (public.cd_member_access(user_id, ''campaigns'', null, true))';
  end if;
end $$;
