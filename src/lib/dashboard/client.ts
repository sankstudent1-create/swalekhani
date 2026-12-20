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
  /** Google Sheet / CSV URL this database syncs from (batch B). */
  source_url?: string | null;
  source_synced_at?: string | null;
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

export async function logUsage(kind: string, count = 1): Promise<void> {
  try {
    const supabase = getDashboardClient();
    const { data } = await supabase.auth.getUser();
    if (!data.user) return;
    await supabase.from('cd_usage_events').insert({ user_id: data.user.id, kind, count });
  } catch {
    /* usage logging must never block the user's work */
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

/** User plans (Phase 3). Pricing is not finalised — limits are shown
 *  for guidance and upgrade requests go to Data Support until a
 *  payment gateway is connected. */
export interface CdPlan {
  id: string;
  name: string;
  tagline: string;
  databases: number;
  people: number;
  emailsPerMonth: number;
  features: string[];
}

export const CD_PLANS: CdPlan[] = [
  {
    id: 'free',
    name: 'Free',
    tagline: 'For trying the Creative Director workspace',
    databases: 3,
    people: 500,
    emailsPerMonth: 200,
    features: [
      'Letter studio in 25 languages',
      'Campaigns with merge fields + filters',
      'CSV / Excel / SQL import',
      'Print + PDF bulk letters',
      'Email via your own SMTP',
      'AI letter writing + data analysis',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    tagline: 'For banks, schools and growing businesses',
    databases: 25,
    people: 10000,
    emailsPerMonth: 5000,
    features: [
      'Everything in Free, at working volume',
      '25 databases · 10,000 people',
      '5,000 emails / month',
      'Birthday letters + Relationship Manager',
      'Analytics + email delivery log',
    ],
  },
  {
    id: 'business',
    name: 'Business',
    tagline: 'For organisations with many branches',
    databases: 200,
    people: 100000,
    emailsPerMonth: 50000,
    features: [
      'Everything in Pro, at organisation volume',
      '200 databases · 100,000 people',
      '50,000 emails / month',
      'Sender profile for every branch',
      'Direct support from the SWInfoSystems team',
    ],
  },
];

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
