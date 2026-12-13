-- Communication profile logo + signature images (2026-12-13)
alter table public.cd_communication_profiles
  add column if not exists logo_url text not null default '',
  add column if not exists signature_url text not null default '';
alter table public.cd_communication_profiles
  add column if not exists logo_position text not null default 'center',
  add column if not exists logo_size text not null default 'medium';
alter table public.cd_communication_profiles
  add column if not exists outward_prefix text not null default '',
  add column if not exists outward_next integer not null default 1;
alter table public.cd_communication_profiles
  add column if not exists header_mode text not null default 'manual',
  add column if not exists header_image_url text,
  add column if not exists header_html text,
  add column if not exists footer_mode text not null default 'manual',
  add column if not exists footer_image_url text,
  add column if not exists footer_html text,
  add column if not exists header_layout text not null default 'stacked';
