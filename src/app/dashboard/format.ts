/** Shared date/time formatting for the Creative Director dashboard. */

export function fmtDate(v: string | Date | null | undefined): string {
  if (!v) return '—';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function fmtDateTime(v: string | Date | null | undefined): string {
  if (!v) return '—';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '—';
  return (
    d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) +
    ', ' +
    d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
  );
}

export function relTime(v: string | Date | null | undefined): string {
  if (!v) return '';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '';
  const s = Math.floor((Date.now() - d.getTime()) / 1000);
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const days = Math.floor(h / 24);
  if (days < 30) return `${days}d ago`;
  return fmtDate(d);
}

/** Map a status string to a pill class suffix used in dashboard.module.css. */
export function statusPill(status: string | null | undefined): string {
  const s = (status ?? '').toLowerCase();
  if (['sent', 'approved', 'active', 'delivered', 'completed', 'done', 'success'].includes(s))
    return 'pillSuccess';
  if (['failed', 'rejected', 'error', 'bounced', 'suspended'].includes(s)) return 'pillDanger';
  if (['open', 'pending', 'answered', 'draft', 'queued', 'sending'].includes(s)) return 'pillWarning';
  if (['scheduled', 'ready', 'ready_to_print'].includes(s)) return 'pillInfo';
  return 'pillNeutral';
}

/** "1 person" / "2 people" — never "1 people". */
export function peopleLabel(n: number): string {
  const v = Number(n) || 0;
  return `${v.toLocaleString('en-IN')} ${v === 1 ? 'person' : 'people'}`;
}

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/** Humanise a stored email-send error for display: no stack traces,
 *  module names or raw IDs ever reach the user. */
export function humanSendError(raw: unknown): string {
  const text = String(raw ?? '').trim();
  if (!text) return 'Sending failed. Please try again.';
  const m = text.toLowerCase();
  if (m.includes('pdfkit') || m.includes('cannot find module') || m.includes('module not found') || m.includes('enoent'))
    return 'The letter PDF could not be prepared on the server, so this email was not sent. Try again; if it repeats, contact Data Support.';
  if (m.includes('invalid login') || m.includes('authentication') || m.includes('535') || m.includes('app password'))
    return 'Email login failed. Check the SMTP email and app password in Manage Credentials, then try again.';
  if (m.includes('mailbox') && (m.includes('full') || m.includes('quota')))
    return "The recipient's mailbox is full, so the email bounced.";
  if (m.includes('invalid') && (m.includes('recipient') || m.includes('address') || m.includes('email')))
    return 'The recipient email address does not look valid. Check it in the database and try again.';
  if (m.includes('timeout') || m.includes('timed out') || m.includes('econn') || m.includes('network') || m.includes('socket'))
    return 'The mail server did not respond in time. Try sending again.';
  if (UUID_RE.test(text) || text.includes('\n    at ') || m.includes('stack') || text.length > 160)
    return 'Sending failed on the server. Try again; if it repeats, contact Data Support.';
  return text.split('\n')[0];
}
