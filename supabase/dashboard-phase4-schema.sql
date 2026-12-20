-- Swalekhani Dashboard Phase 4 (2026-12-20)
-- Departments, team logins, profile locks, letter credits, custom plans,
-- change requests, audit. Run once in Supabase SQL editor (swremote project).
-- Safe to re-run: everything is if-not-exists / drop-policy-if-exists.

-- ── Custom plan + credits on the account profile ─────────────────────
alter table public.cd_profiles add column if not exists plan_started_at timestamptz;
alter table public.cd_profiles add column if not exists plan_expires_at timestamptz;
alter table public.cd_profiles add column if not exists billing_type text default 'prepaid';
-- prepaid | postpaid | contract
alter table public.cd_profiles add column if not exists custom_databases int;
alter table public.cd_profiles add column if not exists custom_people_per_db int;
alter table public.cd_profiles add column if not exists custom_letters_per_month int;
alter table public.cd_profiles add column if not exists letter_rate_paise int;
alter table public.cd_profiles add column if not exists letter_credits int default 0;
-- top-up letter balance (packs); monthly included letters computed in app
alter table public.cd_profiles add column if not exists payment_due_date date;
alter table public.cd_profiles add column if not exists plan_note text;

-- ── Department tagging ───────────────────────────────────────────────
alter table public.cd_databases add column if not exists department text default 'General';
alter table public.cd_communication_profiles add column if not exists department text default 'General';
alter table public.cd_communication_profiles add column if not exists locked_at timestamptz;
alter table public.cd_campaigns add column if not exists department text default 'General';

-- ── Team members (department heads / staff / viewers) ────────────────
create table if not exists public.cd_team_members (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  user_id uuid,
  email text not null,
  full_name text default '',
  role text not null default 'staff',        -- department_head | staff | viewer
  departments text[] not null default '{}',  -- empty = all (owner choice)
  permissions jsonb not null default '{}',   -- {campaigns:true, databases:true, people:true, analytics:false, support:true, profiles:false}
  status text not null default 'invited',    -- invited | active | suspended
  invited_at timestamptz not null default now(),
  joined_at timestamptz,
  unique (owner_id, email)
);
alter table public.cd_team_members enable row level security;
drop policy if exists cd_team_owner on public.cd_team_members;
create policy cd_team_owner on public.cd_team_members
  for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists cd_team_self_read on public.cd_team_members;
create policy cd_team_self_read on public.cd_team_members
  for select using (user_id = auth.uid() or lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

-- Helper: is current user an active team member of this owner?
create or replace function public.cd_is_team_member(p_owner uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.cd_team_members
    where owner_id = p_owner and status = 'active'
      and (user_id = auth.uid()
           or lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')))
  );
$$;

-- Team members can work on the owner's rows (app enforces department/
-- permission scoping; owner remains full control).
do $$
declare t text;
begin
  foreach t in array array['cd_databases','cd_campaigns','cd_communication_profiles','cd_usage_events'] loop
    execute format('drop policy if exists %I_team on public.%I', t, t);
    execute format(
      'create policy %I_team on public.%I for all
         using (public.cd_is_team_member(user_id))
         with check (public.cd_is_team_member(user_id))', t, t);
  end loop;
end $$;

-- ── Change requests (locked profile / data changes) ──────────────────
create table if not exists public.cd_change_requests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  requested_by uuid,
  requested_by_email text default '',
  target_type text not null,          -- comm_profile | database | account
  target_id text default '',
  field text not null,
  old_value text default '',
  new_value text default '',
  reason text default '',
  status text not null default 'pending',  -- pending | approved | rejected
  reviewed_by text default '',
  review_note text default '',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
alter table public.cd_change_requests enable row level security;
drop policy if exists cd_change_owner on public.cd_change_requests;
create policy cd_change_owner on public.cd_change_requests
  for all using (owner_id = auth.uid() or public.cd_is_team_member(owner_id))
  with check (owner_id = auth.uid() or public.cd_is_team_member(owner_id));

-- ── Audit log (who changed what) ─────────────────────────────────────
create table if not exists public.cd_audit_log (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  actor_id uuid,
  actor_email text default '',
  action text not null,
  target_type text default '',
  target_id text default '',
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);
alter table public.cd_audit_log enable row level security;
drop policy if exists cd_audit_owner on public.cd_audit_log;
create policy cd_audit_owner on public.cd_audit_log
  for all using (owner_id = auth.uid() or public.cd_is_team_member(owner_id))
  with check (owner_id = auth.uid() or public.cd_is_team_member(owner_id));

-- ── Letter credit ledger (packs, grants, postpaid bills) ─────────────
create table if not exists public.cd_letter_ledger (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  kind text not null,        -- pack | grant | monthly | adjustment | bill
  letters int not null default 0,
  amount_paise int not null default 0,
  note text default '',
  created_by text default '',
  created_at timestamptz not null default now()
);
alter table public.cd_letter_ledger enable row level security;
drop policy if exists cd_ledger_owner_read on public.cd_letter_ledger;
create policy cd_ledger_owner_read on public.cd_letter_ledger
  for select using (owner_id = auth.uid() or public.cd_is_team_member(owner_id));
