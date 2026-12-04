/**
 * POST /api/admin/push-test — push test action for /admin.
 *
 * Cookie-gated (the admin session cookie, see src/lib/admin-session.ts).
 * Forwards to the test sender POST /api/push/test with the admin secret
 * as a Bearer token, so all of that route's rules still apply: VAPID
 * ping only (no message body), 3 tests / hour, 404 for an unknown ID,
 * 410 + auto-delete when the push service says the subscription is gone.
 *
 * Body: { id: string } — the visible subscription ID from the dashboard
 * list (e.g. push_a1b2c3d4). Sends ONE test push to that one browser.
 */
import { NextRequest, NextResponse } from 'next/server';
import { getAdminSecret } from '@/lib/admin-auth';
import { isAdminSessionRequest } from '@/lib/admin-session';

export async function POST(req: NextRequest) {
  if (!isAdminSessionRequest(req)) {
    return NextResponse.json({ ok: false, error: 'Log in to the admin dashboard first.' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request.' }, { status: 400 });
  }
  const { id } = (body ?? {}) as { id?: unknown };
  if (typeof id !== 'string' || id.length === 0) {
    return NextResponse.json({ ok: false, error: 'Give a subscription ID.' }, { status: 400 });
  }

  const secret = getAdminSecret();
  if (!secret) {
    return NextResponse.json({ ok: false, error: 'Admin secret is not configured.' }, { status: 503 });
  }

  // Forward to the real test sender on this same deployment. Its own
  // gate, validation, rate limit and VAPID checks all still apply.
  const url = new URL('/api/push/test', req.url);
  let upstream: Response;
  try {
    upstream = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${secret}`,
      },
      body: JSON.stringify({ id }),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: `Could not reach the push test sender: ${err instanceof Error ? err.message : 'network error'}` },
      { status: 502 },
    );
  }
  const data = await upstream.json().catch(() => ({ ok: false, error: 'Bad response from the push test sender.' }));
  return NextResponse.json(data, { status: upstream.status });
}
