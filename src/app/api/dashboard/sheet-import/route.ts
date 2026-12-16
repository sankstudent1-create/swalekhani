/**
 * POST /api/dashboard/sheet-import — fetch a public Google Sheet (or
 * any public CSV URL) server-side and return header + rows for import
 * as a people database. No OAuth: the sheet must be shared "Anyone
 * with the link" or published to the web.
 *
 * SSRF safety: http/https only, default ports only, no credentials in
 * the URL, hostname resolved and every resulting IP checked against
 * private/reserved ranges, redirects re-validated hop by hop (max 5),
 * 15s timeout, 5 MB response cap. (Residual risk: DNS rebinding
 * between check and connect — accepted for a public-CSV fetcher that
 * sends no credentials and returns only parsed CSV to the owner.)
 */
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { requireDashboardUser, apiError } from '@/lib/dashboard/server';
import { parseCsv } from '@/lib/dashboard/client';

export const maxDuration = 60;

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_ROWS = 20000;

function isPrivateIp(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split('.').map(Number);
    return (
      a === 0 || a === 10 || a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      a >= 224
    );
  }
  const lower = ip.toLowerCase();
  return (
    lower === '::1' || lower === '::' ||
    lower.startsWith('fe8') || lower.startsWith('fe9') ||
    lower.startsWith('fea') || lower.startsWith('feb') ||
    lower.startsWith('fc') || lower.startsWith('fd') ||
    lower.startsWith('::ffff:127.') || lower.startsWith('::ffff:10.') ||
    lower.startsWith('::ffff:192.168.')
  );
}

async function assertPublicUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('That does not look like a valid link. Paste the full Google Sheet share link.');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:')
    throw new Error('Only http/https links are supported.');
  if (url.username || url.password)
    throw new Error('Links with a username/password inside are not supported.');
  if (url.port && url.port !== '80' && url.port !== '443')
    throw new Error('Only standard web ports (80/443) are supported.');
  const host = url.hostname.toLowerCase();
  if (
    host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal') ||
    host.endsWith('.lan') || !host.includes('.')
  )
    throw new Error('That link points to a private/local address and cannot be imported.');
  if (isIP(host)) {
    if (isPrivateIp(host))
      throw new Error('That link points to a private/local address and cannot be imported.');
    return url;
  }
  let addresses: { address: string }[];
  try {
    addresses = await lookup(host, { all: true });
  } catch {
    throw new Error(`Could not find the website "${host}". Check the link and try again.`);
  }
  if (!addresses.length || addresses.some((a) => isPrivateIp(a.address)))
    throw new Error('That link points to a private/local address and cannot be imported.');
  return url;
}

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
    const timer = setTimeout(() => controller.abort(), 15_000);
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
        throw new Error('The sheet took too long to respond (15 seconds). Try again.');
      throw new Error('Could not reach that link. Check it opens in your browser, then try again.');
    }
    clearTimeout(timer);
    if ([301, 302, 303, 307, 308].includes(res.status)) {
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
    if (!reader) throw new Error('The link returned no data.');
    const chunks: Uint8Array[] = [];
    let total = 0;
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
    return new TextDecoder('utf-8').decode(Buffer.concat(chunks));
  }
  throw new Error('Too many redirects — check the link.');
}

export async function POST(req: Request) {
  try {
    await requireDashboardUser(req);
    const b = (await req.json()) as { url?: string };
    if (!b.url?.trim()) throw new Error('Paste your Google Sheet link first.');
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
