/**
 * POST /api/payments/dodo/checkout — international (non-India)
 * subscription checkout through Dodo Payments (Merchant of Record).
 * Body: {kind:'plan'|'addon', planId, addonType, addonQty,
 *        interval:'monthly'|'annual'}
 * Amount is computed server-side from billing_country + region
 * pricing; any amount in the body is ignored. Returns checkoutUrl
 * to redirect to. Plan activation happens only in the webhook.
 */
import { apiError, requireDashboardUser, serviceClient } from '@/lib/dashboard/server';
import {
  createDodoCheckout,
  dodoConfig,
  intlMigrated,
  notConfiguredIntlResponse,
  priceIntlIntent,
  readIntlIntent,
} from '@/lib/dodo';
import { normalizeBillingCountry } from '@/lib/international';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const { userId, email } = await requireDashboardUser(req);
    const config = dodoConfig();
    if (!config.configured) return notConfiguredIntlResponse(config.missing);
    const db = serviceClient();
    if (!(await intlMigrated(db))) {
      return Response.json(
        {
          configured: false,
          migrated: false,
          error:
            'International billing is being set up. Your free account works now; email hq@swinfosystems.tech to join the pilot.',
        },
        { status: 503 }
      );
    }

    const { data: profile } = await db
      .from('cd_profiles')
      .select('full_name, billing_country, plan')
      .eq('id', userId)
      .maybeSingle();
    const country = normalizeBillingCountry(profile?.billing_country);
    if (country === 'IN') {
      return Response.json(
        { error: 'This is an India account. Pay in INR from the plan page.' },
        { status: 400 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const intent = readIntlIntent(body);
    if (
      intent.kind === 'addon' &&
      !['pro', 'business', 'multi_branch'].includes(String(profile?.plan || ''))
    ) {
      return Response.json(
        { error: 'Add-ons need a paid plan first. Choose Pro, Business or Multi-Branch, then add branches/users.' },
        { status: 400 }
      );
    }
    const priced = priceIntlIntent(country, intent);
    if (!priced.productId) return notConfiguredIntlResponse([priced.productEnvKey]);

    const { checkoutUrl, sessionId } = await createDodoCheckout({
      req,
      userId,
      email,
      name: profile?.full_name || undefined,
      priced,
    });
    return Response.json({
      configured: true,
      mode: config.environment,
      checkoutUrl,
      sessionId,
      amountUsd: priced.amountUsd,
      currency: 'USD',
      description: priced.description,
    });
  } catch (err) {
    return apiError(err);
  }
}
