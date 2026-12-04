/**
 * admin-session.ts — cookie session for the /admin dashboard.
 *
 * The dashboard is a single-operator tool (Sanket). Login is the same
 * admin secret as the API routes (src/lib/admin-auth.ts:
 * NEWSLETTER_ADMIN_SECRET, falling back to PUSH_TEST_ADMIN_SECRET).
 * The secret itself is NEVER stored in the cookie and NEVER reaches the
 * browser: the cookie holds only the SHA-256 of the secret, httpOnly,
 * SameSite=strict, path=/, 24h. The server re-hashes the env secret and
 * compares in constant time.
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

/** The cookie value for a given secret: its SHA-256 hex digest. */
export function sessionTokenFor(secret: string): string {
  return crypto.createHash('sha256').update(secret, 'utf8').digest('hex');
}

/** True when `value` is the session token for the configured admin secret. */
export function isValidAdminSessionToken(value: string | undefined): boolean {
  if (!value) return false;
  const secret = getAdminSecret();
  if (!secret) return false;
  const expected = Buffer.from(sessionTokenFor(secret), 'utf8');
  const provided = Buffer.from(value, 'utf8');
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
