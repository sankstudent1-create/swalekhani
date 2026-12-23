/**
 * POST /api/payments/create-subscription — monthly autopay.
 * Body: {planId, extraBranches, extraUsers} (letter packs are
 * one-time only). Creates/reuses a Razorpay Plan for the exact
 * monthly total, then a Subscription for Checkout to authorise.
 * The plan activates on verify (first charge) and on the
 * subscription.activated / subscription.charged webhooks.
 */
import { apiError, requireDashboardUser } from '@/lib/dashboard/server';
import {
  createCustomer,
  createSubscription,
  ensureMonthlyPlan,
  intentNotes,
  pricePurchase,
  razorpayConfig,
  rememberCustomerId,
  upsertSubscriptionRow,
} from '@/lib/razorpay';
import { paymentsReady, readIntent } from '../shared';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const { userId, email } = await requireDashboardUser(req);
    const ready = await paymentsReady();
    if (ready.response) return ready.response;
    const db = ready.db;

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const intent = readIntent(body);
    if (intent.kind === 'letter_pack') {
      return Response.json(
        { error: 'Letter packs are a one-time payment, not a subscription.' },
        { status: 400 }
      );
    }
    const priced = pricePurchase({ ...intent, months: 1 });

    // One live autopay per account: a second subscription would
    // double-charge. Cancel the old one first (cancel-subscription).
    const { data: existing } = await db
      .from('cd_subscriptions')
      .select('razorpay_subscription_id, status')
      .eq('user_id', userId)
      .in('status', ['created', 'authenticated', 'active', 'pending', 'halted'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (existing && existing.status !== 'created') {
      return Response.json(
        {
          error:
            'You already have an active autopay subscription. Cancel it first, then subscribe to the new plan.',
          subscriptionId: existing.razorpay_subscription_id,
          status: existing.status,
        },
        { status: 409 }
      );
    }

    const { data: profile } = await db
      .from('cd_profiles')
      .select('full_name, phone, razorpay_customer_id')
      .eq('id', userId)
      .maybeSingle();
    if (!profile?.razorpay_customer_id) {
      const customerId = await createCustomer({
        name: profile?.full_name || undefined,
        email,
        contact: profile?.phone || undefined,
      });
      await rememberCustomerId(db, userId, customerId);
    }

    const razorpayPlanId = await ensureMonthlyPlan(
      db,
      priced.monthlyInr,
      priced.description
    );
    const subscription = await createSubscription({
      razorpayPlanId,
      notes: intentNotes(userId, priced),
    });
    if (!subscription.id) throw new Error('Razorpay did not return a subscription.');
    await upsertSubscriptionRow(db, userId, priced, {
      ...subscription,
      plan_id: razorpayPlanId,
    });

    const config = razorpayConfig();
    return Response.json({
      configured: true,
      mode: config.mode,
      keyId: config.keyId,
      subscriptionId: subscription.id,
      amountPaise: priced.monthlyInr * 100,
      amountInr: priced.monthlyInr,
      currency: 'INR',
      description: `${priced.description} — monthly autopay`,
      prefill: {
        name: profile?.full_name || '',
        email,
        contact: profile?.phone || '',
      },
    });
  } catch (err) {
    return apiError(err);
  }
}
