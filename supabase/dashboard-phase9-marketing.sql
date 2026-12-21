-- Phase 9: Marketing send history (Super Admin Marketing tab).
-- One row per marketing / direct-user email send: who it targeted,
-- how many went out, how many failed. Written only by the
-- service-role Super Admin API; RLS on with no policies means
-- signed-in users can never read or write it directly.
create table if not exists public.cd_marketing_sends (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'marketing',        -- marketing | direct
  segment text not null default '',
  subject text not null default '',
  recipient_count integer not null default 0,
  sent_count integer not null default 0,
  failed_count integer not null default 0,
  created_by text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists cd_marketing_sends_created_idx
  on public.cd_marketing_sends (created_at desc);

alter table public.cd_marketing_sends enable row level security;
-- No policies on purpose: service role only.
