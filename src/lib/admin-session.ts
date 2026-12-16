/**
 * admin-session.ts — cookie session for the /admin dashboard.
 *
 * The dashboard is a single-operator tool (Sanket). Login is the same
 * admin secret as the API routes (src/lib/admin-auth.ts:
 * NEWSLETTER_ADMIN_SECRET, falling back to PUSH_TEST_ADMIN_SECRET).
 * The secret itself is NEVER stored in the cookie and NEVER reaches
 * the browser. The cookie is `<expiryUnixSeconds>.<hmac>` where the
 * HMAC-SHA256 is keyed with the admin secret over the expiry: the
 * expiry is enforced server-side (a stolen cookie dies at expiry
 * even if replayed with a forged Max-Age), and rotating the secret
 * invalidates every outstanding cookie. httpOnly, SameSite=strict,
 * path=/, Secure in production, 24h. (Old SHA-256-only cookies from
 * before this change no longer validate — log in once more.)
 *
 * Server components use `isAdminSession()` (next/headers cookies);
 * route handlers use `isAdminSessionRequest(req)` (NextRequest cookies).
 * The secret value lives only in Vercel env — never in git, never in a
 * reply, never in a log.
 */
import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
import { getAdminSecret } from './admin-auth';

export const ADMIN_SESSION_COOKIE = 'swalekhani-admin';
export const ADMIN_SESSION_MAX_AGE_SECONDS = 24 * 60 * 60; // 24 hours

function signExpiry(secret: string, expiry: number): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`swalekhani-admin-session:${expiry}`, 'utf8')
    .digest('hex');
}

/** Fresh cookie value: embedded expiry + HMAC signature. */
export function sessionTokenFor(secret: string): string {
  const expiry = Math.floor(Date.now() / 1000) + ADMIN_SESSION_MAX_AGE_SECONDS;
  return `${expiry}.${signExpiry(secret, expiry)}`;
}

/** True when `value` is an unexpired, correctly signed session token
 *  for the configured admin secret. Timing-safe comparison. */
export function isValidAdminSessionToken(value: string | undefined): boolean {
  if (!value) return false;
  const secret = getAdminSecret();
  if (!secret) return false;
  const match = /^(\d{1,12})\.([0-9a-f]{64})$/.exec(value);
  if (!match) return false;
  const expiry = Number(match[1]);
  if (!Number.isFinite(expiry) || expiry <= Math.floor(Date.now() / 1000)) return false;
  // Reject absurd far-future expiries even if somehow signed.
  if (expiry > Math.floor(Date.now() / 1000) + ADMIN_SESSION_MAX_AGE_SECONDS + 300) return false;
  const expected = Buffer.from(signExpiry(secret, expiry), 'utf8');
  const provided = Buffer.from(match[2], 'utf8');
  if (provided.length !== expected.length) return false;
  return crypto.timingSafeEqual(provided, expected);
}

/** Server-component check: does this request carry a valid admin cookie? */
export async function isAdminSession(): Promise<boolean> {
  const store = await cookies();
  return isValidAdminSessionToken(store.get(ADMIN_SESSION_COOKIE)?.value);
}

/** Route-handler check: does this request carry a valid admin cookie? */
export function isAdminSessionRequest(req: NextRequest): boolean {
  return isValidAdminSessionToken(req.cookies.get(ADMIN_SESSION_COOKIE)?.value);
}
