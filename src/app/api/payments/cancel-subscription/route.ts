/**
 * POST /api/payments/cancel-subscription — cancel monthly autopay.
 * Body: {subscriptionId? (razorpay id; default: caller's live
 * subscription), cancelAtPeriodEnd?: boolean (default true)}.
 * Default keeps the paid plan until the current period ends —
 * Razorpay stops future charges, plan_expires_at already points
 * at period end. Immediate cancel (false) also keeps access
 * until period end unless Super Admin downgrades manually.
 */
import { apiError, requireDashboardUser } from '@/lib/dashboard/server';
import {
  cancelSubscription,
  fetchSubscription,
  isAddonNotes,
  parseIntentNotes,
  pricePurchase,
  syncAddonLimits,
  upsertSubscriptionRow,
} from '@/lib/razorpay';
import { paymentsReady } from '../shared';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const { userId } = await requireDashboardUser(req);
    const ready = await paymentsReady();
    if (ready.response) return ready.response;
    const db = ready.db;
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const cancelAtPeriodEnd = body.cancelAtPeriodEnd !== false;

    const wanted = String(body.subscriptionId || body.subscription_id || '');
    let query = db
      .from('cd_subscriptions')
      .select('razorpay_subscription_id, plan_id, extra_branches, extra_users, status, current_end, notes')
      .eq('user_id', userId);
    query = wanted
      ? query.eq('razorpay_subscription_id', wanted)
      : query
          .in('status', ['authenticated', 'active', 'pending', 'halted', 'paused'])
          .order('created_at', { ascending: false })
          .limit(20);
    const { data: rows } = await query;
    // No id given = cancel the BASE autopay, never an add-on.
    const row = wanted
      ? (rows ?? [])[0] ?? null
      : (rows ?? []).find(
          (r) => !isAddonNotes(r.notes as Record<string, unknown>)
        ) ?? null;
    if (!row) {
      return Response.json(
        { error: 'No active autopay subscription found for this account.' },
        { status: 404 }
      );
    }
    if (row.status === 'cancelled' || row.status === 'completed') {
      return Response.json({
        ok: true,
        alreadyCancelled: true,
        status: row.status,
        currentEnd: row.current_end,
        message: 'Autopay is already cancelled.',
      });
    }

    const cancelled = await cancelSubscription(
      row.razorpay_subscription_id,
      cancelAtPeriodEnd
    );
    const priced =
      parseIntentNotes(row.notes as Record<string, unknown>)?.priced ??
      pricePurchase({
        kind: 'plan',
        planId: row.plan_id || 'pro',
        extraBranches: row.extra_branches,
        extraUsers: row.extra_users,
        months: 1,
      });
    const isAddon = priced.kind === 'addon';
    await upsertSubscriptionRow(db, userId, priced, {
      ...cancelled,
      // Razorpay keeps status 'active' until cycle end when
      // cancel_at_cycle_end=1; record the intent either way.
      cancel_at_cycle_end: cancelAtPeriodEnd,
    }).catch((err) => console.error('[payments] cancel upsert', err));

    const fresh = await fetchSubscription(row.razorpay_subscription_id).catch(
      () => cancelled
    );
    const currentEnd = fresh.current_end
      ? new Date(fresh.current_end * 1000).toISOString()
      : row.current_end;
    if (currentEnd && !isAddon) {
      await db
        .from('cd_profiles')
        .update({ plan_expires_at: currentEnd })
        .eq('id', userId);
    }
    if (isAddon) {
      await syncAddonLimits(db, userId).catch(() => {});
    }
    return Response.json({
      ok: true,
      status: fresh.status || cancelled.status || 'cancelled',
      cancelAtPeriodEnd,
      currentEnd,
      message: isAddon
        ? 'Add-on autopay cancelled. The extra branches/users stay until the current period ends; your base plan is unchanged.'
        : cancelAtPeriodEnd
          ? 'Autopay cancelled. Your plan stays active until the current period ends.'
          : 'Autopay cancelled. No further charges will be made.',
    });
  } catch (err) {
    return apiError(err);
  }
}
