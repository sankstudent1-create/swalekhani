/** Email a campaign: client sends already-merged letters; server sends
 *  them one by one through the user's own SMTP credential and logs
 *  every result in cd_email_sends. Cap 200 letters per request. */
import {
  requireDashboardUser,
  makeTransporter,
  letterHtml,
  apiError,
  type SmtpRow,
  type LetterProfile,
} from '@/lib/dashboard/server';
import { letterPdfBuffer } from '@/lib/dashboard/email-pdf';

export const maxDuration = 300;

interface Letter {
  email: string;
  name?: string;
  subject: string;
  body: string;
  toAddress?: string;
  outwardNo?: string;
  lang?: string;
  /** Structured closing block (batch B). Absent = legacy body that
   *  already carries its signature text. */
  closing?: { topLines: string[]; bottomLines: { text: string; bold?: boolean }[] } | null;
}

export async function POST(req: Request) {
  try {
    const { supabase, userId } = await requireDashboardUser(req);
    const b = (await req.json()) as {
      credentialId?: string;
      campaignId?: string;
      letters?: Letter[];
      profile?: LetterProfile | null;
      attachPdf?: boolean;
    };
    const letters = (b.letters || []).filter(
      (l) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test((l.email || '').trim())
    );
    if (!letters.length) throw new Error('No recipients with a valid email address.');
    if (letters.length > 200) {
      throw new Error('Maximum 200 emails per send. Apply a filter to split the list.');
    }

    const { data, error } = await supabase.from('cd_smtp_credentials').select('*');
    if (error) throw error;
    const all = (data ?? []) as SmtpRow[];
    const row =
      (b.credentialId ? all.find((r) => r.id === b.credentialId) : undefined) ??
      all.find((r) => r.is_default) ??
      all[0] ??
      null;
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
        const attachments = b.attachPdf
          ? [
              {
                filename: `letter-${(letter.name || 'recipient').replace(/[^a-z0-9]+/gi, '-')}.pdf`,
                content: await letterPdfBuffer(letter.subject || '', letter.body, b.profile, {
                  lang: letter.lang,
                  closing: letter.closing,
                  toName: letter.name,
                  toAddress: letter.toAddress,
                  outwardNo: letter.outwardNo,
                }),
                contentType: 'application/pdf',
              },
            ]
          : undefined;
        await transporter.sendMail({
          from,
          to: letter.name ? `"${letter.name.replace(/"/g, '')}" <${letter.email.trim()}>` : letter.email.trim(),
          subject: letter.subject || '(no subject)',
          text:
            letter.body +
            (letter.closing
              ? `\n\n${[...letter.closing.topLines, ...letter.closing.bottomLines.map((l) => l.text)].join('\n')}`
              : ''),
          html: letterHtml(letter.body, b.profile, letter.subject, {
            toName: letter.name,
            toAddress: letter.toAddress,
            outwardNo: letter.outwardNo,
            lang: letter.lang,
            closing: letter.closing,
          }),
          attachments,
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
