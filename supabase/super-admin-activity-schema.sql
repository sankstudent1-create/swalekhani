-- Swalekhani Super Admin — rich activity logging (2026-12-16)
-- Run once in the Supabase SQL editor (shared swremote project).
-- Safe to re-run. Until this runs, the app still logs logins with the
-- old columns only (code falls back automatically) — IP / device /
-- location capture starts from the first login AFTER this migration.
-- Old rows keep NULLs; nothing is backfilled.

alter table public.cd_login_logs
  add column if not exists ip_address text,
  add column if not exists user_agent text,
  add column if not exists device text,
  add column if not exists browser text,
  add column if not exists os text,
  add column if not exists country text,
  add column if not exists region text,
  add column if not exists city text;

create index if not exists cd_login_logs_ip_idx
  on public.cd_login_logs (ip_address, created_at desc);
create index if not exists cd_login_logs_created_idx
  on public.cd_login_logs (created_at desc);
