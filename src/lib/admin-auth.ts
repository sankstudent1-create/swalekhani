/**
 * admin-auth.ts — the shared admin-secret gate for Swalekhani admin routes.
 *
 * SAME PATTERN AS /api/push/test (commit 70993b2): the caller sends
 * `Authorization: Bearer <secret>`, compared in constant time against an
 * env var. Fails closed when the secret is missing (callers answer 503),
 * 401 for a missing or wrong header.
 *
 * WHICH SECRET: `NEWSLETTER_ADMIN_SECRET` when set, otherwise the shared
 * `PUSH_TEST_ADMIN_SECRET` (already set in Vercel, preview + production).
 * One shared admin secret for a single-operator site; setting
 * NEWSLETTER_ADMIN_SECRET later gives a route its own secret without a
 * code change.
 *
 * The secret value lives only in Vercel env — never in git, never in a
 * reply, never in a log.
 */
import crypto from 'node:crypto';

/** The admin secret in force, or undefined when none is configured. */
export function getAdminSecret(): string | undefined {
  return (
    process.env.NEWSLETTER_ADMIN_SECRET ||
    process.env.PUSH_TEST_ADMIN_SECRET ||
    undefined
  );
}

/**
 * True when the request carries the admin secret as
 * `Authorization: Bearer <secret>`. False for a missing header, a wrong
 * secret, and a missing env var alike — callers must not distinguish
 * those cases in their reply (except the 503 for "not configured").
 */
export function isAdminRequest(req: Request): boolean {
  const secret = getAdminSecret();
  if (!secret) return false;
  const header = req.headers.get('authorization') ?? '';
  const match = /^Bearer\s+(.+)$/.exec(header);
  if (!match) return false;
  const provided = Buffer.from(match[1]);
  const expected = Buffer.from(secret);
  if (provided.length !== expected.length) return false;
  return crypto.timingSafeEqual(provided, expected);
}
