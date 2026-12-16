-- Swalekhani Creative Director dashboard — Batch B (2026-12-16)
-- 1) Notice / custom closing style on communication profiles
-- 2) Google Sheet / CSV source URL on databases (for re-sync)
-- Run once in the Supabase SQL editor (shared swremote project).
-- Safe to re-run. Code is tolerant until this runs: profiles keep the
-- letter closing, and sheet imports work but cannot store the source
-- URL for re-sync (the UI says so plainly).

-- ── 1. Closing style ───────────────────────────────────────────────
-- 'letter' = Yours faithfully (existing behaviour, default)
-- 'notice' = "For <organisation>" + Authorised Signatory
-- 'custom' = closing_text lines, then sign/name/designation/org
alter table public.cd_communication_profiles
  add column if not exists closing_style text not null default 'letter',
  add column if not exists closing_text text not null default '';

alter table public.cd_communication_profiles
  drop constraint if exists cd_comm_profiles_closing_style_check;
alter table public.cd_communication_profiles
  add constraint cd_comm_profiles_closing_style_check
  check (closing_style in ('letter', 'notice', 'custom'));

-- ── 2. Sheet source for re-sync ────────────────────────────────────
alter table public.cd_databases
  add column if not exists source_url text,
  add column if not exists source_synced_at timestamptz;
