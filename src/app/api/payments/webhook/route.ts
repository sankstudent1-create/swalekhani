/**
 * POST /api/payments/webhook — Razorpay webhook (no user auth;
 * authenticity = HMAC signature over the RAW body with
 * RAZORPAY_WEBHOOK_SECRET). Configure in Razorpay Dashboard →
 * Settings → Webhooks:
 *   URL:    https://swalekhani.swinfosystems.tech/api/payments/webhook
 *   Events: subscription.activated, subscription.charged,
 *           subscription.cancelled, subscription.halted,
 *           subscription.completed, subscription.paused,
 *           subscription.resumed, payment.captured, payment.failed
 *
 * Idempotent by razorpay_payment_id / razorpay_subscription_id and
 * the cd_payments.applied_at claim, so Razorpay retries and the
 * verify route racing a webhook never double-apply. On
 * cancel/halt/complete the plan is kept until current_end
 * (plan_expires_at is set to it); downgrade after expiry is the
 * existing plan-expiry handling, not done here.
 */
import { serviceClient } from '@/lib/dashboard/server';
import {
  activatePurchase,
  applyPaymentRow,
  fetchSubscription,
  insertPaymentRow,
  isAddonNotes,
  syncAddonLimits,
  parseIntentNotes,
  parseWebhookEvent,
  pricePurchase,
  razorpayConfig,
  rememberCustomerId,
  upsertSubscriptionRow,
  verifyWebhookSignature,
  type PaymentRow,
  type PricedPurchase,
  type RazorpayEntity,
} from '@/lib/razorpay';
import type { SupabaseClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

const PAYMENT_COLS =
  'id, user_id, kind, plan_id, extra_branches, extra_users, months, letter_packs, amount_paise, status, razorpay_order_id, razorpay_payment_id, razorpay_subscription_id, applied_at, created_at, notes';

interface SubRow {
  user_id: string;
  plan_id: string | null;
  extra_branches: number;
  extra_users: number;
  current_end: string | null;
  notes?: Record<string, unknown> | null;
}

async function subscriptionContext(
  db: SupabaseClient,
  sub: RazorpayEntity
): Promise<{ userId: string; priced: PricedPurchase } | null> {
  const parsed = parseIntentNotes(sub.notes);
  if (parsed) return parsed;
  if (!sub.id) return null;
  const { data } = await db
    .from('cd_subscriptions')
    .select('user_id, plan_id, extra_branches, extra_users, current_end, notes')
    .eq('razorpay_subscription_id', sub.id)
    .maybeSingle();
  const row = data as SubRow | null;
  if (!row) return null;
  const fromRowNotes = parseIntentNotes(row.notes);
  if (fromRowNotes) return fromRowNotes;
  if (!row.plan_id) return null;
  return {
    userId: row.user_id,
    priced: pricePurchase({
      kind: 'plan',
      planId: row.plan_id,
      extraBranches: row.extra_branches,
      extraUsers: row.extra_users,
      months: 1,
    }),
  };
}

/** Record + apply a subscription charge exactly once. */
async function applySubscriptionCharge(
  db: SupabaseClient,
  userId: string,
  priced: PricedPurchase,
  sub: RazorpayEntity,
  payment: RazorpayEntity
): Promise<void> {
  const expiresAt = sub.current_end
    ? new Date(sub.current_end * 1000).toISOString()
    : null;
  if (!payment.id) {
    await activatePurchase(db, userId, priced, { expiresAt });
    return;
  }
  const { data: inserted } = await insertPaymentRow(db, {
    user_id: userId,
    kind: priced.kind,
    plan_id: priced.planId,
    addon_type: priced.addonType,
    addon_qty: priced.addonQty,
    extra_branches: priced.extraBranches,
    extra_users: priced.extraUsers,
    months: 1,
    letter_packs: 0,
    amount_paise: payment.amount ?? priced.monthlyInr * 100,
    currency: payment.currency || 'INR',
    status: 'created',
    razorpay_order_id: payment.order_id ?? null,
    razorpay_payment_id: payment.id,
    razorpay_subscription_id: sub.id ?? payment.subscription_id ?? null,
    method: payment.method ?? null,
    email: payment.email ?? null,
    contact: payment.contact ?? null,
    notes: sub.notes ?? {},
  });
  let row = inserted as PaymentRow | null;
  if (!row) {
    const { data: existing } = await db
      .from('cd_payments')
      .select(PAYMENT_COLS)
      .eq('razorpay_payment_id', payment.id)
      .maybeSingle();
    row = existing as PaymentRow | null;
  }
  if (row) {
    await applyPaymentRow(db, row, payment, { expiresAt });
  } else {
    // Phase-15 tables missing but money taken: still activate.
    await activatePurchase(db, userId, priced, { expiresAt });
  }
}

/** Keep the plan until period end: stamp plan_expires_at. */
async function keepUntilPeriodEnd(
  db: SupabaseClient,
  userId: string,
  sub: RazorpayEntity
): Promise<void> {
  if (!sub.current_end) return;
  const end = new Date(sub.current_end * 1000);
  if (end.getTime() <= Date.now()) return;
  await db
    .from('cd_profiles')
    .update({ plan_expires_at: end.toISOString() })
    .eq('id', userId);
}

export async function POST(req: Request) {
  const config = razorpayConfig();
  if (!config.configured || !config.webhookConfigured) {
    return Response.json(
      { configured: false, error: 'Payments webhook is not configured yet.' },
      { status: 503 }
    );
  }
  const rawBody = await req.text();
  const signature = req.headers.get('x-razorpay-signature') || '';
  if (!verifyWebhookSignature(rawBody, signature)) {
    return Response.json({ error: 'Invalid webhook signature.' }, { status: 400 });
  }

  let parsed;
  try {
    parsed = parseWebhookEvent(rawBody);
  } catch {
    return Response.json({ error: 'Invalid webhook payload.' }, { status: 400 });
  }
  const { event, payment, subscription } = parsed;
  const db = serviceClient();

  try {
    if (event.startsWith('subscription.') && subscription?.id) {
      const ctx = await subscriptionContext(db, subscription);
      if (!ctx) {
        // Not one of ours (or pre-migration with no notes): ack so
        // Razorpay stops retrying an event we can never apply.
        console.error('[payments webhook] unknown subscription', subscription.id, event);
        return Response.json({ ok: true, event, handled: false });
      }
      await upsertSubscriptionRow(db, ctx.userId, ctx.priced, subscription).catch(
        (err) => console.error('[payments webhook] subscription upsert', err)
      );
      if (payment?.customer_id) {
        await rememberCustomerId(db, ctx.userId, payment.customer_id).catch(() => {});
      }
      switch (event) {
        case 'subscription.activated':
        case 'subscription.resumed': {
          const expiresAt = subscription.current_end
            ? new Date(subscription.current_end * 1000).toISOString()
            : null;
          await activatePurchase(db, ctx.userId, ctx.priced, { expiresAt });
          break;
        }
        case 'subscription.charged':
          if (payment) {
            await applySubscriptionCharge(db, ctx.userId, ctx.priced, subscription, payment);
          }
          break;
        case 'subscription.cancelled':
        case 'subscription.halted':
        case 'subscription.completed':
        case 'subscription.paused':
          if (ctx.priced.kind === 'addon' || isAddonNotes(subscription.notes)) {
            // Add-on only: base plan expiry untouched. Limits
            // recompute — add-on counts till current_end, then drops.
            await syncAddonLimits(db, ctx.userId).catch(() => {});
          } else {
            await keepUntilPeriodEnd(db, ctx.userId, subscription);
          }
          break;
        default:
          break; // authenticated/pending/updated: mirror row only
      }
      return Response.json({ ok: true, event, handled: true });
    }

    if (event === 'payment.captured' && payment?.id) {
      if (payment.subscription_id) {
        const sub =
          subscription ?? (await fetchSubscription(payment.subscription_id));
        const ctx = await subscriptionContext(db, sub);
        if (ctx) {
          await upsertSubscriptionRow(db, ctx.userId, ctx.priced, sub).catch(() => {});
          await applySubscriptionCharge(db, ctx.userId, ctx.priced, sub, payment);
          return Response.json({ ok: true, event, handled: true });
        }
        return Response.json({ ok: true, event, handled: false });
      }
      if (payment.order_id) {
        const { data: row } = await db
          .from('cd_payments')
          .select(PAYMENT_COLS)
          .eq('razorpay_order_id', payment.order_id)
          .maybeSingle();
        if (row) {
          await applyPaymentRow(db, row as PaymentRow, payment);
          return Response.json({ ok: true, event, handled: true });
        }
        const fromNotes = parseIntentNotes(payment.notes);
        if (fromNotes && payment.amount === fromNotes.priced.amountPaise) {
          await insertPaymentRow(db, {
            user_id: fromNotes.userId,
            kind: fromNotes.priced.kind,
            plan_id: fromNotes.priced.planId,
            addon_type: fromNotes.priced.addonType,
            addon_qty: fromNotes.priced.addonQty,
            extra_branches: fromNotes.priced.extraBranches,
            extra_users: fromNotes.priced.extraUsers,
            months: fromNotes.priced.months,
            letter_packs: fromNotes.priced.letterPacks,
            amount_paise: fromNotes.priced.amountPaise,
            currency: 'INR',
            status: 'paid',
            razorpay_order_id: payment.order_id,
            razorpay_payment_id: payment.id,
            method: payment.method ?? null,
            notes: payment.notes ?? {},
            applied_at: new Date().toISOString(),
          }).catch(() => {});
          await activatePurchase(db, fromNotes.userId, fromNotes.priced);
          return Response.json({ ok: true, event, handled: true });
        }
      }
      return Response.json({ ok: true, event, handled: false });
    }

    if (event === 'payment.failed' && payment?.order_id) {
      await db
        .from('cd_payments')
        .update({ status: 'failed', updated_at: new Date().toISOString() })
        .eq('razorpay_order_id', payment.order_id)
        .is('applied_at', null);
      return Response.json({ ok: true, event, handled: true });
    }

    return Response.json({ ok: true, event, handled: false });
  } catch (err) {
    // 500 → Razorpay retries with backoff; idempotency makes the
    // retry safe. Never ack a charge we failed to apply.
    console.error('[payments webhook]', event, err);
    return Response.json({ error: 'Webhook processing failed.' }, { status: 500 });
  }
}
