-- Swalekhani Super Admin batch 2 (2026-12-16)
-- 1) Ticket conversation thread (admin <-> client)
-- 2) Alert dismissals / snoozes for Super Admin
-- Run once in the Supabase SQL editor (swremote project).
-- Code is tolerant: until this runs, the panel shows a clear
-- "run migration" state and nothing else breaks.

-- ── 1. Ticket messages ─────────────────────────────────────────────
create table if not exists public.cd_ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.cd_support_tickets (id) on delete cascade,
  -- ticket owner, denormalised so owner-only RLS stays simple
  user_id uuid not null references auth.users (id) on delete cascade,
  sender_type text not null check (sender_type in ('admin', 'user')),
  sender_email text not null default '',
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists cd_ticket_messages_ticket_idx
  on public.cd_ticket_messages (ticket_id, created_at asc);
create index if not exists cd_ticket_messages_user_idx
  on public.cd_ticket_messages (user_id, created_at desc);

alter table public.cd_ticket_messages enable row level security;

-- Client: read the whole thread on their own tickets.
drop policy if exists "cd_ticket_messages owner read" on public.cd_ticket_messages;
create policy "cd_ticket_messages owner read" on public.cd_ticket_messages
  for select to authenticated
  using (auth.uid() = user_id);

-- Client: post replies on their own tickets, only as themselves.
-- Admin replies are written server-side with the service role,
-- which bypasses RLS, after the admin-email gate.
drop policy if exists "cd_ticket_messages owner reply" on public.cd_ticket_messages;
create policy "cd_ticket_messages owner reply" on public.cd_ticket_messages
  for insert to authenticated
  with check (auth.uid() = user_id and sender_type = 'user');

-- ── 2. Alert dismissals ────────────────────────────────────────────
create table if not exists public.cd_admin_alert_dismissals (
  alert_key text primary key,
  mode text not null default 'dismissed' check (mode in ('dismissed', 'snoozed')),
  snooze_until timestamptz,
  -- problem size when dismissed; alert reappears if it doubles
  count_snapshot integer not null default 0,
  dismissed_by text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.cd_admin_alert_dismissals enable row level security;
-- No policies on purpose: only the service role (Super Admin API,
-- admin-email gated) can read/write dismissals.
