/**
 * razorpay.ts — SERVER ONLY. Razorpay payments for Swalekhani plans.
 *
 * Two ways to pay (2026-12-23 pricing):
 *   1. One-time payment (Razorpay Order + Checkout) for 1/6/12 months,
 *      or a ₹199 letter pack (500 letters).
 *   2. Monthly autopay (Razorpay Subscriptions): a Razorpay Plan is
 *      created per distinct monthly amount (plan price + add-ons),
 *      cached in cd_razorpay_plans when that table exists.
 *
 * Pricing (INR / month): Pro ₹499 · Business ₹999 ·
 * Multi-Branch ₹1,999 (10 branches included) · extra branch
 * ₹199/mo · extra user ₹49/mo · letter pack ₹199 one-time.
 * Example: 25 branches on Multi-Branch = 1,999 + 15×199 = ₹4,984/mo.
 *
 * Env (Vercel, server-only — never NEXT_PUBLIC_):
 *   RAZORPAY_KEY_ID          rzp_test_… or rzp_live_…
 *   RAZORPAY_KEY_SECRET      secret paired with the key id
 *   RAZORPAY_WEBHOOK_SECRET  secret set on the Razorpay webhook
 * When keys are missing every API route answers a clear 503
 * {configured:false} and the manual Super Admin approval flow is
 * untouched. The secret is never returned to the browser; only the
 * key id (which Checkout needs) is exposed.
 *
 * NEVER trust a client-sent amount: routes compute the amount here
 * from plan id + add-on counts. The purchase intent is stored in
 * cd_payments / cd_subscriptions and mirrored into Razorpay notes,
 * so verify/webhook can activate even if one write was lost.
 *
 * Activation is idempotent: cd_payments.applied_at is claimed with
 * an atomic update-where-null, so verify + webhook racing each
 * other can never double-credit letters or double-extend a plan.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';

/* ── Pricing (single source of truth for amounts charged) ─────── */

export const PLAN_PRICES_INR: Record<string, number> = {
  pro: 499,
  business: 999,
  multi_branch: 1999,
};
export const PLAN_NAMES: Record<string, string> = {
  pro: 'Pro',
  business: 'Business',
  multi_branch: 'Multi-Branch',
};
/** Branches included in the Multi-Branch base price. */
export const MULTI_BRANCH_INCLUDED_BRANCHES = 10;
export const EXTRA_BRANCH_INR = 199;
export const EXTRA_USER_INR = 49;
export const LETTER_PACK_INR = 199;
export const LETTER_PACK_LETTERS = 500;
export const ONE_TIME_MONTHS = [1, 6, 12];
/** Razorpay subscriptions need a finite total_count; 120 monthly
 *  cycles = 10 years of autopay, effectively "until cancelled". */
export const SUBSCRIPTION_TOTAL_COUNT = 120;

export type PurchaseKind = 'plan' | 'letter_pack' | 'addon';
export type AddonType = 'branch' | 'user';

export interface PurchaseIntent {
  kind: PurchaseKind;
  planId?: string; // pro | business | multi_branch (kind=plan)
  extraBranches?: number;
  extraUsers?: number;
  months?: number; // one-time plan/add-on payment: 1 | 6 | 12
  letterPacks?: number; // kind=letter_pack: 1..20
  addonType?: string; // kind=addon: 'branch' | 'user'
  addonQty?: number; // kind=addon: 1..100, delta only
}

export interface PricedPurchase {
  kind: PurchaseKind;
  planId: string | null;
  addonType: AddonType | null;
  addonQty: number;
  extraBranches: number;
  extraUsers: number;
  months: number;
  letterPacks: number;
  monthlyInr: number; // plan+add-ons per month (0 for letter pack)
  amountInr: number; // total charged now
  amountPaise: number;
  description: string;
}

function clampCount(value: unknown, max: number, label: string): number {
  const n = Math.trunc(Number(value ?? 0));
  if (!Number.isFinite(n) || n < 0 || n > max) {
    throw new Error(`Invalid ${label}.`);
  }
  return n;
}

/** Monthly price of a plan + add-ons. Pure — unit-tested.
 *  25-branch example: monthlyAmountInr('multi_branch', 15, 0)
 *  = 1999 + 15×199 = 4984. */
export function monthlyAmountInr(
  planId: string,
  extraBranches = 0,
  extraUsers = 0
): number {
  const base = PLAN_PRICES_INR[planId];
  if (!base) throw new Error('Invalid plan.');
  return (
    base +
    clampCount(extraBranches, 500, 'extra branches') * EXTRA_BRANCH_INR +
    clampCount(extraUsers, 500, 'extra users') * EXTRA_USER_INR
  );
}

/** Validate + price a purchase intent. Pure — unit-tested.
 *  Throws user-facing Errors on bad input. */
export function pricePurchase(intent: PurchaseIntent): PricedPurchase {
  if (intent.kind === 'letter_pack') {
    const packs = clampCount(intent.letterPacks ?? 1, 20, 'letter packs');
    if (packs < 1) throw new Error('Invalid letter packs.');
    const amountInr = packs * LETTER_PACK_INR;
    return {
      kind: 'letter_pack',
      planId: null,
      addonType: null,
      addonQty: 0,
      extraBranches: 0,
      extraUsers: 0,
      months: 0,
      letterPacks: packs,
      monthlyInr: 0,
      amountInr,
      amountPaise: amountInr * 100,
      description: `Swalekhani letter pack ×${packs} (${packs * LETTER_PACK_LETTERS} letters)`,
    };
  }
  if (intent.kind === 'addon') {
    // Separate add-on purchase (own autopay / pay-once): delta
    // quantity only, base plan untouched — no double pay.
    const addonType = intent.addonType;
    if (addonType !== 'branch' && addonType !== 'user') {
      throw new Error('Invalid add-on type.');
    }
    const qty = clampCount(intent.addonQty, 100, 'add-on quantity');
    if (qty < 1) throw new Error('Choose at least 1 add-on.');
    const months = Math.trunc(Number(intent.months ?? 1));
    if (!ONE_TIME_MONTHS.includes(months)) throw new Error('Invalid duration.');
    const unitInr = addonType === 'branch' ? EXTRA_BRANCH_INR : EXTRA_USER_INR;
    const monthlyInr = unitInr * qty;
    const amountInr = monthlyInr * months;
    const noun = addonType === 'branch' ? 'extra branch' : 'extra user';
    return {
      kind: 'addon',
      planId: null,
      addonType,
      addonQty: qty,
      extraBranches: addonType === 'branch' ? qty : 0,
      extraUsers: addonType === 'user' ? qty : 0,
      months,
      letterPacks: 0,
      monthlyInr,
      amountInr,
      amountPaise: amountInr * 100,
      description:
        `Swalekhani add-on: ${qty} ${noun}${qty > 1 ? (addonType === 'branch' ? 'es' : 's') : ''}` +
        ` — ${months} month${months > 1 ? 's' : ''}`,
    };
  }
  if (intent.kind !== 'plan') throw new Error('Invalid purchase kind.');
  const planId = String(intent.planId || '');
  if (!PLAN_PRICES_INR[planId]) throw new Error('Invalid plan.');
  const extraBranches = clampCount(intent.extraBranches, 500, 'extra branches');
  const extraUsers = clampCount(intent.extraUsers, 500, 'extra users');
  const months = Math.trunc(Number(intent.months ?? 1));
  if (!ONE_TIME_MONTHS.includes(months)) throw new Error('Invalid duration.');
  const monthlyInr = monthlyAmountInr(planId, extraBranches, extraUsers);
  const amountInr = monthlyInr * months;
  const addons = [
    extraBranches ? `${extraBranches} extra branch${extraBranches > 1 ? 'es' : ''}` : '',
    extraUsers ? `${extraUsers} extra user${extraUsers > 1 ? 's' : ''}` : '',
  ].filter(Boolean);
  return {
    kind: 'plan',
    planId,
    addonType: null,
    addonQty: 0,
    extraBranches,
    extraUsers,
    months,
    letterPacks: 0,
    monthlyInr,
    amountInr,
    amountPaise: amountInr * 100,
    description:
      `Swalekhani ${PLAN_NAMES[planId]} plan` +
      (addons.length ? ` + ${addons.join(' + ')}` : '') +
      ` — ${months} month${months > 1 ? 's' : ''}`,
  };
}

/** Razorpay notes mirror of the intent (values must be strings).
 *  Lets verify/webhook recover the intent from Razorpay itself. */
export function intentNotes(
  userId: string,
  priced: PricedPurchase
): Record<string, string> {
  return {
    user_id: userId,
    source: 'swalekhani',
    kind: priced.kind,
    plan_id: priced.planId || '',
    addon_type: priced.addonType || '',
    addon_qty: String(priced.addonQty),
    extra_branches: String(priced.extraBranches),
    extra_users: String(priced.extraUsers),
    months: String(priced.months),
    letter_packs: String(priced.letterPacks),
    amount_inr: String(priced.amountInr),
  };
}

/** Recover a priced intent from Razorpay notes. Pure — unit-tested.
 *  Returns null when notes are missing/foreign (not our purchase). */
export function parseIntentNotes(
  notes: Record<string, unknown> | null | undefined
): { userId: string; priced: PricedPurchase } | null {
  if (!notes || notes.source !== 'swalekhani') return null;
  const userId = String(notes.user_id || '');
  if (!userId) return null;
  try {
    const priced = pricePurchase({
      kind:
        notes.kind === 'letter_pack'
          ? 'letter_pack'
          : notes.kind === 'addon'
            ? 'addon'
            : 'plan',
      planId: String(notes.plan_id || ''),
      extraBranches: Number(notes.extra_branches || 0),
      extraUsers: Number(notes.extra_users || 0),
      months: Number(notes.months || 1),
      letterPacks: Number(notes.letter_packs || 1),
      addonType: String(notes.addon_type || ''),
      addonQty: Number(notes.addon_qty || 0),
    });
    return { userId, priced };
  } catch {
    return null;
  }
}

/* ── Config ────────────────────────────────────────────────────── */

export interface RazorpayConfigStatus {
  configured: boolean;
  webhookConfigured: boolean;
  mode: 'test' | 'live' | 'unknown' | null;
  /** Public key id for Checkout; null when not configured. */
  keyId: string | null;
}

export function razorpayConfig(): RazorpayConfigStatus {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const secret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  const configured = Boolean(keyId && secret);
  return {
    configured,
    webhookConfigured: Boolean(
      (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim()
    ),
    mode: !configured
      ? null
      : keyId.startsWith('rzp_test_')
        ? 'test'
        : keyId.startsWith('rzp_live_')
          ? 'live'
          : 'unknown',
    keyId: configured ? keyId : null,
  };
}

export const NOT_CONFIGURED_ERROR =
  'Payments are not configured yet. Please use the manual upgrade request — the Swinfosystems team will approve it.';
export const NOT_MIGRATED_ERROR =
  'Payments database is not set up yet (phase 15 migration pending). Please use the manual upgrade request — the Swinfosystems team will approve it.';

export function notConfiguredResponse(): Response {
  return Response.json(
    { configured: false, error: NOT_CONFIGURED_ERROR },
    { status: 503 }
  );
}
export function notMigratedResponse(): Response {
  return Response.json(
    { configured: true, migrated: false, error: NOT_MIGRATED_ERROR },
    { status: 503 }
  );
}

/* ── Signature verification (pure, unit-tested) ────────────────── */

function hmacSha256Hex(secret: string, payload: string): string {
  return createHmac('sha256', secret).update(payload).digest('hex');
}

function safeEqualHex(expected: string, given: string): boolean {
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(String(given || ''), 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** Checkout (one-time): HMAC_SHA256(secret, order_id + "|" + payment_id). */
export function verifyCheckoutSignature(
  orderId: string,
  paymentId: string,
  signature: string,
  secret = (process.env.RAZORPAY_KEY_SECRET || '').trim()
): boolean {
  if (!secret || !orderId || !paymentId || !signature) return false;
  return safeEqualHex(hmacSha256Hex(secret, `${orderId}|${paymentId}`), signature);
}

/** Checkout (subscription): HMAC_SHA256(secret, payment_id + "|" + subscription_id). */
export function verifySubscriptionCheckoutSignature(
  subscriptionId: string,
  paymentId: string,
  signature: string,
  secret = (process.env.RAZORPAY_KEY_SECRET || '').trim()
): boolean {
  if (!secret || !subscriptionId || !paymentId || !signature) return false;
  // Razorpay docs: payment_id|subscription_id. Some checkout
  // flows (eMandate auth) sign subscription_id|payment_id.
  // Both are HMACs with our secret, so accepting either is safe;
  // verify route also fetches subscription+payment from Razorpay.
  return (
    safeEqualHex(hmacSha256Hex(secret, `${paymentId}|${subscriptionId}`), signature) ||
    safeEqualHex(hmacSha256Hex(secret, `${subscriptionId}|${paymentId}`), signature)
  );
}

/** Webhook: HMAC_SHA256(webhook_secret, raw request body). */
export function verifyWebhookSignature(
  rawBody: string,
  signature: string,
  secret = (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim()
): boolean {
  if (!secret || !rawBody || !signature) return false;
  return safeEqualHex(hmacSha256Hex(secret, rawBody), signature);
}

/* ── Webhook payload parsing (pure, unit-tested) ───────────────── */

export interface RazorpayEntity {
  id?: string;
  order_id?: string;
  subscription_id?: string;
  customer_id?: string;
  plan_id?: string;
  status?: string;
  amount?: number;
  currency?: string;
  method?: string;
  email?: string;
  contact?: string;
  current_start?: number;
  current_end?: number;
  charge_at?: number;
  ended_at?: number;
  cancel_at_cycle_end?: boolean;
  notes?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface ParsedWebhook {
  event: string;
  payment: RazorpayEntity | null;
  subscription: RazorpayEntity | null;
  order: RazorpayEntity | null;
}

export function parseWebhookEvent(rawBody: string): ParsedWebhook {
  const json = JSON.parse(rawBody) as {
    event?: string;
    payload?: Record<string, { entity?: RazorpayEntity }>;
  };
  const payload = json.payload || {};
  return {
    event: String(json.event || ''),
    payment: payload.payment?.entity ?? null,
    subscription: payload.subscription?.entity ?? null,
    order: payload.order?.entity ?? null,
  };
}

/* ── Razorpay REST (basic auth, fetch) ─────────────────────────── */

const API_BASE = 'https://api.razorpay.com/v1';

export class RazorpayApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function razorpayFetch<T>(
  path: string,
  init?: { method?: string; body?: Record<string, unknown> }
): Promise<T> {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const secret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  if (!keyId || !secret) throw new Error(NOT_CONFIGURED_ERROR);
  const res = await fetch(`${API_BASE}${path}`, {
    method: init?.method || 'GET',
    headers: {
      Authorization:
        'Basic ' + Buffer.from(`${keyId}:${secret}`).toString('base64'),
      'Content-Type': 'application/json',
    },
    body: init?.body ? JSON.stringify(init.body) : undefined,
    cache: 'no-store',
  });
  const json = (await res.json().catch(() => ({}))) as T & {
    error?: { description?: string };
  };
  if (!res.ok) {
    throw new RazorpayApiError(
      res.status,
      json.error?.description || `Razorpay request failed (${res.status}).`
    );
  }
  return json;
}

export interface RazorpayOrder extends RazorpayEntity {
  id: string;
  amount: number;
  currency: string;
  receipt?: string;
}

export async function createOrder(args: {
  amountPaise: number;
  receipt: string;
  notes: Record<string, string>;
}): Promise<RazorpayOrder> {
  return razorpayFetch<RazorpayOrder>('/orders', {
    method: 'POST',
    body: {
      amount: args.amountPaise,
      currency: 'INR',
      receipt: args.receipt.slice(0, 40),
      notes: args.notes,
    },
  });
}

export async function fetchOrder(orderId: string): Promise<RazorpayOrder> {
  return razorpayFetch<RazorpayOrder>(`/orders/${encodeURIComponent(orderId)}`);
}

export async function fetchPayment(paymentId: string): Promise<RazorpayEntity> {
  return razorpayFetch<RazorpayEntity>(
    `/payments/${encodeURIComponent(paymentId)}`
  );
}

export async function fetchSubscription(
  subscriptionId: string
): Promise<RazorpayEntity> {
  return razorpayFetch<RazorpayEntity>(
    `/subscriptions/${encodeURIComponent(subscriptionId)}`
  );
}

/** Best-effort Razorpay customer record (for cd_profiles.
 *  razorpay_customer_id + Checkout prefill). Never fatal. */
export async function createCustomer(args: {
  name?: string;
  email: string;
  contact?: string;
}): Promise<string | null> {
  try {
    const customer = await razorpayFetch<RazorpayEntity>('/customers', {
      method: 'POST',
      body: {
        name: args.name || args.email,
        email: args.email,
        contact: args.contact || undefined,
        fail_existing: 0,
      },
    });
    return customer.id || null;
  } catch {
    return null;
  }
}

/**
 * Razorpay Plans are fixed-amount, so each distinct monthly total
 * (plan + add-ons) needs its own Plan. We cache plan ids in
 * cd_razorpay_plans keyed by amount; pre-migration (table missing)
 * a fresh Plan is created per subscription — harmless, just extra
 * Plan objects in the Razorpay dashboard.
 */
export async function ensureMonthlyPlan(
  db: SupabaseClient | null,
  monthlyInr: number,
  description: string
): Promise<string> {
  const amountPaise = monthlyInr * 100;
  if (db) {
    const { data } = await db
      .from('cd_razorpay_plans')
      .select('razorpay_plan_id')
      .eq('amount_paise', amountPaise)
      .eq('period', 'monthly')
      .maybeSingle();
    if (data?.razorpay_plan_id) return data.razorpay_plan_id as string;
  }
  const plan = await razorpayFetch<RazorpayEntity>('/plans', {
    method: 'POST',
    body: {
      period: 'monthly',
      interval: 1,
      item: {
        name: `Swalekhani — ₹${monthlyInr}/month`,
        amount: amountPaise,
        currency: 'INR',
        description,
      },
      notes: { source: 'swalekhani', amount_inr: String(monthlyInr) },
    },
  });
  if (!plan.id) throw new Error('Razorpay did not return a plan id.');
  if (db) {
    // Ignore cache-write races/failures: the plan id is valid either way.
    await db.from('cd_razorpay_plans').upsert(
      {
        amount_paise: amountPaise,
        period: 'monthly',
        razorpay_plan_id: plan.id,
        description,
      },
      { onConflict: 'amount_paise,period' }
    );
  }
  return plan.id;
}

export async function createSubscription(args: {
  razorpayPlanId: string;
  notes: Record<string, string>;
}): Promise<RazorpayEntity> {
  return razorpayFetch<RazorpayEntity>('/subscriptions', {
    method: 'POST',
    body: {
      plan_id: args.razorpayPlanId,
      total_count: SUBSCRIPTION_TOTAL_COUNT,
      quantity: 1,
      customer_notify: 1,
      notes: args.notes,
    },
  });
}

export async function cancelSubscription(
  subscriptionId: string,
  cancelAtCycleEnd: boolean
): Promise<RazorpayEntity> {
  return razorpayFetch<RazorpayEntity>(
    `/subscriptions/${encodeURIComponent(subscriptionId)}/cancel`,
    { method: 'POST', body: { cancel_at_cycle_end: cancelAtCycleEnd ? 1 : 0 } }
  );
}

/* ── Database helpers (service-role client supplied by caller) ──
 * Callers MUST have authenticated the user (or verified a webhook
 * signature) and MUST scope by user_id — service role bypasses RLS. */

type DbError = { message?: string; code?: string } | null;

/** True when an error means "phase 15 tables/columns not there yet". */
export function isMissingTableError(error: DbError): boolean {
  if (!error) return false;
  const msg = String(error.message || '');
  return (
    error.code === '42P01' || // undefined_table
    error.code === '42703' || // undefined_column
    error.code === 'PGRST205' || // table not in schema cache
    error.code === 'PGRST204' || // column not in schema cache
    /does not exist|could not find the table|schema cache/i.test(msg)
  );
}

/** Probe: are the phase-15 payment tables present? */
export async function paymentsMigrated(db: SupabaseClient): Promise<boolean> {
  const { error } = await db.from('cd_payments').select('id').limit(1);
  if (!error) return true;
  if (isMissingTableError(error)) return false;
  // Unknown error: treat as migrated so the real error surfaces later.
  return true;
}

const ts = (unixSeconds?: number | null): string | null =>
  unixSeconds ? new Date(unixSeconds * 1000).toISOString() : null;

export interface PaymentRow {
  id: string;
  user_id: string;
  kind: string;
  plan_id: string | null;
  extra_branches: number;
  extra_users: number;
  months: number;
  letter_packs: number;
  amount_paise: number;
  status: string;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  razorpay_subscription_id: string | null;
  applied_at: string | null;
  created_at: string;
  notes?: Record<string, unknown> | null;
  addon_type?: string | null;
  addon_qty?: number | null;
  expires_at?: string | null;
}

function pricedFromRow(row: PaymentRow): PricedPurchase {
  // Notes carry the full intent (incl. add-on kind pre-phase16,
  // when cd_payments.kind could not yet store 'addon').
  const fromNotes = parseIntentNotes(row.notes);
  if (fromNotes) return fromNotes.priced;
  return pricePurchase({
    kind:
      row.kind === 'letter_pack'
        ? 'letter_pack'
        : row.kind === 'addon'
          ? 'addon'
          : 'plan',
    planId: row.plan_id || '',
    extraBranches: row.extra_branches,
    extraUsers: row.extra_users,
    months: row.months || 1,
    letterPacks: row.letter_packs || 1,
    addonType: row.addon_type || (row.extra_users ? 'user' : 'branch'),
    addonQty: row.addon_qty || row.extra_branches || row.extra_users || 0,
  });
}

/** Is this subscription row a separate add-on autopay? */
export function isAddonNotes(notes: Record<string, unknown> | null | undefined): boolean {
  return notes?.kind === 'addon';
}

const LIVE_SUB_STATUSES = ['authenticated', 'active', 'pending', 'halted', 'paused'];

/**
 * Recompute cd_profiles.extra_branches/extra_users (the
 * materialised totals every limit check reads) from all sources:
 *   manual Super Admin grants (phase16 columns)
 * + live / cancelled-till-period-end add-on subscriptions
 * + unexpired pay-once add-on payments
 * + add-ons bundled in the newest base plan purchase
 * Data is never deleted — only the limit total moves.
 * Pre-phase16 (manual columns missing) the total never drops
 * below the current value, so a manual grant cannot be wiped
 * before the migration separates it.
 */
export async function syncAddonLimits(
  db: SupabaseClient,
  userId: string
): Promise<{ extraBranches: number; extraUsers: number }> {
  const now = Date.now();
  let branches = 0;
  let users = 0;

  const { data: subs } = await db
    .from('cd_subscriptions')
    .select('plan_id, extra_branches, extra_users, status, current_end, notes, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(100);
  let bundled: { b: number; u: number; at: number } | null = null;
  for (const sub of subs ?? []) {
    const live =
      LIVE_SUB_STATUSES.includes(String(sub.status)) ||
      (sub.current_end && new Date(sub.current_end).getTime() > now);
    if (!live) continue;
    if (isAddonNotes(sub.notes as Record<string, unknown>)) {
      branches += Math.max(0, Number(sub.extra_branches || 0));
      users += Math.max(0, Number(sub.extra_users || 0));
    } else if (!bundled) {
      bundled = {
        b: Math.max(0, Number(sub.extra_branches || 0)),
        u: Math.max(0, Number(sub.extra_users || 0)),
        at: new Date(sub.created_at).getTime() || 0,
      };
    }
  }

  const { data: payments } = await db
    .from('cd_payments')
    .select('kind, extra_branches, extra_users, months, status, razorpay_subscription_id, notes, created_at, applied_at')
    .eq('user_id', userId)
    .in('status', ['paid', 'captured'])
    .order('created_at', { ascending: false })
    .limit(200);
  for (const pay of payments ?? []) {
    if (pay.razorpay_subscription_id) continue; // counted via sub
    const start = new Date(pay.applied_at || pay.created_at).getTime();
    const end = new Date(start);
    end.setMonth(end.getMonth() + Math.max(1, Number(pay.months || 1)));
    if (end.getTime() <= now) continue;
    const notes = pay.notes as Record<string, unknown> | null;
    if (pay.kind === 'addon' || notes?.kind === 'addon') {
      branches += Math.max(0, Number(pay.extra_branches || 0));
      users += Math.max(0, Number(pay.extra_users || 0));
    } else if (pay.kind === 'plan' && (!bundled || start > bundled.at)) {
      bundled = {
        b: Math.max(0, Number(pay.extra_branches || 0)),
        u: Math.max(0, Number(pay.extra_users || 0)),
        at: start,
      };
    }
  }
  if (bundled) {
    branches += bundled.b;
    users += bundled.u;
  }

  let manualKnown = true;
  const manual = await db
    .from('cd_profiles')
    .select('extra_branches, extra_users, manual_extra_branches, manual_extra_users')
    .eq('id', userId)
    .maybeSingle();
  if (manual.error) {
    manualKnown = false;
    const cur = await db
      .from('cd_profiles')
      .select('extra_branches, extra_users')
      .eq('id', userId)
      .maybeSingle();
    branches = Math.max(branches, Number(cur.data?.extra_branches || 0));
    users = Math.max(users, Number(cur.data?.extra_users || 0));
  } else if (manual.data) {
    branches += Math.max(0, Number(manual.data.manual_extra_branches || 0));
    users += Math.max(0, Number(manual.data.manual_extra_users || 0));
  }
  void manualKnown;

  branches = Math.min(500, branches);
  users = Math.min(500, users);
  const { error } = await db
    .from('cd_profiles')
    .update({ extra_branches: branches, extra_users: users })
    .eq('id', userId);
  if (error && !isMissingTableError(error)) {
    throw new Error(`Could not update add-on limits: ${error.message}`);
  }
  return { extraBranches: branches, extraUsers: users };
}

/**
 * Insert a cd_payments row, tolerant of pre-phase16 schema
 * (kind 'addon' / addon columns / expires_at not there yet —
 * the intent still rides in notes jsonb).
 */
export async function insertPaymentRow(
  db: SupabaseClient,
  row: Record<string, unknown>
): Promise<{ data: PaymentRow | null; error: DbError }> {
  const cols =
    'id, user_id, kind, plan_id, extra_branches, extra_users, months, letter_packs, amount_paise, status, razorpay_order_id, razorpay_payment_id, razorpay_subscription_id, applied_at, created_at, notes';
  const first = await db.from('cd_payments').insert(row).select(cols).maybeSingle();
  if (!first.error) return { data: first.data as PaymentRow, error: null };
  if (!isMissingTableError(first.error) && first.error.code !== '23514') {
    return { data: null, error: first.error };
  }
  const legacy: Record<string, unknown> = { ...row };
  delete legacy.addon_type;
  delete legacy.addon_qty;
  delete legacy.expires_at;
  if (legacy.kind === 'addon') {
    legacy.kind = 'plan';
    legacy.plan_id = legacy.plan_id || 'pro';
  }
  const second = await db.from('cd_payments').insert(legacy).select(cols).maybeSingle();
  return { data: second.data as PaymentRow | null, error: second.error };
}

/**
 * Apply a paid purchase to cd_profiles: plan + add-on counts +
 * expiry, or letter-pack credits. Falls back to core columns when
 * the phase-15 add-on columns do not exist yet, so a paid user is
 * never left un-activated because of migration order.
 */
export async function activatePurchase(
  db: SupabaseClient,
  userId: string,
  priced: PricedPurchase,
  opts?: { expiresAt?: string | null }
): Promise<void> {
  if (priced.kind === 'addon') {
    // Separate add-on: base plan untouched, only limits move.
    // The paying row/subscription must already be recorded so
    // the recompute can see it (verify/webhook insert first).
    await syncAddonLimits(db, userId);
    return;
  }
  if (priced.kind === 'letter_pack') {
    const { data: profile } = await db
      .from('cd_profiles')
      .select('letter_credits')
      .eq('id', userId)
      .maybeSingle();
    const balance =
      Math.max(0, Number(profile?.letter_credits || 0)) +
      priced.letterPacks * LETTER_PACK_LETTERS;
    const { error } = await db
      .from('cd_profiles')
      .upsert({ id: userId, letter_credits: balance }, { onConflict: 'id' });
    if (error) throw new Error(`Could not credit letters: ${error.message}`);
    return;
  }

  const now = new Date();
  const expires =
    opts?.expiresAt ??
    new Date(
      now.getFullYear(),
      now.getMonth() + priced.months,
      now.getDate()
    ).toISOString();
  const full = {
    id: userId,
    plan: priced.planId,
    extra_branches: priced.extraBranches,
    extra_users: priced.extraUsers,
    plan_started_at: now.toISOString(),
    plan_expires_at: expires,
    billing_type: 'prepaid',
  };
  const { error } = await db
    .from('cd_profiles')
    .upsert(full, { onConflict: 'id' });
  if (!error) {
    // Re-add separate add-ons/manual grants on top of bundled.
    await syncAddonLimits(db, userId).catch(() => {});
    return;
  }
  if (!isMissingTableError(error)) {
    throw new Error(`Could not activate plan: ${error.message}`);
  }
  // Pre-migration columns missing: activate with core columns only.
  const { error: coreError } = await db.from('cd_profiles').upsert(
    {
      id: userId,
      plan: priced.planId,
      plan_started_at: now.toISOString(),
      plan_expires_at: expires,
      billing_type: 'prepaid',
    },
    { onConflict: 'id' }
  );
  if (coreError) throw new Error(`Could not activate plan: ${coreError.message}`);
}

/**
 * Mark a cd_payments row paid and apply it exactly once.
 * Returns 'applied' | 'already-applied' | 'not-found'.
 */
export async function applyPaymentRow(
  db: SupabaseClient,
  row: PaymentRow,
  payment: RazorpayEntity | null,
  opts?: { expiresAt?: string | null }
): Promise<'applied' | 'already-applied'> {
  // Atomic claim: only the caller that flips applied_at applies.
  const { data: claimed, error } = await db
    .from('cd_payments')
    .update({
      status: 'paid',
      razorpay_payment_id: payment?.id ?? row.razorpay_payment_id,
      method: payment?.method ?? null,
      email: payment?.email ?? null,
      contact: payment?.contact ?? null,
      applied_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', row.id)
    .is('applied_at', null)
    .select('id')
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!claimed) return 'already-applied';
  await activatePurchase(db, row.user_id, pricedFromRow(row), opts);
  return 'applied';
}

/** Upsert the cd_subscriptions mirror row from a Razorpay entity. */
export async function upsertSubscriptionRow(
  db: SupabaseClient,
  userId: string,
  priced: PricedPurchase,
  sub: RazorpayEntity
): Promise<void> {
  const base = {
    user_id: userId,
    razorpay_subscription_id: sub.id,
    razorpay_plan_id: sub.plan_id ?? null,
    plan_id: priced.planId,
    extra_branches: priced.extraBranches,
    extra_users: priced.extraUsers,
    amount_paise: priced.monthlyInr * 100,
    currency: 'INR',
    status: sub.status || 'created',
    current_start: ts(sub.current_start),
    current_end: ts(sub.current_end),
    charge_at: ts(sub.charge_at),
    cancel_at_period_end: Boolean(sub.cancel_at_cycle_end),
    ended_at: ts(sub.ended_at),
    notes: sub.notes ?? intentNotes(userId, priced),
    updated_at: new Date().toISOString(),
  };
  const { error } = await db.from('cd_subscriptions').upsert(
    {
      ...base,
      kind: priced.kind,
      addon_type: priced.addonType,
      addon_qty: priced.addonQty,
    },
    { onConflict: 'razorpay_subscription_id' }
  );
  if (!error) return;
  if (!isMissingTableError(error) && error.code !== '23514' && error.code !== '23502') {
    throw new Error(error.message);
  }
  // Pre-phase16: no kind/addon columns, plan_id NOT NULL + check.
  // Intent still rides in notes; extra_* carry the add-on qty.
  const { error: legacyError } = await db.from('cd_subscriptions').upsert(
    { ...base, plan_id: priced.planId || 'pro' },
    { onConflict: 'razorpay_subscription_id' }
  );
  if (legacyError) throw new Error(legacyError.message);
}

/** Remember the Razorpay customer id on the profile (best-effort). */
export async function rememberCustomerId(
  db: SupabaseClient,
  userId: string,
  customerId: string | null | undefined
): Promise<void> {
  if (!customerId) return;
  await db
    .from('cd_profiles')
    .update({ razorpay_customer_id: customerId })
    .eq('id', userId);
}
