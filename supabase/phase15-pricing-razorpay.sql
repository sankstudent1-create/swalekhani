-- ═══════════════════════════════════════════════════════════════════
-- Swalekhani — Phase 15: pricing + Razorpay payments (2026-12-23)
-- Run ONCE in the Supabase SQL editor (shared swremote project).
-- Idempotent / re-runnable. DO NOT run from app code.
--
-- Pricing: Pro ₹499/mo · Business ₹999/mo · Multi-Branch ₹1,999/mo
-- (10 branches included) · extra branch ₹199/mo · extra user
-- ₹49/mo · letter pack ₹199 one-time (500 letters).
-- Example: 25 branches = 1,999 + 15×199 = ₹4,984/mo.
--
-- After running this, set in Vercel env (server-only):
--   RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET
-- and add the Razorpay webhook:
--   https://swalekhani.swinfosystems.tech/api/payments/webhook
--   events: subscription.activated/charged/cancelled/halted/
--           completed/paused/resumed, payment.captured/failed
-- Until then the app answers 503 {configured:false} and the manual
-- Super Admin approval flow keeps working unchanged.
--
-- Security model: all writes go through server routes using the
-- service role after auth / webhook-signature verification.
-- Signed-in users may only READ their own payments/subscriptions.
-- ═══════════════════════════════════════════════════════════════════

-- ── 1. Profile: add-on counts + Razorpay customer ─────────────────
alter table public.cd_profiles
  add column if not exists extra_branches int not null default 0,
  add column if not exists extra_users int not null default 0,
  add column if not exists razorpay_customer_id text,
  -- defensive (phase 4/5): activation writes these
  add column if not exists plan_started_at timestamptz,
  add column if not exists plan_expires_at timestamptz,
  add column if not exists letter_credits int default 0,
  add column if not exists billing_type text default 'prepaid',
  add column if not exists custom_databases int,
  add column if not exists custom_people_per_db int,
  add column if not exists custom_letters_per_month int,
  add column if not exists letter_rate_paise int,
  add column if not exists payment_due_date date;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'cd_profiles_extra_branches_check'
  ) then
    alter table public.cd_profiles
      add constraint cd_profiles_extra_branches_check
      check (extra_branches >= 0 and extra_branches <= 500);
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'cd_profiles_extra_users_check'
  ) then
    alter table public.cd_profiles
      add constraint cd_profiles_extra_users_check
      check (extra_users >= 0 and extra_users <= 500);
  end if;
end $$;

comment on column public.cd_profiles.extra_branches is
  'Paid extra branches beyond the plan (₹199/mo each), set by Razorpay activation / Super Admin only.';
comment on column public.cd_profiles.extra_users is
  'Paid extra team users beyond the plan (₹49/mo each), set by Razorpay activation / Super Admin only.';
comment on column public.cd_profiles.razorpay_customer_id is
  'Razorpay customer id (cust_…) for this account, server-written only.';

-- Widen the plan check (overhaul schema allowed free/pro/business).
alter table public.cd_profiles
  drop constraint if exists cd_profiles_plan_check;
alter table public.cd_profiles
  add constraint cd_profiles_plan_check
  check (plan in ('free', 'pro', 'business', 'multi_branch', 'custom'));

-- DB-side plan limits (phase 5 function): add multi_branch so a
-- paying Multi-Branch account is not capped at Free limits by the
-- database triggers. ALIGN these numbers with CD_PLANS in
-- src/lib/dashboard/client.ts when the plan model is finalised.
create or replace function public.cd_plan_limits(p_plan text)
returns table (max_databases int, max_people int)
language sql immutable as $$
  select case p_plan when 'pro' then 5 when 'business' then 25
                      when 'multi_branch' then 50
                      when 'custom' then 5 else 1 end,
         case p_plan when 'pro' then 25000 when 'business' then 125000
                      when 'multi_branch' then 250000
                      when 'custom' then 25000 else 50 end;
$$;

-- ── 2. Payments ledger ────────────────────────────────────────────
create table if not exists public.cd_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('plan', 'letter_pack')),
  plan_id text check (plan_id in ('pro', 'business', 'multi_branch')),
  extra_branches int not null default 0 check (extra_branches >= 0),
  extra_users int not null default 0 check (extra_users >= 0),
  months int not null default 1 check (months in (0, 1, 6, 12)),
  letter_packs int not null default 0 check (letter_packs >= 0),
  amount_paise int not null check (amount_paise > 0),
  currency text not null default 'INR',
  status text not null default 'created'
    check (status in ('created', 'authorized', 'captured', 'paid',
                      'failed', 'refunded')),
  method text,                       -- upi | card | netbanking | wallet | emandate …
  email text,
  contact text,
  razorpay_order_id text,
  razorpay_payment_id text,
  razorpay_subscription_id text,
  notes jsonb not null default '{}'::jsonb,
  -- Idempotency claim: set exactly once when the purchase is
  -- applied to cd_profiles (verify route OR webhook, never both).
  applied_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists cd_payments_order_uidx
  on public.cd_payments (razorpay_order_id)
  where razorpay_order_id is not null;
create unique index if not exists cd_payments_payment_uidx
  on public.cd_payments (razorpay_payment_id)
  where razorpay_payment_id is not null;
create index if not exists cd_payments_user_idx
  on public.cd_payments (user_id, created_at desc);
create index if not exists cd_payments_subscription_idx
  on public.cd_payments (razorpay_subscription_id)
  where razorpay_subscription_id is not null;
comment on table public.cd_payments is
  'Razorpay payments (one-time orders + subscription charges). Service-role writes only; owner may read own rows.';

-- ── 3. Subscriptions (monthly autopay mirror) ─────────────────────
create table if not exists public.cd_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  razorpay_subscription_id text not null,
  razorpay_plan_id text,
  plan_id text not null check (plan_id in ('pro', 'business', 'multi_branch')),
  extra_branches int not null default 0 check (extra_branches >= 0),
  extra_users int not null default 0 check (extra_users >= 0),
  amount_paise int not null check (amount_paise > 0),  -- monthly total
  currency text not null default 'INR',
  status text not null default 'created'
    check (status in ('created', 'authenticated', 'active', 'pending',
                      'halted', 'paused', 'cancelled', 'completed',
                      'expired')),
  current_start timestamptz,
  current_end timestamptz,           -- plan kept until this on cancel/halt
  charge_at timestamptz,
  cancel_at_period_end boolean not null default false,
  ended_at timestamptz,
  notes jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists cd_subscriptions_razorpay_uidx
  on public.cd_subscriptions (razorpay_subscription_id);
create index if not exists cd_subscriptions_user_idx
  on public.cd_subscriptions (user_id, created_at desc);
comment on table public.cd_subscriptions is
  'Razorpay Subscriptions mirror (monthly autopay). Service-role writes only; owner may read own rows.';

-- ── 4. Razorpay Plan cache (one Plan per distinct monthly amount) ─
create table if not exists public.cd_razorpay_plans (
  id uuid primary key default gen_random_uuid(),
  amount_paise int not null check (amount_paise > 0),
  period text not null default 'monthly' check (period in ('monthly')),
  razorpay_plan_id text not null,
  description text not null default '',
  created_at timestamptz not null default now(),
  unique (amount_paise, period)
);
comment on table public.cd_razorpay_plans is
  'Cache of Razorpay Plan ids keyed by monthly amount (plan + add-ons). Service role only — no user policies.';

-- ── 5. updated_at touch ───────────────────────────────────────────
create or replace function public.cd_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists cd_payments_touch on public.cd_payments;
create trigger cd_payments_touch
  before update on public.cd_payments
  for each row execute function public.cd_touch_updated_at();
drop trigger if exists cd_subscriptions_touch on public.cd_subscriptions;
create trigger cd_subscriptions_touch
  before update on public.cd_subscriptions
  for each row execute function public.cd_touch_updated_at();

-- ── 6. RLS: deny by default, owner read-own only ──────────────────
alter table public.cd_payments enable row level security;
alter table public.cd_subscriptions enable row level security;
alter table public.cd_razorpay_plans enable row level security;

drop policy if exists cd_payments_owner_read on public.cd_payments;
create policy cd_payments_owner_read on public.cd_payments
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists cd_subscriptions_owner_read on public.cd_subscriptions;
create policy cd_subscriptions_owner_read on public.cd_subscriptions
  for select to authenticated
  using (user_id = auth.uid());

-- cd_razorpay_plans: intentionally NO policies (service role only).
-- No insert/update/delete policies anywhere above: authenticated
-- and anon cannot write payment rows even with a valid token.

-- ── 7. Guard: add-on counts are privileged profile columns ────────
-- Replaces the phase-5 guard, adding extra_branches / extra_users /
-- razorpay_customer_id so users cannot grant themselves paid
-- add-ons through the REST API. Service role + SQL editor bypass.
create or replace function public.cd_is_privileged()
returns boolean language sql stable as $$
  select coalesce(auth.role(), '') in ('', 'service_role');
$$;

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
     or new.razorpay_customer_id is distinct from old.razorpay_customer_id then
    raise exception 'Plan, credits and billing can only be changed by the Swinfosystems admin.';
  end if;
  return new;
end;
$$;
drop trigger if exists cd_guard_profile_plan on public.cd_profiles;
drop trigger if exists cd_guard_profile_privileged on public.cd_profiles;
create trigger cd_guard_profile_privileged
  before insert or update on public.cd_profiles
  for each row execute function public.cd_guard_profile_privileged();

-- ── Verify after running ──────────────────────────────────────────
-- select column_name from information_schema.columns
--  where table_name = 'cd_profiles'
--    and column_name in ('extra_branches','extra_users','razorpay_customer_id');
-- select tablename, rowsecurity from pg_tables
--  where tablename in ('cd_payments','cd_subscriptions','cd_razorpay_plans');


-- ── 6. Branch wall: 1 sender profile = 1 branch ───────────────────
-- Hard server enforcement mirroring CD_PLANS branches + paid
-- extra_branches. Existing profiles are never deleted; only new
-- creation beyond the limit is blocked. Custom plan = unlimited.
create or replace function public.cd_guard_branch_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan text;
  v_extra int;
  v_limit int;
  v_count int;
begin
  select plan, coalesce(extra_branches, 0) into v_plan, v_extra
    from public.cd_profiles where id = new.user_id;
  if v_plan is null or v_plan = 'custom' then
    return new;
  end if;
  v_limit := case v_plan
    when 'pro' then 1
    when 'business' then 5
    when 'multi_branch' then 10
    else 1
  end + v_extra;
  select count(*) into v_count
    from public.cd_communication_profiles where user_id = new.user_id;
  if v_count >= v_limit then
    raise exception 'Branch limit reached: your % plan includes % branch sender profile(s). Add a branch for Rs199/month or upgrade your plan.', v_plan, v_limit;
  end if;
  return new;
end;
$$;
drop trigger if exists cd_guard_branch_limit on public.cd_communication_profiles;
create trigger cd_guard_branch_limit
  before insert on public.cd_communication_profiles
  for each row execute function public.cd_guard_branch_limit();
