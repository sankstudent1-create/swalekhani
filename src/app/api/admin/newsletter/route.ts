/**
 * POST /api/admin/newsletter — newsletter composer action for /admin.
 *
 * Cookie-gated (the admin session cookie, see src/lib/admin-session.ts).
 * Forwards to the real sender POST /api/newsletter/send with the admin
 * secret as a Bearer token, so all of that route's rules still apply:
 * subscribed-only recipients, per-reader unsubscribe footer, 500 max,
 * 2 sends / hour, 503 while SMTP is not configured.
 *
 * Body: { subject: string, body: string, dryRun?: boolean }
 * dryRun: true sends nothing — it reports how many subscribed readers
 * would get the mail. The dashboard never sends a real newsletter
 * without the operator pressing Send and confirming.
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
  const { subject, body: text, dryRun } = (body ?? {}) as {
    subject?: unknown;
    body?: unknown;
    dryRun?: unknown;
  };
  if (typeof subject !== 'string' || subject.trim().length === 0) {
    return NextResponse.json({ ok: false, error: 'Give a subject.' }, { status: 400 });
  }
  if (typeof text !== 'string' || text.trim().length === 0) {
    return NextResponse.json({ ok: false, error: 'Give a body.' }, { status: 400 });
  }

  const secret = getAdminSecret();
  if (!secret) {
    return NextResponse.json({ ok: false, error: 'Admin secret is not configured.' }, { status: 503 });
  }

  // Forward to the real sender on this same deployment. Its own gate,
  // validation, rate limit and SMTP checks all still apply.
  const url = new URL('/api/newsletter/send', req.url);
  let upstream: Response;
  try {
    upstream = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${secret}`,
      },
      body: JSON.stringify({ subject, body: text, dryRun: dryRun === true }),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: `Could not reach the newsletter sender: ${err instanceof Error ? err.message : 'network error'}` },
      { status: 502 },
    );
  }
  const data = await upstream.json().catch(() => ({ ok: false, error: 'Bad response from the newsletter sender.' }));
  return NextResponse.json(data, { status: upstream.status });
}
