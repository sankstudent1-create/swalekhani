/**
 * POST /api/payments/dodo/portal — Dodo customer portal session
 * for the signed-in foreign account (cancel, payment method,
 * invoices). Returns {portalUrl} to redirect to.
 */
import { apiError, requireDashboardUser, serviceClient } from '@/lib/dashboard/server';
import { dodoClient, dodoConfig, intlMigrated, notConfiguredIntlResponse, siteOrigin } from '@/lib/dodo';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const { userId } = await requireDashboardUser(req);
    const config = dodoConfig();
    if (!config.configured) return notConfiguredIntlResponse(config.missing);
    const db = serviceClient();
    if (!(await intlMigrated(db))) {
      return Response.json(
        { configured: false, migrated: false, error: 'International billing is being set up.' },
        { status: 503 }
      );
    }
    const { data: profile } = await db
      .from('cd_profiles')
      .select('dodo_customer_id')
      .eq('id', userId)
      .maybeSingle();
    const customerId = profile?.dodo_customer_id;
    if (!customerId) {
      return Response.json(
        { error: 'No international subscription yet. Choose a plan first.' },
        { status: 400 }
      );
    }
    const session = await dodoClient().customers.customerPortal.create(customerId, {
      return_url: `${siteOrigin(req)}/dashboard/plan`,
    });
    return Response.json({ portalUrl: session.link });
  } catch (err) {
    return apiError(err);
  }
}
