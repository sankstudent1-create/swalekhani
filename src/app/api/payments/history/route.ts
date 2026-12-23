/**
 * GET /api/payments/history — caller's payments + autopay status.
 * Always 200 with {configured, migrated} flags so the plan page
 * can render the not-configured / manual-approval state instead
 * of an error. Money-taking routes are the ones that 503.
 */
import { apiError, requireDashboardUser, serviceClient } from '@/lib/dashboard/server';
import {
  isAddonNotes,
  isMissingTableError,
  razorpayConfig,
  syncAddonLimits,
} from '@/lib/razorpay';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const { userId } = await requireDashboardUser(req);
    const config = razorpayConfig();
    const db = serviceClient();
    // Recompute add-on totals (expiry drops, cancelled add-ons)
    // whenever the plan/profile page loads. Best-effort.
    await syncAddonLimits(db, userId).catch(() => {});

    const { data: payments, error: payError } = await db
      .from('cd_payments')
      .select(
        'id, kind, plan_id, extra_branches, extra_users, months, letter_packs, amount_paise, currency, status, method, razorpay_order_id, razorpay_payment_id, razorpay_subscription_id, created_at, notes'
      )
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50);
    if (payError && isMissingTableError(payError)) {
      return Response.json({
        configured: config.configured,
        mode: config.mode,
        migrated: false,
        payments: [],
        subscription: null,
      });
    }
    if (payError) throw new Error(payError.message);

    const { data: subscriptionRows } = await db
      .from('cd_subscriptions')
      .select(
        'razorpay_subscription_id, plan_id, extra_branches, extra_users, amount_paise, currency, status, current_start, current_end, charge_at, cancel_at_period_end, created_at, notes'
      )
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(30);
    const decorateSub = (sub: Record<string, unknown>) => {
      const notes = (sub.notes ?? {}) as Record<string, unknown>;
      return {
        ...sub,
        kind: isAddonNotes(notes) ? 'addon' : 'plan',
        addon_type: String(notes.addon_type || '') || null,
        addon_qty: Number(notes.addon_qty || 0) || null,
        amount_inr: Math.round(Number(sub.amount_paise || 0) / 100),
      };
    };
    const subscriptions = (subscriptionRows ?? []).map((r) =>
      decorateSub(r as Record<string, unknown>)
    );
    // Back-compat: `subscription` = newest BASE autopay.
    const subscription =
      subscriptions.find((r) => r.kind !== 'addon') ?? null;

    const { data: profile } = await db
      .from('cd_profiles')
      .select('plan, extra_branches, extra_users, plan_started_at, plan_expires_at, letter_credits')
      .eq('id', userId)
      .maybeSingle();

    return Response.json({
      configured: config.configured,
      mode: config.mode,
      migrated: true,
      payments: (payments || []).map((p) => {
        const notes = (p.notes ?? {}) as Record<string, unknown>;
        return {
          ...p,
          kind: notes.kind === 'addon' ? 'addon' : p.kind,
          addon_type: String(notes.addon_type || '') || null,
          addon_qty: Number(notes.addon_qty || 0) || null,
          amount_inr: Math.round(Number(p.amount_paise || 0) / 100),
        };
      }),
      subscription,
      subscriptions,
      profile: profile ?? null,
    });
  } catch (err) {
    return apiError(err);
  }
}
