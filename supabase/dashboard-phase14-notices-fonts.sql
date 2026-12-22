-- Phase 14: notice typography (2026-12-22).
-- Font preset + heading override + size/line-height/weight for
-- cd_public_notices. '' / 0 = default font for the design style.
-- Idempotent; app strips these columns and retries pre-migration,
-- so code can deploy before this runs (fonts persist after it).

alter table public.cd_public_notices
  add column if not exists font_preset text not null default '',
  add column if not exists heading_font text not null default '',
  add column if not exists font_scale numeric not null default 1,
  add column if not exists line_height numeric not null default 0,
  add column if not exists heading_weight int not null default 800;

alter table public.cd_public_notices
  drop constraint if exists cd_public_notices_font_preset_check;
alter table public.cd_public_notices
  add constraint cd_public_notices_font_preset_check
  check (font_preset in (
    '', 'bank-sans', 'official-serif', 'classic-times', 'newspaper',
    'hind-official', 'mukta-modern', 'poster-display', 'rajdhani-head'
  ));

alter table public.cd_public_notices
  drop constraint if exists cd_public_notices_heading_font_check;
alter table public.cd_public_notices
  add constraint cd_public_notices_heading_font_check
  check (heading_font in (
    '', 'bank-sans', 'official-serif', 'classic-times', 'newspaper',
    'hind-official', 'mukta-modern', 'poster-display', 'rajdhani-head'
  ));

alter table public.cd_public_notices
  drop constraint if exists cd_public_notices_font_scale_check;
alter table public.cd_public_notices
  add constraint cd_public_notices_font_scale_check
  check (font_scale >= 0.9 and font_scale <= 1.2);

alter table public.cd_public_notices
  drop constraint if exists cd_public_notices_line_height_check;
alter table public.cd_public_notices
  add constraint cd_public_notices_line_height_check
  check (line_height = 0 or (line_height >= 1.5 and line_height <= 2.0));

alter table public.cd_public_notices
  drop constraint if exists cd_public_notices_heading_weight_check;
alter table public.cd_public_notices
  add constraint cd_public_notices_heading_weight_check
  check (heading_weight in (600, 700, 800));

comment on column public.cd_public_notices.font_preset is
  'Typography preset (blank = default for design style)';
comment on column public.cd_public_notices.heading_font is
  'Heading font preset override (blank = same as font_preset)';
comment on column public.cd_public_notices.font_scale is
  'Body text size scale 0.9-1.2';
comment on column public.cd_public_notices.line_height is
  'Body line-height 1.5-2.0 (0 = preset default)';
comment on column public.cd_public_notices.heading_weight is
  'Heading weight 600 | 700 | 800';
