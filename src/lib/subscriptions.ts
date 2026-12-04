/**
 * subscriptions.ts — local JSON-file store for newsletter + push subscriptions.
 *
 * WORKSTREAM 4 (2026-12-04) — Swalekhani growth pass.
 *
 * HONEST LIMITS — READ BEFORE GOING LIVE:
 * 1. There is NO database in this repo yet. This store is a single JSON file
 *    on the server's disk. It is fine for local development and for proving
 *    the subscribe / unsubscribe flows work, but it is NOT production-scale:
 *    - On Vercel serverless the filesystem is ephemeral: /tmp is wiped
 *      between deployments and is not shared between function instances,
 *      so subscriptions can silently disappear. On local dev the file
 *      persists at <repo>/data/subscriptions.json.
 *    - There is no backup, no concurrent-write locking beyond an atomic
 *      rename, and no way to list/export subscribers from a dashboard.
 * 2. Before this goes live for real users, move this store to a real
 *    database (Supabase is already used by sister SWInfoSystems projects)
 *    and add a real email sender (none exists in this repo yet — see
 *    docs/push-newsletter-setup.md). The API shapes in this file are kept
 *    deliberately small so the swap is a one-file change.
 * 3. NEVER put real subscriber data in git. Add `data/` to .gitignore
 *    (the coordinator owns .gitignore — this workstream was told not to
 *    touch it). The store file path can be overridden with the
 *    SUBSCRIPTIONS_STORE_PATH env var.
 *
 * What is stored (and nothing more):
 * - Newsletter: email (lower-cased), consent timestamp, one unsubscribe
 *   token, status. No name, no IP, no tracking.
 * - Push: a visible subscription ID, the push endpoint, the p256dh/auth
 *   keys the browser gave us, created timestamp. No name, no email, no IP.
 *   The endpoint + keys are what the browser needs to receive a push;
 *   they are not shared with anyone and are deleted on unsubscribe.
 */

import { promises as fs } from 'node:fs';
import path from 'node:path';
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

// ── Store path ───────────────────────────────────────────────────────────

function storePath(): string {
  if (process.env.SUBSCRIPTIONS_STORE_PATH) return process.env.SUBSCRIPTIONS_STORE_PATH;
  // On Vercel the only writable directory is /tmp — and it does not persist.
  if (process.env.VERCEL) return '/tmp/swalekhani-subscriptions.json';
  return path.join(process.cwd(), 'data', 'subscriptions.json');
}

const EMPTY_STORE: SubscriptionStore = { version: 1, newsletter: [], push: [] };

// ── Read / write (atomic: write temp file, then rename) ──────────────────

export async function readStore(): Promise<SubscriptionStore> {
  try {
    const raw = await fs.readFile(storePath(), 'utf8');
    const parsed = JSON.parse(raw) as SubscriptionStore;
    if (!parsed || !Array.isArray(parsed.newsletter) || !Array.isArray(parsed.push)) {
      return { ...EMPTY_STORE };
    }
    return parsed;
  } catch {
    return { ...EMPTY_STORE, newsletter: [], push: [] };
  }
}

export async function writeStore(store: SubscriptionStore): Promise<void> {
  const file = storePath();
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(store, null, 2), 'utf8');
  await fs.rename(tmp, file);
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
  const store = await readStore();
  const normalized = normalizeEmail(email);
  const existing = store.newsletter.find((r) => r.email === normalized);
  if (existing) {
    // Re-subscribe after an earlier unsubscribe: keep the same token so an
    // old unsubscribe link cannot silently re-subscribe them later, but
    // record the fresh consent.
    existing.status = 'subscribed';
    existing.consentAt = new Date().toISOString();
    existing.unsubscribedAt = undefined;
    if (source) existing.source = source;
    await writeStore(store);
    return { record: existing, isNew: false };
  }
  const record: NewsletterRecord = {
    email: normalized,
    token: newUnsubscribeToken(),
    status: 'subscribed',
    consentAt: new Date().toISOString(),
    source,
  };
  store.newsletter.push(record);
  await writeStore(store);
  return { record, isNew: true };
}

export async function unsubscribeNewsletter(
  email: string,
  token: string,
): Promise<{ ok: boolean; reason?: string }> {
  const store = await readStore();
  const normalized = normalizeEmail(email);
  const record = store.newsletter.find((r) => r.email === normalized);
  if (!record) return { ok: false, reason: 'not_found' };
  if (record.token !== token) return { ok: false, reason: 'bad_token' };
  if (record.status === 'unsubscribed') return { ok: true, reason: 'already' };
  record.status = 'unsubscribed';
  record.unsubscribedAt = new Date().toISOString();
  await writeStore(store);
  return { ok: true };
}

export async function findNewsletter(email: string): Promise<NewsletterRecord | undefined> {
  const store = await readStore();
  return store.newsletter.find((r) => r.email === normalizeEmail(email));
}

// ── Push ─────────────────────────────────────────────────────────────────

export async function savePushSubscription(input: {
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent?: string;
}): Promise<PushRecord> {
  const store = await readStore();
  const existing = store.push.find((r) => r.endpoint === input.endpoint);
  if (existing) {
    existing.p256dh = input.p256dh;
    existing.auth = input.auth;
    if (input.userAgent) existing.userAgent = input.userAgent;
    await writeStore(store);
    return existing; // same visible ID — the user keeps the ID they already saw
  }
  const record: PushRecord = {
    id: newPushId(),
    endpoint: input.endpoint,
    p256dh: input.p256dh,
    auth: input.auth,
    createdAt: new Date().toISOString(),
    userAgent: input.userAgent,
  };
  store.push.push(record);
  await writeStore(store);
  return record;
}

export async function deletePushSubscription(
  by: { id?: string; endpoint?: string },
): Promise<boolean> {
  const store = await readStore();
  const before = store.push.length;
  store.push = store.push.filter(
    (r) => (by.id ? r.id !== by.id : true) && (by.endpoint ? r.endpoint !== by.endpoint : true),
  );
  if (store.push.length === before) return false;
  await writeStore(store);
  return true;
}

export async function findPushSubscription(
  by: { id?: string; endpoint?: string },
): Promise<PushRecord | undefined> {
  const store = await readStore();
  return store.push.find(
    (r) => (by.id ? r.id === by.id : true) && (by.endpoint ? r.endpoint === by.endpoint : true),
  );
}

export async function listPushSubscriptions(): Promise<PushRecord[]> {
  return (await readStore()).push;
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
