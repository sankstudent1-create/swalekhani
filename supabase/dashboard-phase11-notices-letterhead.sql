-- Phase 11: notice letterhead snapshot + outward no (2026-12-22)
-- Snapshot is copied from the selected sender profile at save time
-- so the public page can print on letterhead without exposing the
-- owner's communication profiles table to anon readers.
alter table public.cd_public_notices
  add column if not exists letterhead jsonb not null default '{}'::jsonb,
  add column if not exists outward_no text not null default '';
