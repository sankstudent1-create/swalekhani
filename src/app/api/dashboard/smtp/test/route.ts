/** Send a test email through a saved SMTP credential to its own
 *  sender address, and record the result on the credential. */
import { requireDashboardUser, makeTransporter, apiError, serviceClient, type SmtpRow } from '@/lib/dashboard/server';
import { assertSmtpHost } from '@/lib/security/ssrf';
import { brandedEmailHtml, emailButton, emailParagraphs } from '@/lib/email-design';

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const { supabase, userId } = await requireDashboardUser(req);
    const { id } = (await req.json()) as { id?: string };
    if (!id) throw new Error('Missing credential id.');
    // Service role (password_enc is revoked from authenticated by
    // the hardening migration), strictly scoped to the owner.
    const { data, error } = await serviceClient()
      .from('cd_smtp_credentials')
      .select('*')
      .eq('id', id)
      .eq('user_id', userId)
      .single();
    if (error || !data) throw new Error('Credential not found.');
    const row = data as SmtpRow;
    await assertSmtpHost(row.host, row.port);
    try {
      const transporter = makeTransporter(row);
      await transporter.sendMail({
        from: row.from_name ? `"${row.from_name.replace(/[\r\n"]/g, '')}" <${row.from_email}>` : row.from_email,
        to: row.from_email,
        subject: 'Swalekhani Creative Director — SMTP test successful',
        text:
          'Namaskar,\n\nYour SMTP credential works. Campaign letters can now be emailed ' +
          'directly from your Swalekhani Creative Director dashboard.\n\n' +
          'Open Create Campaign: https://swalekhani.swinfosystems.tech/dashboard/campaigns\n\n' +
          'Swalekhani — Letters that get answers.\nSwinfosystems LLP',
        html: brandedEmailHtml({
          subject: 'SMTP test successful',
          preheader: 'Your SMTP credential works — campaign letters can now be emailed from your dashboard.',
          innerHtml:
            emailParagraphs(
              'Namaskar,\n\nYour SMTP credential works. Campaign letters can now be emailed ' +
                'directly from your Swalekhani Creative Director dashboard.',
            ) +
            emailButton('Open Create Campaign', 'https://swalekhani.swinfosystems.tech/dashboard/campaigns'),
          reasonHtml: 'You are getting this because you tested an SMTP credential in your Swalekhani dashboard.',
        }),
      });
      await supabase
        .from('cd_smtp_credentials')
        .update({ last_tested_at: new Date().toISOString(), last_test_ok: true })
        .eq('id', id)
        .eq('user_id', userId);
      return Response.json({ ok: true, sentTo: row.from_email });
    } catch (sendErr) {
      await supabase
        .from('cd_smtp_credentials')
        .update({ last_tested_at: new Date().toISOString(), last_test_ok: false })
        .eq('id', id)
        .eq('user_id', userId);
      const msg = sendErr instanceof Error ? sendErr.message : 'SMTP test failed.';
      console.error('[smtp test]', msg);
      const friendly = /auth|credentials|EAUTH|535/i.test(msg)
        ? 'the mail server rejected the login. Check the username and app password.'
        : /ECONN|ETIMEDOUT|ENOTFOUND|ESOCKET|greeting|timeout|TLS|SSL|certificate/i.test(msg)
          ? 'could not connect securely to the mail server. Check the host, port and secure setting (465 = secure on, 587 = secure off with STARTTLS).'
          : 'the mail server refused the test email.';
      throw new Error(`SMTP test failed: ${friendly}`);
    }
  } catch (err) {
    return apiError(err);
  }
}
