/**
 * POST /api/newsletter/unsubscribe — one-click unsubscribe, no login.
 *
 * Body: { email: string, token: string }
 * The token is the per-subscriber token issued at signup and printed in
 * every newsletter footer. It can only unsubscribe this one email address
 * — it cannot read, change, or re-subscribe anything. A wrong token or an
 * unknown email returns 404 without saying which one, so the endpoint
 * cannot be used to probe who is subscribed.
 */
import { NextRequest, NextResponse } from 'next/server';
import { isValidEmail, normalizeEmail, rateLimit, unsubscribeNewsletter } from '@/lib/subscriptions';

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!rateLimit(`unsubscribe:${ip}`, 10, 10 * 60 * 1000)) {
    return NextResponse.json(
      { ok: false, error: 'Too many requests. Please try again later.' },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request.' }, { status: 400 });
  }

  const { email, token } = (body ?? {}) as { email?: unknown; token?: unknown };
  if (
    typeof email !== 'string' ||
    !isValidEmail(normalizeEmail(email)) ||
    typeof token !== 'string' ||
    token.length === 0
  ) {
    return NextResponse.json(
      { ok: false, error: 'This unsubscribe link is incomplete.' },
      { status: 400 },
    );
  }

  const result = await unsubscribeNewsletter(email, token);
  if (!result.ok) {
    return NextResponse.json(
      {
        ok: false,
        error:
          'This unsubscribe link is not valid any more — you may already be unsubscribed. If you keep getting our emails, write to advsanket01@gmail.com and we will remove you by hand.',
      },
      { status: 404 },
    );
  }

  return NextResponse.json({
    ok: true,
    message:
      result.reason === 'already'
        ? 'You were already unsubscribed — you will not get any more emails from us.'
        : 'You have been unsubscribed. You will not get any more emails from us. Sorry to see you go — you can re-subscribe any time.',
  });
}
