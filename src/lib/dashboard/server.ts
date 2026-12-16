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

export async function requireDashboardUser(req: Request): Promise<{
  supabase: SupabaseClient;
  userId: string;
  email: string;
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
  return { supabase, userId: data.user.id, email: data.user.email || '' };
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

export const cleanLetterHtmlServer = (html: string) =>
  (html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<(iframe|object|embed|form|link|meta)[^>]*>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1="#"');

const escHtml = (t: string) =>
  t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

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
  const metaHtml = `<div style="display:flex;justify-content:space-between;font-size:13px;color:#44403c;margin-bottom:16px"><span>${meta?.outwardNo ? `${L.outward}: ${escHtml(meta.outwardNo)}` : ''}</span><span>${L.date}: ${dateStr}</span></div>${
    meta?.toName || meta?.toAddress
      ? `<div style="margin-bottom:14px"><div>${L.to}</div>${meta.toName ? `<div style="font-weight:bold">${escHtml(meta.toName)}</div>` : ''}${meta.toAddress ? `<div>${escHtml(meta.toAddress)}</div>` : ''}</div>`
      : ''
  }`;
  const subjectHtml = subject
    ? `<p style="font-weight:bold;font-size:15px;margin:0 0 16px;text-decoration:underline;text-decoration-color:#fdba74">${L.subject}: ${escHtml(subject)}</p>`
    : '';
  const contact = profile
    ? [profile.address, profile.phone, profile.email].filter(Boolean).join(' · ')
    : '';
  const manualHeader = profile
    ? profile.header_layout && profile.header_layout !== 'stacked'
      ? `<div style="display:flex;align-items:center;gap:16px;flex-direction:${profile.header_layout === 'logo-right-data-left' ? 'row-reverse' : 'row'}">
          ${profile.header_layout !== 'data-only' && profile.logo_url ? `<img src="${profile.logo_url}" alt="" style="height:${profile.logo_size === 'small' ? 38 : profile.logo_size === 'large' ? 80 : 56}px;object-fit:contain;flex-shrink:0">` : ''}
          <div style="flex:1;text-align:${profile.header_layout === 'logo-left-data-centre' ? 'center' : profile.header_layout === 'logo-left-data-right' ? 'right' : 'left'}">
            ${profile.organisation ? `<div style="font-weight:bold;font-size:20px;letter-spacing:.4px;color:#7c2d12">${escHtml(profile.organisation)}</div>` : ''}
            ${profile.header_text ? `<div style="color:#57534e;font-size:12.5px;margin-top:2px">${escHtml(profile.header_text)}</div>` : ''}
            ${contact ? `<div style="color:#57534e;font-size:12.5px;margin-top:2px">${escHtml(contact)}</div>` : ''}
          </div>
        </div>`
      : `<div style="text-align:${profile.logo_position === 'left' ? 'left' : profile.logo_position === 'right' ? 'right' : 'center'}">
        ${profile.logo_url ? `<img src="${profile.logo_url}" alt="" style="height:${profile.logo_size === 'small' ? 38 : profile.logo_size === 'large' ? 80 : 56}px;object-fit:contain;margin-bottom:6px">` : ''}
        ${profile.organisation ? `<div style="font-weight:bold;font-size:20px;letter-spacing:.4px;color:#7c2d12">${escHtml(profile.organisation)}</div>` : ''}
        ${profile.header_text ? `<div style="color:#57534e;font-size:12.5px;margin-top:2px">${escHtml(profile.header_text)}</div>` : ''}
        ${contact ? `<div style="color:#57534e;font-size:12.5px;margin-top:2px">${escHtml(contact)}</div>` : ''}
      </div>`
    : '';
  const header = profile
    ? `${
        profile.header_mode === 'image' && profile.header_image_url
          ? `<img src="${profile.header_image_url}" alt="" style="width:100%;object-fit:contain;display:block">`
          : profile.header_mode === 'html' && profile.header_html
            ? cleanLetterHtmlServer(profile.header_html)
            : manualHeader
      }
      <div style="border-top:2.2px solid #ea580c;margin-top:12px"></div>
      <div style="border-top:.7px solid #fdba74;margin-top:2.5px;margin-bottom:18px"></div>`
    : '';
  const sign = profile?.signature_url
    ? `<img src="${profile.signature_url}" alt="" style="height:52px;object-fit:contain;display:block;margin:8px auto 2px">`
    : '';
  const footer =
    profile?.footer_mode === 'image' && profile.footer_image_url
      ? `<img src="${profile.footer_image_url}" alt="" style="width:100%;object-fit:contain;display:block;margin-top:40px">`
      : profile?.footer_mode === 'html' && profile.footer_html
        ? `<div style="margin-top:40px">${cleanLetterHtmlServer(profile.footer_html)}</div>`
        : profile?.footer_text
          ? `<div style="margin-top:40px;padding-top:8px;border-top:1px solid #e7e5e4;text-align:center;color:#78716c;font-size:11px">${escHtml(profile.footer_text)}</div>`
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
  return `<div style="background:#faf8f3;padding:28px 14px"><div style="font-family:${fontStack};font-size:15px;line-height:1.68;color:#1c1917;max-width:640px;margin:0 auto;background:#ffffff;padding:34px 36px;border:1px solid #e9e1d2;border-radius:8px">${header}${metaHtml}${subjectHtml}${bodyWithSign}${closingHtml}${footer}</div></div>`;
}

export function apiError(err: unknown): Response {
  const msg = err instanceof Error ? err.message : 'Something went wrong.';
  const status = msg === 'UNAUTHORIZED' ? 401 : 400;
  return Response.json(
    { error: status === 401 ? 'Please log in again.' : msg },
    { status }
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
