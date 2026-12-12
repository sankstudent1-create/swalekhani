-- Swalekhani Creative Director dashboard — Phase 2 schema (2026-12-12)
-- SMTP credentials (password AES-256-GCM encrypted server-side, never
-- returned to the browser) + email send log. Owner-only RLS.

create table if not exists public.cd_smtp_credentials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null default '',
  from_name text not null default '',
  from_email text not null,
  host text not null,
  port int not null default 465,
  secure boolean not null default true,
  username text not null default '',
  password_enc text not null,
  is_default boolean not null default false,
  last_tested_at timestamptz,
  last_test_ok boolean,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.cd_email_sends (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  campaign_id uuid references public.cd_campaigns (id) on delete set null,
  recipient_email text not null,
  recipient_name text not null default '',
  subject text not null default '',
  status text not null default 'sent',
  error text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists cd_email_sends_user_idx
  on public.cd_email_sends (user_id, created_at desc);

alter table public.cd_smtp_credentials enable row level security;
alter table public.cd_email_sends enable row level security;

drop policy if exists "cd_smtp_credentials owner all" on public.cd_smtp_credentials;
create policy "cd_smtp_credentials owner all" on public.cd_smtp_credentials
  for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "cd_email_sends owner all" on public.cd_email_sends;
create policy "cd_email_sends owner all" on public.cd_email_sends
  for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
