/** Email a campaign: client sends already-merged letters; server sends
 *  them one by one through the user's own SMTP credential and logs
 *  every result in cd_email_sends. Cap 200 letters per request. */
import {
  requireDashboardUser,
  makeTransporter,
  letterHtml,
  apiError,
  limitsForUser,
  lettersUsedThisMonth,
  serviceClient,
  type SmtpRow,
  type LetterProfile,
} from '@/lib/dashboard/server';
import { letterPdfBuffer } from '@/lib/dashboard/email-pdf';
import { isUnlimited } from '@/lib/dashboard/client';
import { assertSmtpHost, validateProfileImageUrl } from '@/lib/security/ssrf';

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
    for (const l of letters) {
      if ((l.body || '').length > 50_000 || (l.subject || '').length > 500) {
        throw new Error('That letter is too long to email. Shorten the subject/body and try again.');
      }
    }

    // Profile images are validated server-side before they reach
    // email HTML or the PDF renderer (which fetches image URLs):
    // embedded PNG/JPG/WebP up to ~2 MB, or https on a public host.
    // file://, local paths, http and private-IP hosts are rejected.
    const profile: LetterProfile | null = b.profile
      ? {
          ...b.profile,
          logo_url: await validateProfileImageUrl(b.profile.logo_url, 'logo'),
          signature_url: await validateProfileImageUrl(b.profile.signature_url, 'signature'),
          header_image_url: await validateProfileImageUrl(b.profile.header_image_url, 'header'),
          footer_image_url: await validateProfileImageUrl(b.profile.footer_image_url, 'footer'),
        }
      : null;

    // Plan limits, enforced server-side against the workspace
    // owner's effective plan (plan + custom_* + add-ons):
    // 1) email cap — this month's sent emails + this chunk must fit
    //    emailsPerMonth (Free = 0: email locked);
    // 2) letter limit — emailed letters count toward the monthly
    //    letter allowance (print + PDF + email), top-up pack
    //    credits extend it, unlimited/postpaid never block.
    const { ownerId, profile: accountProfile, limits } = await limitsForUser(supabase, userId);
    const plan = limits.plan;
    if (!limits.emailWhatsapp || limits.emailsPerMonth <= 0) {
      throw new Error(
        `Email sending is locked on the ${plan.name} plan. Upgrade to Pro (₹499/month, 2,000 emails/month) to unlock email and WhatsApp. Nothing was sent.`
      );
    }
    const monthStart = new Date();
    monthStart.setUTCDate(1);
    monthStart.setUTCHours(0, 0, 0, 0);
    const { count: sentThisMonth, error: countErr } = await supabase
      .from('cd_email_sends')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', ownerId)
      .eq('status', 'sent')
      .gte('created_at', monthStart.toISOString());
    if (countErr) throw countErr;
    const remaining = limits.emailsPerMonth - (sentThisMonth ?? 0);
    if (letters.length > remaining) {
      throw new Error(
        remaining <= 0
          ? `Your ${plan.name} plan allows ${limits.emailsPerMonth.toLocaleString('en-IN')} emails a month and you have used them all. Upgrade your plan or wait for next month. Nothing was sent.`
          : `Your ${plan.name} plan has ${remaining.toLocaleString('en-IN')} email(s) left this month, but this send has ${letters.length}. Apply a filter to send to ${remaining} or fewer, or upgrade your plan.`
      );
    }
    if (
      !isUnlimited(limits.lettersPerMonth) &&
      limits.billingType !== 'postpaid' &&
      limits.billingType !== 'contract'
    ) {
      const topUp = Math.max(0, Number(accountProfile?.letter_credits) || 0);
      const cap = limits.lettersPerMonth + topUp;
      const used = await lettersUsedThisMonth(supabase, ownerId);
      if (used + letters.length > cap) {
        const left = Math.max(0, cap - used);
        throw new Error(
          left <= 0
            ? `Your ${plan.name} plan allows ${limits.lettersPerMonth.toLocaleString('en-IN')} letters a month and you have used them all. Add the ₹199 letter pack (500 letters), upgrade your plan, or wait for next month. Nothing was sent and your data is safe.`
            : `Your ${plan.name} plan has ${left.toLocaleString('en-IN')} letter(s) left this month, but this send has ${letters.length}. Apply a filter to send to ${left.toLocaleString('en-IN')} or fewer, add the ₹199 letter pack (500 letters), or upgrade your plan.`
        );
      }
    }

    // Credential (incl. encrypted password) is fetched with the
    // service role, strictly scoped to the validated user — the
    // hardening migration revokes password_enc from the
    // authenticated role, so the user client can no longer read it.
    const { data, error } = await serviceClient()
      .from('cd_smtp_credentials')
      .select('*')
      .eq('user_id', userId);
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

    await assertSmtpHost(row.host, row.port);
    const transporter = makeTransporter(row);
    const fromName = (row.from_name || '').replace(/[\r\n"]/g, '').trim();
    const from = fromName ? `"${fromName}" <${row.from_email}>` : row.from_email;
    let sent = 0;
    const failures: { email: string; error: string }[] = [];
    const logRows: Record<string, unknown>[] = [];

    for (const letter of letters) {
      try {
        const attachments = b.attachPdf
          ? [
              {
                filename: `letter-${(letter.name || 'recipient').replace(/[^a-z0-9]+/gi, '-')}.pdf`,
                content: await letterPdfBuffer(letter.subject || '', letter.body, profile, {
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
          to: letter.name ? `"${letter.name.replace(/[\r\n"]/g, '')}" <${letter.email.trim()}>` : letter.email.trim(),
          subject: letter.subject || '(no subject)',
          text:
            letter.body +
            (letter.closing
              ? `\n\n${[...letter.closing.topLines, ...letter.closing.bottomLines.map((l) => l.text)].join('\n')}`
              : ''),
          html: letterHtml(letter.body, profile, letter.subject, {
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
          user_id: ownerId,
          campaign_id: b.campaignId || null,
          recipient_email: letter.email.trim(),
          recipient_name: letter.name || '',
          subject: letter.subject || '',
          status: 'sent',
        });
      } catch (sendErr) {
        const msg = sendErr instanceof Error ? sendErr.message : 'Send failed.';
        console.error('[send-campaign]', msg);
        // Plain-language category only — raw SMTP detail stays in logs.
        const friendly = /auth|credentials|EAUTH|535/i.test(msg)
          ? 'SMTP login was rejected. Check the credential password in Manage Credentials.'
          : /ECONN|ETIMEDOUT|ENOTFOUND|ESOCKET|greeting|timeout/i.test(msg)
            ? 'Could not reach the SMTP server. Check the host/port in Manage Credentials.'
            : 'The mail server refused this email.';
        failures.push({ email: letter.email, error: friendly });
        logRows.push({
          user_id: ownerId,
          campaign_id: b.campaignId || null,
          recipient_email: letter.email.trim(),
          recipient_name: letter.name || '',
          subject: letter.subject || '',
          status: 'failed',
          error: friendly,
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
