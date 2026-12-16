/**
 * push-endpoint.ts — Web Push subscription validation.
 * Endpoints are fetched server-side at broadcast time, so only the
 * real browser push services are accepted (SSRF defence); keys must
 * be well-formed base64url of the right lengths.
 */

const ALLOWED_HOSTS = new Set([
  'fcm.googleapis.com',
  'updates.push.services.mozilla.com',
  'web.push.apple.com',
]);

export function isAllowedPushEndpoint(endpoint: string): boolean {
  try {
    const url = new URL(endpoint);
    if (url.protocol !== 'https:' || url.username || url.password) return false;
    if (url.port && url.port !== '443') return false;
    const host = url.hostname.toLowerCase();
    return ALLOWED_HOSTS.has(host) || host.endsWith('.notify.windows.com');
  } catch {
    return false;
  }
}

function b64uDecode(input: string): Buffer | null {
  if (!/^[A-Za-z0-9_-]+={0,2}$/.test(input)) return null;
  try {
    return Buffer.from(input.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  } catch {
    return null;
  }
}

/** p256dh: 65-byte uncompressed P-256 point. auth: >=16-byte secret. */
export function isValidPushKeys(p256dh: string, auth: string): boolean {
  if (p256dh.length > 200 || auth.length > 100) return false;
  const pub = b64uDecode(p256dh);
  const secret = b64uDecode(auth);
  return Boolean(
    pub && pub.length === 65 && pub[0] === 0x04 &&
    secret && secret.length >= 16 && secret.length <= 64,
  );
}

/** Same-origin path only — rejects //host, /\host, whitespace and
 *  control characters (open-redirect / phishing via notification). */
export function isSafePushUrl(url: string): boolean {
  return (
    url.startsWith('/') &&
    !url.startsWith('//') &&
    !url.startsWith('/\\') &&
    !/[\s\u0000-\u001f\u007f]/.test(url)
  );
}
