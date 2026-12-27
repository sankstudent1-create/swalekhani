-- ═══════════════════════════════════════════════════════════════════
-- Swalekhani — Phase 17: international billing + Dodo Payments
-- Branch: international (2026-12-27)
-- Run ONCE in the Supabase SQL editor (shared swremote project).
-- Idempotent / re-runnable. DO NOT run from app code.
--
-- India stays on INR/Razorpay. Foreign accounts (billing_country
-- <> 'IN') are priced in USD by region and pay through Dodo
-- Payments as Merchant of Record. Code is tolerant before this
-- runs: international checkout answers 503 {configured:false} /
-- {migrated:false} and India workflow is unchanged.
--
-- After running, set in Vercel env (server-only):
--   DODO_PAYMENTS_API_KEY, DODO_PAYMENTS_WEBHOOK_KEY,
--   DODO_PAYMENTS_ENVIRONMENT=test_mode|live_mode
--   DODO_PRODUCT_<REGION>_<PLAN|ADDON>_<MONTHLY|ANNUAL>=pdt_...
-- and add the Dodo webhook:
--   https://swalekhani.swinfosystems.tech/api/payments/dodo/webhook
--   events: subscription.active/renewed/updated/cancelled/
--           expired/on_hold/past_due/failed, payment.succeeded/failed
-- ═══════════════════════════════════════════════════════════════════

-- ── 1. Profile: billing country + Dodo customer ───────────────────
alter table public.cd_profiles
  add column if not exists billing_country text not null default 'IN',
  add column if not exists dodo_customer_id text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'cd_profiles_billing_country_check'
  ) then
    alter table public.cd_profiles
      add constraint cd_profiles_billing_country_check
      check (billing_country in ('IN', 'AE', 'KE', 'PH', 'OTHER'));
  end if;
end $$;

comment on column public.cd_profiles.billing_country is
  'Billing country chosen at signup. Decides INR/Razorpay vs USD/Dodo pricing. Locked after signup; admin-only change.';
comment on column public.cd_profiles.dodo_customer_id is
  'Dodo Payments customer id, server-written only.';

-- ── 2. International subscriptions mirror ─────────────────────────
create table if not exists public.cd_intl_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null default 'dodo' check (provider in ('dodo')),
  provider_subscription_id text not null,
  provider_product_id text,
  provider_customer_id text,
  kind text not null default 'plan' check (kind in ('plan', 'addon')),
  plan_id text check (plan_id is null or plan_id in ('pro', 'business', 'multi_branch')),
  addon_type text check (addon_type is null or addon_type in ('branch', 'user')),
  addon_qty int not null default 0 check (addon_qty >= 0),
  billing_country text not null check (billing_country in ('AE', 'KE', 'PH', 'OTHER')),
  region text not null check (region in ('gulf', 'emerging', 'developed')),
  billing_interval text not null default 'monthly'
    check (billing_interval in ('monthly', 'annual')),
  amount_cents int not null default 0 check (amount_cents >= 0),
  currency text not null default 'USD',
  status text not null default 'created',
  current_end timestamptz,
  cancel_at_period_end boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists cd_intl_subscriptions_provider_uidx
  on public.cd_intl_subscriptions (provider, provider_subscription_id);
create index if not exists cd_intl_subscriptions_user_idx
  on public.cd_intl_subscriptions (user_id, kind, status);
comment on table public.cd_intl_subscriptions is
  'Dodo Payments subscription mirror for foreign accounts. Service-role writes only; owner may read own rows.';

-- ── 3. Webhook idempotency ledger ─────────────────────────────────
create table if not exists public.cd_intl_webhook_events (
  event_id text primary key,
  provider text not null default 'dodo' check (provider in ('dodo')),
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);
comment on table public.cd_intl_webhook_events is
  'Processed Dodo webhook ids. Insert-first idempotency: a redelivered event is acknowledged, never applied twice. Service role only.';

-- ── 4. updated_at touch ───────────────────────────────────────────
create or replace function public.cd_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists cd_intl_subscriptions_touch on public.cd_intl_subscriptions;
create trigger cd_intl_subscriptions_touch
  before update on public.cd_intl_subscriptions
  for each row execute function public.cd_touch_updated_at();

-- ── 5. RLS: deny by default, owner read-own subscriptions only ────
alter table public.cd_intl_subscriptions enable row level security;
alter table public.cd_intl_webhook_events enable row level security;

drop policy if exists cd_intl_subscriptions_owner_read on public.cd_intl_subscriptions;
create policy cd_intl_subscriptions_owner_read on public.cd_intl_subscriptions
  for select to authenticated
  using (user_id = auth.uid());

-- cd_intl_webhook_events: intentionally NO policies (service role only).

-- ── 6. Guard: billing country locked after signup ─────────────────
-- Replaces the phase-16 guard, adding billing_country (allowed on
-- INSERT so signup can set it, locked on UPDATE) and
-- dodo_customer_id (server-written only).
-- Repair path: cd_is_privileged() lets the service role through, so
-- POST /api/dashboard/billing-country-repair can fix a pre-migration
-- foreign profile stuck on 'IN' (Free + no payment history only,
-- enforced in the route). Admins can likewise set a pre-branch
-- foreign user's country once from the SQL editor.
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
    new.dodo_customer_id := null;
    if new.billing_country is null
       or new.billing_country not in ('IN', 'AE', 'KE', 'PH', 'OTHER') then
      new.billing_country := 'IN';
    end if;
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
     or new.razorpay_customer_id is distinct from old.razorpay_customer_id
     or new.dodo_customer_id is distinct from old.dodo_customer_id
     or new.billing_country is distinct from old.billing_country then
    raise exception 'Plan, credits and billing can only be changed by the Swinfosystems admin.';
  end if;
  return new;
end;
$$;
drop trigger if exists cd_guard_profile_privileged on public.cd_profiles;
create trigger cd_guard_profile_privileged
  before insert or update on public.cd_profiles
  for each row execute function public.cd_guard_profile_privileged();

-- ── Verify after running ──────────────────────────────────────────
-- select column_name from information_schema.columns
--  where table_name = 'cd_profiles'
--    and column_name in ('billing_country', 'dodo_customer_id');
-- select tablename, rowsecurity from pg_tables
--  where tablename in ('cd_intl_subscriptions', 'cd_intl_webhook_events');
