/**
 * Creative Director dashboard — server-only helpers (Phase 2).
 * SMTP passwords are AES-256-GCM encrypted with CD_CREDENTIAL_KEY and
 * decrypted only here, at send time. They are never returned to the
 * browser. All data access uses the caller's own access token, so
 * owner-only RLS still applies.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import nodemailer from 'nodemailer';
import { sanitizeLetterHtml } from '@/lib/security/sanitize-html';
import { getSupabaseServer } from '@/lib/supabase-server';
import {
  effectiveLimits,
  isUnlimited,
  type CdPlan,
  type CdProfile,
} from './client';
import { emailDocument, EMAIL } from '@/lib/email-design';

export async function requireDashboardUser(req: Request): Promise<{
  supabase: SupabaseClient;
  userId: string;
  email: string;
  emailConfirmedAt: string | null;
  userMetadata: Record<string, unknown>;
}> {
  const auth = req.headers.get('authorization') || '';
  const token = auth.replace(/^Bearer\s+/i, '');
  if (!token) throw new Error('UNAUTHORIZED');
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) throw new Error('Dashboard is not configured.');
  const supabase = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false },
  });
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) throw new Error('UNAUTHORIZED');
  // Suspended users (Super Admin ban) keep a valid-looking token
  // until it expires — reject them here on every dashboard API call.
  const bannedUntil = (data.user as { banned_until?: string | null }).banned_until;
  if (bannedUntil && new Date(bannedUntil).getTime() > Date.now()) {
    throw new Error('UNAUTHORIZED');
  }
  return {
    supabase,
    userId: data.user.id,
    email: data.user.email || '',
    emailConfirmedAt: data.user.email_confirmed_at ?? null,
    userMetadata: (data.user.user_metadata ?? {}) as Record<string, unknown>,
  };
}

/**
 * Service-role client for the few paths that must read/write the
 * encrypted SMTP password column (which the hardening migration
 * revokes from the authenticated role). Callers MUST have validated
 * the user via requireDashboardUser first and MUST scope every
 * query with .eq('user_id', userId) — service role bypasses RLS.
 */
export function serviceClient(): SupabaseClient {
  return getSupabaseServer();
}

function credentialKey(): Buffer {
  const hex = process.env.CD_CREDENTIAL_KEY || '';
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) {
    throw new Error('Credential encryption is not configured (CD_CREDENTIAL_KEY).');
  }
  return Buffer.from(hex, 'hex');
}

/** Returns base64(iv | authTag | ciphertext). */
export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', credentialKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), enc]).toString('base64');
}

export function decryptSecret(stored: string): string {
  const buf = Buffer.from(stored, 'base64');
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const enc = buf.subarray(28);
  const decipher = createDecipheriv('aes-256-gcm', credentialKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
}

export interface SmtpRow {
  id: string;
  name: string;
  from_name: string;
  from_email: string;
  host: string;
  port: number;
  secure: boolean;
  username: string;
  password_enc: string;
  is_default: boolean;
}

export function makeTransporter(row: Pick<SmtpRow, 'host' | 'port' | 'secure' | 'username' | 'password_enc'>) {
  return nodemailer.createTransport({
    host: row.host,
    port: row.port,
    secure: row.secure,
    // STARTTLS is mandatory when not using implicit TLS, so the
    // password never crosses the wire in clear text. (A server that
    // offers no STARTTLS at all will now fail the test/send with a
    // clear error instead of silently downgrading.)
    requireTLS: !row.secure,
    auth: { user: row.username, pass: decryptSecret(row.password_enc) },
    connectionTimeout: 20_000,
    greetingTimeout: 20_000,
    socketTimeout: 30_000,
  });
}

/** Plain-text letter body → simple safe HTML. */
export interface LetterProfile {
  organisation?: string;
  header_text?: string;
  footer_text?: string;
  address?: string;
  phone?: string;
  email?: string;
  name?: string;
  designation?: string;
  signature_name?: string;
  logo_url?: string;
  signature_url?: string;
  logo_position?: string;
  logo_size?: string;
  header_mode?: string;
  header_image_url?: string;
  header_html?: string;
  footer_mode?: string;
  footer_image_url?: string;
  footer_html?: string;
  header_layout?: string;
  closing_style?: string;
  closing_text?: string;
}

export const cleanLetterHtmlServer = (html: string): string =>
  sanitizeLetterHtml(html || '');

const escHtml = (t: string) =>
  t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Attribute-context escaping for URLs interpolated into email HTML. */
const escAttr = (t: string) =>
  escHtml(t).replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/**
 * Defence in depth for profile image URLs in email HTML: only an
 * embedded raster image or an https URL is ever emitted (the
 * send-campaign route additionally SSRF-validates https hosts and
 * caps data-URL size before this runs). Anything else is dropped.
 */
function safeImgSrc(value: string | undefined): string {
  const v = (value || '').trim();
  if (/^data:image\/(png|jpeg|jpg|gif|webp);base64,[a-z0-9+/=\s]+$/i.test(v)) return escAttr(v);
  try {
    if (new URL(v).protocol === 'https:') return escAttr(v);
  } catch { /* fall through */ }
  return '';
}

/** Email HTML that looks like the PDF letter: letterhead header,
 *  double rule, subject, justified body, signature, footer. */
export function letterHtml(
  body: string,
  profile?: LetterProfile | null,
  subject?: string,
  meta?: { toName?: string; toAddress?: string; outwardNo?: string; lang?: string; closing?: { topLines: string[]; bottomLines: { text: string; bold?: boolean }[] } | null }
): string {
  const L =
    meta?.lang === 'hi'
      ? { to: 'प्रति,', subject: 'विषय', date: 'दिनांक', outward: 'जावक क्र.' }
      : meta?.lang === 'mr'
        ? { to: 'प्रति,', subject: 'विषय', date: 'दिनांक', outward: 'जावक क्र.' }
        : { to: 'To,', subject: 'Subject', date: 'Date', outward: 'Outward No.' };
  const paras = escHtml(body)
    .split(/\n{2,}/)
    .filter((p) => p.trim())
    .map(
      (p, i) =>
        `<p style="margin:0 0 14px;${i === 0 && p.length < 60 ? '' : 'text-align:justify'}">${p.replace(/\n/g, '<br>')}</p>`
    )
    .join('');
  const dateStr = new Date().toLocaleDateString('en-IN', {
    day: 'numeric', month: 'long', year: 'numeric',
  });
  const metaHtml = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:12.5px;color:#7c6f60;margin-bottom:18px"><tr><td>${meta?.outwardNo ? `${L.outward}: ${escHtml(meta.outwardNo)}` : ''}</td><td align="right" style="text-align:right">${L.date}: ${dateStr}</td></tr></table>${
    meta?.toName || meta?.toAddress
      ? `<div style="margin-bottom:14px"><div>${L.to}</div>${meta.toName ? `<div style="font-weight:bold">${escHtml(meta.toName)}</div>` : ''}${meta.toAddress ? `<div>${escHtml(meta.toAddress)}</div>` : ''}</div>`
      : ''
  }`;
  const subjectHtml = subject
    ? `<p class="sw-ink" style="font-weight:bold;font-size:15.5px;color:#2b2118;margin:0 0 18px;text-decoration:underline;text-decoration-color:#d9a05b;text-underline-offset:4px">${L.subject}: ${escHtml(subject)}</p>`
    : '';
  const contact = profile
    ? [profile.address, profile.phone, profile.email].filter(Boolean).join(' · ')
    : '';
  const manualHeader = profile
    ? profile.header_layout && profile.header_layout !== 'stacked'
      ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${profile.header_layout === 'logo-right-data-left' ? '' : `<td valign="middle" style="padding-right:16px">${profile.header_layout !== 'data-only' && safeImgSrc(profile.logo_url) ? `<img src="${safeImgSrc(profile.logo_url)}" alt="" style="height:${profile.logo_size === 'small' ? 38 : profile.logo_size === 'large' ? 80 : 56}px;max-width:100%;object-fit:contain">` : ''}</td>`}<td valign="middle" style="text-align:${profile.header_layout === 'logo-left-data-centre' ? 'center' : profile.header_layout === 'logo-left-data-right' ? 'right' : 'left'}">
            ${profile.organisation ? `<div style="font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:21px;letter-spacing:.02em;color:#2b2118">${escHtml(profile.organisation)}</div>` : ''}
            ${profile.header_text ? `<div style="color:#7c6f60;font-size:12.5px;margin-top:2px">${escHtml(profile.header_text)}</div>` : ''}
            ${contact ? `<div style="color:#7c6f60;font-size:12.5px;margin-top:2px">${escHtml(contact)}</div>` : ''}
          </td>${profile.header_layout === 'logo-right-data-left' ? `<td valign="middle" align="right" style="padding-left:16px">${safeImgSrc(profile.logo_url) ? `<img src="${safeImgSrc(profile.logo_url)}" alt="" style="height:${profile.logo_size === 'small' ? 38 : profile.logo_size === 'large' ? 80 : 56}px;max-width:100%;object-fit:contain">` : ''}</td>` : ''}</tr></table>`
      : `<div style="text-align:${profile.logo_position === 'left' ? 'left' : profile.logo_position === 'right' ? 'right' : 'center'}">
        ${safeImgSrc(profile.logo_url) ? `<img src="${safeImgSrc(profile.logo_url)}" alt="" style="height:${profile.logo_size === 'small' ? 38 : profile.logo_size === 'large' ? 80 : 56}px;max-width:100%;object-fit:contain;margin-bottom:6px">` : ''}
        ${profile.organisation ? `<div style="font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:21px;letter-spacing:.02em;color:#2b2118">${escHtml(profile.organisation)}</div>` : ''}
        ${profile.header_text ? `<div style="color:#7c6f60;font-size:12.5px;margin-top:2px">${escHtml(profile.header_text)}</div>` : ''}
        ${contact ? `<div style="color:#7c6f60;font-size:12.5px;margin-top:2px">${escHtml(contact)}</div>` : ''}
      </div>`
    : '';
  const header = profile
    ? `${
        profile.header_mode === 'image' && safeImgSrc(profile.header_image_url)
          ? `<img src="${safeImgSrc(profile.header_image_url)}" alt="" style="width:100%;max-width:100%;height:auto;object-fit:contain;display:block">`
          : profile.header_mode === 'html' && profile.header_html
            ? cleanLetterHtmlServer(profile.header_html)
            : manualHeader
      }
      <div style="border-top:2px solid #bc4309;margin-top:14px"></div>
      <div style="border-top:1px solid #e7d9bf;margin-top:3px;margin-bottom:20px"></div>`
    : '';
  const sign = safeImgSrc(profile?.signature_url)
    ? `<img src="${safeImgSrc(profile?.signature_url)}" alt="" style="height:52px;max-width:100%;object-fit:contain;display:block;margin:8px auto 2px">`
    : '';
  const footer =
    profile?.footer_mode === 'image' && safeImgSrc(profile?.footer_image_url)
      ? `<img src="${safeImgSrc(profile?.footer_image_url)}" alt="" style="width:100%;max-width:100%;height:auto;object-fit:contain;display:block;margin-top:40px">`
      : profile?.footer_mode === 'html' && profile.footer_html
        ? `<div style="margin-top:40px">${cleanLetterHtmlServer(profile.footer_html)}</div>`
        : profile?.footer_text
          ? `<div style="margin-top:40px;padding-top:8px;border-top:1px solid #e7d9bf;text-align:center;color:#7c6f60;font-size:11.5px">${escHtml(profile.footer_text)}</div>`
          : '';
  // Closing block (batch B): right side of the letter, lines
  // centre-aligned inside the block's own 45% width — same as the
  // preview and PDF. New clients send closingLines separately and the
  // body carries no signature; legacy bodies with the signature baked
  // in still get the sign image injected at the closing line.
  let bodyWithSign = paras;
  let closingHtml = '';
  if (meta?.closing && (meta.closing.topLines.length || meta.closing.bottomLines.length)) {
    closingHtml =
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:26px"><tr>` +
      `<td></td><td width="45%" align="center" style="text-align:center">` +
      meta.closing.topLines.map((line) => `<div>${escHtml(line)}</div>`).join('') +
      (sign || '<div style="height:38px"></div>') +
      meta.closing.bottomLines
        .map(
          (line) =>
            `<div${line.bold ? ' style="font-weight:bold"' : ''}>${escHtml(line.text)}</div>`
        )
        .join('') +
      `</td></tr></table>`;
  } else if (meta?.closing === undefined) {
    for (const closing of ['Yours faithfully,', 'भवदीय,', 'आपला विश्वासू,']) {
      if (bodyWithSign.includes(closing)) {
        bodyWithSign = bodyWithSign.replace(
          closing,
          `<span style="display:block;text-align:right">${closing}${sign}</span>`
        );
        break;
      }
    }
  }
  // Hindi/Marathi letters use Poppins (Devanagari) when the reader's
  // device has it; email clients cannot embed fonts reliably, so this
  // is a font stack with Noto Sans Devanagari / system fallbacks.
  const fontStack =
    meta?.lang === 'hi' || meta?.lang === 'mr'
      ? "'Poppins','Noto Sans Devanagari',sans-serif"
      : "Georgia,'Times New Roman',serif";
  // Shared email design system frame (cream page, letter sheet,
  // dark-mode + mobile rules); the sender's own letterhead, closing
  // and footer stay exactly as their profile defines them.
  return emailDocument({
    title: subject || profile?.organisation || 'Letter',
    preheader: subject || body.replace(/\s+/g, ' ').trim().slice(0, 110),
    sheetClass: 'sw-letter',
    bodyHtml:
      `<div class="sw-body" style="font-family:${fontStack};font-size:15.5px;line-height:1.72;color:${EMAIL.body}">` +
      `${header}${metaHtml}${subjectHtml}${bodyWithSign}${closingHtml}${footer}</div>`,
  });
}

/**
 * Messages written for the user (validation, plan limits, import
 * guidance) may be shown as-is. Everything else — database errors,
 * SMTP/AI provider detail, configuration names — is logged
 * server-side only and answered with a generic message.
 */
export const USER_FACING =
  /^(Paste|Enter|Missing|No |Maximum|Only |Links with|That |The sheet|The link|This sheet|Google asked|Could not find the|Could not reach that link|Too many|Attach|AI returned|Credential not found|SMTP host|SMTP password|SMTP port|SMTP test failed|Your .* plan|Please|Invalid|Give|Write|Notification URL|Unknown action|The .* image|That address points|Email|Plan|Database|People|Ticket|No subscriber|No push|Conversation|Alert|Nothing|This table|Admin accounts|That address is not subscribed|Email sender|Push is not configured|Re-sync|Could not restore|SMTP authentication|Could not reach the SMTP|SMTP server rejected|SMTP connection failed)/;

export function apiError(err: unknown): Response {
  const msg = err instanceof Error ? err.message : '';
  if (msg === 'UNAUTHORIZED') {
    return Response.json({ error: 'Please log in again.' }, { status: 401 });
  }
  if (msg === 'FORBIDDEN') {
    return Response.json({ error: 'You do not have access to this.' }, { status: 403 });
  }
  if (msg && USER_FACING.test(msg)) {
    return Response.json({ error: msg }, { status: 400 });
  }
  console.error('[dashboard api]', err);
  return Response.json(
    { error: 'Something went wrong. Please try again.' },
    { status: 500 }
  );
}

export function htmlToTextLinesServer(html: string): string[] {
  return cleanLetterHtmlServer(html)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h1|h2|h3|li|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
}

/** Resolve the workspace owner for a caller: an active team member
 *  works under the owner's plan/limits, the owner under their own.
 *  Tolerant before the team table exists (falls back to the caller). */
export async function workspaceOwnerId(
  supabase: SupabaseClient,
  userId: string
): Promise<string> {
  try {
    const { data, error } = await supabase
      .from('cd_team_members')
      .select('owner_id')
      .eq('user_id', userId)
      .eq('status', 'active')
      .limit(5);
    if (error) return userId;
    const row = (data ?? []).find((r) => String(r.owner_id) !== userId);
    return row ? String(row.owner_id) : userId;
  } catch {
    return userId;
  }
}

/** The account's effective limits (plan + custom_* overrides +
 *  extra_branches/extra_users add-ons). Reads the profile with
 *  select('*') so add-on/custom columns that do not exist yet are
 *  simply absent — never a pre-migration crash. Unknown/missing
 *  plan rows fall back to Free — fail closed on limits. */
export async function limitsForUser(supabase: SupabaseClient, userId: string) {
  const ownerId = await workspaceOwnerId(supabase, userId);
  const { data } = await supabase
    .from('cd_profiles')
    .select('*')
    .eq('id', ownerId)
    .maybeSingle();
  const profile = (data as Partial<CdProfile> | null) ?? null;
  return { ownerId, profile, limits: effectiveLimits(profile) };
}

/** The user's plan with effective limits merged in (limits source
 *  of truth: CD_PLANS + effectiveLimits in client.ts). Callers keep
 *  reading plan.emailsPerMonth / plan.lettersPerMonth / plan.name
 *  and now get custom overrides and add-on seats/branches too. */
export async function planForUser(
  supabase: SupabaseClient,
  userId: string
): Promise<CdPlan> {
  const { limits } = await limitsForUser(supabase, userId);
  const plan = limits.plan;
  return {
    ...plan,
    databases: limits.databases,
    people: limits.people,
    peoplePerDb: limits.peoplePerDb,
    lettersPerMonth: limits.lettersPerMonth,
    branches: limits.branches,
    senderProfiles: limits.senderProfiles,
    users: limits.users,
    teamUsers: limits.teamUsers,
    emailWhatsapp: limits.emailWhatsapp,
    emailsPerMonth: limits.emailsPerMonth,
  };
}

/** Letters already output this calendar month (print + PDF +
 *  email usage events) for the workspace owner. */
export async function lettersUsedThisMonth(
  supabase: SupabaseClient,
  ownerId: string
): Promise<number> {
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const { data, error } = await supabase
    .from('cd_usage_events')
    .select('count')
    .eq('user_id', ownerId)
    .in('kind', ['letters_printed', 'letters_downloaded', 'emails_sent'])
    .gte('created_at', monthStart.toISOString())
    .limit(5000);
  if (error) return 0; // pre-migration: never block on a failed count
  return (data ?? []).reduce(
    (n, r) => n + Math.max(0, Math.trunc(Number(r.count) || 0)),
    0
  );
}

/** Throw a user-facing error when `additional` more letters would
 *  pass the monthly letter limit. Unlimited plans and
 *  postpaid/contract accounts are never blocked; top-up pack
 *  credits (letter_credits) extend the cap. */
export async function assertLetterAllowance(
  supabase: SupabaseClient,
  userId: string,
  additional: number
): Promise<void> {
  const { ownerId, profile, limits } = await limitsForUser(supabase, userId);
  if (isUnlimited(limits.lettersPerMonth)) return;
  if (limits.billingType === 'postpaid' || limits.billingType === 'contract') return;
  const topUp = Math.max(0, Number(profile?.letter_credits) || 0);
  const cap = limits.lettersPerMonth + topUp;
  const used = await lettersUsedThisMonth(supabase, ownerId);
  if (used + additional > cap) {
    const left = Math.max(0, cap - used);
    throw new Error(
      left <= 0
        ? `Your ${limits.plan.name} plan allows ${limits.lettersPerMonth.toLocaleString('en-IN')} letters a month and you have used them all. Add the ₹199 letter pack (500 letters), upgrade your plan, or wait for next month. Nothing was sent and your data is safe.`
        : `Your ${limits.plan.name} plan has ${left.toLocaleString('en-IN')} letter(s) left this month, but this needs ${additional.toLocaleString('en-IN')}. Send to ${left.toLocaleString('en-IN')} or fewer, add the ₹199 letter pack (500 letters), or upgrade your plan.`
    );
  }
}

