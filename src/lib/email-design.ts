/**
 * email-design.ts — the one Swalekhani email design system.
 *
 * Every email a user receives (auth confirm/invite/reset/magic via
 * docs/supabase-email-templates.md, campaign letters, newsletter,
 * marketing, direct user mail, ticket decisions, birthday/scheduled
 * letters, SMTP test) is built from these tokens and pieces, so the
 * inbox always looks like one calm, premium product:
 *
 *   warm cream page · white letter sheet · ink text · ONE restrained
 *   deep-saffron accent · Georgia display for the wordmark/headings ·
 *   system/Poppins stack for body · hairline gold rules.
 *
 * Email-client rules honoured here:
 *  - table layout with inline styles (Outlook-safe), no flex/grid;
 *  - full HTML document with color-scheme meta + a dark-mode media
 *    query (clients that support it get a warm dark sheet; clients
 *    that force-invert still get readable contrast);
 *  - bulletproof CTA: table button + VML fallback for Outlook;
 *  - hidden preheader for the inbox preview line;
 *  - mobile media query: sheet padding shrinks, images cap at 100%.
 *
 * Plain-text parts stay with the callers (they already mirror the
 * HTML content + footer); keep them in parity when editing copy.
 */

export const EMAIL = {
  page: '#f4eee1',
  sheet: '#fffdf8',
  ink: '#2b2118',
  body: '#3f362c',
  muted: '#7c6f60',
  faint: '#a3947f',
  accent: '#bc4309', // deep saffron — the single accent
  accentDark: '#9a3412',
  accentSoft: '#fdf0e3',
  hairline: '#e7d9bf',
  gold: '#b98a2f',
  logoUrl: 'https://swalekhani.swinfosystems.tech/dashboard-logo.png',
  siteUrl: 'https://swalekhani.swinfosystems.tech',
  contactEmail: 'advsanket01@gmail.com',
  fontBody:
    "'Poppins','Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,'Helvetica Neue',Arial,sans-serif",
  fontDisplay: "Georgia,'Times New Roman',serif",
} as const;

/** Escape text for HTML content context. */
export const escEmailText = (t: string): string =>
  t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Escape text for a double-quoted attribute context. */
export const escEmailAttr = (t: string): string =>
  escEmailText(t).replace(/"/g, '&quot;');

/**
 * Full email document: head (dark-mode meta + media queries),
 * hidden preheader, cream page, centred 600px sheet.
 * `bodyHtml` is the sheet content; callers pass already-escaped HTML.
 */
export function emailDocument(opts: {
  title: string;
  preheader: string;
  bodyHtml: string;
  /** Extra class on the sheet cell, e.g. letter vs branded. */
  sheetClass?: string;
}): string {
  const cls = opts.sheetClass ? ` ${opts.sheetClass}` : '';
  return (
    `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">` +
    `<html xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" lang="en">` +
    `<head><meta charset="utf-8">` +
    `<meta name="viewport" content="width=device-width,initial-scale=1">` +
    `<meta name="color-scheme" content="light dark">` +
    `<meta name="supported-color-schemes" content="light dark">` +
    `<meta name="x-apple-disable-message-reformatting">` +
    `<title>${escEmailText(opts.title)}</title>` +
    `<!--[if mso]><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><![endif]-->` +
    `<style>` +
    `body{margin:0;padding:0;word-spacing:normal}` +
    `img{border:0;height:auto;line-height:100%;outline:none;text-decoration:none}` +
    `table{border-collapse:collapse!important}` +
    `a{color:${EMAIL.accent}}` +
    `@media only screen and (max-width:640px){` +
    `.sw-page{padding:16px 8px !important}` +
    `.sw-sheet{padding:28px 22px !important;border-radius:14px !important}` +
    `.sw-h1{font-size:23px !important}` +
    `img{max-width:100% !important;height:auto !important}}` +
    `@media (prefers-color-scheme:dark){` +
    `.sw-page{background:#171310 !important}` +
    `.sw-sheet{background:#221c16 !important;border-color:#3a2f22 !important}` +
    `.sw-ink{color:#f3ead9 !important}.sw-body{color:#e2d5bf !important}` +
    `.sw-muted{color:#b3a284 !important}.sw-faint{color:#8d7c62 !important}` +
    `.sw-hair{border-color:#3a2f22 !important}` +
    `.sw-soft{background:#2e2115 !important}` +
    `a{color:#f0a35e !important}}` +
    `</style></head>` +
    `<body class="sw-page" style="margin:0;padding:0;background:${EMAIL.page}">` +
    `<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all">${escEmailText(opts.preheader)}&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;</div>` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="sw-page" style="background:${EMAIL.page}">` +
    `<tr><td align="center" class="sw-page" style="padding:36px 14px">` +
    `<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0"><tr><td><![endif]-->` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%">` +
    `<tr><td class="sw-sheet${cls}" style="background:${EMAIL.sheet};border:1px solid ${EMAIL.hairline};border-radius:18px;padding:40px 44px;font-family:${EMAIL.fontBody};font-size:15.5px;line-height:1.68;color:${EMAIL.body}">` +
    opts.bodyHtml +
    `</td></tr></table>` +
    `<!--[if mso]></td></tr></table><![endif]-->` +
    `</td></tr></table></body></html>`
  );
}

/** Hairline rule with a small centred diamond — the letterhead motif. */
export function emailRule(): string {
  return (
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0">` +
    `<tr><td class="sw-hair" style="border-top:1px solid ${EMAIL.hairline};font-size:0;line-height:0">&nbsp;</td>` +
    `<td width="22" align="center" style="color:${EMAIL.gold};font-size:9px;line-height:1">◆</td>` +
    `<td class="sw-hair" style="border-top:1px solid ${EMAIL.hairline};font-size:0;line-height:0">&nbsp;</td></tr></table>`
  );
}

/** Centred brand header: logo, Georgia wordmark, tagline, rule. */
export function emailBrandHeader(): string {
  return (
    `<div style="text-align:center">` +
    `<img src="${EMAIL.logoUrl}" alt="Swalekhani" width="58" height="58" style="display:block;margin:0 auto;object-fit:contain">` +
    `<div class="sw-ink" style="font-family:${EMAIL.fontDisplay};font-size:27px;font-weight:bold;letter-spacing:.01em;color:${EMAIL.ink};margin-top:10px">Swalekhani</div>` +
    `<div class="sw-muted" style="font-size:10.5px;letter-spacing:.32em;text-transform:uppercase;color:${EMAIL.muted};margin-top:5px">Letters that get answers</div>` +
    `</div>` +
    emailRule()
  );
}

/** Display heading (Georgia) — the subject line treatment. */
export function emailHeading(text: string): string {
  return `<h1 class="sw-h1 sw-ink" style="font-family:${EMAIL.fontDisplay};font-size:25px;line-height:1.3;font-weight:bold;color:${EMAIL.ink};margin:0 0 16px">${escEmailText(text)}</h1>`;
}

/** Bulletproof CTA button (table + Outlook VML). */
export function emailButton(label: string, href: string): string {
  const safeHref = escEmailAttr(href);
  const safeLabel = escEmailText(label);
  return (
    `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:26px auto">` +
    `<tr><td align="center" bgcolor="${EMAIL.accent}" style="border-radius:999px">` +
    `<!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" href="${safeHref}" style="width:240px;height:50px;v-text-anchor:middle" arcsize="50%" fillcolor="${EMAIL.accent}" strokecolor="${EMAIL.accent}"><v:textbox inset="0,0,0,0"><center style="font-family:Arial,sans-serif;font-size:15px;font-weight:bold;color:#ffffff">${safeLabel}</center></v:textbox></v:roundrect><![endif]-->` +
    `<!--[if !mso]><!--><a href="${safeHref}" target="_blank" style="display:inline-block;background:${EMAIL.accent};color:#ffffff;font-family:${EMAIL.fontBody};font-size:15px;font-weight:bold;text-decoration:none;padding:15px 38px;border-radius:999px;mso-hide:all">${safeLabel}</a><!--<![endif]-->` +
    `</td></tr></table>`
  );
}

/** Soft callout box (invite permissions note, status detail, …). */
export function emailCallout(innerHtml: string): string {
  return (
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px">` +
    `<tr><td class="sw-soft sw-body" style="background:${EMAIL.accentSoft};border:1px solid ${EMAIL.hairline};border-radius:12px;padding:16px 18px;font-size:14px;line-height:1.65;color:${EMAIL.body}">` +
    innerHtml +
    `</td></tr></table>`
  );
}

/** Small status pill, e.g. Approved / Rejected / Closed. */
export function emailStatusPill(label: string, tone: 'good' | 'bad' | 'neutral'): string {
  const palette =
    tone === 'good'
      ? { bg: '#e7f4e9', fg: '#1e6b34', bd: '#bfe0c7' }
      : tone === 'bad'
        ? { bg: '#fbeae6', fg: '#9a3412', bd: '#f2c9bc' }
        : { bg: '#f1ead9', fg: '#6d5c3f', bd: '#e0d2ae' };
  return (
    `<span style="display:inline-block;background:${palette.bg};color:${palette.fg};border:1px solid ${palette.bd};` +
    `font-size:11px;font-weight:bold;letter-spacing:.12em;text-transform:uppercase;padding:5px 12px;border-radius:999px">${escEmailText(label)}</span>`
  );
}

/**
 * Standard footer. `reasonHtml` says why the reader got the mail
 * (may include an unsubscribe link). Contact + entity always shown.
 */
export function emailFooter(reasonHtml: string): string {
  return (
    emailRule() +
    `<div class="sw-muted" style="text-align:center;font-size:12px;line-height:1.75;color:${EMAIL.muted}">` +
    `<span class="sw-ink" style="font-family:${EMAIL.fontDisplay};font-size:14px;font-weight:bold;color:${EMAIL.ink}">Swalekhani</span>` +
    ` &nbsp;·&nbsp; Letters that get answers<br>` +
    (reasonHtml ? `${reasonHtml}<br>` : '') +
    `Questions? Write to <a href="mailto:${EMAIL.contactEmail}" style="color:${EMAIL.accent};text-decoration:none">${EMAIL.contactEmail}</a>` +
    ` &nbsp;·&nbsp; <a href="${EMAIL.siteUrl}" style="color:${EMAIL.accent};text-decoration:none">swalekhani.swinfosystems.tech</a><br>` +
    `<span class="sw-faint" style="color:${EMAIL.faint}">Swinfosystems LLP</span>` +
    `</div>`
  );
}

/**
 * The branded Swalekhani shell used by newsletter / marketing /
 * direct / decision mail: brand header, heading, body, footer.
 */
export function brandedEmailHtml(opts: {
  subject: string;
  /** Already-escaped/rendered inner HTML. */
  innerHtml: string;
  /** Footer reason line HTML (unsubscribe etc.). */
  reasonHtml: string;
  /** Inbox preview line; defaults to the subject. */
  preheader?: string;
  /** Optional pill above the heading (e.g. ticket status). */
  pillHtml?: string;
}): string {
  return emailDocument({
    title: opts.subject,
    preheader: opts.preheader || opts.subject,
    bodyHtml:
      emailBrandHeader() +
      (opts.pillHtml ? `<div style="margin:0 0 14px">${opts.pillHtml}</div>` : '') +
      emailHeading(opts.subject) +
      `<div class="sw-body" style="color:${EMAIL.body}">${opts.innerHtml}</div>` +
      emailFooter(opts.reasonHtml),
  });
}

/** Paragraphs from plain text (blank line = new paragraph). */
export function emailParagraphs(text: string): string {
  return escEmailText(text.trim())
    .split(/\n{2,}/)
    .filter((p) => p.trim())
    .map(
      (p) =>
        `<p class="sw-body" style="margin:0 0 15px;color:${EMAIL.body}">${p.replace(/\n/g, '<br>')}</p>`,
    )
    .join('');
}
