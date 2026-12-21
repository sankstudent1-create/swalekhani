-- Swalekhani dashboard phase 7 features — run once in Supabase (swremote). Idempotent.
-- Combines support attachments/priority + sheets/scheduling/birthday columns.

-- Swalekhani Creative Director — Phase 7 support (2026-12-22)
-- Ticket priority + file attachments (image / PDF, max 512 KB each,
-- stored base64 in-table — no storage bucket needed at this size).
-- Run once in the Supabase SQL editor (shared swremote project).
-- Safe to re-run (idempotent). The app is tolerant until this runs:
-- tickets/replies still send, without priority/attachment, with a
-- clear toast. Requires cd_ticket_messages (super-admin-batch2-schema.sql,
-- already live). Note: the overhaul migration also adds `priority`
-- (without the check) — this file works whether or not it ran.

-- ── 1. Ticket priority ─────────────────────────────────────────────
alter table public.cd_support_tickets
  add column if not exists priority text not null default 'normal';

-- Normalise anything unexpected before adding the check.
update public.cd_support_tickets
set priority = 'normal'
where priority is null or priority not in ('low', 'normal', 'high', 'urgent');

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'cd_tickets_priority_check'
  ) then
    alter table public.cd_support_tickets
      add constraint cd_tickets_priority_check
      check (priority in ('low', 'normal', 'high', 'urgent'));
  end if;
end $$;

create index if not exists cd_support_tickets_priority_idx
  on public.cd_support_tickets (priority, status, created_at desc);

-- ── 2. Ticket attachments ──────────────────────────────────────────
-- message_id null = attached to the opening ticket message;
-- set = attached to that reply in cd_ticket_messages.
create table if not exists public.cd_ticket_attachments (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.cd_support_tickets (id) on delete cascade,
  message_id uuid references public.cd_ticket_messages (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  file_name text not null,
  mime_type text not null,
  size_bytes integer not null check (size_bytes > 0 and size_bytes <= 524288),
  -- base64 of a <=512 KB file is <= ~699,052 chars; cap with headroom.
  data_base64 text not null check (char_length(data_base64) <= 716800),
  created_at timestamptz not null default now(),
  constraint cd_ticket_attachments_mime_check
    check (mime_type in ('image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf'))
);
create index if not exists cd_ticket_attachments_ticket_idx
  on public.cd_ticket_attachments (ticket_id, created_at asc);
create index if not exists cd_ticket_attachments_message_idx
  on public.cd_ticket_attachments (message_id)
  where message_id is not null;

alter table public.cd_ticket_attachments enable row level security;

-- Owner: read + add attachments on their own tickets only.
-- No update/delete policy for authenticated on purpose — attachments
-- are immutable once sent (deleting the ticket cascades them away).
-- Super Admin reads via the service role (admin-email gated API).
drop policy if exists "cd_ticket_attachments owner read" on public.cd_ticket_attachments;
create policy "cd_ticket_attachments owner read" on public.cd_ticket_attachments
  for select to authenticated
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.cd_support_tickets t
      where t.id = ticket_id and t.user_id = auth.uid()
    )
  );

drop policy if exists "cd_ticket_attachments owner insert" on public.cd_ticket_attachments;
create policy "cd_ticket_attachments owner insert" on public.cd_ticket_attachments
  for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.cd_support_tickets t
      where t.id = ticket_id and t.user_id = auth.uid()
    )
    and (
      message_id is null
      or exists (
        select 1 from public.cd_ticket_messages m
        where m.id = message_id and m.ticket_id = cd_ticket_attachments.ticket_id
      )
    )
  );

-- ===== phase 8 features =====
-- ═══════════════════════════════════════════════════════════════════
-- Swalekhani Creative Director — Phase 8 features (2026-12-22)
-- 12a Google Sheet auto-sync flag per database
-- 12b Scheduled campaigns (email / ready-to-print)
-- 12c Birthday auto-send settings + duplicate-proof send log
--
-- Run ONCE in the Supabase SQL editor (shared swremote project).
-- Safe to re-run (IF NOT EXISTS throughout). The app is tolerant
-- until this runs: toggles/scheduling toast that this one-time
-- update is needed instead of failing silently, and the cron route
-- sends nothing.
--
-- ── Cron setup (required for 12b + 12c) ───────────────────────────
-- 1. Set env var CRON_SECRET in Vercel (Production; Preview too if
--    you want to trigger the route manually there) to a long
--    random value. The route FAILS CLOSED without it: no secret
--    configured = nothing is ever sent. Note Vercel cron jobs run
--    on production deployments only, so scheduling/birthday
--    auto-send start working once this reaches production.
-- 2. vercel.json registers a daily cron (Vercel Hobby allows one
--    run per day): 03:30 UTC = 09:00 IST, calling
--    /api/cron/scheduled-campaigns. Vercel automatically sends
--    "Authorization: Bearer <CRON_SECRET>"; the route also accepts
--    an x-cron-secret header for manual/external triggers.
--    Consequence of the daily limit: a campaign scheduled for
--    6 pm is emailed at the NEXT 09:00 IST run, not at 6 pm.
--    The scheduling UI says this plainly.
-- ═══════════════════════════════════════════════════════════════════

-- ── 12a. Sheet auto-sync ───────────────────────────────────────────
-- When true, opening Manage Databases re-syncs this sheet database
-- automatically if the last sync is over 6 hours old. (Browser-side
-- check on page load — there is no server-side sheet fetching.)
alter table public.cd_databases
  add column if not exists auto_sync boolean not null default false;

-- ── 12b. Scheduled campaigns ───────────────────────────────────────
-- status flow: draft → scheduled → sending (cron claim) →
--   sent | failed        (schedule_channel = 'email')
--   ready_to_print       (schedule_channel = 'print'; the owner
--                         opens the campaign and prints — letters
--                         are never printed by the server)
-- schedule_note carries the plain-language outcome ("Emailed 42 of
-- 42 people…", "No SMTP credential saved…") shown in the saved list.
-- schedule_lang remembers the wizard letter language (en/hi/mr) so
-- the cron closing/font match the preview; campaigns did not store
-- a language before this.
alter table public.cd_campaigns
  add column if not exists scheduled_at timestamptz,
  add column if not exists schedule_channel text,
  add column if not exists schedule_note text not null default '',
  add column if not exists schedule_lang text not null default 'en';

alter table public.cd_campaigns
  drop constraint if exists cd_campaigns_schedule_channel_check;
alter table public.cd_campaigns
  add constraint cd_campaigns_schedule_channel_check
  check (schedule_channel is null or schedule_channel in ('email', 'print'));

create index if not exists cd_campaigns_scheduled_idx
  on public.cd_campaigns (scheduled_at)
  where status = 'scheduled';

-- ── 12c. Birthday auto-send settings (on the account profile) ──────
-- birthday_profile_id = sender (communication) profile to print on
-- the letter; null = the account's default sender profile.
-- Empty subject/body = the built-in English birthday template.
alter table public.cd_profiles
  add column if not exists birthday_auto_send boolean not null default false,
  add column if not exists birthday_profile_id uuid
    references public.cd_communication_profiles (id) on delete set null,
  add column if not exists birthday_subject text not null default '',
  add column if not exists birthday_body text not null default '',
  add column if not exists birthday_lang text not null default 'en';

-- ── 12c. Birthday send log — one auto-send per person per year ─────
-- The cron claims a row (status 'sending') BEFORE sending; the
-- unique key makes a second run (or an overlapping run) skip that
-- person instead of emailing them twice. A 'failed' row may be
-- re-claimed by a later run the same day. person_key is the
-- lower-cased email + birth month/day, so two family members who
-- share one inbox still each get their own letter.
-- Written by the service role only (cron); owners can read their
-- own log on the Birthdays page. No insert/update policy for
-- signed-in users, so the log cannot be forged or cleared to
-- trigger a duplicate send.
create table if not exists public.cd_birthday_sends (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  person_key text not null,
  person_name text not null default '',
  recipient_email text not null default '',
  send_year integer not null,
  status text not null default 'sending'
    check (status in ('sending', 'sent', 'failed')),
  error text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, person_key, send_year)
);
create index if not exists cd_birthday_sends_user_idx
  on public.cd_birthday_sends (user_id, created_at desc);

alter table public.cd_birthday_sends enable row level security;

drop policy if exists cd_birthday_sends_owner_select on public.cd_birthday_sends;
create policy cd_birthday_sends_owner_select on public.cd_birthday_sends
  for select to authenticated
  using (user_id = auth.uid());
-- No insert/update/delete policies: service role (cron) only.
