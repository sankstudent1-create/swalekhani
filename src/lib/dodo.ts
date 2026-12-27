/**
 * dodo.ts — SERVER ONLY. Dodo Payments (Merchant of Record) for
 * foreign Swalekhani accounts. India stays on Razorpay/INR.
 *
 * Workflow:
 *   1. Signed-in foreign user picks plan/add-on + monthly/annual.
 *   2. Server prices it from src/lib/international.ts (client-sent
 *      amounts are ignored) and creates a Dodo Checkout Session for
 *      the env-configured subscription product, with the intent in
 *      metadata.
 *   3. Dodo is the legal seller: it collects payment + customer-side
 *      tax and pays out to the Indian bank account.
 *   4. The webhook (signature-verified on the raw body, idempotent
 *      by webhook-id) mirrors the subscription and activates the
 *      plan/add-ons. The browser return URL is never proof of payment.
 *
 * Env (server-only, never in chat):
 *   DODO_PAYMENTS_API_KEY, DODO_PAYMENTS_WEBHOOK_KEY,
 *   DODO_PAYMENTS_ENVIRONMENT=test_mode|live_mode,
 *   DODO_PRODUCT_<REGION>_<PLAN|ADDON>_<MONTHLY|ANNUAL>=pdt_...
 * Until keys + product ids are set and phase-17 SQL is run, routes
 * answer 503 and the India workflow is unchanged.
 */
import DodoPayments from 'dodopayments';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  dodoProductEnvKey,
  normalizeBillingCountry,
  pricingForCountry,
  regionForCountry,
  type BillingCountry,
  type BillingInterval,
  type IntlAddonType,
  type IntlPlanId,
  type IntlRegion,
} from '@/lib/international';

export interface IntlIntent {
  kind: 'plan' | 'addon';
  planId: IntlPlanId | null;
  addonType: IntlAddonType | null;
  addonQty: number;
  interval: BillingInterval;
}

export interface PricedIntlIntent extends IntlIntent {
  country: BillingCountry;
  region: Exclude<IntlRegion, 'india'>;
  amountUsd: number;
  productEnvKey: string;
  productId: string | null;
  description: string;
}

const PLAN_IDS: IntlPlanId[] = ['pro', 'business', 'multi_branch'];

export function readIntlIntent(body: Record<string, unknown>): IntlIntent {
  const kind = body.kind === 'addon' ? 'addon' : 'plan';
  const planId = PLAN_IDS.includes(body.planId as IntlPlanId)
    ? (body.planId as IntlPlanId)
    : null;
  const addonType =
    body.addonType === 'branch' || body.addonType === 'user'
      ? (body.addonType as IntlAddonType)
      : null;
  return {
    kind,
    planId,
    addonType,
    addonQty: Math.max(0, Math.min(100, Math.trunc(Number(body.addonQty) || 0))),
    interval: body.interval === 'annual' ? 'annual' : 'monthly',
  };
}

/** Price an intent server-side. Throws on an invalid intent. */
export function priceIntlIntent(
  countryInput: unknown,
  intent: IntlIntent
): PricedIntlIntent {
  const country = normalizeBillingCountry(countryInput);
  const pricing = pricingForCountry(country);
  if (!pricing) {
    throw new Error('International checkout is for accounts outside India. India accounts pay in INR from the plan page.');
  }
  const region = pricing.region;
  if (intent.kind === 'plan') {
    if (!intent.planId) throw new Error('Choose a plan first.');
    const plan = pricing.plans.find((p) => p.planId === intent.planId);
    if (!plan) throw new Error('Invalid plan.');
    const productEnvKey = dodoProductEnvKey({ region, planId: plan.planId, interval: intent.interval });
    return {
      ...intent,
      country,
      region,
      amountUsd: intent.interval === 'annual' ? plan.annualUsd : plan.monthlyUsd,
      productEnvKey,
      productId: process.env[productEnvKey]?.trim() || null,
      description: `Swalekhani ${plan.name} (${intent.interval})`,
    };
  }
  if (!intent.addonType || intent.addonQty < 1) {
    throw new Error('Select at least one extra branch or user.');
  }
  const unit =
    intent.addonType === 'branch'
      ? pricing.extraBranchMonthlyUsd
      : pricing.extraUserMonthlyUsd;
  const productEnvKey = dodoProductEnvKey({ region, addonType: intent.addonType, interval: intent.interval });
  return {
    ...intent,
    country,
    region,
    amountUsd: unit * intent.addonQty * (intent.interval === 'annual' ? 10 : 1),
    productEnvKey,
    productId: process.env[productEnvKey]?.trim() || null,
    description: `Swalekhani extra ${intent.addonType}s x${intent.addonQty} (${intent.interval})`,
  };
}

export interface DodoConfigStatus {
  configured: boolean;
  environment: 'test_mode' | 'live_mode';
  missing: string[];
}

export function dodoConfig(): DodoConfigStatus {
  const missing: string[] = [];
  if (!process.env.DODO_PAYMENTS_API_KEY?.trim()) missing.push('DODO_PAYMENTS_API_KEY');
  if (!process.env.DODO_PAYMENTS_WEBHOOK_KEY?.trim()) missing.push('DODO_PAYMENTS_WEBHOOK_KEY');
  return {
    configured: missing.length === 0,
    environment:
      process.env.DODO_PAYMENTS_ENVIRONMENT === 'live_mode' ? 'live_mode' : 'test_mode',
    missing,
  };
}

export function dodoClient(): DodoPayments {
  const config = dodoConfig();
  return new DodoPayments({
    bearerToken: process.env.DODO_PAYMENTS_API_KEY,
    webhookKey: process.env.DODO_PAYMENTS_WEBHOOK_KEY,
    environment: config.environment,
  });
}

export function notConfiguredIntlResponse(missing: string[]) {
  return Response.json(
    {
      configured: false,
      error:
        'International checkout is not switched on yet. Your free account works now; email hq@swinfosystems.tech to join the pilot and we will activate billing for your country.',
      missing,
    },
    { status: 503 }
  );
}

/** Phase-17 tables/columns present? Tolerant check, never throws. */
export async function intlMigrated(db: SupabaseClient): Promise<boolean> {
  try {
    const [profile, subs] = await Promise.all([
      db.from('cd_profiles').select('billing_country').limit(1),
      db.from('cd_intl_subscriptions').select('id').limit(1),
    ]);
    return !profile.error && !subs.error;
  } catch {
    return false;
  }
}

export function siteOrigin(req: Request): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/$/, '');
  return new URL(req.url).origin;
}

export async function createDodoCheckout(args: {
  req: Request;
  userId: string;
  email: string;
  name?: string;
  priced: PricedIntlIntent;
}): Promise<{ checkoutUrl: string; sessionId: string }> {
  const { priced } = args;
  if (!priced.productId) {
    throw new Error(`International checkout is not configured for this plan yet (${priced.productEnvKey} is not set).`);
  }
  const origin = siteOrigin(args.req);
  const session = await dodoClient().checkoutSessions.create({
    product_cart: [
      {
        product_id: priced.productId,
        quantity: priced.kind === 'addon' ? priced.addonQty : 1,
      },
    ],
    customer: { email: args.email, name: args.name || args.email },
    ...(priced.country !== 'OTHER'
      ? { billing_address: { country: priced.country as 'AE' | 'KE' | 'PH' } }
      : {}),
    metadata: {
      user_id: args.userId,
      kind: priced.kind,
      plan_id: priced.planId ?? '',
      addon_type: priced.addonType ?? '',
      addon_qty: String(priced.addonQty),
      billing_country: priced.country,
      region: priced.region,
      interval: priced.interval,
      amount_usd: String(priced.amountUsd),
    },
    return_url: `${origin}/dashboard/plan?intl=return`,
    cancel_url: `${origin}/dashboard/plan?intl=cancelled`,
  });
  const checkoutUrl = (session as { checkout_url?: string }).checkout_url;
  const sessionId = (session as { session_id?: string }).session_id ?? '';
  if (!checkoutUrl) throw new Error('Dodo did not return a checkout URL.');
  return { checkoutUrl, sessionId };
}

/* ── Webhook application ────────────────────────────────────────── */

interface DodoSubscriptionData {
  subscription_id: string;
  product_id?: string;
  status?: string;
  quantity?: number;
  currency?: string;
  recurring_pre_tax_amount?: number;
  next_billing_date?: string | null;
  cancel_at_next_billing_date?: boolean;
  customer?: { customer_id?: string; email?: string; name?: string };
  metadata?: Record<string, string>;
  past_due_ends_at?: string | null;
}

/**
 * Mirror one Dodo subscription and apply its entitlement.
 * Product id must match the env product for the metadata intent —
 * a subscription for any other product grants nothing.
 */
export async function applyDodoSubscription(
  db: SupabaseClient,
  eventType: string,
  data: DodoSubscriptionData
): Promise<{ applied: boolean; reason?: string }> {
  const meta = data.metadata ?? {};
  const userId = String(meta.user_id ?? '');
  if (!userId || !data.subscription_id) return { applied: false, reason: 'missing user/subscription' };

  const country = normalizeBillingCountry(meta.billing_country);
  if (country === 'IN') return { applied: false, reason: 'india account' };
  const intent: IntlIntent = {
    kind: meta.kind === 'addon' ? 'addon' : 'plan',
    planId: PLAN_IDS.includes(meta.plan_id as IntlPlanId) ? (meta.plan_id as IntlPlanId) : null,
    addonType: meta.addon_type === 'branch' || meta.addon_type === 'user' ? meta.addon_type : null,
    addonQty: Math.max(0, Math.trunc(Number(meta.addon_qty) || 0)),
    interval: meta.interval === 'annual' ? 'annual' : 'monthly',
  };
  let priced: PricedIntlIntent;
  try {
    priced = priceIntlIntent(country, intent);
  } catch {
    return { applied: false, reason: 'invalid intent' };
  }
  if (!priced.productId || data.product_id !== priced.productId) {
    return { applied: false, reason: 'product mismatch' };
  }

  const status = String(data.status ?? '').toLowerCase();
  const currentEnd = data.next_billing_date || data.past_due_ends_at || null;
  const { error: mirrorError } = await db.from('cd_intl_subscriptions').upsert(
    {
      user_id: userId,
      provider: 'dodo',
      provider_subscription_id: data.subscription_id,
      provider_product_id: data.product_id ?? null,
      provider_customer_id: data.customer?.customer_id ?? null,
      kind: priced.kind,
      plan_id: priced.planId,
      addon_type: priced.addonType,
      addon_qty: priced.addonQty,
      billing_country: country,
      region: priced.region,
      billing_interval: priced.interval,
      amount_cents: Math.round(priced.amountUsd * 100),
      currency: data.currency || 'USD',
      status: status || eventType.replace('subscription.', ''),
      current_end: currentEnd,
      cancel_at_period_end: data.cancel_at_next_billing_date === true,
      metadata: meta,
    },
    { onConflict: 'provider,provider_subscription_id' }
  );
  if (mirrorError) throw mirrorError;

  if (data.customer?.customer_id) {
    await db
      .from('cd_profiles')
      .update({ dodo_customer_id: data.customer.customer_id })
      .eq('id', userId);
  }

  const now = Date.now();
  const endMs = currentEnd ? Date.parse(currentEnd) : NaN;
  const periodLive = Number.isNaN(endMs) || endMs > now;
  const granting =
    ['subscription.active', 'subscription.renewed', 'subscription.updated', 'subscription.plan_changed'].includes(eventType) &&
    ['active', 'past_due'].includes(status || 'active');

  if (priced.kind === 'plan' && priced.planId) {
    if (granting) {
      const { error } = await db
        .from('cd_profiles')
        .update({
          plan: priced.planId,
          plan_started_at: new Date().toISOString(),
          plan_expires_at: currentEnd,
        })
        .eq('id', userId);
      if (error) throw error;
    } else if (
      ['subscription.cancelled', 'subscription.expired', 'subscription.failed'].includes(eventType) &&
      !periodLive
    ) {
      // Period already ended: back to Free. Data is never deleted.
      const { error } = await db
        .from('cd_profiles')
        .update({ plan: 'free', plan_expires_at: currentEnd })
        .eq('id', userId)
        .eq('plan', priced.planId);
      if (error) throw error;
    }
    // cancelled/on_hold with a live period: keep access till period end.
  }

  if (priced.kind === 'addon') {
    await recomputeIntlAddons(db, userId);
  }
  return { applied: true };
}

/** extra_branches/users = manual grant + live Dodo add-on subs. */
export async function recomputeIntlAddons(db: SupabaseClient, userId: string) {
  const { data: profile } = await db
    .from('cd_profiles')
    .select('manual_extra_branches, manual_extra_users, billing_country')
    .eq('id', userId)
    .maybeSingle();
  if (!profile || normalizeBillingCountry(profile.billing_country) === 'IN') return;
  const { data: subs } = await db
    .from('cd_intl_subscriptions')
    .select('addon_type, addon_qty, status, current_end')
    .eq('user_id', userId)
    .eq('kind', 'addon');
  const now = Date.now();
  let branches = Math.max(0, Number(profile.manual_extra_branches) || 0);
  let users = Math.max(0, Number(profile.manual_extra_users) || 0);
  for (const s of subs ?? []) {
    const live =
      ['active', 'past_due'].includes(String(s.status)) &&
      (!s.current_end || Date.parse(String(s.current_end)) > now);
    if (!live) continue;
    if (s.addon_type === 'branch') branches += Math.max(0, Number(s.addon_qty) || 0);
    if (s.addon_type === 'user') users += Math.max(0, Number(s.addon_qty) || 0);
  }
  const { error } = await db
    .from('cd_profiles')
    .update({ extra_branches: branches, extra_users: users })
    .eq('id', userId);
  if (error) throw error;
}

export { regionForCountry };
