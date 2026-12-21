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
