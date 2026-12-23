/**
 * POST /api/payments/create-order — one-time Razorpay payment.
 * Body: {kind:'plan'|'letter_pack', planId, extraBranches,
 *        extraUsers, months:1|6|12, letterPacks}
 * Amount is computed server-side (pricePurchase); any amount in
 * the body is ignored. Returns the order for Razorpay Checkout.
 * 503 {configured:false} until RAZORPAY_KEY_ID/SECRET are set;
 * 503 {migrated:false} until supabase/phase15 SQL is run.
 */
import { apiError, requireDashboardUser } from '@/lib/dashboard/server';
import {
  createCustomer,
  createOrder,
  insertPaymentRow,
  intentNotes,
  pricePurchase,
  razorpayConfig,
  rememberCustomerId,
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
    const priced = pricePurchase(readIntent(body));

    const { data: profile } = await db
      .from('cd_profiles')
      .select('full_name, phone, razorpay_customer_id, plan')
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

    if (
      priced.kind === 'addon' &&
      !['pro', 'business', 'multi_branch'].includes(String(profile?.plan || ''))
    ) {
      return Response.json(
        { error: 'Add-ons need a paid plan first. Choose Pro, Business or Multi-Branch, then add branches/users.' },
        { status: 400 }
      );
    }

    const order = await createOrder({
      amountPaise: priced.amountPaise,
      receipt: `sw_${userId.slice(0, 8)}_${Date.now().toString(36)}`,
      notes: intentNotes(userId, priced),
    });

    const { error } = await insertPaymentRow(db, {
      user_id: userId,
      kind: priced.kind,
      plan_id: priced.planId,
      addon_type: priced.addonType,
      addon_qty: priced.addonQty,
      extra_branches: priced.extraBranches,
      extra_users: priced.extraUsers,
      months: priced.months,
      letter_packs: priced.letterPacks,
      amount_paise: priced.amountPaise,
      currency: 'INR',
      status: 'created',
      razorpay_order_id: order.id,
      email,
      notes: intentNotes(userId, priced),
    });
    if (error) {
      // Do not open Checkout for an order we cannot record; the
      // unpaid Razorpay order simply expires.
      console.error('[payments] create-order insert failed', error);
      return Response.json(
        { error: 'Could not start the payment. Please try again.' },
        { status: 500 }
      );
    }

    const config = razorpayConfig();
    return Response.json({
      configured: true,
      mode: config.mode,
      keyId: config.keyId,
      orderId: order.id,
      amountPaise: priced.amountPaise,
      amountInr: priced.amountInr,
      currency: 'INR',
      description: priced.description,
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
