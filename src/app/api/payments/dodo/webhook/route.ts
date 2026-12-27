/**
 * POST /api/payments/dodo/webhook — Dodo Payments webhook.
 * Signature is verified by the SDK on the RAW body. Events are
 * idempotent by webhook-id (insert-first ledger): a redelivery is
 * acknowledged and never applied twice. Subscription events grant
 * or end entitlements; payment events are acknowledged only, since
 * subscription.active/renewed carry the entitlement change.
 */
import { serviceClient } from '@/lib/dashboard/server';
import { applyDodoSubscription, dodoClient, dodoConfig } from '@/lib/dodo';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const config = dodoConfig();
  if (!config.configured) {
    return Response.json({ configured: false }, { status: 503 });
  }
  const raw = await req.text();
  const headers: Record<string, string> = {};
  for (const name of ['webhook-id', 'webhook-signature', 'webhook-timestamp']) {
    const value = req.headers.get(name);
    if (value) headers[name] = value;
  }

  let event: { type: string; data: Record<string, unknown> };
  try {
    event = dodoClient().webhooks.unwrap(raw, { headers }) as unknown as typeof event;
  } catch {
    return Response.json({ error: 'Invalid webhook signature.' }, { status: 401 });
  }

  const eventId = headers['webhook-id'] || '';
  if (!eventId) {
    return Response.json({ error: 'Missing webhook-id.' }, { status: 400 });
  }

  const db = serviceClient();
  const { error: ledgerError } = await db.from('cd_intl_webhook_events').insert({
    event_id: eventId,
    provider: 'dodo',
    event_type: event.type,
    payload: event as unknown as Record<string, unknown>,
  });
  if (ledgerError) {
    // Unique violation = redelivery of an already-recorded event.
    if ((ledgerError as { code?: string }).code === '23505') {
      return Response.json({ received: true, duplicate: true });
    }
    console.error('[dodo webhook] ledger insert failed', ledgerError);
    return Response.json({ error: 'Could not record event.' }, { status: 500 });
  }

  try {
    if (event.type.startsWith('subscription.')) {
      await applyDodoSubscription(
        db,
        event.type,
        event.data as unknown as Parameters<typeof applyDodoSubscription>[2]
      );
    }
    await db
      .from('cd_intl_webhook_events')
      .update({ processed_at: new Date().toISOString() })
      .eq('event_id', eventId);
    return Response.json({ received: true });
  } catch (err) {
    // Remove the ledger row so Dodo's retry can apply the event.
    await db.from('cd_intl_webhook_events').delete().eq('event_id', eventId);
    console.error('[dodo webhook] apply failed', event.type, err);
    return Response.json({ error: 'Could not apply event.' }, { status: 500 });
  }
}
