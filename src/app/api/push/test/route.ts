/**
 * POST /api/push/test — send one TEST push to a stored subscription.
 *
 * Body: { id: string } — the visible subscription ID from PushSettings.
 *
 * TEST-ONLY ROUTE. This exists so Sanket can prove, end to end, that
 * VAPID keys + the stored subscription + the service worker all work.
 * It is NOT a broadcast sender. It is gated by a shared admin secret:
 * callers must send `Authorization: Bearer <PUSH_TEST_ADMIN_SECRET>`
 * (env var, Preview + Production). Missing/wrong secret → 401; if the
 * secret itself is not configured server-side the route fails closed
 * with 503 rather than running open. Rate-limited to 3/hour per IP.
 * See docs/push-newsletter-setup.md.
 *
 * HOW IT SENDS (no new dependencies):
 * The push has NO message body — it is a "ping". That is deliberate:
 * sending a real payload needs AES-GCM message encryption (RFC 8291),
 * which this repo does not implement and should come from the standard
 * `web-push` package when real content pushes are needed. A ping is
 * enough to prove delivery: the service worker's `push` handler shows a
 * fixed "Test notification from Swalekhani" message when there is no data.
 * The ping itself is authenticated with VAPID (RFC 8292): a short-lived
 * ES256 JWT signed with VAPID_PRIVATE_KEY. Signing is done with Node's
 * built-in crypto — no keys are ever committed; they come only from env.
 *
 * Env vars required (names only — never commit values):
 *   NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT,
 *   PUSH_TEST_ADMIN_SECRET (the gate for this route)
 *
 * Responses:
 *   200 — push accepted by the push service (delivery to the device is
 *         then the push service's job; check the browser).
 *   404 — no subscription with that ID.
 *   410 — the push service says the subscription is expired/gone; the
 *         stored record is deleted automatically.
 *   503 — VAPID is not configured (lists which env vars are missing).
 */
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import {
  deletePushSubscription,
  findPushSubscription,
  rateLimit,
} from '@/lib/subscriptions';
import { isAllowedPushEndpoint } from '@/lib/security/push-endpoint';

// ── base64url helpers ────────────────────────────────────────────────────

function b64u(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64uDecode(input: string): Buffer {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(padded, 'base64');
}

// ── VAPID JWT (RFC 8292) ─────────────────────────────────────────────────

/**
 * Build a VAPID JWT for `audience` (the push endpoint's origin).
 * VAPID_PRIVATE_KEY is the base64url of the 32-byte P-256 private scalar;
 * NEXT_PUBLIC_VAPID_PUBLIC_KEY is the base64url of the 65-byte uncompressed
 * public point (0x04 || X || Y). Both come from env only.
 * Signing uses Node's built-in crypto with dsaEncoding 'ieee-p1363', which
 * produces the raw R||S signature a JWT needs directly — no DER parsing.
 * (Verified locally: the produced signature checks out against the
 * public key. Live delivery still needs real keys + a real browser
 * subscription — see docs/push-newsletter-setup.md.)
 */
function buildVapidJwt(audience: string, subject: string): { jwt: string } {
  const privateRaw = process.env.VAPID_PRIVATE_KEY;
  const publicRaw = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!privateRaw || !publicRaw) {
    throw new Error('VAPID keys are not configured.');
  }
  const pubPoint = b64uDecode(publicRaw);
  if (pubPoint.length !== 65 || pubPoint[0] !== 0x04) {
    throw new Error('NEXT_PUBLIC_VAPID_PUBLIC_KEY must be the base64url uncompressed P-256 point.');
  }
  const d = b64uDecode(privateRaw);
  if (d.length !== 32) {
    throw new Error('VAPID_PRIVATE_KEY must be the base64url 32-byte P-256 private key.');
  }
  const jwk = {
    kty: 'EC',
    crv: 'P-256',
    x: b64u(pubPoint.subarray(1, 33)),
    y: b64u(pubPoint.subarray(33, 65)),
    d: b64u(d),
  };
  const privateKey = crypto.createPrivateKey({ key: jwk, format: 'jwk' });

  const header = b64u(Buffer.from(JSON.stringify({ typ: 'vapid', alg: 'ES256' })));
  const payload = b64u(
    Buffer.from(
      JSON.stringify({
        aud: audience,
        exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60, // 12 hours
        sub: subject,
      }),
    ),
  );
  const signingInput = `${header}.${payload}`;
  const signature = crypto.sign('sha256', Buffer.from(signingInput), {
    key: privateKey,
    dsaEncoding: 'ieee-p1363',
  });
  return { jwt: `${signingInput}.${b64u(signature)}` };
}

// ── Admin gate ───────────────────────────────────────────────────────────
// Shared-secret gate: `Authorization: Bearer <PUSH_TEST_ADMIN_SECRET>`.
// Compared in constant time. Fails closed when the secret is missing.
function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.PUSH_TEST_ADMIN_SECRET;
  if (!secret) return false;
  const header = req.headers.get('authorization') ?? '';
  const match = /^Bearer\s+(.+)$/.exec(header);
  if (!match) return false;
  const provided = Buffer.from(match[1]);
  const expected = Buffer.from(secret);
  if (provided.length !== expected.length) return false;
  return crypto.timingSafeEqual(provided, expected);
}

// ── Route ────────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  if (!process.env.PUSH_TEST_ADMIN_SECRET) {
    return NextResponse.json(
      { ok: false, error: 'Push test is not configured yet (admin secret missing).' },
      { status: 503 },
    );
  }
  if (!isAuthorized(req)) {
    return NextResponse.json(
      { ok: false, error: 'Unauthorized. This test route requires the admin secret.' },
      { status: 401 },
    );
  }

  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!rateLimit(`push-test:${ip}`, 3, 60 * 60 * 1000)) {
    return NextResponse.json(
      { ok: false, error: 'Test pushes are limited to 3 per hour from one address.' },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request.' }, { status: 400 });
  }
  const { id } = (body ?? {}) as { id?: unknown };
  if (typeof id !== 'string' || !id) {
    return NextResponse.json(
      { ok: false, error: 'Give the subscription ID shown in Notification settings.' },
      { status: 400 },
    );
  }

  const missing = ['NEXT_PUBLIC_VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT'].filter(
    (name) => !process.env[name],
  );
  if (missing.length > 0) {
    return NextResponse.json(
      {
        ok: false,
        error: `Push is not configured yet. Missing env var(s): ${missing.join(', ')}. See docs/push-newsletter-setup.md.`,
      },
      { status: 503 },
    );
  }

  const record = await findPushSubscription({ id });
  if (!record) {
    return NextResponse.json(
      { ok: false, error: 'No push subscription with that ID was found.' },
      { status: 404 },
    );
  }

  if (!isAllowedPushEndpoint(record.endpoint)) {
    return NextResponse.json(
      { ok: false, error: 'The stored push endpoint is not an allowed push service.' },
      { status: 400 },
    );
  }
  let audience: string;
  try {
    audience = new URL(record.endpoint).origin;
  } catch {
    return NextResponse.json(
      { ok: false, error: 'The stored push endpoint is not a valid URL.' },
      { status: 400 },
    );
  }

  let jwt: string;
  try {
    ({ jwt } = buildVapidJwt(audience, process.env.VAPID_SUBJECT as string));
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Could not sign the push.' },
      { status: 500 },
    );
  }

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY as string;
  let res: Response;
  try {
    // No body: a ping. The service worker shows its fixed test message.
    res = await fetch(record.endpoint, {
      method: 'POST',
      headers: {
        Authorization: `vapid t=${jwt}, k=${publicKey}`,
        'Crypto-Key': `p256ecdsa=${publicKey}`,
        TTL: '60',
        Urgency: 'normal',
      },
      signal: AbortSignal.timeout(15_000),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: `Could not reach the push service: ${err instanceof Error ? err.message : 'network error'}`,
      },
      { status: 502 },
    );
  }

  if (res.status === 404 || res.status === 410) {
    // The browser unsubscribed or the subscription expired. Drop it so we
    // never push to a dead endpoint again.
    await deletePushSubscription({ id: record.id });
    return NextResponse.json(
      {
        ok: false,
        error:
          'The push service says this subscription is gone (expired or removed in the browser). It has been deleted from our records — please enable notifications again in Notification settings.',
      },
      { status: 410 },
    );
  }

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    return NextResponse.json(
      {
        ok: false,
        error: `The push service refused the test (HTTP ${res.status}). ${detail.slice(0, 200)}`,
      },
      { status: 502 },
    );
  }

  return NextResponse.json({
    ok: true,
    message:
      'Test push accepted by the push service. Check this browser — a “Test notification from Swalekhani” should appear. If nothing appears, the browser may be blocking notifications for this site.',
  });
}
