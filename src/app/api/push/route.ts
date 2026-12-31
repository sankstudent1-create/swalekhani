/**
 * /api/push — Web Push subscription storage.
 *
 * POST   — save a browser push subscription.
 *          Body: { subscription: { endpoint, keys: { p256dh, auth } } }
 *          Returns { ok, id } where `id` is the visible subscription ID
 *          (e.g. "push_a1b2c3d4") shown to the user in PushSettings so they
 *          can see exactly what is stored about them.
 * DELETE — remove a subscription entirely.
 *          Body: { id?: string, endpoint?: string } (either one is enough)
 *          Also called by the browser when the user turns notifications off.
 *
 * A push subscription is just an endpoint URL plus the two keys the
 * browser generated for it. We store nothing else about the user — no
 * name, no email, no IP. Deleting the record means we can no longer push
 * to that browser at all.
 *
 * VAPID keys are NOT needed to store a subscription — only to SEND a push
 * (see /api/push/test). The public key is sent to the browser by the
 * PushSettings component from NEXT_PUBLIC_VAPID_PUBLIC_KEY.
 */
import { NextRequest, NextResponse } from 'next/server';
import {
  deletePushSubscription,
  findPushSubscription,
  rateLimit,
  savePushSubscription,
} from '@/lib/subscriptions';
import { isAllowedPushEndpoint, isValidPushKeys } from '@/lib/security/push-endpoint';

interface PushSubscriptionJson {
  endpoint?: unknown;
  keys?: { p256dh?: unknown; auth?: unknown };
}

function parseSubscription(body: unknown): {
  endpoint: string;
  p256dh: string;
  auth: string;
} | null {
  const sub = (body as { subscription?: unknown })?.subscription as
    | PushSubscriptionJson
    | undefined;
  if (!sub) return null;
  if (typeof sub.endpoint !== 'string' || sub.endpoint.length > 1000) return null;
  if (!isAllowedPushEndpoint(sub.endpoint)) return null;
  const p256dh = sub.keys?.p256dh;
  const auth = sub.keys?.auth;
  if (typeof p256dh !== 'string' || typeof auth !== 'string') return null;
  if (!isValidPushKeys(p256dh, auth)) return null;
  return { endpoint: sub.endpoint, p256dh, auth };
}

export async function GET(req: NextRequest) {
  // Look up a subscription the caller's own browser already holds, so
  // PushSettings can show its visible ID (e.g. after the browser's own
  // storage was cleared). The caller must already know the full endpoint.
  const endpoint = req.nextUrl.searchParams.get('endpoint');
  if (!endpoint) {
    return NextResponse.json({ ok: false, error: 'Give an endpoint to look up.' }, { status: 400 });
  }
  try {
    const record = await findPushSubscription({ endpoint });
    if (!record) return NextResponse.json({ ok: true, subscribed: false });
    return NextResponse.json({ ok: true, subscribed: true, id: record.id });
  } catch {
    // Clean JSON only — never surface DB/internal error text.
    return NextResponse.json(
      { ok: false, error: 'Could not check notification status. Please try again.' },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!rateLimit(`push-sub:${ip}`, 10, 10 * 60 * 1000)) {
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

  const parsed = parseSubscription(body);
  if (!parsed) {
    return NextResponse.json(
      { ok: false, error: 'That push subscription is incomplete.' },
      { status: 400 },
    );
  }

  const record = await savePushSubscription({
    ...parsed,
    userAgent: req.headers.get('user-agent') ?? undefined,
  });
  return NextResponse.json({
    ok: true,
    id: record.id,
    message: 'Notifications are on. Your subscription ID is shown in Notification settings — keep it if you ever need to ask us to delete it.',
  });
}

export async function DELETE(req: NextRequest) {
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!rateLimit(`push-del:${ip}`, 10, 10 * 60 * 1000)) {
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
  const { id, endpoint } = (body ?? {}) as { id?: unknown; endpoint?: unknown };
  if (typeof id !== 'string' && typeof endpoint !== 'string') {
    return NextResponse.json(
      { ok: false, error: 'Give a subscription ID or an endpoint to delete.' },
      { status: 400 },
    );
  }
  const deleted = await deletePushSubscription({
    id: typeof id === 'string' ? id : undefined,
    endpoint: typeof endpoint === 'string' ? endpoint : undefined,
  });
  if (!deleted) {
    return NextResponse.json(
      { ok: false, error: 'No subscription with that ID was found — it may already be deleted.' },
      { status: 404 },
    );
  }
  return NextResponse.json({
    ok: true,
    message: 'Your push subscription has been deleted entirely. We can no longer send notifications to this browser.',
  });
}
