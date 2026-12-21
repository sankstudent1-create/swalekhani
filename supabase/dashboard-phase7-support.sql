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
