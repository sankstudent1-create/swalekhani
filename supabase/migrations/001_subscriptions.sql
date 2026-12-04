-- ============================================================================
-- Swalekhani — newsletter + push subscription store (Supabase / Postgres)
-- ============================================================================
-- Shared swremote Supabase project (same project as SWEcom swec_*,
-- SW Commerce swc_* and EduCore edu_* tables). Do NOT create a new project.
--
-- Replaces the local JSON-file store (src/lib/subscriptions.ts, workstream 4,
-- 2026-12-04). The JSON file was ephemeral on Vercel serverless (/tmp, not
-- shared between function instances) — subscribers could silently disappear.
--
-- HOW TO APPLY (one time, Supabase dashboard → SQL Editor → paste → Run):
--   This file is idempotent: CREATE TABLE IF NOT EXISTS + DROP POLICY IF
--   EXISTS, so re-running it is safe. It touches ONLY swalekhani_* tables.
--
-- ACCESS MODEL — deny-by-default, server-only:
--   * RLS is ENABLED on both tables and NO policy is created for anon or
--     authenticated. With RLS on and no policy, anon/authenticated get ZERO
--     rows and every write is rejected — the database enforces it, not the
--     app. (Same pattern as SWEcom schema.sql §5: "enabling RLS with no
--     policy denies ALL access".)
--   * The Next.js server routes use SUPABASE_SERVICE_ROLE_KEY, and the
--     service_role role BYPASSES RLS by design. The service key lives ONLY
--     in Vercel env (server routes) — NEVER in browser code, NEVER in git.
--   * There is deliberately no anon insert-only policy: unsubscribe needs
--     a token-checked UPDATE and push save needs an endpoint-keyed UPSERT,
--     neither of which anon RLS can scope safely. All access goes through
--     the server routes, which validate input + rate-limit first.
--
-- DATA STORED (and nothing more):
--   * Newsletter: email (lower-cased, PK), 48-hex unsubscribe token,
--     status subscribed|unsubscribed, consent timestamp, optional source,
--     unsubscribed timestamp. Unsubscribing KEEPS the row (do-not-email
--     list) so an old signup cannot re-add the person; re-subscribing
--     flips status back and records fresh consent, keeping the same token.
--   * Push: visible id 'push_<8 hex>', endpoint (unique), the browser's
--     p256dh/auth keys, created timestamp, browser user-agent. No name,
--     no email, no IP. Deleting removes the row entirely.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. TABLES (all prefixed swalekhani_)
-- ----------------------------------------------------------------------------

create table if not exists public.swalekhani_newsletter (
  email           text primary key,  -- lower-cased, trimmed
  token           text not null check (char_length(token) = 48),
  status          text not null default 'subscribed'
                  check (status in ('subscribed', 'unsubscribed')),
  consent_at      timestamptz not null,
  source          text,              -- where the signup came from, e.g. 'footer'
  unsubscribed_at timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
comment on table public.swalekhani_newsletter is
  'Swalekhani newsletter subscribers. Server-only via service_role; RLS denies anon/authenticated. Unsubscribe keeps the row as a do-not-email record.';

create table if not exists public.swalekhani_push_subscriptions (
  id         text primary key,  -- visible subscription ID, e.g. 'push_a1b2c3d4'
  endpoint   text not null unique,  -- push service URL from the browser
  p256dh     text not null,     -- base64url public key from the browser
  auth       text not null,     -- base64url auth secret from the browser
  created_at timestamptz not null default now(),
  user_agent text               -- browser UA at subscribe time (debugging only)
);
comment on table public.swalekhani_push_subscriptions is
  'Swalekhani Web Push subscriptions. Server-only via service_role; RLS denies anon/authenticated. Delete removes the row entirely.';

-- ----------------------------------------------------------------------------
-- 2. INDEXES
-- ----------------------------------------------------------------------------

create index if not exists idx_swalekhani_newsletter_status
  on public.swalekhani_newsletter (status);
create index if not exists idx_swalekhani_push_created
  on public.swalekhani_push_subscriptions (created_at desc);

-- ----------------------------------------------------------------------------
-- 3. updated_at maintenance (newsletter only; push rows are never updated
--    in place except for key rotation, which sets the columns explicitly)
-- ----------------------------------------------------------------------------

create or replace function public.swalekhani_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_swalekhani_newsletter_updated_at
  on public.swalekhani_newsletter;
create trigger trg_swalekhani_newsletter_updated_at
  before update on public.swalekhani_newsletter
  for each row execute function public.swalekhani_touch_updated_at();

-- ----------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY — deny-by-default, server-only
-- ----------------------------------------------------------------------------
-- RLS enabled, NO policies for anon/authenticated: those roles see zero
-- rows and cannot insert/update/delete. service_role bypasses RLS and is
-- the only writer, via the Next.js server routes (SUPABASE_SERVICE_ROLE_KEY
-- in Vercel env, never in client code or git).

alter table public.swalekhani_newsletter enable row level security;
alter table public.swalekhani_push_subscriptions enable row level security;

-- (No CREATE POLICY statements: that is the point. If a policy is ever
-- added here, it must be reviewed — an anon policy would expose subscriber
-- emails / push endpoints to anyone with the anon key.)
