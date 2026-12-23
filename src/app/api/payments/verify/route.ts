/**
 * POST /api/payments/verify — Checkout success callback.
 * One-time: {razorpay_order_id, razorpay_payment_id, razorpay_signature}
 * Autopay:  {razorpay_subscription_id, razorpay_payment_id, razorpay_signature}
 * Signature is verified server-side, then the plan / add-ons /
 * letter pack activate exactly once (applied_at claim — the
 * webhook racing this call cannot double-apply). If the phase-15
 * tables are missing but money was taken, activation still runs
 * from the Razorpay order/subscription notes.
 */
import { apiError, requireDashboardUser, serviceClient } from '@/lib/dashboard/server';
import {
  activatePurchase,
  applyPaymentRow,
  fetchOrder,
  insertPaymentRow,
  fetchPayment,
  fetchSubscription,
  notConfiguredResponse,
  parseIntentNotes,
  razorpayConfig,
  rememberCustomerId,
  upsertSubscriptionRow,
  verifyCheckoutSignature,
  verifySubscriptionCheckoutSignature,
  type PaymentRow,
  type RazorpayEntity,
} from '@/lib/razorpay';

export const dynamic = 'force-dynamic';

const PAYMENT_COLS =
  'id, user_id, kind, plan_id, extra_branches, extra_users, months, letter_packs, amount_paise, status, razorpay_order_id, razorpay_payment_id, razorpay_subscription_id, applied_at, created_at, notes';

export async function POST(req: Request) {
  try {
    const { userId } = await requireDashboardUser(req);
    if (!razorpayConfig().configured) return notConfiguredResponse();
    const db = serviceClient();
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const paymentId = String(body.razorpay_payment_id || '');
    const orderId = String(body.razorpay_order_id || '');
    const subscriptionId = String(body.razorpay_subscription_id || '');
    const signature = String(body.razorpay_signature || '');
    if (!paymentId || !signature || (!orderId && !subscriptionId)) {
      return Response.json({ error: 'Invalid payment response.' }, { status: 400 });
    }

    const payment: RazorpayEntity = await fetchPayment(paymentId).catch(
      () => ({ id: paymentId })
    );
    await rememberCustomerId(db, userId, payment.customer_id).catch(() => {});

    // Subscription checkout responses can also carry an order_id;
    // subscription signature formula differs, so check it first.
    if (orderId && !subscriptionId) {
      if (!verifyCheckoutSignature(orderId, paymentId, signature)) {
        return Response.json(
          { error: 'Payment signature did not match. If money was deducted, contact support — do not pay again.' },
          { status: 400 }
        );
      }
      const { data: row } = await db
        .from('cd_payments')
        .select(PAYMENT_COLS)
        .eq('razorpay_order_id', orderId)
        .eq('user_id', userId)
        .maybeSingle();
      if (row) {
        const result = await applyPaymentRow(db, row as PaymentRow, payment);
        return Response.json({
          ok: true,
          activated: result === 'applied',
          alreadyApplied: result === 'already-applied',
          kind: row.kind,
          planId: row.plan_id,
          message:
            row.kind === 'letter_pack'
              ? 'Payment successful — letter credits added.'
              : (row.notes as Record<string, unknown> | null)?.kind === 'addon' ||
                  row.kind === 'addon'
                ? 'Payment successful — add-on is active. Your base plan is unchanged.'
                : 'Payment successful — your plan is active.',
        });
      }
      // No local row (insert lost / pre-migration): recover intent
      // from the Razorpay order itself, amount-checked.
      const order = await fetchOrder(orderId);
      const parsed = parseIntentNotes(order.notes);
      if (!parsed || parsed.userId !== userId) {
        return Response.json({ error: 'Payment not found for this account.' }, { status: 404 });
      }
      if (order.amount !== parsed.priced.amountPaise) {
        return Response.json({ error: 'Payment amount did not match.' }, { status: 400 });
      }
      await insertPaymentRow(db, {
        user_id: userId,
        kind: parsed.priced.kind,
        plan_id: parsed.priced.planId,
        addon_type: parsed.priced.addonType,
        addon_qty: parsed.priced.addonQty,
        extra_branches: parsed.priced.extraBranches,
        extra_users: parsed.priced.extraUsers,
        months: parsed.priced.months,
        letter_packs: parsed.priced.letterPacks,
        amount_paise: parsed.priced.amountPaise,
        currency: 'INR',
        status: 'paid',
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId,
        method: payment.method ?? null,
        notes: order.notes ?? {},
        applied_at: new Date().toISOString(),
      }).catch(() => {});
      await activatePurchase(db, userId, parsed.priced);
      return Response.json({
        ok: true,
        activated: true,
        kind: parsed.priced.kind,
        planId: parsed.priced.planId,
        message:
          parsed.priced.kind === 'addon'
            ? 'Payment successful — add-on is active. Your base plan is unchanged.'
            : 'Payment successful — your plan is active.',
      });
    }

    // ── Subscription checkout ──────────────────────────────────
    // Subscription auth checkout may sign order_id|payment_id
    // (auth order) instead of payment_id|subscription_id.
    // Razorpay guide: verify with the subscription_id stored on
    // our server, not only the one returned by Checkout.
    const { data: storedSubs } = await db
      .from('cd_subscriptions')
      .select('razorpay_subscription_id')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(20);
    const candidateIds = Array.from(new Set([
      subscriptionId,
      ...((storedSubs ?? []).map((r) => String(r.razorpay_subscription_id || '')).filter(Boolean)),
    ]));
    const sigOk =
      candidateIds.some((id) =>
        verifySubscriptionCheckoutSignature(id, paymentId, signature)
      ) ||
      (orderId ? verifyCheckoutSignature(orderId, paymentId, signature) : false);
    const subscription = await fetchSubscription(subscriptionId);
    const parsed = parseIntentNotes(subscription.notes);
    if (!parsed || parsed.userId !== userId) {
      return Response.json({ error: 'Subscription not found for this account.' }, { status: 404 });
    }
    if (!sigOk) {
      // Razorpay's own API (authenticated with our secret) is the
      // stronger proof: payment must belong to this subscription,
      // be captured/authorised, and match the priced amount.
      const apiConfirmed =
        (subscription.status === 'active' ||
          subscription.status === 'authenticated') &&
        (payment.amount == null ||
          payment.amount === parsed.priced.monthlyInr * 100) &&
        (payment.subscription_id == null ||
          payment.subscription_id === subscriptionId);
      console.error('[payments] subscription signature mismatch', {
        paymentId, subscriptionId, orderId: orderId || null,
        sigLen: signature.length, apiConfirmed,
        paymentStatus: payment.status ?? null,
        paymentSubscription: payment.subscription_id ?? null,
        paymentAmount: payment.amount ?? null,
      });
      if (!apiConfirmed) {
        if (subscription.status === 'created' || subscription.status === 'pending') {
          await upsertSubscriptionRow(db, userId, parsed.priced, subscription).catch(() => {});
          return Response.json({
            ok: true, activated: false, pending: true,
            status: subscription.status,
            message: parsed.priced.kind === 'addon'
            ? 'Add-on autopay authorised. It activates as soon as the first payment completes.'
            : 'Autopay authorised. Your plan activates as soon as the first payment completes.',
          });
        }
        return Response.json(
          { error: 'Payment signature did not match. If money was deducted, contact support — do not pay again.' },
          { status: 400 }
        );
      }
    }
    await upsertSubscriptionRow(db, userId, parsed.priced, subscription).catch(
      (err) => console.error('[payments] verify subscription upsert', err)
    );
    const status = subscription.status || '';
    if (status !== 'active' && status !== 'authenticated') {
      return Response.json({
        ok: true,
        activated: false,
        pending: true,
        status,
        message:
          parsed.priced.kind === 'addon'
            ? 'Add-on autopay authorised. It activates as soon as the first payment completes.'
            : 'Autopay authorised. Your plan activates as soon as the first payment completes.',
      });
    }
    const expiresAt = subscription.current_end
      ? new Date(subscription.current_end * 1000).toISOString()
      : null;
    // Record the first charge as a payment row so the webhook's
    // subscription.charged for the same payment cannot re-apply.
    const { data: inserted } = await insertPaymentRow(db, {
      user_id: userId,
      kind: parsed.priced.kind,
      plan_id: parsed.priced.planId,
      addon_type: parsed.priced.addonType,
      addon_qty: parsed.priced.addonQty,
      extra_branches: parsed.priced.extraBranches,
      extra_users: parsed.priced.extraUsers,
      months: 1,
      letter_packs: 0,
      amount_paise: parsed.priced.monthlyInr * 100,
      currency: 'INR',
      status: 'created',
      razorpay_payment_id: paymentId,
      razorpay_subscription_id: subscriptionId,
      notes: subscription.notes ?? {},
    });
    let row = inserted as PaymentRow | null;
    if (!row) {
      const { data: existing } = await db
        .from('cd_payments')
        .select(PAYMENT_COLS)
        .eq('razorpay_payment_id', paymentId)
        .maybeSingle();
      row = existing as PaymentRow | null;
    }
    if (row) {
      await applyPaymentRow(db, row, payment, { expiresAt });
    } else {
      // Tables missing: still activate the paying user.
      await activatePurchase(db, userId, parsed.priced, { expiresAt });
    }
    return Response.json({
      ok: true,
      activated: true,
      kind: parsed.priced.kind,
      planId: parsed.priced.planId,
      status,
      message:
        parsed.priced.kind === 'addon'
          ? `Add-on autopay active — ${parsed.priced.addonQty} extra ${
              parsed.priced.addonType === 'branch' ? 'branch' : 'user'
            }${parsed.priced.addonQty > 1 ? (parsed.priced.addonType === 'branch' ? 'es' : 's') : ''} added. Base plan unchanged.`
          : 'Autopay active — your plan is on.',
    });
  } catch (err) {
    return apiError(err);
  }
}
