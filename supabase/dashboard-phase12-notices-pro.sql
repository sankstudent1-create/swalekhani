-- Phase 12: Public Notices + Press Releases, campaign quality
-- (2026-12-22). Structured fields (notice no / place / issuing
-- authority / subject / last date / signatory / contact), press
-- fields (release line / quote / About boilerplate) and
-- multilingual variants in translations jsonb
-- { "<lang>": { "title": ..., "subject": ..., "body": ... } }.
-- The primary language stays in title/subject/body columns.
-- Idempotent: safe to re-run. The app tolerates these columns
-- being absent (it strips them and retries), so code can deploy
-- before this runs; structured data only persists after it runs.

alter table public.cd_public_notices
  add column if not exists notice_no text not null default '',
  add column if not exists place text not null default '',
  add column if not exists issuing_authority text not null default '',
  add column if not exists subject text not null default '',
  add column if not exists valid_till date,
  add column if not exists signatory_name text not null default '',
  add column if not exists signatory_designation text not null default '',
  add column if not exists contact_name text not null default '',
  add column if not exists contact_phone text not null default '',
  add column if not exists contact_email text not null default '',
  add column if not exists boilerplate text not null default '',
  add column if not exists quote text not null default '',
  add column if not exists quote_by text not null default '',
  add column if not exists release_line text not null default '',
  add column if not exists translations jsonb not null default '{}'::jsonb;

comment on column public.cd_public_notices.subject is
  'Notice subject line / press-release sub-headline (primary language)';
comment on column public.cd_public_notices.valid_till is
  'Last date to act/respond; public page shows a closed badge after it';
comment on column public.cd_public_notices.translations is
  'Language variants: {lang:{title,subject,body}}; primary language in columns';
comment on column public.cd_public_notices.release_line is
  'Press release line, e.g. FOR IMMEDIATE RELEASE (blank = default label)';

-- Public list ordering/filtering by last date.
create index if not exists cd_public_notices_valid_till_idx
  on public.cd_public_notices (status, valid_till);
