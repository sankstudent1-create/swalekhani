/**
 * Shared helpers for /api/payments/* (Razorpay, phase 15).
 * Not a route itself — only route.ts files under this folder are.
 */
import { serviceClient } from '@/lib/dashboard/server';
import {
  notConfiguredResponse,
  notMigratedResponse,
  paymentsMigrated,
  razorpayConfig,
  type PurchaseIntent,
} from '@/lib/razorpay';
import type { SupabaseClient } from '@supabase/supabase-js';

/** Parse a purchase intent from a JSON body. Amount fields sent by
 *  the client are deliberately ignored — pricePurchase() computes
 *  the amount server-side from plan id + add-on counts. */
export function readIntent(body: Record<string, unknown>): PurchaseIntent {
  return {
    kind:
      body.kind === 'letter_pack'
        ? 'letter_pack'
        : body.kind === 'addon'
          ? 'addon'
          : 'plan',
    planId: String(body.planId ?? body.plan_id ?? ''),
    extraBranches: Number(body.extraBranches ?? body.extra_branches ?? 0),
    extraUsers: Number(body.extraUsers ?? body.extra_users ?? 0),
    months: Number(body.months ?? 1),
    letterPacks: Number(body.letterPacks ?? body.letter_packs ?? 1),
    addonType: String(body.addonType ?? body.addon_type ?? ''),
    addonQty: Number(body.addonQty ?? body.addon_qty ?? 0),
  };
}

/**
 * Gate for routes that take money: Razorpay keys must be set AND
 * the phase-15 tables must exist, otherwise a clear 503 and the
 * manual Super Admin approval flow remains the way to upgrade.
 * Returns {db} when ready, or {response} to return as-is.
 */
export async function paymentsReady(): Promise<
  { db: SupabaseClient; response?: undefined } | { db?: undefined; response: Response }
> {
  if (!razorpayConfig().configured) return { response: notConfiguredResponse() };
  const db = serviceClient();
  if (!(await paymentsMigrated(db))) return { response: notMigratedResponse() };
  return { db };
}
