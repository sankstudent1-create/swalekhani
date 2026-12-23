/**
 * GET /api/payments/status — is Razorpay wired up? Auth required.
 * Returns {configured, migrated, mode, webhookConfigured, keyId}
 * (key id is public — Checkout needs it; the secret never leaves
 * the server). The checkout component uses this to show the
 * "payments not configured yet — manual approval" state.
 */
import { apiError, requireDashboardUser, serviceClient } from '@/lib/dashboard/server';
import { paymentsMigrated, razorpayConfig } from '@/lib/razorpay';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    await requireDashboardUser(req);
    const config = razorpayConfig();
    let migrated = false;
    try {
      migrated = await paymentsMigrated(serviceClient());
    } catch {
      migrated = false;
    }
    return Response.json({
      configured: config.configured,
      webhookConfigured: config.webhookConfigured,
      mode: config.mode,
      keyId: config.keyId,
      migrated,
      ready: config.configured && migrated,
    });
  } catch (err) {
    return apiError(err);
  }
}
