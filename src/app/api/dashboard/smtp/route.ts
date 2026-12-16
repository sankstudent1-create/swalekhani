/** Manage SMTP credentials. Passwords are encrypted server-side and
 *  never returned — list responses exclude password_enc. */
import { requireDashboardUser, encryptSecret, apiError, serviceClient } from '@/lib/dashboard/server';
import { assertSmtpHost } from '@/lib/security/ssrf';

export const dynamic = 'force-dynamic';

const SAFE_FIELDS =
  'id,name,from_name,from_email,host,port,secure,username,is_default,last_tested_at,last_test_ok,created_at';

export async function GET(req: Request) {
  try {
    const { supabase, userId } = await requireDashboardUser(req);
    const { data, error } = await supabase
      .from('cd_smtp_credentials')
      .select(SAFE_FIELDS)
      .eq('user_id', userId)
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: true });
    if (error) throw error;
    return Response.json(
      { credentials: data ?? [] },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { userId } = await requireDashboardUser(req);
    const b = (await req.json()) as Record<string, unknown>;
    const fromEmail = String(b.from_email || '').trim();
    const host = String(b.host || '').trim();
    const password = String(b.password || '');
    if (!/^[^@\s<>"']+@[^@\s<>"']+\.[^@\s<>"']+$/.test(fromEmail) || fromEmail.length > 254)
      throw new Error('Enter a valid sender email.');
    if (!host) throw new Error('SMTP host is required.');
    if (password.length > 500) throw new Error('That SMTP password is too long.');
    const port = parseInt(String(b.port || '465'), 10) || 465;
    // SSRF guard: public host only, common SMTP ports only.
    await assertSmtpHost(host, port);
    const editId = String(b.id || '').trim();
    if (!password && !editId) throw new Error('SMTP password / app password is required.');
    const isDefault = Boolean(b.is_default);
    // Writes go through the service role scoped to the validated
    // user: the hardening migration revokes password_enc
    // insert/update from the authenticated role.
    const db = serviceClient();
    if (isDefault) {
      await db
        .from('cd_smtp_credentials')
        .update({ is_default: false })
        .eq('user_id', userId);
    }
    const fields: Record<string, unknown> = {
      name: String(b.name || '').trim().slice(0, 120),
      from_name: String(b.from_name || '').trim().replace(/[\r\n]/g, '').slice(0, 120),
      from_email: fromEmail,
      host,
      port,
      secure: b.secure !== false,
      username: String(b.username || fromEmail).trim().slice(0, 254),
      is_default: isDefault,
      updated_at: new Date().toISOString(),
    };
    // Edit: blank password keeps the saved one; new password replaces it.
    if (password) fields.password_enc = encryptSecret(password);
    const query = editId
      ? db.from('cd_smtp_credentials').update(fields).eq('id', editId).eq('user_id', userId)
      : db.from('cd_smtp_credentials').insert({ ...fields, user_id: userId });
    const { data, error } = await query.select(SAFE_FIELDS).single();
    if (error) throw error;
    return Response.json({ credential: data });
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const { supabase, userId } = await requireDashboardUser(req);
    const id = new URL(req.url).searchParams.get('id');
    if (!id) throw new Error('Missing credential id.');
    const { data, error } = await supabase
      .from('cd_smtp_credentials')
      .delete()
      .eq('id', id)
      .eq('user_id', userId)
      .select('id');
    if (error) throw error;
    if (!data?.length) throw new Error('Credential not found or already deleted.');
    return Response.json({ ok: true, deleted: data.length });
  } catch (err) {
    return apiError(err);
  }
}
