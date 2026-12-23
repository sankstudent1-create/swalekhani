-- ═══════════════════════════════════════════════════════════════════
-- Swalekhani — Phase 16: separate add-on autopay (2026-12-23)
-- Run ONCE in the Supabase SQL editor (shared swremote project).
-- Idempotent / re-runnable. DO NOT run from app code.
--
-- Add branches/users now get their OWN Razorpay subscription
-- (₹199×qty / ₹49×qty monthly) or pay-once (1/6/12 months),
-- separate from the base plan — no cancel + full repay, no
-- double charge. Code is tolerant before this runs (intent rides
-- in notes jsonb), but run it so kinds are stored properly and
-- manual Super Admin grants survive the add-on recompute.
--
-- BEFORE RUNNING: if Super Admin manually granted extra
-- branches/users to anyone (extra_branches/extra_users on
-- cd_profiles with no matching payment), note them — after this
-- migration, re-save those grants in Super Admin so they land in
-- manual_extra_*; otherwise the next recompute may drop them.
-- ═══════════════════════════════════════════════════════════════════

-- ── 1. Payments: add-on kind + columns ───────────────────────────
alter table public.cd_payments
  add column if not exists addon_type text
    check (addon_type in ('branch', 'user')),
  add column if not exists addon_qty int not null default 0
    check (addon_qty >= 0),
  add column if not exists expires_at timestamptz;

alter table public.cd_payments
  drop constraint if exists cd_payments_kind_check;
alter table public.cd_payments
  add constraint cd_payments_kind_check
  check (kind in ('plan', 'letter_pack', 'addon'));

-- Backfill from notes (pre-migration add-on rows stored as plan).
update public.cd_payments
   set kind = 'addon',
       addon_type = nullif(notes->>'addon_type', ''),
       addon_qty = coalesce((notes->>'addon_qty')::int, 0),
       plan_id = null
 where notes->>'kind' = 'addon' and kind <> 'addon';

-- ── 2. Subscriptions: kind + add-on columns, plan_id nullable ────
alter table public.cd_subscriptions
  add column if not exists kind text not null default 'plan'
    check (kind in ('plan', 'addon')),
  add column if not exists addon_type text
    check (addon_type in ('branch', 'user')),
  add column if not exists addon_qty int not null default 0
    check (addon_qty >= 0);

alter table public.cd_subscriptions
  alter column plan_id drop not null;
alter table public.cd_subscriptions
  drop constraint if exists cd_subscriptions_plan_id_check;
alter table public.cd_subscriptions
  add constraint cd_subscriptions_plan_id_check
  check (plan_id is null or plan_id in ('pro', 'business', 'multi_branch'));

update public.cd_subscriptions
   set kind = 'addon',
       addon_type = nullif(notes->>'addon_type', ''),
       addon_qty = coalesce((notes->>'addon_qty')::int, 0),
       plan_id = null
 where notes->>'kind' = 'addon' and kind <> 'addon';

create index if not exists cd_subscriptions_user_kind_idx
  on public.cd_subscriptions (user_id, kind, status);

-- ── 3. Manual grants separated from materialised totals ──────────
alter table public.cd_profiles
  add column if not exists manual_extra_branches int not null default 0
    check (manual_extra_branches >= 0 and manual_extra_branches <= 500),
  add column if not exists manual_extra_users int not null default 0
    check (manual_extra_users >= 0 and manual_extra_users <= 500);

comment on column public.cd_profiles.manual_extra_branches is
  'Super Admin manual extra-branch grant; extra_branches = manual + paid add-ons (recomputed server-side).';
comment on column public.cd_profiles.manual_extra_users is
  'Super Admin manual extra-user grant; extra_users = manual + paid add-ons (recomputed server-side).';

-- Guard: manual grant columns are privileged too.
create or replace function public.cd_guard_profile_privileged()
returns trigger language plpgsql as $$
begin
  if public.cd_is_privileged() then return new; end if;
  if tg_op = 'INSERT' then
    new.plan := 'free';
    new.letter_credits := 0;
    new.billing_type := 'prepaid';
    new.custom_databases := null;
    new.custom_people_per_db := null;
    new.custom_letters_per_month := null;
    new.letter_rate_paise := null;
    new.plan_started_at := null;
    new.plan_expires_at := null;
    new.payment_due_date := null;
    new.extra_branches := 0;
    new.extra_users := 0;
    new.manual_extra_branches := 0;
    new.manual_extra_users := 0;
    new.razorpay_customer_id := null;
    return new;
  end if;
  if new.plan is distinct from old.plan
     or new.letter_credits is distinct from old.letter_credits
     or new.billing_type is distinct from old.billing_type
     or new.custom_databases is distinct from old.custom_databases
     or new.custom_people_per_db is distinct from old.custom_people_per_db
     or new.custom_letters_per_month is distinct from old.custom_letters_per_month
     or new.letter_rate_paise is distinct from old.letter_rate_paise
     or new.plan_started_at is distinct from old.plan_started_at
     or new.plan_expires_at is distinct from old.plan_expires_at
     or new.payment_due_date is distinct from old.payment_due_date
     or new.extra_branches is distinct from old.extra_branches
     or new.extra_users is distinct from old.extra_users
     or new.manual_extra_branches is distinct from old.manual_extra_branches
     or new.manual_extra_users is distinct from old.manual_extra_users
     or new.razorpay_customer_id is distinct from old.razorpay_customer_id then
    raise exception 'Plan, credits and billing can only be changed by the Swinfosystems admin.';
  end if;
  return new;
end;
$$;

-- ── Verify after running ──────────────────────────────────────────
-- select kind, count(*) from public.cd_subscriptions group by kind;
-- select column_name from information_schema.columns
--  where table_name = 'cd_profiles'
--    and column_name like 'manual_extra%';
