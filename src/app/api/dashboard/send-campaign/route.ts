/** Email a campaign: client sends already-merged letters; server sends
 *  them one by one through the user's own SMTP credential and logs
 *  every result in cd_email_sends. Cap 200 letters per request. */
import {
  requireDashboardUser,
  makeTransporter,
  letterHtml,
  apiError,
  type SmtpRow,
} from '@/lib/dashboard/server';

export const maxDuration = 300;

interface Letter {
  email: string;
  name?: string;
  subject: string;
  body: string;
}

export async function POST(req: Request) {
  try {
    const { supabase, userId } = await requireDashboardUser(req);
    const b = (await req.json()) as {
      credentialId?: string;
      campaignId?: string;
      letters?: Letter[];
    };
    const letters = (b.letters || []).filter(
      (l) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test((l.email || '').trim())
    );
    if (!letters.length) throw new Error('No recipients with a valid email address.');
    if (letters.length > 200) {
      throw new Error('Maximum 200 emails per send. Apply a filter to split the list.');
    }

    let query = supabase.from('cd_smtp_credentials').select('*');
    query = b.credentialId
      ? query.eq('id', b.credentialId)
      : query.order('is_default', { ascending: false }).order('created_at', { ascending: true });
    const { data, error } = await query.limit(1);
    if (error) throw error;
    const row = (data?.[0] || null) as SmtpRow | null;
    if (!row) {
      throw new Error('No SMTP credential saved yet. Add one in Manage Credentials first.');
    }

    const transporter = makeTransporter(row);
    const from = row.from_name ? `"${row.from_name}" <${row.from_email}>` : row.from_email;
    let sent = 0;
    const failures: { email: string; error: string }[] = [];
    const logRows: Record<string, unknown>[] = [];

    for (const letter of letters) {
      try {
        await transporter.sendMail({
          from,
          to: letter.name ? `"${letter.name.replace(/"/g, '')}" <${letter.email.trim()}>` : letter.email.trim(),
          subject: letter.subject || '(no subject)',
          text: letter.body,
          html: letterHtml(letter.body),
        });
        sent++;
        logRows.push({
          user_id: userId,
          campaign_id: b.campaignId || null,
          recipient_email: letter.email.trim(),
          recipient_name: letter.name || '',
          subject: letter.subject || '',
          status: 'sent',
        });
      } catch (sendErr) {
        const msg = sendErr instanceof Error ? sendErr.message : 'Send failed.';
        failures.push({ email: letter.email, error: msg });
        logRows.push({
          user_id: userId,
          campaign_id: b.campaignId || null,
          recipient_email: letter.email.trim(),
          recipient_name: letter.name || '',
          subject: letter.subject || '',
          status: 'failed',
          error: msg.slice(0, 500),
        });
        // Auth/host failure will repeat for everyone — stop early.
        if (/auth|credentials|EAUTH|ECONN|ETIMEDOUT|ENOTFOUND/i.test(msg) && sent === 0) break;
      }
    }
    if (logRows.length) await supabase.from('cd_email_sends').insert(logRows);
    return Response.json({ sent, failed: failures.length, failures: failures.slice(0, 10), from: row.from_email });
  } catch (err) {
    return apiError(err);
  }
}
