/**
 * POST /api/newsletter — subscribe to the Swalekhani newsletter.
 *
 * Body: { email: string, consent: true, source?: string }
 * - `consent` MUST be true: the signup form has an explicit checkbox and
 *   the API refuses a signup without it. No silent signups.
 * - Stores only: email, consent timestamp, unsubscribe token. See
 *   src/lib/subscriptions.ts for the store and its honest limits.
 * - Double opt-in is NOT required (Sanket's call): the on-screen
 *   confirmation is the confirmation.
 * - SECURITY: the unsubscribe token is NEVER returned by this route
 *   (anyone can type someone else's email here). The unsubscribe
 *   link travels only inside newsletter emails. An address that is
 *   already subscribed — or previously unsubscribed — gets the same
 *   generic reply with no state change, so the form can neither
 *   probe membership nor undo someone's unsubscribe.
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

  // Oversized body → clean 400, never a 500 from the JSON parser.
  const contentLength = Number(req.headers.get('content-length') || 0);
  if (contentLength > 4096) {
    return NextResponse.json({ ok: false, error: 'Invalid request.' }, { status: 400 });
  }
  let body: unknown;
  try {
    const text = await req.text();
    if (text.length > 4096) {
      return NextResponse.json({ ok: false, error: 'Invalid request.' }, { status: 400 });
    }
    body = JSON.parse(text);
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

  // Source is a short internal label ("footer", "newsletter-signup"):
  // bound its length and charset before it reaches the database.
  const cleanSource =
    typeof source === 'string' && /^[a-zA-Z0-9_-]{1,40}$/.test(source)
      ? source
      : undefined;

  try {
    await subscribeNewsletter(email, cleanSource);
  } catch (err) {
    console.error('[newsletter subscribe]', err);
    return NextResponse.json(
      { ok: false, error: 'Something went wrong. Please try again.' },
      { status: 500 },
    );
  }

  // Same generic reply for new, existing and previously-unsubscribed
  // addresses; no token, no membership signal.
  return NextResponse.json({
    ok: true,
    message:
      'Thank you. If this address is not already on the list, it is now subscribed — one short email a month, with a one-click unsubscribe link in every email.',
    email: normalizeEmail(email),
  });
}
