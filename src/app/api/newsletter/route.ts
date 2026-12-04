/**
 * POST /api/newsletter — subscribe to the Swalekhani newsletter.
 *
 * Body: { email: string, consent: true, source?: string }
 * - `consent` MUST be true: the signup form has an explicit checkbox and
 *   the API refuses a signup without it. No silent signups.
 * - Stores only: email, consent timestamp, unsubscribe token. See
 *   src/lib/subscriptions.ts for the store and its honest limits.
 * - Double opt-in is NOT required (Sanket's call): the on-screen
 *   confirmation is the confirmation. No confirmation email is sent —
 *   there is NO email sender in this repo yet (see
 *   docs/push-newsletter-setup.md). Until one is added, subscribers get
 *   nothing by email; the signup only records their consent.
 * - Rate-limited: 5 signups / 10 min per IP (best-effort, in-memory).
 */
import { NextRequest, NextResponse } from 'next/server';
import {
  isValidEmail,
  normalizeEmail,
  rateLimit,
  subscribeNewsletter,
} from '@/lib/subscriptions';

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!rateLimit(`newsletter:${ip}`, 5, 10 * 60 * 1000)) {
    return NextResponse.json(
      { ok: false, error: 'Too many signups from this address. Please try again later.' },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request.' }, { status: 400 });
  }

  const { email, consent, source } = (body ?? {}) as {
    email?: unknown;
    consent?: unknown;
    source?: unknown;
  };

  if (typeof email !== 'string' || !isValidEmail(normalizeEmail(email))) {
    return NextResponse.json(
      { ok: false, error: 'Please enter a valid email address.' },
      { status: 400 },
    );
  }
  if (consent !== true) {
    return NextResponse.json(
      {
        ok: false,
        error:
          'Please tick the consent checkbox — we only email people who explicitly ask us to.',
      },
      { status: 400 },
    );
  }

  const { record } = await subscribeNewsletter(
    email,
    typeof source === 'string' ? source : undefined,
  );

  // The token is returned so the signup confirmation can show the user
  // their own unsubscribe link. It is NOT an auth token — it only ever
  // unsubscribes this one email address.
  return NextResponse.json({
    ok: true,
    message:
      'You are subscribed. One short email a month — new letter templates and writing tips. Unsubscribe any time with one click.',
    email: record.email,
    unsubscribeUrl: `/unsubscribe?email=${encodeURIComponent(record.email)}&token=${record.token}`,
  });
}
