/**
 * Strict email validation shared by auth forms (login, signup,
 * forgot-password, resend confirmation).
 *
 * Deliberately stricter than RFC 5322: quotes, spaces, semicolons,
 * comment/angle brackets, backslashes and SQL comment sequences
 * ("--") are rejected before anything is sent to the auth server.
 * Real addresses used by our customers (letters, digits, dot,
 * underscore, plus-tag, single hyphens) all pass.
 */

export const INVALID_EMAIL_MESSAGE =
  'That email address does not look right. Check it and try again — for example name@example.com.';

// Local part: letters/digits plus . _ % + - (no quotes, no spaces).
const LOCAL_RE = /^[A-Za-z0-9._%+-]+$/;
// One domain label: letters/digits, single hyphens inside only.
const LABEL_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/;
const TLD_RE = /^[A-Za-z]{2,}$/;

/** Returns the cleaned (trimmed, lower-cased) email, or null if invalid. */
export function validateEmailAddress(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  if (!email || email.length > 254) return null;
  // Reject whitespace anywhere inside, quotes, semicolons, angle
  // brackets, backslash, control chars and SQL comment sequences.
  if (/[\s'"`;<>\\(),:[\]\u0000-\u001f\u007f]/.test(email)) return null;
  if (email.includes('--')) return null;

  const parts = email.split('@');
  if (parts.length !== 2) return null;
  const [local, domain] = parts;
  if (!local || local.length > 64 || !LOCAL_RE.test(local)) return null;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return null;

  if (!domain || domain.length > 253 || !domain.includes('.')) return null;
  const labels = domain.split('.');
  if (labels.some((label) => !label || label.length > 63 || !LABEL_RE.test(label))) return null;
  if (!TLD_RE.test(labels[labels.length - 1])) return null;

  return email;
}

export function isStrictEmail(raw: string): boolean {
  return validateEmailAddress(raw) !== null;
}
