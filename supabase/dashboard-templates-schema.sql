create table if not exists public.cd_templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  category text not null default 'General',
  subject text not null default '',
  body text not null default '',
  lang text not null default 'en',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.cd_templates enable row level security;
drop policy if exists cd_templates_owner on public.cd_templates;
create policy cd_templates_owner on public.cd_templates for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
