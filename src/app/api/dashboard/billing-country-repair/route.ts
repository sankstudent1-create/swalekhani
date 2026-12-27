import { apiError, requireDashboardUser, serviceClient } from '@/lib/dashboard/server';
import { normalizeBillingCountry } from '@/lib/international';

/**
 * Billing-country repair (viewer-test blocker, 2026-12-27).
 *
 * A foreign user whose profile row was created before phase-17 SQL
 * ran (or before the international branch) is stuck with
 * billing_country='IN' and would see INR/Razorpay forever. The DB
 * guard trigger locks billing_country against client updates, so
 * this repair runs server-side with the service client — after
 * session validation — under strict conditions:
 *
 *  - auth metadata billing_country is a real non-India country
 *    (chosen at signup; the client cannot invent it here), AND
 *  - profile is still 'IN', on the Free plan, AND
 *  - no Razorpay subscription, no captured Razorpay payment, and
 *    no international subscription exists for the account.
 *
 * It never changes a paid account, never moves IN after payment,
 * and never moves a non-India account back to IN. Before phase-17
 * SQL runs it answers { repaired:false, migrated:false } and the
 * dashboard carries on normally (retried next session).
 */
export async function POST(req: Request) {
  try {
    const { userId, userMetadata } = await requireDashboardUser(req);
    const wanted = normalizeBillingCountry(userMetadata?.billing_country);
    if (wanted === 'IN') {
      return Response.json({ repaired: false, reason: 'india' });
    }

    const svc = serviceClient();
    const { data: profile, error: profileErr } = await svc
      .from('cd_profiles')
      .select('id, plan, billing_country')
      .eq('id', userId)
      .maybeSingle();
    if (profileErr) {
      // billing_country column not there yet (phase-17 not run).
      return Response.json({ repaired: false, migrated: false });
    }
    if (!profile) return Response.json({ repaired: false, reason: 'no-profile' });
    if (normalizeBillingCountry(profile.billing_country) !== 'IN') {
      return Response.json({ repaired: false, reason: 'already-set' });
    }
    if (String(profile.plan || 'free') !== 'free') {
      return Response.json({ repaired: false, reason: 'paid-account' });
    }

    // Any payment history locks the country — no arbitrage either way.
    const [subs, payments, intlSubs] = await Promise.all([
      svc.from('cd_subscriptions').select('id').eq('user_id', userId).limit(1),
      svc
        .from('cd_payments')
        .select('id')
        .eq('user_id', userId)
        .in('status', ['authorized', 'captured', 'paid'])
        .limit(1),
      svc.from('cd_intl_subscriptions').select('id').eq('user_id', userId).limit(1),
    ]);
    if ((subs.data?.length ?? 0) > 0 || (payments.data?.length ?? 0) > 0) {
      return Response.json({ repaired: false, reason: 'payment-history' });
    }
    if (!intlSubs.error && (intlSubs.data?.length ?? 0) > 0) {
      return Response.json({ repaired: false, reason: 'payment-history' });
    }

    // Conditional update: only while still IN + Free, so a race with
    // a payment/upgrade can never flip a paid account.
    const { data: updated, error: updateErr } = await svc
      .from('cd_profiles')
      .update({ billing_country: wanted })
      .eq('id', userId)
      .eq('billing_country', 'IN')
      .eq('plan', 'free')
      .select('billing_country');
    if (updateErr) {
      return Response.json({ repaired: false, migrated: false });
    }
    return Response.json({
      repaired: (updated?.length ?? 0) > 0,
      billingCountry: wanted,
    });
  } catch (err) {
    return apiError(err);
  }
}
