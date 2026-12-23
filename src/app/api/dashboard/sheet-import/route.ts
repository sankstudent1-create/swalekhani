/**
 * POST /api/dashboard/sheet-import — fetch a public Google Sheet (or
 * any public CSV URL) server-side and return header + rows for import
 * as a people database. No OAuth: the sheet must be shared "Anyone
 * with the link" or published to the web.
 *
 * SSRF safety (lib/security/ssrf.ts): http/https only, default ports
 * only, no credentials in the URL, hostname resolved and every
 * resulting IP checked against private/reserved ranges (incl.
 * 192.0.0.0/24, 198.18.0.0/15, documentation ranges and
 * IPv4-mapped IPv6), redirects re-validated hop by hop (max 5),
 * 30s overall timeout incl. body read, 5 MB response cap, per-user
 * rate limit, plan database/people limits enforced server-side.
 * (Residual risk: DNS rebinding between check and connect — accepted
 * for a public-CSV fetcher that sends no credentials and returns
 * only parsed CSV to the owner.)
 */
import { requireDashboardUser, apiError, limitsForUser } from '@/lib/dashboard/server';
import { parseCsv } from '@/lib/dashboard/client';
import { assertPublicUrl } from '@/lib/security/ssrf';
import { rateLimit } from '@/lib/security/rate-limit';

export const maxDuration = 60;

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_ROWS = 20000;

/** Turn whatever the user pasted into a CSV export URL. */
function toCsvUrl(input: string): { url: string; kind: 'google-sheet' | 'csv-url' } {
  const trimmed = input.trim();
  // Bare sheet ID pasted on its own.
  if (/^[A-Za-z0-9_-]{25,}$/.test(trimmed)) {
    return {
      url: `https://docs.google.com/spreadsheets/d/${trimmed}/export?format=csv`,
      kind: 'google-sheet',
    };
  }
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new Error('Paste a Google Sheet share link, a published-sheet link, a sheet ID, or a public CSV link.');
  }
  if (url.hostname === 'docs.google.com' && url.pathname.includes('/spreadsheets/')) {
    // Published to web: /spreadsheets/d/e/<id>/pub... -> output=csv
    const pub = url.pathname.match(/\/spreadsheets\/d\/e\/([^/]+)\/pub/);
    if (pub) {
      const gid = url.searchParams.get('gid');
      return {
        url: `https://docs.google.com/spreadsheets/d/e/${pub[1]}/pub?output=csv${gid ? `&gid=${encodeURIComponent(gid)}` : ''}`,
        kind: 'google-sheet',
      };
    }
    const m = url.pathname.match(/\/spreadsheets\/d\/([^/]+)/);
    if (m) {
      const gid =
        url.searchParams.get('gid') ||
        (url.hash.match(/gid=(\d+)/)?.[1] ?? null);
      return {
        url: `https://docs.google.com/spreadsheets/d/${m[1]}/export?format=csv${gid ? `&gid=${encodeURIComponent(gid)}` : ''}`,
        kind: 'google-sheet',
      };
    }
  }
  return { url: trimmed, kind: 'csv-url' };
}

async function fetchCsv(startUrl: string): Promise<string> {
  let current = startUrl;
  for (let hop = 0; hop <= 5; hop++) {
    const url = await assertPublicUrl(current);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30_000);
    let res: Response;
    try {
      res = await fetch(url, {
        redirect: 'manual',
        signal: controller.signal,
        headers: { 'User-Agent': 'SwalekhaniDashboard/1.0 (+sheet import)', Accept: 'text/csv,text/plain,*/*' },
      });
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof Error && err.name === 'AbortError')
        throw new Error('The sheet took too long to respond (30 seconds). Try again.');
      throw new Error('Could not reach that link. Check it opens in your browser, then try again.');
    }
    // Timer stays armed while the body is read below, so a slow-drip
    // response cannot hold the function open indefinitely.
    if ([301, 302, 303, 307, 308].includes(res.status)) {
      clearTimeout(timer);
      const location = res.headers.get('location');
      if (!location) throw new Error('The link redirected without a destination.');
      current = new URL(location, url).toString();
      continue;
    }
    if (res.status === 401 || res.status === 403)
      throw new Error(
        'This sheet is not public. In Google Sheets tap Share and set "Anyone with the link" to Viewer (or File → Share → Publish to web), then try again.'
      );
    if (!res.ok) throw new Error(`The link returned an error (${res.status}). Check the sheet exists and is shared.`);
    const reader = res.body?.getReader();
    if (!reader) { clearTimeout(timer); throw new Error('The link returned no data.'); }
    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > MAX_BYTES) {
          await reader.cancel().catch(() => undefined);
          throw new Error('That sheet is larger than 5 MB. Split it or remove unused columns, then try again.');
        }
        chunks.push(value);
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError')
        throw new Error('The sheet took too long to download (30 seconds). Try again.');
      throw err;
    } finally {
      clearTimeout(timer);
    }
    return new TextDecoder('utf-8').decode(Buffer.concat(chunks));
  }
  throw new Error('Too many redirects — check the link.');
}

export async function POST(req: Request) {
  try {
    const { supabase, userId } = await requireDashboardUser(req);
    if (!rateLimit(`sheet-import:${userId}`, 30, 60 * 60 * 1000)) {
      throw new Error('Too many sheet imports in the last hour. Please wait a little and try again.');
    }
    const b = (await req.json()) as { url?: string; databaseId?: string };
    if (!b.url?.trim()) throw new Error('Paste your Google Sheet link first.');
    if (b.url.length > 2000) throw new Error('That link is too long. Paste the sheet share link only.');

    // Plan limits, enforced server-side. A re-sync passes its own
    // databaseId: that database is excluded from the counts and the
    // database-count check does not apply (no new database is made).
    // Effective limits (plan + custom_* overrides) of the workspace
    // owner — a team member imports under the owner's plan.
    const { ownerId, limits } = await limitsForUser(supabase, userId);
    const plan = {
      ...limits.plan,
      databases: limits.databases,
      people: limits.people,
      peoplePerDb: limits.peoplePerDb,
    };
    const { data: dbs, error: dbErr } = await supabase
      .from('cd_databases')
      .select('id,row_count')
      .eq('user_id', ownerId);
    if (dbErr) throw dbErr;
    const existing = b.databaseId
      ? (dbs ?? []).find((d) => d.id === b.databaseId)
      : undefined;
    if (b.databaseId && !existing) throw new Error('That database was not found.');
    if (!existing && (dbs?.length ?? 0) >= plan.databases) {
      throw new Error(
        `Your ${plan.name} plan allows ${plan.databases} databases and you already have ${dbs?.length}. Delete one or upgrade your plan to add more.`
      );
    }
    const otherPeople = (dbs ?? [])
      .filter((d) => d.id !== existing?.id)
      .reduce((sum, d) => sum + (d.row_count || 0), 0);
    const { url, kind } = toCsvUrl(b.url);
    const text = await fetchCsv(url);
    if (/^\s*<!doctype html|^\s*<html/i.test(text)) {
      throw new Error(
        kind === 'google-sheet'
          ? 'Google asked for sign-in, so this sheet is not public yet. In Google Sheets tap Share and set "Anyone with the link" to Viewer (or File → Share → Publish to web), then try again.'
          : 'That link returned a web page, not CSV data. Paste a direct CSV link or a Google Sheet share link.'
      );
    }
    const table = parseCsv(text);
    if (table.length < 2)
      throw new Error('No data rows found. The first row must be column names like name, phone, email, with people below it.');
    if (table.length - 1 > MAX_ROWS)
      throw new Error(`That sheet has more than ${MAX_ROWS.toLocaleString('en-IN')} rows. Split it into smaller sheets.`);
    if (table.length - 1 > plan.peoplePerDb) {
      throw new Error(
        `Your ${plan.name} plan allows ${plan.peoplePerDb.toLocaleString('en-IN')} people in one database, but this sheet has ${(table.length - 1).toLocaleString('en-IN')}. Split it into smaller sheets or upgrade your plan.`
      );
    }
    if (otherPeople + (table.length - 1) > plan.people) {
      throw new Error(
        `Your ${plan.name} plan allows ${plan.people.toLocaleString('en-IN')} people in total (you have ${otherPeople.toLocaleString('en-IN')} in other databases). This sheet would go over the limit — upgrade your plan or import fewer people.`
      );
    }
    return Response.json({
      header: table[0],
      rows: table.slice(1),
      kind,
      sourceUrl: b.url.trim(),
    });
  } catch (err) {
    return apiError(err);
  }
}
