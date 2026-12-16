-- ═══════════════════════════════════════════════════════════════════
-- Swalekhani — security hardening migration (2026-12-16)
-- Project: shared swremote Supabase. Run ONCE in the Supabase SQL
-- editor. Idempotent: safe to re-run.
--
-- WHY: owner-only RLS stops users touching EACH OTHER's rows, but it
-- does not stop a signed-in user writing privileged fields on their
-- OWN rows through the REST API directly (confirmed live on preview:
-- plan self-upgrade to "business", plan-limit bypass, reading their
-- own encrypted SMTP password column). This migration closes those
-- holes at the database layer, underneath the API checks.
--
-- CODE-FIRST ORDER: deploy the matching code BEFORE running this.
-- The code already (a) fetches/writes SMTP credentials through the
-- service role scoped by user_id, (b) enforces plan limits in the
-- API, (c) never returns newsletter tokens. Code is tolerant until
-- this runs; after it runs, direct-REST bypasses are blocked too.
--
-- ROLLBACK: each section names its own undo at the end of the file.
-- ═══════════════════════════════════════════════════════════════════

-- ── 0. Helper: is this the service role (or direct SQL)? ──────────
-- PostgREST sets auth.role() from the JWT: 'anon' / 'authenticated'
-- / 'service_role'. Direct SQL-editor runs have no JWT (null) and
-- must keep working for admin fixes. Everyone else is guarded.
create or replace function public.cd_is_privileged()
returns boolean
language sql
stable
as $$
  select coalesce(auth.role(), '') in ('', 'service_role');
$$;

-- ── 1. cd_profiles.plan: only the service role may change it ──────
-- Super Admin set-plan / upgrade-approval run server-side with the
-- service role, so they keep working. A user inserting their first
-- profile row gets 'free' whatever they send; a user updating plan
-- to a different value is rejected.
create or replace function public.cd_guard_profile_plan()
returns trigger
language plpgsql
as $$
begin
  if public.cd_is_privileged() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.plan := 'free';
    return new;
  end if;
  if new.plan is distinct from old.plan then
    raise exception 'Plan can only be changed by the Swinfosystems admin.';
  end if;
  return new;
end;
$$;

drop trigger if exists cd_guard_profile_plan on public.cd_profiles;
create trigger cd_guard_profile_plan
  before insert or update on public.cd_profiles
  for each row execute function public.cd_guard_profile_plan();

-- ── 2. cd_support_tickets: owner cannot fake admin outcomes ───────
-- App flows checked: clients INSERT tickets (status defaults to
-- 'open', admin_reply defaults to '') and, after replying in the
-- thread, UPDATE status back to 'open' (support/page.tsx). Nothing
-- else. So: on insert force status='open' and admin_reply='';
-- on update the owner may only move status TO 'open' and may never
-- change admin_reply. Admin actions use the service role.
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
  if new.status is distinct from old.status and new.status <> 'open' then
    raise exception 'Only the Swinfosystems team can change ticket status.';
  end if;
  return new;
end;
$$;

drop trigger if exists cd_guard_ticket on public.cd_support_tickets;
create trigger cd_guard_ticket
  before insert or update on public.cd_support_tickets
  for each row execute function public.cd_guard_ticket();

-- ── 3. cd_ticket_messages: reply only on your own ticket ──────────
-- The old insert policy checked user_id = auth.uid() and
-- sender_type = 'user', but not that ticket_id belongs to the
-- caller — a user could post into another user's thread (with
-- their own user_id on the row). Add the ownership existence check.
drop policy if exists "cd_ticket_messages owner reply" on public.cd_ticket_messages;
create policy "cd_ticket_messages owner reply" on public.cd_ticket_messages
  for insert to authenticated
  with check (
    auth.uid() = user_id
    and sender_type = 'user'
    and exists (
      select 1 from public.cd_support_tickets t
      where t.id = ticket_id and t.user_id = auth.uid()
    )
  );

-- ── 4. cd_smtp_credentials.password_enc: invisible to users ───────
-- All credential reads/writes that need the encrypted password now
-- go through API routes using the service role scoped by the
-- validated user_id (smtp POST, smtp/test, send-campaign). The
-- browser only ever lists SAFE_FIELDS (no password_enc). Revoke
-- the column from anon/authenticated entirely: no select (cannot
-- read even their own ciphertext for offline attack), no insert /
-- update (cannot plant a credential bypassing API host validation).
-- NOTE: PostgREST "select *" as authenticated will now error on
-- this table — the app never does that (list uses SAFE_FIELDS).
revoke select (password_enc) on public.cd_smtp_credentials from anon, authenticated;
revoke insert (password_enc) on public.cd_smtp_credentials from anon, authenticated;
revoke update (password_enc) on public.cd_smtp_credentials from anon, authenticated;

-- ── 5. Logs/usage/sends: owner select + insert only ───────────────
-- These are append-only records. Owners could previously UPDATE or
-- DELETE their own rows (e.g. wipe email-send history to reset the
-- monthly plan count, or forge usage). Service role is unaffected.
drop policy if exists cd_login_logs_owner on public.cd_login_logs;
drop policy if exists cd_login_logs_owner_select on public.cd_login_logs;
create policy cd_login_logs_owner_select on public.cd_login_logs
  for select to authenticated using (user_id = auth.uid());
drop policy if exists cd_login_logs_owner_insert on public.cd_login_logs;
create policy cd_login_logs_owner_insert on public.cd_login_logs
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists cd_usage_owner on public.cd_usage_events;
drop policy if exists cd_usage_owner_select on public.cd_usage_events;
create policy cd_usage_owner_select on public.cd_usage_events
  for select to authenticated using (user_id = auth.uid());
drop policy if exists cd_usage_owner_insert on public.cd_usage_events;
create policy cd_usage_owner_insert on public.cd_usage_events
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "cd_email_sends owner all" on public.cd_email_sends;
drop policy if exists cd_email_sends_owner_select on public.cd_email_sends;
create policy cd_email_sends_owner_select on public.cd_email_sends
  for select to authenticated using (user_id = auth.uid());
drop policy if exists cd_email_sends_owner_insert on public.cd_email_sends;
create policy cd_email_sends_owner_insert on public.cd_email_sends
  for insert to authenticated with check (user_id = auth.uid());

-- ── 6. Plan limits on cd_databases (direct-REST proof) ────────────
-- Mirrors CD_PLANS in src/lib/dashboard/client.ts:
--   free: 3 databases / 500 people
--   pro: 25 / 10,000 · business: 200 / 100,000
-- People = total rows across all the user's databases (jsonb array
-- length, not the row_count column a client could lie about; the
-- trigger also re-syncs row_count to the true length).
-- Service role bypasses (admin fixes / data support restores).
create or replace function public.cd_plan_limits(p_plan text)
returns table (max_databases int, max_people int)
language sql
immutable
as $$
  select case p_plan
           when 'pro' then 25
           when 'business' then 200
           else 3
         end,
         case p_plan
           when 'pro' then 10000
           when 'business' then 100000
           else 500
         end;
$$;

create or replace function public.cd_guard_database_limits()
returns trigger
language plpgsql
as $$
declare
  v_plan text;
  v_max_db int;
  v_max_people int;
  v_db_count int;
  v_other_people bigint;
  v_new_people int;
begin
  v_new_people := case
    when jsonb_typeof(new.rows) = 'array' then jsonb_array_length(new.rows)
    else 0
  end;
  new.row_count := v_new_people;

  if public.cd_is_privileged() then
    return new;
  end if;
  -- A rename/metadata edit on an existing database is not a limit
  -- event (legacy over-limit data must stay editable/removable).
  if tg_op = 'UPDATE' and new.rows is not distinct from old.rows
     and new.user_id is not distinct from old.user_id then
    return new;
  end if;

  select coalesce(plan, 'free') into v_plan
    from public.cd_profiles where id = new.user_id;
  v_plan := coalesce(v_plan, 'free');
  select max_databases, max_people into v_max_db, v_max_people
    from public.cd_plan_limits(v_plan);

  if tg_op = 'INSERT' then
    select count(*) into v_db_count
      from public.cd_databases where user_id = new.user_id;
    if v_db_count >= v_max_db then
      raise exception 'Your % plan allows % databases. Delete one or upgrade your plan.', v_plan, v_max_db;
    end if;
  end if;

  select coalesce(sum(
           case when jsonb_typeof(rows) = 'array'
                then jsonb_array_length(rows) else 0 end
         ), 0)
    into v_other_people
    from public.cd_databases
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

-- ═══════════════════════════════════════════════════════════════════
-- ROLLBACK (run only if something breaks; each block independent):
-- 1. drop trigger cd_guard_profile_plan on public.cd_profiles;
-- 2. drop trigger cd_guard_ticket on public.cd_support_tickets;
-- 3. Recreate the old ticket-messages insert policy without the
--    exists() check (see supabase/super-admin-batch2-schema.sql).
-- 4. grant select (password_enc), insert (password_enc),
--    update (password_enc) on public.cd_smtp_credentials
--    to authenticated;
-- 5. Drop the *_owner_select / *_owner_insert policies and recreate
--    the old "owner all" policies (dashboard-schema.sql /
--    dashboard-phase2-schema.sql).
-- 6. drop trigger cd_guard_database_limits on public.cd_databases;
-- Helper functions cd_is_privileged / cd_plan_limits and the guard
-- functions can be dropped once their triggers are gone.
-- ═══════════════════════════════════════════════════════════════════
