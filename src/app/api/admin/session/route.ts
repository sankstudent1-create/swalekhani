/**
 * POST /api/admin/session — log in to the /admin dashboard.
 *
 * Body: { secret: string } — the admin secret (NEWSLETTER_ADMIN_SECRET,
 * falling back to PUSH_TEST_ADMIN_SECRET; see src/lib/admin-auth.ts).
 * On success sets an httpOnly, SameSite=strict session cookie holding
 * only the SHA-256 of the secret (see src/lib/admin-session.ts) — the
 * secret itself never comes back to the browser.
 *
 * DELETE /api/admin/session — log out (clears the cookie).
 *
 * Responses: 200 — logged in / out. 401 — wrong secret. 429 — too many
 * login attempts. 503 — admin secret not configured server-side.
 */
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { getAdminSecret } from '@/lib/admin-auth';
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_MAX_AGE_SECONDS,
  sessionTokenFor,
} from '@/lib/admin-session';
import { rateLimit } from '@/lib/subscriptions';

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';

  const secret = getAdminSecret();
  if (!secret) {
    return NextResponse.json(
      {
        ok: false,
        error:
          'Admin secret is not configured. Set NEWSLETTER_ADMIN_SECRET (or PUSH_TEST_ADMIN_SECRET) in Vercel env.',
      },
      { status: 503 },
    );
  }

  if (!rateLimit(`admin-login:${ip}`, 5, 10 * 60 * 1000)) {
    return NextResponse.json(
      { ok: false, error: 'Too many login attempts. Try again in a few minutes.' },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request.' }, { status: 400 });
  }
  const provided = (body as { secret?: unknown } | null)?.secret;
  if (typeof provided !== 'string' || provided.length === 0) {
    return NextResponse.json({ ok: false, error: 'Give the admin secret.' }, { status: 400 });
  }

  const providedBuf = Buffer.from(provided);
  const expectedBuf = Buffer.from(secret);
  const ok =
    providedBuf.length === expectedBuf.length &&
    crypto.timingSafeEqual(providedBuf, expectedBuf);
  if (!ok) {
    return NextResponse.json({ ok: false, error: 'Wrong admin secret.' }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true, message: 'Logged in.' });
  res.cookies.set(ADMIN_SESSION_COOKIE, sessionTokenFor(secret), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: ADMIN_SESSION_MAX_AGE_SECONDS,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true, message: 'Logged out.' });
  res.cookies.set(ADMIN_SESSION_COOKIE, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: 0,
  });
  return res;
}
