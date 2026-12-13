-- Communication profile logo + signature images (2026-12-13)
alter table public.cd_communication_profiles
  add column if not exists logo_url text not null default '',
  add column if not exists signature_url text not null default '';
