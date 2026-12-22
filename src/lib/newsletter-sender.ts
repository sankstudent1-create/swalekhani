/**
 * newsletter-sender.ts — SMTP config for the newsletter send route.
 *
 * The route speaks plain SMTP (nodemailer) and works with EITHER sender,
 * chosen purely by env vars — switching sender is a config change, not a
 * code change. Same env names as the sister projects:
 *   SMTP_HOST, SMTP_PORT (default 587), SMTP_SECURE ("true"/"false"),
 *   SMTP_USER, SMTP_PASS, SMTP_FROM (optional — see below)
 *
 * ZOHO (the Swalekhani sender, 2026-12-04):
 *   SMTP_HOST=smtp.zoho.in   (India data centre; free-org account.
 *     Zoho's own SMTP doc lists smtp.zoho.com for free-org users and
 *     smtppro.zoho.com for paid orgs with a domain address — the .in
 *     host is the India-DC equivalent. The authoritative host for THIS
 *     account is shown in Zoho Mail → Settings → Mail Accounts →
 *     Server Configuration Details; if auth fails, check there first.)
 *   SMTP_PORT=587, SMTP_SECURE=false (STARTTLS; 465 + secure=true also
 *     works). SMTP_USER=hq@swinfosystems.tech (full mailbox address).
 *   SMTP_PASS = a Zoho APPLICATION-SPECIFIC password for
 *     hq@swinfosystems.tech — NOT the web login password. Generated in
 *     Zoho Accounts → Security → App passwords (shown once; needs MFA
 *     on the account). See docs/push-newsletter-setup.md.
 *   SMTP_FROM unset → defaults to "Swalekhani <hq@swinfosystems.tech>".
 *
 * GMAIL (the previous sender family) still works unchanged: set the
 * Gmail SMTP host/user/pass and SMTP_FROM as before.
 *
 * Sources (Zoho's own docs, fetched 2026-12-04):
 * - SMTP settings: https://www.zoho.com/mail/help/zoho-smtp.html
 * - App-specific passwords / TFA:
 *   https://www.zoho.com/mail/help/adminconsole/two-factor-authentication.html
 *   https://help.zoho.com/portal/en/kb/accounts/manage-your-zoho-account/articles/securing-your-zoho-account
 */
import nodemailer from 'nodemailer';
import { brandedEmailHtml, emailParagraphs, escEmailAttr, EMAIL } from './email-design';

/** Default From when the sender is Zoho and SMTP_FROM is unset. */
export const ZOHO_DEFAULT_FROM = 'Swalekhani <hq@swinfosystems.tech>';

/** True when the SMTP host is a Zoho host (any data centre). */
export function isZohoHost(host: string): boolean {
  return /(^|\.)zoho\.(com|in|eu|com\.au|jp|com\.cn)$/i.test(host.trim());
}

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  /** The From header readers see. */
  from: string;
  /** True when the host is Zoho (so the Zoho default From applied). */
  isZoho: boolean;
}

export interface SmtpResolution {
  config?: SmtpConfig;
  /** Env vars still missing (SMTP_FROM is optional — it has a default). */
  missing: string[];
}

/**
 * Resolve the SMTP config from env. SMTP_HOST / SMTP_USER / SMTP_PASS are
 * required; SMTP_FROM is optional — when unset it defaults to the Zoho
 * sender "Swalekhani <hq@swinfosystems.tech>" for Zoho hosts, or to the
 * authenticated mailbox (SMTP_USER) for any other host.
 */
export function resolveSmtpConfig(
  env: NodeJS.ProcessEnv = process.env,
): SmtpResolution {
  const missing = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS'].filter(
    (name) => !env[name],
  );
  if (missing.length > 0) return { missing };

  const host = (env.SMTP_HOST as string).trim();
  const zoho = isZohoHost(host);
  const port = Number(env.SMTP_PORT ?? '587');
  return {
    missing: [],
    config: {
      host,
      port: Number.isFinite(port) ? port : 587,
      secure: env.SMTP_SECURE === 'true',
      user: (env.SMTP_USER as string).trim(),
      pass: env.SMTP_PASS as string,
      from:
        env.SMTP_FROM?.trim() ||
        (zoho ? ZOHO_DEFAULT_FROM : (env.SMTP_USER as string).trim()),
      isZoho: zoho,
    },
  };
}

/** Build the nodemailer transport for a resolved config. */
export function createNewsletterTransport(config: SmtpConfig) {
  return nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    // STARTTLS mandatory on plain ports — never send the password
    // in clear text. Callers validate host/port with
    // assertSmtpHost (lib/security/ssrf) before connecting.
    requireTLS: !config.secure,
    auth: { user: config.user, pass: config.pass },
    connectionTimeout: 20_000,
    greetingTimeout: 20_000,
    socketTimeout: 30_000,
  });
}

/**
 * Turn a nodemailer/connection error into a plain-language message that
 * names the likely cause WITHOUT leaking credentials or the full error.
 * Used when transporter.verify() fails, so a bad sender config fails
 * fast with one clear 502 instead of one failure per recipient.
 */
export function describeSmtpError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  const message =
    err instanceof Error ? err.message : 'SMTP connection failed';
  const hostHint =
    'Check SMTP_HOST matches the data centre in Zoho Mail → Settings → Mail Accounts → Server Configuration Details.';
  switch (code) {
    case 'EAUTH':
    case '535':
      return (
        'SMTP authentication failed. For Zoho this almost always means ' +
        'SMTP_PASS is not the right credential: use the 12-character ' +
        'application-specific password generated for hq@swinfosystems.tech ' +
        '(Zoho Accounts → Security → App passwords), never the web login ' +
        'password, and SMTP_USER must be the full mailbox address. ' +
        'See docs/push-newsletter-setup.md.'
      );
    case 'ENOTFOUND':
    case 'ECONNREFUSED':
    case 'ETIMEDOUT':
    case 'ESOCKET':
      return `Could not reach the SMTP server (${message}). ${hostHint}`;
    case 'EENVELOPE':
      return (
        'SMTP server rejected the sender address (relaying disallowed). ' +
        'The From address must be the authenticated mailbox or one of its ' +
        'aliases — for Zoho, hq@swinfosystems.tech or contact@swinfosystems.tech.'
      );
    default:
      return `SMTP connection failed (${message}). ${hostHint}`;
  }
}

/** Branded HTML part for newsletter/audience mail (text part kept).
 *  Shared email design system (lib/email-design): cream sheet, logo,
 *  Georgia heading, one-click unsubscribe footer. Caller passes this
 *  reader's unsubscribe URL. */
export function newsletterHtml(subject: string, text: string, unsubscribeUrl: string): string {
  return brandedEmailHtml({
    subject: subject.trim(),
    innerHtml: emailParagraphs(text),
    reasonHtml:
      `You are getting this because you asked for one short email a month from Swalekhani.<br>` +
      `<a href="${escEmailAttr(unsubscribeUrl)}" style="color:${EMAIL.accent}">Unsubscribe in one click</a>`,
  });
}

/** RFC 8058 one-click unsubscribe headers for nodemailer sendMail. */
export function unsubscribeHeaders(unsubscribeUrl: string): Record<string, string> {
  return {
    'List-Unsubscribe': `<${unsubscribeUrl}>`,
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
  };
}
