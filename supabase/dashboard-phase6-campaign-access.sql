-- ═══════════════════════════════════════════════════════════════════
-- Swalekhani — Phase 6 campaign access (2026-12-22)
-- Run ONCE in Supabase SQL editor (swremote). Idempotent / re-runnable.
-- Requires dashboard-phase5-security.sql (cd_member_access + team RLS).
--
-- Problem: a team member with only the 'campaigns' permission could
-- open Campaigns but saw an empty database list and empty sender
-- list, because cd_databases SELECT required 'databases' and
-- cd_communication_profiles SELECT required 'profiles'. Creating or
-- sending a letter needs both, read-only.
--
-- Fix: ADDITIONAL select-only policies. A member with 'campaigns'
-- permission may READ databases and communication profiles of their
-- allotted department(s). Insert/update/delete still require the
-- 'databases' / 'profiles' permission (phase-5 policies unchanged),
-- so campaign users can use, but never edit, owner data.
-- ═══════════════════════════════════════════════════════════════════

-- Databases: read-only for campaign members (department matched).
drop policy if exists cd_databases_campaigns_select on public.cd_databases;
create policy cd_databases_campaigns_select on public.cd_databases
  for select to authenticated
  using (public.cd_member_access(user_id, 'campaigns', department, false));

-- Communication profiles (sender): read-only for campaign members
-- (department matched).
drop policy if exists cd_communication_profiles_campaigns_select
  on public.cd_communication_profiles;
create policy cd_communication_profiles_campaigns_select
  on public.cd_communication_profiles
  for select to authenticated
  using (public.cd_member_access(user_id, 'campaigns', department, false));
