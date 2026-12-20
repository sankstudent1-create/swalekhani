/**
 * POST /api/newsletter/send — send a newsletter to subscribed readers.
 *
 * ADMIN-ONLY. The caller must send `Authorization: Bearer <admin secret>`
 * (see src/lib/admin-auth.ts — NEWSLETTER_ADMIN_SECRET, falling back
 * to the shared PUSH_TEST_ADMIN_SECRET, same pattern as /api/push/test).
 * No secret, wrong secret, or no secret configured at all: 401 / 503.
 * This route is NEVER open.
 *
 * Body: { subject: string, body: string, dryRun?: boolean, only?: string }
 * - `subject` (1–200 chars) and `body` (1–20,000 chars, plain text) are
 *   the newsletter itself. The required footer (docs/push-newsletter-setup.md)
 *   is appended per reader, with THAT reader's own unsubscribe link.
 * - `dryRun: true` reads the store and reports who would get the mail, but
 *   sends nothing. Use it to prove the store + template before a real send.
 * - `only: "someone@example.com"` sends to that one subscribed address
 *   only — the test-send path. 404 when that address is not subscribed.
 *
 * SENDER: SMTP via nodemailer, using the same env names as the sister
 * projects (srotfinance / fin / swinfosystems already run SMTP this way):
 *   SMTP_HOST, SMTP_PORT (default 587), SMTP_SECURE ("true"/"false"),
 *   SMTP_USER, SMTP_PASS, SMTP_FROM (optional — see below)
 * The sender is chosen purely by env: Gmail SMTP or Zoho SMTP both work.
 * Zoho is the Swalekhani sender (2026-12-04): host smtp.zoho.in, user
 * hq@swinfosystems.tech, SMTP_PASS = a Zoho application-specific
 * password (NOT the web login password). When the host is Zoho and
 * SMTP_FROM is unset, From defaults to "Swalekhani
 * <hq@swinfosystems.tech>". Full details + the credential Sanket must
 * create: src/lib/newsletter-sender.ts and
 * docs/push-newsletter-setup.md.
 * Until those vars are set in Vercel, this route answers 503 naming
 * exactly which are missing, and NOTHING is sent. A bad host/password
 * fails fast with one clear 502 from transporter.verify(). Do not
 * claim a newsletter went out until this route returns sent > 0.
 *
 * SAFETY:
 * - Reads ONLY rows with status 'subscribed' from swalekhani_newsletter.
 *   Unsubscribed addresses are never mailed (the do-not-email list).
 * - Max 500 recipients per call. Rate limit: 2 sends / hour per IP.
 * - Logs and returns counts only (sent / failed / total) plus the list of
 *   failed addresses for retry. Full email bodies are never logged.
 *
 * Responses:
 *   200 — { ok, sent, failed, total, failedEmails } (or dry-run report)
 *   400 — bad subject/body/only.  401 — missing or wrong admin secret.
 *   404 — `only` address is not subscribed.  429 — rate limit.
 *   503 — admin secret or SMTP not configured, or the store is down.
 */
import { NextRequest, NextResponse } from 'next/server';
import { getAdminSecret, isAdminRequest } from '@/lib/admin-auth';
import {
  createNewsletterTransport,
  describeSmtpError,
  newsletterHtml,
  resolveSmtpConfig,
  unsubscribeHeaders,
} from '@/lib/newsletter-sender';
import {
  isValidEmail,
  listSubscribedNewsletter,
  normalizeEmail,
  rateLimit,
} from '@/lib/subscriptions';
import { assertSmtpHost } from '@/lib/security/ssrf';

const MAX_RECIPIENTS_PER_CALL = 500;
const MAX_SUBJECT_CHARS = 200;
const MAX_BODY_CHARS = 20_000;
const SITE_URL = 'https://swalekhani.swinfosystems.tech';
/** The required footer, with this reader's own unsubscribe link filled in. */
function footerFor(email: string, token: string): string {
  const unsubscribeUrl = `${SITE_URL}/unsubscribe?email=${encodeURIComponent(email)}&token=${token}`;
  return [
    '---',
    'Swalekhani — Letters that get answers.',
    'You are getting this because you asked for one short email a month from Swalekhani.',
    `Unsubscribe in one click: ${unsubscribeUrl}`,
    'Questions? Write to advsanket01@gmail.com — Swinfosystems LLP.',
  ].join('\n');
}

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';

  // ── Admin gate (before anything else, including the rate limit) ──
  if (!getAdminSecret()) {
    return NextResponse.json(
      {
        ok: false,
        error:
          'Admin secret is not configured. Set NEWSLETTER_ADMIN_SECRET (or PUSH_TEST_ADMIN_SECRET) in Vercel env. See docs/push-newsletter-setup.md.',
      },
      { status: 503 },
    );
  }
  if (!isAdminRequest(req)) {
    return NextResponse.json(
      { ok: false, error: 'Admin secret required.' },
      { status: 401 },
    );
  }

  if (!rateLimit(`newsletter-send:${ip}`, 2, 60 * 60 * 1000)) {
    return NextResponse.json(
      { ok: false, error: 'Newsletter sends are limited to 2 per hour from one address.' },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request.' }, { status: 400 });
  }
  const { subject, body: text, dryRun, only } = (body ?? {}) as {
    subject?: unknown;
    body?: unknown;
    dryRun?: unknown;
    only?: unknown;
  };

  if (typeof subject !== 'string' || subject.trim().length === 0 || subject.length > MAX_SUBJECT_CHARS) {
    return NextResponse.json(
      { ok: false, error: `Give a subject of 1–${MAX_SUBJECT_CHARS} characters.` },
      { status: 400 },
    );
  }
  if (typeof text !== 'string' || text.trim().length === 0 || text.length > MAX_BODY_CHARS) {
    return NextResponse.json(
      { ok: false, error: `Give a plain-text body of 1–${MAX_BODY_CHARS} characters.` },
      { status: 400 },
    );
  }
  let onlyEmail: string | undefined;
  if (only !== undefined) {
    if (typeof only !== 'string' || !isValidEmail(normalizeEmail(only))) {
      return NextResponse.json(
        { ok: false, error: '`only` must be a single valid email address.' },
        { status: 400 },
      );
    }
    onlyEmail = normalizeEmail(only);
  }

  // ── Sender config: nothing sends until SMTP is configured ──
  // SMTP_FROM is optional (Zoho default From applies when unset).
  const { config: smtpConfig, missing: missingSmtp } = resolveSmtpConfig();
  if (!smtpConfig && dryRun !== true) {
    return NextResponse.json(
      {
        ok: false,
        error: `Email sender is not configured yet. Missing env var(s): ${missingSmtp.join(', ')}. For Zoho sending set SMTP_HOST=smtp.zoho.in, SMTP_USER=hq@swinfosystems.tech and SMTP_PASS to the Zoho application-specific password for that mailbox (never the web login password). See docs/push-newsletter-setup.md.`,
      },
      { status: 503 },
    );
  }

  // ── Recipients: subscribed rows only, from the Supabase store ──
  let recipients;
  try {
    recipients = await listSubscribedNewsletter();
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Could not read the subscriber store. Please try again.',
      },
      { status: 503 },
    );
  }
  if (onlyEmail) {
    recipients = recipients.filter((r) => r.email === onlyEmail);
    if (recipients.length === 0) {
      return NextResponse.json(
        { ok: false, error: 'That address is not subscribed.' },
        { status: 404 },
      );
    }
  }
  if (recipients.length > MAX_RECIPIENTS_PER_CALL) {
    return NextResponse.json(
      {
        ok: false,
        error: `Too many recipients in one call (${recipients.length} subscribed, max ${MAX_RECIPIENTS_PER_CALL}). Send in batches.`,
      },
      { status: 400 },
    );
  }

  // ── Dry run: prove store + template, send nothing ──
  if (dryRun === true) {
    return NextResponse.json({
      ok: true,
      dryRun: true,
      wouldSend: recipients.length,
      recipients: recipients.map((r) => r.email),
      subject: subject.trim(),
      message: `Dry run — nothing was sent. ${recipients.length} subscribed address(es) would get this subject.`,
    });
  }

  // ── Real send, one email per reader (own unsubscribe link each) ──
  // smtpConfig is set here: a non-dry-run request with missing SMTP vars
  // already returned 503 above.
  try {
    await assertSmtpHost(smtpConfig!.host, smtpConfig!.port);
  } catch {
    return NextResponse.json(
      { ok: false, error: 'The configured SMTP host/port is not allowed. Check SMTP_HOST and SMTP_PORT.' },
      { status: 503 },
    );
  }
  const transporter = createNewsletterTransport(smtpConfig!);

  // Fail fast with ONE clear error instead of one failure per recipient:
  // verify the connection + credentials before sending anything.
  try {
    await transporter.verify();
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: describeSmtpError(err) },
      { status: 502 },
    );
  }

  let sent = 0;
  const failedEmails: string[] = [];
  for (const reader of recipients) {
    const textWithFooter = `${text.trim()}\n\n${footerFor(reader.email, reader.token)}`;
    const unsubscribeUrl = `${SITE_URL}/unsubscribe?email=${encodeURIComponent(reader.email)}&token=${reader.token}`;
    const oneClickUrl = `${SITE_URL}/api/newsletter/unsubscribe?email=${encodeURIComponent(reader.email)}&token=${reader.token}`;
    try {
      await transporter.sendMail({
        from: smtpConfig!.from,
        to: reader.email,
        subject: subject.trim(),
        text: textWithFooter,
        html: newsletterHtml(subject, text, unsubscribeUrl),
        headers: unsubscribeHeaders(oneClickUrl),
      });
      sent += 1;
    } catch {
      // Per-recipient failure: record the address, keep going.
      failedEmails.push(reader.email);
    }
  }

  // Counts only — never log bodies.
  console.log(
    `[newsletter-send] subject="${subject.trim().slice(0, 80)}" total=${recipients.length} sent=${sent} failed=${failedEmails.length}`,
  );

  return NextResponse.json({
    ok: failedEmails.length === 0,
    sent,
    failed: failedEmails.length,
    total: recipients.length,
    failedEmails,
    message:
      failedEmails.length === 0
        ? `Newsletter sent to ${sent} subscribed reader(s).`
        : `Sent to ${sent} of ${recipients.length} — ${failedEmails.length} failed.`,
  });
}
