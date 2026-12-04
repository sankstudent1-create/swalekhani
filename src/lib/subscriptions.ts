/**
 * subscriptions.ts — Supabase-backed store for newsletter + push subscriptions.
 *
 * MIGRATED 2026-12-04 from the local JSON-file store (workstream 4) to the
 * shared swremote Supabase project (same project as SWEcom / SW Commerce /
 * EduCore). Tables: `swalekhani_newsletter`, `swalekhani_push_subscriptions`
 * — see supabase/migrations/001_subscriptions.sql.
 *
 * WHY: the JSON file lived in /tmp on Vercel serverless — ephemeral and not
 * shared between function instances, so subscribers could silently
 * disappear after a redeploy. Supabase is the durable store now.
 *
 * ACCESS: every call below goes through the service-role client in
 * ./supabase-server.ts (server routes only). The tables have RLS enabled
 * with NO policies for anon/authenticated, so the anon key cannot read or
 * write them at all. The service key lives only in Vercel env, never in
 * browser code or git.
 *
 * API SHAPES UNCHANGED: the route handlers in src/app/api/{newsletter,push}
 * are untouched — same request/response fields, same rate limits, same
 * 48-char unsubscribe tokens, same push_ IDs, same do-not-email behaviour
 * on unsubscribe (the row is kept with status 'unsubscribed' so an old
 * signup cannot re-add the person; re-subscribing keeps the same token).
 *
 * What is stored (and nothing more):
 * - Newsletter: email (lower-cased), consent timestamp, one unsubscribe
 *   token, status. No name, no IP, no tracking.
 * - Push: a visible subscription ID, the push endpoint, the p256dh/auth
 *   keys the browser gave us, created timestamp. No name, no email, no IP.
 *   The endpoint + keys are what the browser needs to receive a push;
 *   they are not shared with anyone and are deleted on unsubscribe.
 */

import { getSupabaseServer } from './supabase-server';
import crypto from 'node:crypto';

// ── Types ────────────────────────────────────────────────────────────────

export interface NewsletterRecord {
  email: string; // lower-cased, trimmed
  token: string; // unsubscribe token (hex, 48 chars)
  status: 'subscribed' | 'unsubscribed';
  consentAt: string; // ISO timestamp of the explicit consent checkbox
  source?: string; // where the signup came from, e.g. "footer"
  unsubscribedAt?: string; // ISO timestamp, when status is 'unsubscribed'
}

export interface PushRecord {
  id: string; // visible subscription ID, e.g. "push_a1b2c3d4" — shown in PushSettings
  endpoint: string; // push service URL from the browser
  p256dh: string; // base64url public key from the browser
  auth: string; // base64url auth secret from the browser
  createdAt: string; // ISO timestamp
  userAgent?: string; // browser UA at subscribe time (debugging only)
}

export interface SubscriptionStore {
  version: 1;
  newsletter: NewsletterRecord[];
  push: PushRecord[];
}

// ── Row mapping (DB snake_case <-> TS camelCase) ─────────────────────────

interface NewsletterRow {
  email: string;
  token: string;
  status: 'subscribed' | 'unsubscribed';
  consent_at: string;
  source: string | null;
  unsubscribed_at: string | null;
}

interface PushRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  created_at: string;
  user_agent: string | null;
}

function toNewsletterRecord(row: NewsletterRow): NewsletterRecord {
  const record: NewsletterRecord = {
    email: row.email,
    token: row.token,
    status: row.status,
    consentAt: row.consent_at,
  };
  if (row.source) record.source = row.source;
  if (row.unsubscribed_at) record.unsubscribedAt = row.unsubscribed_at;
  return record;
}

function toPushRecord(row: PushRow): PushRecord {
  const record: PushRecord = {
    id: row.id,
    endpoint: row.endpoint,
    p256dh: row.p256dh,
    auth: row.auth,
    createdAt: row.created_at,
  };
  if (row.user_agent) record.userAgent = row.user_agent;
  return record;
}

function toNewsletterRow(record: NewsletterRecord): NewsletterRow {
  return {
    email: record.email,
    token: record.token,
    status: record.status,
    consent_at: record.consentAt,
    source: record.source ?? null,
    unsubscribed_at: record.unsubscribedAt ?? null,
  };
}

function toPushRow(record: PushRecord): PushRow {
  return {
    id: record.id,
    endpoint: record.endpoint,
    p256dh: record.p256dh,
    auth: record.auth,
    created_at: record.createdAt,
    user_agent: record.userAgent ?? null,
  };
}

// ── Whole-store read / write (compat shim) ───────────────────────────────
// The route handlers use the targeted functions below, not these. readStore
// / writeStore are kept so existing imports don't break: readStore loads
// every row; writeStore upserts every record it is given (it does NOT
// delete rows absent from the input — the targeted functions own deletes).

export async function readStore(): Promise<SubscriptionStore> {
  const supabase = getSupabaseServer();
  const [newsletterRes, pushRes] = await Promise.all([
    supabase
      .from('swalekhani_newsletter')
      .select('*')
      .order('email', { ascending: true }),
    supabase
      .from('swalekhani_push_subscriptions')
      .select('*')
      .order('created_at', { ascending: true }),
  ]);
  if (newsletterRes.error) throw new Error(`Supabase newsletter read failed: ${newsletterRes.error.message}`);
  if (pushRes.error) throw new Error(`Supabase push read failed: ${pushRes.error.message}`);
  return {
    version: 1,
    newsletter: (newsletterRes.data as NewsletterRow[]).map(toNewsletterRecord),
    push: (pushRes.data as PushRow[]).map(toPushRecord),
  };
}

export async function writeStore(store: SubscriptionStore): Promise<void> {
  const supabase = getSupabaseServer();
  if (store.newsletter.length > 0) {
    const { error } = await supabase
      .from('swalekhani_newsletter')
      .upsert(store.newsletter.map(toNewsletterRow), { onConflict: 'email' });
    if (error) throw new Error(`Supabase newsletter write failed: ${error.message}`);
  }
  if (store.push.length > 0) {
    const { error } = await supabase
      .from('swalekhani_push_subscriptions')
      .upsert(store.push.map(toPushRow), { onConflict: 'endpoint' });
    if (error) throw new Error(`Supabase push write failed: ${error.message}`);
  }
}

// ── Helpers ──────────────────────────────────────────────────────────────

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  // Deliberately simple: one @, something before and after, a dot in the domain.
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function newUnsubscribeToken(): string {
  return crypto.randomBytes(24).toString('hex');
}

export function newPushId(): string {
  return `push_${crypto.randomBytes(4).toString('hex')}`;
}

// ── Newsletter ───────────────────────────────────────────────────────────

export async function subscribeNewsletter(
  email: string,
  source?: string,
): Promise<{ record: NewsletterRecord; isNew: boolean }> {
  const supabase = getSupabaseServer();
  const normalized = normalizeEmail(email);
  const existing = await findNewsletter(normalized);
  if (existing) {
    // Re-subscribe after an earlier unsubscribe: keep the same token so an
    // old unsubscribe link cannot silently re-subscribe them later, but
    // record the fresh consent.
    const { data, error } = await supabase
      .from('swalekhani_newsletter')
      .update({
        status: 'subscribed',
        consent_at: new Date().toISOString(),
        unsubscribed_at: null,
        ...(source ? { source } : {}),
      })
      .eq('email', normalized)
      .select()
      .single();
    if (error || !data) {
      throw new Error(`Supabase re-subscribe failed: ${error?.message ?? 'no row returned'}`);
    }
    return { record: toNewsletterRecord(data as NewsletterRow), isNew: false };
  }
  const record: NewsletterRecord = {
    email: normalized,
    token: newUnsubscribeToken(),
    status: 'subscribed',
    consentAt: new Date().toISOString(),
    source,
  };
  const { error } = await supabase
    .from('swalekhani_newsletter')
    .insert(toNewsletterRow(record));
  if (error) {
    // Lost a race with a concurrent signup for the same email: treat it as
    // the re-subscribe path above instead of failing the user.
    if (error.code === '23505') return subscribeNewsletter(email, source);
    throw new Error(`Supabase subscribe failed: ${error.message}`);
  }
  return { record, isNew: true };
}

export async function unsubscribeNewsletter(
  email: string,
  token: string,
): Promise<{ ok: boolean; reason?: string }> {
  const supabase = getSupabaseServer();
  const normalized = normalizeEmail(email);
  const record = await findNewsletter(normalized);
  if (!record) return { ok: false, reason: 'not_found' };
  if (record.token !== token) return { ok: false, reason: 'bad_token' };
  if (record.status === 'unsubscribed') return { ok: true, reason: 'already' };
  const { error } = await supabase
    .from('swalekhani_newsletter')
    .update({ status: 'unsubscribed', unsubscribed_at: new Date().toISOString() })
    .eq('email', normalized);
  if (error) throw new Error(`Supabase unsubscribe failed: ${error.message}`);
  return { ok: true };
}

export async function listSubscribedNewsletter(): Promise<NewsletterRecord[]> {
  const supabase = getSupabaseServer();
  const { data, error } = await supabase
    .from('swalekhani_newsletter')
    .select('*')
    .eq('status', 'subscribed')
    .order('email', { ascending: true });
  if (error) throw new Error(`Supabase newsletter list failed: ${error.message}`);
  return (data as NewsletterRow[]).map(toNewsletterRecord);
}

export async function findNewsletter(email: string): Promise<NewsletterRecord | undefined> {
  const supabase = getSupabaseServer();
  const { data, error } = await supabase
    .from('swalekhani_newsletter')
    .select('*')
    .eq('email', normalizeEmail(email))
    .maybeSingle();
  if (error) throw new Error(`Supabase newsletter lookup failed: ${error.message}`);
  return data ? toNewsletterRecord(data as NewsletterRow) : undefined;
}

// ── Push ─────────────────────────────────────────────────────────────────

export async function savePushSubscription(input: {
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent?: string;
}): Promise<PushRecord> {
  const supabase = getSupabaseServer();
  const existing = await findPushSubscription({ endpoint: input.endpoint });
  if (existing) {
    const { data, error } = await supabase
      .from('swalekhani_push_subscriptions')
      .update({
        p256dh: input.p256dh,
        auth: input.auth,
        ...(input.userAgent ? { user_agent: input.userAgent } : {}),
      })
      .eq('endpoint', input.endpoint)
      .select()
      .single();
    if (error || !data) {
      throw new Error(`Supabase push update failed: ${error?.message ?? 'no row returned'}`);
    }
    return toPushRecord(data as PushRow); // same visible ID — the user keeps the ID they already saw
  }
  const record: PushRecord = {
    id: newPushId(),
    endpoint: input.endpoint,
    p256dh: input.p256dh,
    auth: input.auth,
    createdAt: new Date().toISOString(),
    userAgent: input.userAgent,
  };
  const { error } = await supabase
    .from('swalekhani_push_subscriptions')
    .insert(toPushRow(record));
  if (error) {
    // Lost a race with a concurrent save for the same endpoint.
    if (error.code === '23505') return savePushSubscription(input);
    throw new Error(`Supabase push save failed: ${error.message}`);
  }
  return record;
}

export async function deletePushSubscription(
  by: { id?: string; endpoint?: string },
): Promise<boolean> {
  const supabase = getSupabaseServer();
  let query = supabase.from('swalekhani_push_subscriptions').delete();
  if (by.id) query = query.eq('id', by.id);
  if (by.endpoint) query = query.eq('endpoint', by.endpoint);
  const { data, error } = await query.select('id');
  if (error) throw new Error(`Supabase push delete failed: ${error.message}`);
  return (data?.length ?? 0) > 0;
}

export async function findPushSubscription(
  by: { id?: string; endpoint?: string },
): Promise<PushRecord | undefined> {
  const supabase = getSupabaseServer();
  let query = supabase.from('swalekhani_push_subscriptions').select('*');
  if (by.id) query = query.eq('id', by.id);
  if (by.endpoint) query = query.eq('endpoint', by.endpoint);
  const { data, error } = await query.maybeSingle();
  if (error) throw new Error(`Supabase push lookup failed: ${error.message}`);
  return data ? toPushRecord(data as PushRow) : undefined;
}

export async function listPushSubscriptions(): Promise<PushRecord[]> {
  const supabase = getSupabaseServer();
  const { data, error } = await supabase
    .from('swalekhani_push_subscriptions')
    .select('*')
    .order('created_at', { ascending: true });
  if (error) throw new Error(`Supabase push list failed: ${error.message}`);
  return (data as PushRow[]).map(toPushRecord);
}

// ── Tiny in-memory rate limit (per key, best-effort; resets on restart) ──

const hits = new Map<string, { count: number; resetAt: number }>();

/** Allow `limit` calls per `windowMs` for `key`. Returns false when over the limit. */
export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || now > entry.resetAt) {
    hits.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}
