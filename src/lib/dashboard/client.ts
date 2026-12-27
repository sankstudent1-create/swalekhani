/**
 * Creative Director dashboard — browser Supabase client + shared helpers.
 * Anon (publishable) key only; every cd_* table is owner-only via RLS
 * (see supabase/dashboard-schema.sql). Never import the service-role
 * client (lib/supabase-server.ts) from dashboard code.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { sanitizeLetterHtml } from '@/lib/security/sanitize-html';
import { parseDob, istToday, occurrenceInYear } from './birthdays';

let client: SupabaseClient | null = null;

export function getDashboardClient(): SupabaseClient {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) {
    throw new Error(
      'Dashboard is not configured (missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY).'
    );
  }
  client = createClient(url, anon);
  return client;
}

export interface CdProfile {
  id: string;
  full_name: string;
  photo_url: string;
  plan: string;
  created_at: string;
  // Phase 4 (migration may not be run yet — all optional/tolerant)
  letter_credits?: number | null;
  billing_type?: string | null; // prepaid | postpaid | contract
  custom_databases?: number | null;
  custom_people_per_db?: number | null;
  custom_letters_per_month?: number | null;
  letter_rate_paise?: number | null;
  plan_started_at?: string | null;
  plan_expires_at?: string | null;
  payment_due_date?: string | null;
  plan_note?: string | null;
  // Add-ons (columns added by a later migration — optional/tolerant,
  // select('*') reads simply omit them before it runs)
  extra_branches?: number | null; // paid extra branch/sender profiles
  extra_users?: number | null; // paid extra user seats
  custom_emails_per_month?: number | null;
  // Phase 8 birthday auto-send (migration may not be run yet)
  birthday_auto_send?: boolean | null;
  birthday_profile_id?: string | null;
  birthday_subject?: string | null;
  birthday_body?: string | null;
  birthday_lang?: string | null;
  // International (phase 17 — optional/tolerant before migration)
  billing_country?: string | null; // IN | AE | KE | PH | OTHER
  dodo_customer_id?: string | null;
}

export interface CommProfile {
  id: string;
  user_id: string;
  name: string;
  designation: string;
  organisation: string;
  email: string;
  phone: string;
  address: string;
  header_text: string;
  footer_text: string;
  signature_name: string;
  department?: string;
  logo_url?: string;
  signature_url?: string;
  logo_position?: string;
  logo_size?: string;
  outward_prefix?: string;
  outward_next?: number;
  header_mode?: string;
  header_image_url?: string;
  header_html?: string;
  footer_mode?: string;
  footer_image_url?: string;
  footer_html?: string;
  header_layout?: string;
  /** Closing style: 'letter' | 'notice' | 'custom' (batch B; column
   *  added by supabase/dashboard-batch-b-schema.sql — code is tolerant
   *  until it runs, defaulting to 'letter'). */
  closing_style?: string;
  closing_text?: string;
  is_default: boolean;
  created_at: string;
}

export interface DbColumn {
  key: string;
  label: string;
  type: 'text' | 'number' | 'date' | 'email' | 'phone';
}

export type DbRow = Record<string, string>;

export interface PeopleDatabase {
  id: string;
  user_id: string;
  name: string;
  source: string;
  columns: DbColumn[];
  rows: DbRow[];
  row_count: number;
  department?: string;
  /** Google Sheet / CSV URL this database syncs from (batch B). */
  source_url?: string | null;
  source_synced_at?: string | null;
  /** Phase 8: re-sync automatically on page load when >6h stale. */
  auto_sync?: boolean | null;
  created_at: string;
  updated_at: string;
}

export interface CampaignFilter {
  column: string;
  op: 'eq' | 'neq' | 'contains' | 'gt' | 'lt' | 'empty' | 'notempty' | 'birthday_today';
  value: string;
}

export interface Campaign {
  id: string;
  user_id: string;
  name: string;
  subject: string;
  body: string;
  comm_profile_id: string | null;
  database_id: string | null;
  filters: CampaignFilter[];
  status: string;
  recipient_count: number;
  department?: string;
  /** Phase 8 scheduling (migration may not be run yet — tolerant).
   *  status flow: scheduled → sending → sent | failed | ready_to_print. */
  scheduled_at?: string | null;
  schedule_channel?: string | null; // 'email' | 'print'
  schedule_note?: string | null;
  schedule_lang?: string | null;
  created_at: string;
  updated_at: string;
}

/** Fill {field} merge tags from one person's row. Unknown tags stay visible. */
export function formatMergedValue(key: string, v: string): string {
  const raw = v.trim();
  // Amounts: 50000 -> 50,000 (Indian grouping), only for money-like fields.
  if (/amount|balance|fee|price|salary|loan|due_amount|payment|rent|emi/i.test(key)) {
    const num = Number(raw.replace(/[,₹\s]/g, ''));
    if (Number.isFinite(num) && Math.abs(num) >= 1000)
      return num.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  }
  // ISO dates: 2025-06-15 -> 15 June 2025, for date-like fields.
  if (/date|dob|birth/i.test(key)) {
    const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) {
      const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
      if (!Number.isNaN(d.getTime()))
        return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
    }
  }
  return v;
}

export function mergeFields(text: string, row: DbRow): string {
  return text.replace(/\{([a-zA-Z0-9_]+)\}/g, (whole, key: string) => {
    const v = row[key];
    return v !== undefined && v !== '' ? formatMergedValue(key, v) : whole;
  });
}

export function applyFilters(rows: DbRow[], filters: CampaignFilter[]): DbRow[] {
  return rows.filter((row) =>
    filters.every((f) => {
      const raw = (row[f.column] ?? '').trim();
      const val = f.value.trim();
      switch (f.op) {
        case 'eq':
          return raw.toLowerCase() === val.toLowerCase();
        case 'neq':
          return raw.toLowerCase() !== val.toLowerCase();
        case 'contains':
          return raw.toLowerCase().includes(val.toLowerCase());
        case 'gt': {
          const a = parseFloat(raw.replace(/[^0-9.-]/g, ''));
          const b = parseFloat(val.replace(/[^0-9.-]/g, ''));
          return !Number.isNaN(a) && !Number.isNaN(b) && a > b;
        }
        case 'lt': {
          const a = parseFloat(raw.replace(/[^0-9.-]/g, ''));
          const b = parseFloat(val.replace(/[^0-9.-]/g, ''));
          return !Number.isNaN(a) && !Number.isNaN(b) && a < b;
        }
        case 'empty':
          return raw === '';
        case 'notempty':
          return raw !== '';
        case 'birthday_today': {
          // Shared parser + Asia/Kolkata today (lib/dashboard/birthdays).
          const dob = parseDob(raw);
          if (!dob) return false;
          const today = istToday();
          const occ = occurrenceInYear(dob, today.year);
          return occ.month === today.month && occ.day === today.day;
        }
        default:
          return true;
      }
    })
  );
}

/** Smart filter suggestions from the data itself (AI-style heuristics). */
export function suggestFilters(db: PeopleDatabase): { label: string; filter: CampaignFilter }[] {
  const out: { label: string; filter: CampaignFilter }[] = [];
  for (const col of db.columns) {
    const values = db.rows.map((r) => (r[col.key] ?? '').trim()).filter(Boolean);
    if (!values.length) continue;
    const lower = col.label.toLowerCase();
    // Gender-like column with few distinct values
    const distinct = [...new Set(values.map((v) => v.toLowerCase()))];
    if (/gender|sex|ling/.test(lower) && distinct.length <= 4) {
      for (const d of distinct.slice(0, 3)) {
        const count = values.filter((v) => v.toLowerCase() === d).length;
        out.push({
          label: `Only ${d} (${count})`,
          filter: { column: col.key, op: 'eq', value: d },
        });
      }
    }
    // Overdue / defaulter signals
    if (/overdue|defaulter|due|pending|balance|amount|loan/.test(lower) && col.type === 'number') {
      const nums = values
        .map((v) => parseFloat(v.replace(/[^0-9.-]/g, '')))
        .filter((n) => !Number.isNaN(n) && n > 0)
        .sort((a, b) => a - b);
      if (nums.length >= 4) {
        const median = nums[Math.floor(nums.length / 2)];
        const count = nums.filter((n) => n > median).length;
        out.push({
          label: `${col.label} above ${median.toLocaleString('en-IN')} (${count})`,
          filter: { column: col.key, op: 'gt', value: String(median) },
        });
      }
    }
    // Missing contact data
    const missing = db.rows.length - values.length;
    if (missing > 0 && (col.type === 'email' || col.type === 'phone')) {
      out.push({
        label: `Missing ${col.label} (${missing})`,
        filter: { column: col.key, op: 'empty', value: '' },
      });
    }
  }
  return out.slice(0, 6);
}

export function slugKey(label: string, used: Set<string>): string {
  let key = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!key) key = 'field';
  let k = key;
  let i = 2;
  while (used.has(k)) k = `${key}_${i++}`;
  used.add(k);
  return k;
}

export function detectType(label: string, values: string[]): DbColumn['type'] {
  const l = label.toLowerCase();
  if (/email|mail/.test(l)) return 'email';
  if (/phone|mobile|contact|whatsapp/.test(l)) return 'phone';
  if (/amount|balance|paid|total|price/.test(l)) return 'number';
  if (/date|dob|birth/.test(l)) return 'date';
  const sample = values.filter(Boolean).slice(0, 20);
  if (sample.length && sample.every((v) => !Number.isNaN(parseFloat(v.replace(/[,₹\s]/g, ''))) && /^[₹\d,.\s-]+$/.test(v)))
    return 'number';
  return 'text';
}

/** Turn a header row + data rows (strings) into columns + row objects. */
export function tableToDatabase(
  header: string[],
  data: string[][]
): { columns: DbColumn[]; rows: DbRow[] } {
  const used = new Set<string>();
  const keys = header.map((h, i) => slugKey(h || `Field ${i + 1}`, used));
  const rows: DbRow[] = data
    .filter((r) => r.some((c) => String(c ?? '').trim() !== ''))
    .map((r) => {
      const obj: DbRow = {};
      keys.forEach((k, i) => {
        obj[k] = String(r[i] ?? '').trim();
      });
      return obj;
    });
  const columns: DbColumn[] = header.map((h, i) => ({
    key: keys[i],
    label: (h || `Field ${i + 1}`).trim(),
    type: detectType(h || '', rows.map((r) => r[keys[i]])),
  }));
  return { columns, rows };
}

/** Minimal RFC-4180 CSV parser (quotes, commas, newlines in quotes). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      cell = '';
      rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

/* ── Default sender profile ──────────────────────────────────────
 * Picking profiles[0] made the default depend on query order
 * (newest/alphabetical), so a test profile could win over the
 * organisation's own. Order now: last profile this browser used
 * for this workspace → profile on the most recent campaign →
 * the profile marked Default → the oldest profile (the own
 * organisation created first at setup). Data spellings are never
 * touched; this only chooses which existing profile is preselected. */
const LAST_PROFILE_KEY = 'sw-last-sender-profile';
export function rememberSenderProfile(ownerId: string, profileId: string): void {
  try {
    if (ownerId && profileId)
      localStorage.setItem(`${LAST_PROFILE_KEY}:${ownerId}`, profileId);
  } catch { /* storage blocked: defaulting still works without it */ }
}
export function pickSenderProfile<T extends { id: string; is_default?: boolean; created_at?: string }>(
  profiles: T[],
  ownerId = '',
  recentCampaignProfileIds: (string | null | undefined)[] = [],
): T | null {
  if (!profiles.length) return null;
  try {
    const last = ownerId ? localStorage.getItem(`${LAST_PROFILE_KEY}:${ownerId}`) : null;
    const hit = last ? profiles.find((x) => x.id === last) : undefined;
    if (hit) return hit;
  } catch { /* ignore */ }
  for (const id of recentCampaignProfileIds) {
    const hit = id ? profiles.find((x) => x.id === id) : undefined;
    if (hit) return hit;
  }
  return profiles.find((x) => x.is_default)
    ?? [...profiles].sort((a, b) =>
      String(a.created_at || '').localeCompare(String(b.created_at || '')))[0]
    ?? profiles[0];
}

export async function logUsage(kind: string, count = 1): Promise<void> {
  try {
    const safeCount = Math.max(0, Math.trunc(Number(count) || 0));
    if (!safeCount || !kind) return;
    const supabase = getDashboardClient();
    const { data } = await supabase.auth.getUser();
    if (!data.user) return;
    const ws = await resolveWorkspace().catch(() => null);
    await supabase.from('cd_usage_events').insert({
      user_id: ws?.ownerId ?? data.user.id, kind, count: safeCount,
    });
  } catch {
    /* usage logging must never block the user's work */
  }
}

/* ── Workspace / team-member context (Phase 5) ─────────────────────
 * Owner: ownerId = own id. Active team member: ownerId = the account
 * they were invited into, with role/departments/permissions. Pages
 * scope every query to ownerId; RLS (phase-5 SQL) is the real wall,
 * this keeps the UI honest and unmixed. Departments: ['All'] = every
 * department; [] = none (legacy empty rows are migrated to ['All']). */
export interface WorkspaceContext {
  userId: string;
  ownerId: string;
  isMember: boolean;
  role: string;
  departments: string[];
  permissions: Record<string, boolean>;
}

export function deptAllowed(ws: WorkspaceContext | null, department: unknown): boolean {
  if (!ws || !ws.isMember) return true;
  if (ws.departments.includes('All')) return true;
  const dept = String(department || 'General');
  return ws.departments.includes(dept);
}

export async function resolveWorkspace(): Promise<WorkspaceContext | null> {
  try {
    const supabase = getDashboardClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return null;
    const self: WorkspaceContext = {
      userId: auth.user.id, ownerId: auth.user.id, isMember: false,
      role: 'owner', departments: ['All'], permissions: {},
    };
    const email = (auth.user.email || '').trim().toLowerCase();
    const cols = 'owner_id, role, departments, permissions, status';
    const [byId, byEmail] = await Promise.all([
      supabase.from('cd_team_members').select(cols)
        .eq('user_id', auth.user.id).eq('status', 'active').limit(5),
      email
        ? supabase.from('cd_team_members').select(cols)
            .eq('email', email).eq('status', 'active').limit(5)
        : Promise.resolve({ data: [], error: null }),
    ]);
    if (byId.error && byEmail.error) return self;
    const rows = [...(byId.data ?? []), ...(byEmail.data ?? [])];
    const mine = rows.find((r) => String(r.owner_id) !== auth.user.id);
    if (!mine) return self;
    return {
      userId: auth.user.id,
      ownerId: String(mine.owner_id),
      isMember: true,
      role: String(mine.role || 'staff'),
      departments: Array.isArray(mine.departments) ? mine.departments.map(String) : [],
      permissions: (mine.permissions ?? {}) as Record<string, boolean>,
    };
  } catch {
    return null;
  }
}


export interface SmtpCredential {
  id: string;
  name: string;
  from_name: string;
  from_email: string;
  host: string;
  port: number;
  secure: boolean;
  username: string;
  is_default: boolean;
  last_tested_at: string | null;
  last_test_ok: boolean | null;
  created_at: string;
}

/** Auto-detect SMTP settings from an email address (Phase 2 credentials). */
export function detectSmtp(email: string): {
  host: string; port: number; secure: boolean; username: string; hint: string;
} {
  const e = email.trim().toLowerCase();
  const domain = e.split('@')[1] || '';
  const known: Record<string, { host: string; hint: string }> = {
    'gmail.com': { host: 'smtp.gmail.com', hint: 'Gmail needs an App Password (Google Account → Security → App passwords), not your normal password.' },
    'googlemail.com': { host: 'smtp.gmail.com', hint: 'Gmail needs an App Password, not your normal password.' },
    'outlook.com': { host: 'smtp-mail.outlook.com', hint: 'Outlook/Hotmail: use port 587 with STARTTLS (secure off).' },
    'hotmail.com': { host: 'smtp-mail.outlook.com', hint: 'Outlook/Hotmail: use port 587 with STARTTLS (secure off).' },
    'live.com': { host: 'smtp-mail.outlook.com', hint: 'Outlook: use port 587 with STARTTLS (secure off).' },
    'yahoo.com': { host: 'smtp.mail.yahoo.com', hint: 'Yahoo needs an App Password from Account Security.' },
    'yahoo.in': { host: 'smtp.mail.yahoo.com', hint: 'Yahoo needs an App Password from Account Security.' },
    'zoho.com': { host: 'smtp.zoho.com', hint: 'Zoho: use an App Password if 2FA is on.' },
    'zoho.in': { host: 'smtp.zoho.in', hint: 'Zoho India: use an App Password if 2FA is on.' },
    'rediffmail.com': { host: 'smtp.rediffmail.com', hint: '' },
  };
  if (known[domain]) {
    const outlook = domain.includes('outlook') || domain.includes('hotmail') || domain === 'live.com';
    return {
      host: known[domain].host,
      port: outlook ? 587 : 465,
      secure: !outlook,
      username: e,
      hint: known[domain].hint,
    };
  }
  return {
    host: domain ? `smtp.${domain}` : '',
    port: 465,
    secure: true,
    username: e,
    hint: domain
      ? `Guessed smtp.${domain} for your domain mail — check your hosting panel if the test fails (common alternatives: mail.${domain}, port 587).`
      : '',
  };
}

/** Call a dashboard server API with the signed-in user's access token.
 *  Refreshes the session first when the access token is expired or
 *  about to expire, and retries once after a refresh on a 401 — an
 *  idle tab must not fail every API call until manual re-login. */
export async function dashboardApi<T>(path: string, init?: RequestInit): Promise<T> {
  const supabase = getDashboardClient();

  async function freshToken(forceRefresh: boolean): Promise<string | null> {
    const { data } = await supabase.auth.getSession();
    const session = data.session;
    if (!session) return null;
    const expiresAtMs = (session.expires_at ?? 0) * 1000;
    const expiringSoon = !expiresAtMs || expiresAtMs - Date.now() < 60_000;
    if (forceRefresh || expiringSoon) {
      const { data: refreshed } = await supabase.auth.refreshSession();
      if (refreshed.session?.access_token) return refreshed.session.access_token;
      // Refresh failed: fall back to the existing token only if it
      // has not actually expired yet.
      if (expiresAtMs > Date.now()) return session.access_token;
      return null;
    }
    return session.access_token;
  }

  async function attempt(token: string): Promise<Response> {
    const bust =
      !init?.method || init.method === 'GET'
        ? `${path}${path.includes('?') ? '&' : '?'}_t=${Date.now()}`
        : path;
    return fetch(bust, {
      cache: 'no-store',
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(init?.headers || {}),
      },
    });
  }

  const token = await freshToken(false);
  if (!token) throw new Error('Please log in again.');
  let res = await attempt(token);
  if (res.status === 401) {
    // Token may have expired between getSession and the request, or
    // the stored session is stale. Refresh once and retry once; a
    // 401 means the server rejected before processing, so replaying
    // the same JSON body is safe.
    const retryToken = await freshToken(true);
    if (retryToken && retryToken !== token) res = await attempt(retryToken);
  }
  const json = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(json.error || `Request failed (${res.status}).`);
  return json;
}

/** User plans (pricing approved 2026-12-23).
 *  1 sender profile = 1 branch. Every paid plan includes ALL
 *  features; plans differ only in branches, users, letters and the
 *  email cap. Free: email + WhatsApp locked. Existing users over a
 *  new limit keep their data — only creating new
 *  profiles/users/databases/letters is blocked.
 *
 *  `users` counts every login INCLUDING the owner; `teamUsers` is
 *  the invited seats on top of the owner (users - 1), kept for the
 *  existing team-seat consumers. `branches` and `senderProfiles`
 *  are the same limit under both names.
 *
 *  Unlimited is the UNLIMITED sentinel (-1), never Infinity, so a
 *  plan/limit object always serialises to JSON safely. Always test
 *  with isUnlimited() and display with formatLimit(). */
export const UNLIMITED = -1;
export function isUnlimited(limit: number | null | undefined): boolean {
  return typeof limit === 'number' && limit < 0;
}
export function formatLimit(limit: number | null | undefined): string {
  return isUnlimited(limit) ? 'Unlimited' : Math.max(0, Math.trunc(Number(limit) || 0)).toLocaleString('en-IN');
}

/** ── Shared number definitions (Batch B, 2026-12-27) ─────────────
 * One definition, used by the dashboard AND Super Admin, so the
 * same word never means two different counts:
 *  - email "sent"   = cd_email_sends row with status 'sent'
 *  - email "failed" = status 'failed' ONLY (never "not sent")
 *  - email "other"  = any other status (queued/unknown/legacy)
 *  - email "total"  = sent + failed + other (every row in scope)
 *  - delivery rate  = sent / (sent + failed) — finished attempts
 *    only; "other" rows are shown separately, never in the rate.
 * Scope (own account vs all accounts, loaded cap) is labelled in
 * the UI next to the number; the definitions above never change. */
export interface EmailDeliveryStats {
  sent: number; failed: number; other: number; total: number;
  /** % of finished attempts delivered; null when none finished. */
  rate: number | null;
}
export function emailStatsFromCounts(sent: number, failed: number, total: number): EmailDeliveryStats {
  const s = Math.max(0, Math.trunc(sent) || 0);
  const f = Math.max(0, Math.trunc(failed) || 0);
  const t = Math.max(s + f, Math.trunc(total) || 0);
  return {
    sent: s, failed: f, other: t - s - f, total: t,
    rate: s + f > 0 ? Math.round((s / (s + f)) * 100) : null,
  };
}
export function emailDeliveryStats(
  rows: readonly { status?: unknown }[] | null | undefined
): EmailDeliveryStats {
  const list = rows ?? [];
  return emailStatsFromCounts(
    list.filter((r) => r.status === 'sent').length,
    list.filter((r) => r.status === 'failed').length,
    list.length
  );
}

/** People capacity in one sentence, same wording everywhere:
 *  per-database cap × databases = total people. */
export function peopleCapacityText(databases: number, peoplePerDb: number, totalPeople: number): string {
  const dbs = Math.max(0, Math.trunc(databases) || 0);
  const each = Math.max(0, Math.trunc(peoplePerDb) || 0);
  const total = Math.max(0, Math.trunc(totalPeople) || 0);
  const base = `${dbs.toLocaleString('en-IN')} database${dbs === 1 ? '' : 's'} × ${each.toLocaleString('en-IN')} people each`;
  return dbs * each === total
    ? `${base} = ${total.toLocaleString('en-IN')} people in total`
    : `${base} · ${total.toLocaleString('en-IN')} people in total`;
}

/** Add-on prices (per month unless noted). */
export const EXTRA_BRANCH_PRICE_INR = 199;
export const EXTRA_USER_PRICE_INR = 49;
export const LETTER_PACK_PRICE_INR = 199; // one-time
export const LETTER_PACK_LETTERS = 500;
export const ADDON_PRICES = {
  extraBranchInr: EXTRA_BRANCH_PRICE_INR,
  extraUserInr: EXTRA_USER_PRICE_INR,
  letterPackInr: LETTER_PACK_PRICE_INR,
  letterPackLetters: LETTER_PACK_LETTERS,
} as const;

export interface CdPlan {
  id: string;
  name: string;
  tagline: string;
  priceInr: number; // per month; 0 = free
  databases: number;
  people: number; // total across databases
  peoplePerDb: number;
  lettersPerMonth: number; // included letters; UNLIMITED = no cap
  extraLetterPaise: number; // price per extra letter (0 = n/a)
  branches: number; // branch/sender profiles; UNLIMITED = no cap
  senderProfiles: number; // same limit as branches (legacy name)
  users: number; // total logins including the owner
  teamUsers: number; // invited seats = users - 1
  emailWhatsapp: boolean;
  emailsPerMonth: number; // server email cap; 0 = locked
  features: string[];
}

export const CD_PLANS: CdPlan[] = [
  {
    id: 'free',
    name: 'Free Trial',
    tagline: 'Try the full letter studio for one branch',
    priceInr: 0,
    databases: 1,
    people: 50,
    peoplePerDb: 50,
    lettersPerMonth: 25,
    extraLetterPaise: 50,
    branches: 1,
    senderProfiles: 1,
    users: 1,
    teamUsers: 0,
    emailWhatsapp: false,
    emailsPerMonth: 0,
    features: [
      '1 branch / sender profile · 1 user (only you)',
      '25 letters / month',
      '1 database · 50 people',
      'Letter studio in 25 languages + AI writing',
      'Print + PDF bulk letters',
      'Email + WhatsApp locked — upgrade to unlock',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    tagline: 'For a single-branch society, school or business',
    priceInr: 499,
    databases: 5,
    people: 25000,
    peoplePerDb: 5000,
    lettersPerMonth: 5000,
    extraLetterPaise: 50,
    branches: 1,
    senderProfiles: 1,
    users: 3,
    teamUsers: 2,
    emailWhatsapp: true,
    emailsPerMonth: 2000,
    features: [
      'All features included',
      '1 branch / sender profile · 3 users',
      '5,000 letters / month included',
      'Email up to 2,000 / month + WhatsApp',
      '5 databases · 5,000 people each',
      'Extra branch ₹199/month · extra user ₹49/month',
      '₹199 letter pack = 500 extra letters (one-time)',
      'Birthday letters, Relationship Manager, Analytics',
    ],
  },
  {
    id: 'business',
    name: 'Business',
    tagline: 'For organisations with up to 5 branches',
    priceInr: 999,
    databases: 25,
    people: 125000,
    peoplePerDb: 5000,
    lettersPerMonth: UNLIMITED,
    extraLetterPaise: 0,
    branches: 5,
    senderProfiles: 5,
    users: 15,
    teamUsers: 14,
    emailWhatsapp: true,
    emailsPerMonth: 20000,
    features: [
      'All features included',
      '5 branches / sender profiles · 15 users',
      'Unlimited print / PDF letters',
      'Email fair-use up to 20,000 / month + WhatsApp',
      '25 databases · 5,000 people each',
      'Extra branch ₹199/month · extra user ₹49/month',
      'Direct support from the SWInfoSystems team',
    ],
  },
  {
    id: 'multi_branch',
    name: 'Multi-Branch',
    tagline: 'For banks and societies running many branches',
    priceInr: 1999,
    databases: 50,
    people: 250000,
    peoplePerDb: 5000,
    lettersPerMonth: UNLIMITED,
    extraLetterPaise: 0,
    branches: 10,
    senderProfiles: 10,
    users: 30,
    teamUsers: 29,
    emailWhatsapp: true,
    emailsPerMonth: 50000,
    features: [
      'All features included',
      '10 branches / sender profiles · 30 users',
      'Unlimited print / PDF letters',
      'Email up to 50,000 / month + WhatsApp',
      '50 databases · 5,000 people each',
      'Extra branch ₹199/month · extra user ₹49/month',
      'Example: 25 branches = ₹1,999 + 15 × ₹199 = ₹4,984/month',
      'Direct support from the SWInfoSystems team',
    ],
  },
];

/** Custom / postpaid / contract accounts (plan id 'custom', set by
 *  Super Admin after review). Generous defaults; the custom_*
 *  columns on the profile override them in effectiveLimits(). */
export const CUSTOM_PLAN: CdPlan = {
  id: 'custom',
  name: 'Custom',
  tagline: 'Limits as agreed with the SWInfoSystems team',
  priceInr: 0,
  databases: 25,
  people: 125000,
  peoplePerDb: 5000,
  lettersPerMonth: UNLIMITED,
  extraLetterPaise: 0,
  branches: UNLIMITED,
  senderProfiles: UNLIMITED,
  users: 26,
  teamUsers: 25,
  emailWhatsapp: true,
  emailsPerMonth: 50000,
  features: ['All features included', 'Limits as agreed'],
};

export function planById(id: string | null | undefined): CdPlan {
  if (id === 'custom' || (typeof id === 'string' && id.startsWith('custom_')))
    return CUSTOM_PLAN;
  return CD_PLANS.find((p) => p.id === id) ?? CD_PLANS[0];
}

/** Effective limits for an account: custom-plan overrides (set by
 *  Super Admin after a custom/postpaid/contract request) and paid
 *  add-ons (extra_branches / extra_users) win over the standard
 *  plan. Tolerant when those columns do not exist yet — missing or
 *  invalid values count as zero, never a crash. */
export function effectiveLimits(profile: Partial<CdProfile> | null | undefined) {
  const plan = planById(profile?.plan);
  const posInt = (v: unknown, fallback: number) => {
    const n = Math.trunc(Number(v));
    return Number.isFinite(n) && n > 0 ? n : fallback;
  };
  const nonNegInt = (v: unknown) => {
    const n = Math.trunc(Number(v));
    return Number.isFinite(n) && n > 0 ? n : 0;
  };
  const databases = posInt(profile?.custom_databases, plan.databases);
  const peoplePerDb = posInt(profile?.custom_people_per_db, plan.peoplePerDb);
  const extraBranches = nonNegInt(profile?.extra_branches);
  const extraUsers = nonNegInt(profile?.extra_users);
  const branches = isUnlimited(plan.branches)
    ? UNLIMITED
    : plan.branches + extraBranches;
  const users = plan.users + extraUsers;
  // custom_letters_per_month = -1 means unlimited letters.
  const customLetters = Math.trunc(Number(profile?.custom_letters_per_month));
  const lettersPerMonth =
    customLetters === UNLIMITED
      ? UNLIMITED
      : posInt(profile?.custom_letters_per_month, plan.lettersPerMonth);
  return {
    plan,
    databases,
    peoplePerDb,
    people: profile?.custom_people_per_db || profile?.custom_databases
      ? databases * peoplePerDb
      : plan.people,
    lettersPerMonth,
    branches,
    senderProfiles: branches,
    users,
    teamUsers: Math.max(0, users - 1),
    extraBranches,
    extraUsers,
    emailWhatsapp: plan.emailWhatsapp,
    emailsPerMonth: posInt(profile?.custom_emails_per_month, plan.emailsPerMonth),
    billingType: profile?.billing_type || 'prepaid',
  };
}

export interface UsageEventLike {
  kind: string;
  count?: number | null;
  created_at?: string | null;
}

export interface LetterBalance {
  plan: CdPlan;
  included: number; // monthly included; UNLIMITED (-1) = no cap
  topUp: number; // letter_credits pack balance
  used: number; // letters output this month (print + PDF + email)
  balance: number; // included + topUp - used, never below 0; UNLIMITED if uncapped
  overLimit: number; // letters used beyond included + topUp (0 when inside / uncapped)
  unlimited: boolean; // true when lettersPerMonth is UNLIMITED
  postpaid: boolean; // postpaid/contract: letters billed, never blocked
  billingType: string;
}

/** Letter balance from usage events + profile.letter_credits.
 *  Tolerant: missing profile/credits/events all count as zero. */
export function letterBalance(
  profile: Partial<CdProfile> | null | undefined,
  usageEvents: UsageEventLike[] | null | undefined,
  now: Date = new Date()
): LetterBalance {
  const limits = effectiveLimits(profile);
  const plan = limits.plan;
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  // Every letter that leaves the dashboard counts once: printed,
  // downloaded as PDF, or emailed. Monthly for every plan (Free
  // included) — the cap resets on the 1st.
  const used = (usageEvents ?? [])
    .filter(
      (e) =>
        e.kind === 'letters_printed' ||
        e.kind === 'letters_downloaded' ||
        e.kind === 'emails_sent'
    )
    .filter((e) => {
      const t = e.created_at ? new Date(e.created_at).getTime() : NaN;
      return Number.isNaN(t) || t >= monthStart;
    })
    .reduce((n, e) => n + Math.max(0, Math.trunc(Number(e.count) || 0)), 0);
  const unlimited = isUnlimited(limits.lettersPerMonth);
  const included = unlimited ? UNLIMITED : Math.max(0, Math.trunc(limits.lettersPerMonth) || 0);
  const topUp = Math.max(0, Number(profile?.letter_credits) || 0);
  const billingType = limits.billingType;
  return {
    plan,
    included,
    topUp,
    used,
    balance: unlimited ? UNLIMITED : Math.max(0, included + topUp - used),
    overLimit: unlimited ? 0 : Math.max(0, used - included - topUp),
    unlimited,
    postpaid: billingType === 'postpaid' || billingType === 'contract',
    billingType,
  };
}

/** Load the signed-in account's letter balance. Returns null when
 *  it cannot be determined (offline / pre-migration) so callers
 *  never block work on a failed balance check. */
export async function fetchLetterBalance(): Promise<{
  profile: CdProfile | null;
  balance: LetterBalance;
} | null> {
  try {
    const supabase = getDashboardClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return null;
    const ws = await resolveWorkspace().catch(() => null);
    const ownerId = ws?.ownerId ?? auth.user.id;
    const [profileRes, usageRes] = await Promise.all([
      supabase.from('cd_profiles').select('*').eq('id', ownerId).maybeSingle(),
      supabase
        .from('cd_usage_events')
        .select('kind,count,created_at')
        .eq('user_id', ownerId)
        .in('kind', ['letters_printed', 'letters_downloaded', 'emails_sent'])
        .order('created_at', { ascending: false })
        .limit(2000),
    ]);
    if (profileRes.error) return null;
    const profile = (profileRes.data as CdProfile | null) ?? null;
    const events = usageRes.error ? [] : ((usageRes.data as UsageEventLike[]) ?? []);
    return { profile, balance: letterBalance(profile, events) };
  } catch {
    return null;
  }
}

/** Parse SQL INSERT dump text into header + rows (Phase 3 SQL import).
 *  Handles: INSERT INTO t (a,b) VALUES (1,'x'),(2,'y'); multiple
 *  statements, quoted strings with '' escapes, NULL, numbers. */
export function parseSqlInserts(sql: string): { header: string[]; rows: string[][] } {
  const header: string[] = [];
  const rows: string[][] = [];
  const stmtRe = /insert\s+into\s+[`"\w.]+(?:\s*\(([^)]*)\))?\s*values\s*/gi;
  let m: RegExpExecArray | null;
  while ((m = stmtRe.exec(sql)) !== null) {
    if (m[1] && header.length === 0) {
      header.push(
        ...m[1].split(',').map((c) => c.trim().replace(/^[`"]|[`"]$/g, ''))
      );
    }
    let i = stmtRe.lastIndex;
    // Parse one or more (...) tuples until ';' or next INSERT.
    while (i < sql.length) {
      while (i < sql.length && /[\s,]/.test(sql[i])) i++;
      if (sql[i] !== '(') break;
      i++;
      const tuple: string[] = [];
      let cell = '';
      let inStr = false;
      let quote = '';
      while (i < sql.length) {
        const ch = sql[i];
        if (inStr) {
          if (ch === quote) {
            if (sql[i + 1] === quote) {
              cell += quote;
              i += 2;
              continue;
            }
            inStr = false;
            i++;
            continue;
          }
          if (ch === '\\' && i + 1 < sql.length) {
            cell += sql[i + 1];
            i += 2;
            continue;
          }
          cell += ch;
          i++;
          continue;
        }
        if (ch === "'" || ch === '"') {
          inStr = true;
          quote = ch;
          i++;
          continue;
        }
        if (ch === ',') {
          tuple.push(cell.trim());
          cell = '';
          i++;
          continue;
        }
        if (ch === ')') {
          tuple.push(cell.trim());
          i++;
          break;
        }
        cell += ch;
        i++;
      }
      rows.push(tuple.map((v) => (/^null$/i.test(v) ? '' : v)));
      // Skip to next tuple or statement end.
      let j = i;
      while (j < sql.length && /\s/.test(sql[j])) j++;
      if (sql[j] === ',') {
        i = j + 1;
        continue;
      }
      break;
    }
    stmtRe.lastIndex = Math.max(stmtRe.lastIndex, i);
  }
  if (header.length === 0 && rows.length > 0) {
    const width = Math.max(...rows.map((r) => r.length));
    for (let k = 0; k < width; k++) header.push(`Field ${k + 1}`);
  }
  return { header, rows };
}

export interface LetterTemplate {
  id: string;
  owner_id: string;
  name: string;
  category: string;
  subject: string;
  body: string;
  lang: string;
  created_at: string;
  updated_at: string;
}

/** Clean pasted header/footer HTML with the allowlist sanitizer. */
export function cleanLetterHtml(html: string): string {
  // Real allowlist sanitizer (DOMPurify) — see lib/security/sanitize-html.
  return sanitizeLetterHtml(html || '');
}

/** Plain-text lines from header/footer HTML (for PDF). */
export function htmlToTextLines(html: string): string[] {
  return cleanLetterHtml(html)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h1|h2|h3|li|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
}

/** True when a Supabase error means a batch-B column does not exist
 *  yet (migration not run) — callers retry without that column and
 *  tell the user, instead of failing the whole save. */
export function isMissingColumnError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String((err as { message?: string })?.message ?? err ?? '');
  return /column .* does not exist|Could not find the .* column|schema cache/i.test(msg);
}
