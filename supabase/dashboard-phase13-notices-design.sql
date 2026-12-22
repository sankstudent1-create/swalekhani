-- Phase 13: notice types + designs (2026-12-22).
-- Widens cd_public_notices.type from ('notice','press') to the six
-- document types and adds the design columns:
--   design_style  '' = default style for the type, else one of
--                 bank-classic / letterhead-press / poster-card / framed
--   accent_color  '' = style default, else a #rrggbb hex colour
-- Idempotent: safe to re-run. The app tolerates these columns
-- being absent (it strips them and retries), so code can deploy
-- before this runs; designs only persist after it runs. Existing
-- rows keep working: design_style/accent_color default to ''.

alter table public.cd_public_notices
  add column if not exists design_style text not null default '',
  add column if not exists accent_color text not null default '';

-- Widen the type check. The phase-10 inline check was auto-named
-- cd_public_notices_type_check; drop whatever check constraint
-- currently guards the type column, then add the widened one
-- under that name. (On re-run this drops and re-adds the same
-- constraint, which is a no-op in effect.)
do $$
declare
  c record;
begin
  for c in
    select con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    where nsp.nspname = 'public'
      and rel.relname = 'cd_public_notices'
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ilike '%type%in%'
      and pg_get_constraintdef(con.oid) not ilike '%design_style%'
      and pg_get_constraintdef(con.oid) not ilike '%status%'
  loop
    execute format(
      'alter table public.cd_public_notices drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.cd_public_notices
  add constraint cd_public_notices_type_check
  check (type in (
    'notice', 'press', 'advisory', 'statement', 'circular', 'announcement'
  ));

-- Design columns: drop-then-add so re-runs stay idempotent.
alter table public.cd_public_notices
  drop constraint if exists cd_public_notices_design_style_check;
alter table public.cd_public_notices
  add constraint cd_public_notices_design_style_check
  check (design_style in (
    '', 'bank-classic', 'letterhead-press', 'poster-card', 'framed'
  ));

alter table public.cd_public_notices
  drop constraint if exists cd_public_notices_accent_color_check;
alter table public.cd_public_notices
  add constraint cd_public_notices_accent_color_check
  check (accent_color = '' or accent_color ~ '^#[0-9a-fA-F]{6}$');

comment on column public.cd_public_notices.type is
  'notice | press | advisory | statement | circular | announcement';
comment on column public.cd_public_notices.design_style is
  'Sheet design: bank-classic | letterhead-press | poster-card | framed (blank = default for type)';
comment on column public.cd_public_notices.accent_color is
  'Accent colour #rrggbb (blank = style default)';

-- Public list filtering by the new types.
create index if not exists cd_public_notices_type_idx
  on public.cd_public_notices (status, type, notice_date desc);
