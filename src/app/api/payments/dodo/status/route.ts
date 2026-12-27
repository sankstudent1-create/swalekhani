/**
 * GET /api/payments/dodo/status — international billing state for
 * the signed-in account: configured/migrated, billing country,
 * USD pricing for its region, and its Dodo subscriptions.
 */
import { apiError, requireDashboardUser, serviceClient } from '@/lib/dashboard/server';
import { dodoConfig, intlMigrated } from '@/lib/dodo';
import { normalizeBillingCountry, pricingForCountry } from '@/lib/international';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const { userId } = await requireDashboardUser(req);
    const config = dodoConfig();
    const db = serviceClient();
    const migrated = await intlMigrated(db);

    let country = 'IN';
    let subscriptions: unknown[] = [];
    if (migrated) {
      const { data: profile } = await db
        .from('cd_profiles')
        .select('billing_country, dodo_customer_id')
        .eq('id', userId)
        .maybeSingle();
      country = normalizeBillingCountry(profile?.billing_country);
      const { data } = await db
        .from('cd_intl_subscriptions')
        .select(
          'provider_subscription_id, kind, plan_id, addon_type, addon_qty, billing_interval, amount_cents, currency, status, current_end, cancel_at_period_end, created_at'
        )
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50);
      subscriptions = data ?? [];
    }

    return Response.json({
      configured: config.configured,
      migrated,
      mode: config.environment,
      billingCountry: country,
      pricing: pricingForCountry(normalizeBillingCountry(country)),
      subscriptions,
    });
  } catch (err) {
    return apiError(err);
  }
}
