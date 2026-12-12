/**
 * Creative Director dashboard — browser Supabase client + shared helpers.
 * Anon (publishable) key only; every cd_* table is owner-only via RLS
 * (see supabase/dashboard-schema.sql). Never import the service-role
 * client (lib/supabase-server.ts) from dashboard code.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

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
  created_at: string;
  updated_at: string;
}

export interface CampaignFilter {
  column: string;
  op: 'eq' | 'neq' | 'contains' | 'gt' | 'lt' | 'empty' | 'notempty';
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
export function mergeFields(text: string, row: DbRow): string {
  return text.replace(/\{([a-zA-Z0-9_]+)\}/g, (whole, key: string) => {
    const v = row[key];
    return v !== undefined && v !== '' ? v : whole;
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

function slugKey(label: string, used: Set<string>): string {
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

function detectType(label: string, values: string[]): DbColumn['type'] {
  const l = label.toLowerCase();
  if (/email|mail/.test(l)) return 'email';
  if (/phone|mobile|contact|whatsapp/.test(l)) return 'phone';
  if (/date|dob|birth|due/.test(l)) return 'date';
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
