-- Swalekhani Creative Director — overhaul schema (2026-12-20)
-- Run once in the Supabase SQL editor (shared swremote project).
-- Safe to re-run. The app works without this; running it adds:
-- structured upgrade fields, plan expiry, ticket priority/read
-- markers, and lets users close their own tickets.

-- ── Structured plan-upgrade requests ─────────────────────────────
alter table public.cd_support_tickets
  add column if not exists requested_plan text,
  add column if not exists requested_months integer,
  add column if not exists priority text not null default 'normal',
  add column if not exists decided_at timestamptz,
  add column if not exists decision_reason text not null default '',
  add column if not exists user_read_at timestamptz;

-- Backfill from the category encoding plan-upgrade:<plan>:<months>
update public.cd_support_tickets
set requested_plan = split_part(category, ':', 2),
    requested_months = nullif(split_part(category, ':', 3), '')::integer
where category like 'plan-upgrade:%' and requested_plan is null;

-- One pending upgrade request per user (database-level dedupe)
create unique index if not exists cd_one_pending_upgrade_idx
  on public.cd_support_tickets (user_id)
  where category like 'plan-upgrade:%' and status in ('open', 'answered');

-- ── Plan lifecycle on the profile ────────────────────────────────
alter table public.cd_profiles
  add column if not exists plan_started_at timestamptz,
  add column if not exists plan_expires_at timestamptz,
  add column if not exists plan_note text not null default '';

-- ── Users may close/reopen their own tickets ─────────────────────
-- Replaces the guard from security-hardening-schema.sql: owner may
-- move status to 'open' (reopen/reply) or 'closed' (resolve), never
-- to approved/rejected/answered, and never touch admin_reply.
create or replace function public.cd_guard_ticket()
returns trigger
language plpgsql
as $$
begin
  if public.cd_is_privileged() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'open';
    new.admin_reply := '';
    return new;
  end if;
  if new.admin_reply is distinct from old.admin_reply then
    raise exception 'Only the Swinfosystems team can write the admin reply.';
  end if;
  if new.status is distinct from old.status
     and new.status not in ('open', 'closed') then
    raise exception 'Only the Swinfosystems team can change ticket status.';
  end if;
  return new;
end;
$$;

drop trigger if exists cd_guard_ticket on public.cd_support_tickets;
create trigger cd_guard_ticket
  before insert or update on public.cd_support_tickets
  for each row execute function public.cd_guard_ticket();

-- ── Sanity constraints (added only if missing) ───────────────────
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'cd_tickets_status_check'
  ) then
    alter table public.cd_support_tickets
      add constraint cd_tickets_status_check
      check (status in ('open', 'answered', 'approved', 'rejected', 'closed'));
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'cd_profiles_plan_check'
  ) then
    alter table public.cd_profiles
      add constraint cd_profiles_plan_check
      check (plan in ('free', 'pro', 'business'));
  end if;
end $$;
