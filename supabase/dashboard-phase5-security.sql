-- ═══════════════════════════════════════════════════════════════════
-- Swalekhani — Phase 5 security hardening (2026-12-20)
-- Run ONCE in Supabase SQL editor (swremote). Idempotent / re-runnable.
-- Requires dashboard-phase4-schema.sql tables (re-declared defensively
-- for columns only). Service role + SQL editor bypass guards; signed-in
-- users (owner or team member) cannot forge plan/credits/limits,
-- negative usage, audit/change-request outcomes, or cross-department
-- / cross-permission team access through the REST API directly.
-- ═══════════════════════════════════════════════════════════════════

-- ── 0. Columns + helpers ─────────────────────────────────────────────
alter table public.cd_profiles add column if not exists plan_started_at timestamptz;
alter table public.cd_profiles add column if not exists plan_expires_at timestamptz;
alter table public.cd_profiles add column if not exists billing_type text default 'prepaid';
alter table public.cd_profiles add column if not exists custom_databases int;
alter table public.cd_profiles add column if not exists custom_people_per_db int;
alter table public.cd_profiles add column if not exists custom_letters_per_month int;
alter table public.cd_profiles add column if not exists letter_rate_paise int;
alter table public.cd_profiles add column if not exists letter_credits int default 0;
alter table public.cd_profiles add column if not exists payment_due_date date;
alter table public.cd_databases add column if not exists department text default 'General';
alter table public.cd_communication_profiles add column if not exists department text default 'General';
alter table public.cd_campaigns add column if not exists department text default 'General';

create or replace function public.cd_is_privileged()
returns boolean language sql stable as $$
  select coalesce(auth.role(), '') in ('', 'service_role');
$$;

-- Legacy phase-4 rows: empty departments meant "all". Make it explicit
-- so from now on empty = no departments, 'All' = every department.
update public.cd_team_members
   set departments = array['All']
 where departments is null or cardinality(departments) = 0;
update public.cd_team_members set email = lower(trim(email))
 where email <> lower(trim(email));
create unique index if not exists cd_team_members_owner_email_lower_idx
  on public.cd_team_members (owner_id, lower(email));

-- Active member matching THIS caller, with permission + department.
-- p_permission null = any active member. p_department null = any dept.
-- p_write true excludes viewers. Exact email match (lowercased both
-- sides) — no LIKE wildcards.
create or replace function public.cd_member_access(
  p_owner uuid, p_permission text default null,
  p_department text default null, p_write boolean default false)
returns boolean language sql stable security definer
set search_path = public as $$
  select exists (
    select 1 from public.cd_team_members m
    where m.owner_id = p_owner
      and m.status = 'active'
      and (m.user_id = auth.uid()
           or lower(m.email) = lower(coalesce(auth.jwt() ->> 'email', '')))
      and (not p_write or m.role <> 'viewer')
      and (p_permission is null
           or coalesce((m.permissions ->> p_permission)::boolean, false))
      and (p_department is null
           or 'All' = any (m.departments)
           or coalesce(nullif(p_department, ''), 'General') = any (m.departments))
  );
$$;

create or replace function public.cd_is_team_member(p_owner uuid)
returns boolean language sql stable security definer
set search_path = public as $$
  select public.cd_member_access(p_owner, null, null, false);
$$;

-- ── 1. cd_profiles privileged columns: service role only ─────────────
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
     or new.payment_due_date is distinct from old.payment_due_date then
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

-- Members may READ the owner profile (plan/limits/name); never write it.
drop policy if exists cd_profiles_member_select on public.cd_profiles;
create policy cd_profiles_member_select on public.cd_profiles
  for select to authenticated
  using (public.cd_member_access(id, null, null, false));

-- ── 2. Plan limits: new letter-credit plans + custom columns ─────────
create or replace function public.cd_plan_limits(p_plan text)
returns table (max_databases int, max_people int)
language sql immutable as $$
  select case p_plan when 'pro' then 5 when 'business' then 25
                      when 'custom' then 5 else 1 end,
         case p_plan when 'pro' then 25000 when 'business' then 125000
                      when 'custom' then 25000 else 50 end;
$$;

create or replace function public.cd_effective_plan_limits(p_user uuid)
returns table (max_databases int, max_people int, plan text)
language plpgsql stable security definer set search_path = public as $$
declare r record; base record;
begin
  select p.plan, p.custom_databases, p.custom_people_per_db into r
    from public.cd_profiles p where p.id = p_user;
  plan := coalesce(r.plan, 'free');
  select * into base from public.cd_plan_limits(plan);
  max_databases := coalesce(r.custom_databases, base.max_databases);
  max_people := case
    when r.custom_databases is not null or r.custom_people_per_db is not null
      then max_databases * coalesce(r.custom_people_per_db,
             case when plan = 'free' then 50 else 5000 end)
    else base.max_people end;
  return next;
end;
$$;

create or replace function public.cd_guard_database_limits()
returns trigger language plpgsql as $$
declare
  v_plan text; v_max_db int; v_max_people int;
  v_db_count int; v_other_people bigint; v_new_people int;
begin
  v_new_people := case when jsonb_typeof(new.rows) = 'array'
                       then jsonb_array_length(new.rows) else 0 end;
  new.row_count := v_new_people;
  if public.cd_is_privileged() then return new; end if;
  if tg_op = 'UPDATE' and new.rows is not distinct from old.rows
     and new.user_id is not distinct from old.user_id then
    return new; -- rename/metadata on legacy over-limit data stays editable
  end if;
  select max_databases, max_people, plan into v_max_db, v_max_people, v_plan
    from public.cd_effective_plan_limits(new.user_id);
  if tg_op = 'INSERT' then
    select count(*) into v_db_count from public.cd_databases
     where user_id = new.user_id;
    if v_db_count >= v_max_db then
      raise exception 'Your % plan allows % databases. Delete one or upgrade your plan.', v_plan, v_max_db;
    end if;
  end if;
  select coalesce(sum(case when jsonb_typeof(rows) = 'array'
                           then jsonb_array_length(rows) else 0 end), 0)
    into v_other_people from public.cd_databases
   where user_id = new.user_id and id <> new.id;
  if v_other_people + v_new_people > v_max_people then
    raise exception 'Your % plan allows % people in total. Upgrade your plan or import fewer people.', v_plan, v_max_people;
  end if;
  return new;
end;
$$;
drop trigger if exists cd_guard_database_limits on public.cd_databases;
create trigger cd_guard_database_limits
  before insert or update on public.cd_databases
  for each row execute function public.cd_guard_database_limits();

-- ── 3. Usage events: positive counts, append-only ────────────────────
do $$ begin
  if not exists (select 1 from pg_constraint
                  where conname = 'cd_usage_events_count_positive') then
    -- NOT VALID: new writes are checked; any legacy bad rows stay
    -- visible for audit instead of failing this migration.
    alter table public.cd_usage_events
      add constraint cd_usage_events_count_positive check (count > 0) not valid;
  end if;
end $$;

drop policy if exists cd_usage_owner on public.cd_usage_events;
drop policy if exists cd_usage_events_team on public.cd_usage_events;
drop policy if exists cd_usage_owner_select on public.cd_usage_events;
drop policy if exists cd_usage_owner_insert on public.cd_usage_events;
drop policy if exists cd_usage_select on public.cd_usage_events;
create policy cd_usage_select on public.cd_usage_events
  for select to authenticated
  using (user_id = auth.uid()
         or public.cd_member_access(user_id, 'analytics', null, false)
         or public.cd_member_access(user_id, 'campaigns', null, false));
drop policy if exists cd_usage_insert on public.cd_usage_events;
create policy cd_usage_insert on public.cd_usage_events
  for insert to authenticated
  with check (count > 0 and (user_id = auth.uid()
         or public.cd_member_access(user_id, 'campaigns', null, true)
         or public.cd_member_access(user_id, 'databases', null, true)
         or public.cd_member_access(user_id, 'people', null, true)));
-- No update/delete policies: append-only for every signed-in user.

-- ── 4. Team RLS: role + permission + department aware ────────────────
-- Replaces phase-4 "for all" team policies. Owner policies unchanged.
-- Viewer = select only. Staff/head need the permission flag AND the
-- row's department ('All' covers every department; empty = none).
do $$
declare
  spec record;
begin
  for spec in
    select * from (values
      ('cd_databases', 'user_id', 'databases', true),
      ('cd_campaigns', 'user_id', 'campaigns', true),
      ('cd_communication_profiles', 'user_id', 'profiles', true),
      ('cd_templates', 'owner_id', 'campaigns', false)
    ) as t(tbl, owner_col, perm, has_dept)
  loop
    execute format('drop policy if exists %I_team on public.%I', spec.tbl, spec.tbl);
    execute format('drop policy if exists %I_team_select on public.%I', spec.tbl, spec.tbl);
    execute format('drop policy if exists %I_team_insert on public.%I', spec.tbl, spec.tbl);
    execute format('drop policy if exists %I_team_update on public.%I', spec.tbl, spec.tbl);
    execute format('drop policy if exists %I_team_delete on public.%I', spec.tbl, spec.tbl);
    if spec.has_dept then
      execute format(
        'create policy %I_team_select on public.%I for select to authenticated
           using (public.cd_member_access(%I, %L, department, false))',
        spec.tbl, spec.tbl, spec.owner_col, spec.perm);
      execute format(
        'create policy %I_team_insert on public.%I for insert to authenticated
           with check (public.cd_member_access(%I, %L, department, true))',
        spec.tbl, spec.tbl, spec.owner_col, spec.perm);
      execute format(
        'create policy %I_team_update on public.%I for update to authenticated
           using (public.cd_member_access(%I, %L, department, true))
           with check (public.cd_member_access(%I, %L, department, true))',
        spec.tbl, spec.tbl, spec.owner_col, spec.perm, spec.owner_col, spec.perm);
      execute format(
        'create policy %I_team_delete on public.%I for delete to authenticated
           using (public.cd_member_access(%I, %L, department, true))',
        spec.tbl, spec.tbl, spec.owner_col, spec.perm);
    else
      execute format(
        'create policy %I_team_select on public.%I for select to authenticated
           using (public.cd_member_access(%I, %L, null, false))',
        spec.tbl, spec.tbl, spec.owner_col, spec.perm);
      execute format(
        'create policy %I_team_insert on public.%I for insert to authenticated
           with check (public.cd_member_access(%I, %L, null, true))',
        spec.tbl, spec.tbl, spec.owner_col, spec.perm);
      execute format(
        'create policy %I_team_update on public.%I for update to authenticated
           using (public.cd_member_access(%I, %L, null, true))
           with check (public.cd_member_access(%I, %L, null, true))',
        spec.tbl, spec.tbl, spec.owner_col, spec.perm, spec.owner_col, spec.perm);
      execute format(
        'create policy %I_team_delete on public.%I for delete to authenticated
           using (public.cd_member_access(%I, %L, null, true))',
        spec.tbl, spec.tbl, spec.owner_col, spec.perm);
    end if;
  end loop;
end $$;

-- People notes: department comes from the linked database.
drop policy if exists cd_people_notes_team_select on public.cd_people_notes;
create policy cd_people_notes_team_select on public.cd_people_notes
  for select to authenticated using (exists (
    select 1 from public.cd_databases d where d.id = database_id
      and public.cd_member_access(user_id, 'people', d.department, false)));
drop policy if exists cd_people_notes_team_insert on public.cd_people_notes;
create policy cd_people_notes_team_insert on public.cd_people_notes
  for insert to authenticated with check (exists (
    select 1 from public.cd_databases d where d.id = database_id
      and d.user_id = cd_people_notes.user_id
      and public.cd_member_access(user_id, 'people', d.department, true)));
drop policy if exists cd_people_notes_team_update on public.cd_people_notes;
create policy cd_people_notes_team_update on public.cd_people_notes
  for update to authenticated
  using (exists (select 1 from public.cd_databases d where d.id = database_id
      and public.cd_member_access(user_id, 'people', d.department, true)))
  with check (exists (select 1 from public.cd_databases d where d.id = database_id
      and d.user_id = cd_people_notes.user_id
      and public.cd_member_access(user_id, 'people', d.department, true)));
drop policy if exists cd_people_notes_team_delete on public.cd_people_notes;
create policy cd_people_notes_team_delete on public.cd_people_notes
  for delete to authenticated using (exists (
    select 1 from public.cd_databases d where d.id = database_id
      and public.cd_member_access(user_id, 'people', d.department, true)));

-- Ownership of a row can never be moved by a signed-in user.
create or replace function public.cd_guard_row_owner()
returns trigger language plpgsql as $$
begin
  if public.cd_is_privileged() then return new; end if;
  if tg_table_name = 'cd_templates' then
    if new.owner_id is distinct from old.owner_id then
      raise exception 'Row ownership cannot be changed.';
    end if;
  elsif new.user_id is distinct from old.user_id then
    raise exception 'Row ownership cannot be changed.';
  end if;
  return new;
end;
$$;
do $$
declare t text;
begin
  foreach t in array array['cd_databases','cd_campaigns',
    'cd_communication_profiles','cd_templates','cd_people_notes'] loop
    execute format('drop trigger if exists cd_guard_row_owner on public.%I', t);
    execute format(
      'create trigger cd_guard_row_owner before update on public.%I
         for each row execute function public.cd_guard_row_owner()', t);
  end loop;
end $$;

-- ── 5. Change requests + audit log: insert/select only ───────────────
create or replace function public.cd_guard_change_request()
returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    if public.cd_is_privileged() then return old; end if;
    raise exception 'Change requests are reviewed by the account owner / Swinfosystems admin.';
  end if;
  if public.cd_is_privileged() then return new; end if;
  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.reviewed_by := '';
    new.review_note := '';
    new.reviewed_at := null;
    new.requested_by := auth.uid();
    new.requested_by_email := lower(coalesce(auth.jwt() ->> 'email', ''));
    return new;
  end if;
  raise exception 'Change requests are reviewed by the account owner / Swinfosystems admin.';
end;
$$;
drop trigger if exists cd_guard_change_request on public.cd_change_requests;
create trigger cd_guard_change_request
  before insert or update or delete on public.cd_change_requests
  for each row execute function public.cd_guard_change_request();

drop policy if exists cd_change_owner on public.cd_change_requests;
drop policy if exists cd_change_select on public.cd_change_requests;
create policy cd_change_select on public.cd_change_requests
  for select to authenticated
  using (owner_id = auth.uid() or requested_by = auth.uid());
drop policy if exists cd_change_insert on public.cd_change_requests;
create policy cd_change_insert on public.cd_change_requests
  for insert to authenticated
  with check (requested_by = auth.uid()
    and (owner_id = auth.uid()
         or public.cd_member_access(owner_id, null, null, false)));
-- No update/delete policies: review happens via service role only.

create or replace function public.cd_guard_audit_log()
returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    if public.cd_is_privileged() then return old; end if;
    raise exception 'Audit log entries cannot be changed or deleted.';
  end if;
  if public.cd_is_privileged() then return new; end if;
  if tg_op = 'INSERT' then
    new.actor_id := auth.uid();
    new.actor_email := lower(coalesce(auth.jwt() ->> 'email', ''));
    return new;
  end if;
  raise exception 'Audit log entries cannot be changed or deleted.';
end;
$$;
drop trigger if exists cd_guard_audit_log on public.cd_audit_log;
create trigger cd_guard_audit_log
  before insert or update or delete on public.cd_audit_log
  for each row execute function public.cd_guard_audit_log();

drop policy if exists cd_audit_owner on public.cd_audit_log;
drop policy if exists cd_audit_select on public.cd_audit_log;
create policy cd_audit_select on public.cd_audit_log
  for select to authenticated
  using (owner_id = auth.uid() or actor_id = auth.uid());
drop policy if exists cd_audit_insert on public.cd_audit_log;
create policy cd_audit_insert on public.cd_audit_log
  for insert to authenticated
  with check (actor_id = auth.uid()
    and (owner_id = auth.uid()
         or public.cd_member_access(owner_id, null, null, false)));
-- No update/delete policies: append-only.

-- Team member self-read stays exact-email (already lower() both sides);
-- members cannot edit their own role/departments/permissions (no
-- update policy for them — owner policy + service role only).
