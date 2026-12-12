/** Send a test email through a saved SMTP credential to its own
 *  sender address, and record the result on the credential. */
import { requireDashboardUser, makeTransporter, apiError, type SmtpRow } from '@/lib/dashboard/server';

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const { supabase } = await requireDashboardUser(req);
    const { id } = (await req.json()) as { id?: string };
    if (!id) throw new Error('Missing credential id.');
    const { data, error } = await supabase
      .from('cd_smtp_credentials')
      .select('*')
      .eq('id', id)
      .single();
    if (error || !data) throw new Error('Credential not found.');
    const row = data as SmtpRow;
    try {
      const transporter = makeTransporter(row);
      await transporter.sendMail({
        from: row.from_name ? `"${row.from_name}" <${row.from_email}>` : row.from_email,
        to: row.from_email,
        subject: 'Swalekhani Creative Director — SMTP test successful',
        text:
          'Namaskar,\n\nYour SMTP credential works. Campaign letters can now be emailed ' +
          'directly from your Swalekhani Creative Director dashboard.\n\n— Swalekhani by SWInfoSystems',
      });
      await supabase
        .from('cd_smtp_credentials')
        .update({ last_tested_at: new Date().toISOString(), last_test_ok: true })
        .eq('id', id);
      return Response.json({ ok: true, sentTo: row.from_email });
    } catch (sendErr) {
      await supabase
        .from('cd_smtp_credentials')
        .update({ last_tested_at: new Date().toISOString(), last_test_ok: false })
        .eq('id', id);
      const msg = sendErr instanceof Error ? sendErr.message : 'SMTP test failed.';
      throw new Error(`SMTP test failed: ${msg}`);
    }
  } catch (err) {
    return apiError(err);
  }
}
