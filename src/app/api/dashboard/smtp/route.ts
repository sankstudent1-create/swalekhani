/** Manage SMTP credentials. Passwords are encrypted server-side and
 *  never returned — list responses exclude password_enc. */
import { requireDashboardUser, encryptSecret, apiError } from '@/lib/dashboard/server';

export const dynamic = 'force-dynamic';

const SAFE_FIELDS =
  'id,name,from_name,from_email,host,port,secure,username,is_default,last_tested_at,last_test_ok,created_at';

export async function GET(req: Request) {
  try {
    const { supabase } = await requireDashboardUser(req);
    const { data, error } = await supabase
      .from('cd_smtp_credentials')
      .select(SAFE_FIELDS)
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
    const { supabase, userId } = await requireDashboardUser(req);
    const b = (await req.json()) as Record<string, unknown>;
    const fromEmail = String(b.from_email || '').trim();
    const host = String(b.host || '').trim();
    const password = String(b.password || '');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(fromEmail)) throw new Error('Enter a valid sender email.');
    if (!host) throw new Error('SMTP host is required.');
    const editId = String(b.id || '').trim();
    if (!password && !editId) throw new Error('SMTP password / app password is required.');
    const isDefault = Boolean(b.is_default);
    if (isDefault) {
      await supabase
        .from('cd_smtp_credentials')
        .update({ is_default: false })
        .eq('user_id', userId);
    }
    const fields: Record<string, unknown> = {
      name: String(b.name || '').trim(),
      from_name: String(b.from_name || '').trim(),
      from_email: fromEmail,
      host,
      port: Math.min(65535, Math.max(1, parseInt(String(b.port || '465'), 10) || 465)),
      secure: b.secure !== false,
      username: String(b.username || fromEmail).trim(),
      is_default: isDefault,
      updated_at: new Date().toISOString(),
    };
    // Edit: blank password keeps the saved one; new password replaces it.
    if (password) fields.password_enc = encryptSecret(password);
    const query = editId
      ? supabase.from('cd_smtp_credentials').update(fields).eq('id', editId).eq('user_id', userId)
      : supabase.from('cd_smtp_credentials').insert({ ...fields, user_id: userId });
    const { data, error } = await query.select(SAFE_FIELDS).single();
    if (error) throw error;
    return Response.json({ credential: data });
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const { supabase } = await requireDashboardUser(req);
    const id = new URL(req.url).searchParams.get('id');
    if (!id) throw new Error('Missing credential id.');
    const { data, error } = await supabase
      .from('cd_smtp_credentials')
      .delete()
      .eq('id', id)
      .select('id');
    if (error) throw error;
    if (!data?.length) throw new Error('Credential not found or already deleted.');
    return Response.json({ ok: true, deleted: data.length });
  } catch (err) {
    return apiError(err);
  }
}
