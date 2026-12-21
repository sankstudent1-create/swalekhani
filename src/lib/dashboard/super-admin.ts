/**
 * Super Admin gate — single source of truth, shared by
 * /api/super-admin (the real server gate, enforced on every action)
 * and /api/me/is-admin (sidebar visibility only; hiding the nav item
 * is never a substitute for the gate).
 *
 * SERVER-ONLY: import from route handlers / server code, never from
 * a client component.
 */

const ADMIN_EMAILS = new Set([
  'admin@swt.com',
  'advsanket01@gmail.com',
  'teamsanketwanve@gmail.com',
  'sanketwanveinfosystems@gmail.com',
]);

export interface SuperAdminCandidate {
  email: string;
  userId: string;
  emailConfirmedAt: string | null;
}

/**
 * Why the candidate fails the gate, or null when they pass.
 * Check order is deliberate and matches the original requireAdmin:
 * allowlist first, then confirmed email, then the optional ID list.
 */
export function superAdminGateFailure(
  user: SuperAdminCandidate
): 'not-admin' | 'unconfirmed' | null {
  if (!ADMIN_EMAILS.has(user.email.toLowerCase())) return 'not-admin';
  // The admin gate is an email allowlist, so the email must be
  // proven owned: an unconfirmed account that merely typed an
  // admin address at signup must not pass. (If this locks Sanket
  // out, the admin account's email needs confirming in Supabase
  // Auth — see the security report. Fail closed on purpose.)
  if (!user.emailConfirmedAt) return 'unconfirmed';
  // Optional stronger gate: SUPER_ADMIN_USER_IDS (comma-separated
  // auth user UUIDs). When set, the user ID must also be listed.
  const allowedIds = (process.env.SUPER_ADMIN_USER_IDS || '')
    .split(',')
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean);
  if (allowedIds.length && !allowedIds.includes(user.userId.toLowerCase())) {
    return 'not-admin';
  }
  return null;
}

export function isSuperAdminUser(user: SuperAdminCandidate): boolean {
  return superAdminGateFailure(user) === null;
}

/** Allowlist membership only (e.g. admin accounts cannot be suspended). */
export function isSuperAdminEmail(email: string): boolean {
  return ADMIN_EMAILS.has(email.toLowerCase());
}
