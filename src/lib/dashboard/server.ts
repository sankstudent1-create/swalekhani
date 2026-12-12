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
export function letterHtml(body: string): string {
  const esc = body
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const paras = esc
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px">${p.replace(/\n/g, '<br>')}</p>`)
    .join('');
  return `<div style="font-family:Georgia,serif;font-size:15px;line-height:1.65;color:#1c2434;max-width:640px;margin:0 auto;padding:24px">${paras}</div>`;
}

export function apiError(err: unknown): Response {
  const msg = err instanceof Error ? err.message : 'Something went wrong.';
  const status = msg === 'UNAUTHORIZED' ? 401 : 400;
  return Response.json(
    { error: status === 401 ? 'Please log in again.' : msg },
    { status }
  );
}
