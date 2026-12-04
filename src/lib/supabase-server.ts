/**
 * supabase-server.ts — server-only Supabase client for Swalekhani.
 *
 * SERVER ROUTES ONLY. This module uses SUPABASE_SERVICE_ROLE_KEY, which
 * bypasses Row Level Security by design. It must NEVER be imported from
 * client components, and the key must NEVER appear in browser code or git.
 * The key lives only in Vercel env (see docs/push-newsletter-setup.md).
 *
 * The swalekhani_* tables have RLS enabled with NO policies for anon or
 * authenticated, so the anon key cannot read or write them at all — every
 * database call in this repo goes through this client, from a server route
 * that has already validated the input and applied its rate limit.
 *
 * Env vars (same names as the SW Commerce sister project):
 *   NEXT_PUBLIC_SUPABASE_URL  — shared swremote Supabase project URL
 *   SUPABASE_SERVICE_ROLE_KEY — server-only key (Vercel env, preview+prod)
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let server: SupabaseClient | null = null;

/**
 * Lazily create (and cache) the service-role client. Throws a plain-English
 * error when the env vars are missing so a misconfigured deploy fails
 * loudly instead of silently dropping subscriptions.
 */
export function getSupabaseServer(): SupabaseClient {
  if (server) return server;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error(
      'Supabase is not configured. Missing env var(s): ' +
        [
          !url ? 'NEXT_PUBLIC_SUPABASE_URL' : null,
          !serviceKey ? 'SUPABASE_SERVICE_ROLE_KEY' : null,
        ]
          .filter(Boolean)
          .join(', ') +
        '. See docs/push-newsletter-setup.md.',
    );
  }
  server = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return server;
}
