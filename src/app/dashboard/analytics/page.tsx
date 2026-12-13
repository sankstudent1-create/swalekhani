'use client';

/** Analytics (Phase 3): usage snapshot — letters, emails, campaigns,
 *  people, recent activity. CSS bars, no chart library. */
import { useEffect, useState } from 'react';
import { getDashboardClient } from '@/lib/dashboard/client';
import styles from '../dashboard.module.css';
import { IconChart, IconPrinter, IconSend, IconRocket, IconUsers } from '../icons';

interface Stats {
  printed: number;
  downloaded: number;
  emailsSent: number;
  emailsFailed: number;
  campaigns: number;
  databases: number;
  people: number;
  imports: number;
  recent: { kind: string; count: number; created_at: string }[];
  emailLog: {
    recipient_email: string; recipient_name: string; subject: string;
    status: string; error: string; created_at: string;
  }[];
  loginLog: { event: string; created_at: string }[];
  last7: { day: string; emails: number; letters: number }[];
}

const KIND_LABEL: Record<string, string> = {
  letters_printed: 'Letters printed',
  letters_downloaded: 'Letters downloaded',
  emails_sent: 'Emails sent',
  campaign_created: 'Campaign created',
  database_imported: 'Database imported',
};

export default function AnalyticsPage() {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    (async () => {
      const supabase = getDashboardClient();
      const [{ data: events }, { data: sends }, { data: camps }, { data: dbs }, { data: logins }] =
        await Promise.all([
          supabase
            .from('cd_usage_events')
            .select('kind,count,created_at')
            .order('created_at', { ascending: false })
            .limit(500),
          supabase
            .from('cd_email_sends')
            .select('recipient_email,recipient_name,subject,status,error,created_at')
            .order('created_at', { ascending: false })
            .limit(50),
          supabase.from('cd_campaigns').select('id'),
          supabase.from('cd_databases').select('row_count'),
          supabase
            .from('cd_login_logs')
            .select('event,created_at')
            .order('created_at', { ascending: false })
            .limit(10),
        ]);
      const ev = (events as { kind: string; count: number; created_at: string }[]) ?? [];
      const sum = (kind: string) =>
        ev.filter((e) => e.kind === kind).reduce((n, e) => n + e.count, 0);
      const sendRows = (sends as { status: string }[]) ?? [];
      const dbRows = (dbs as { row_count: number }[]) ?? [];
      setStats({
        printed: sum('letters_printed'),
        downloaded: sum('letters_downloaded'),
        emailsSent: sendRows.filter((s) => s.status === 'sent').length,
        emailsFailed: sendRows.filter((s) => s.status === 'failed').length,
        campaigns: (camps ?? []).length,
        databases: dbRows.length,
        people: dbRows.reduce((n, d) => n + (d.row_count || 0), 0),
        imports: sum('database_imported'),
        recent: ev.slice(0, 15),
        emailLog:
          (sends as Stats['emailLog']) ?? [],
        loginLog: (logins as Stats['loginLog']) ?? [],
        last7: Array.from({ length: 7 }, (_, i) => {
          const d = new Date();
          d.setDate(d.getDate() - (6 - i));
          const key = d.toLocaleDateString('en-CA');
          const dayEvents = ev.filter(
            (e) => new Date(e.created_at).toLocaleDateString('en-CA') === key
          );
          return {
            day: d.toLocaleDateString('en-IN', { weekday: 'short' }),
            emails: dayEvents.filter((e) => e.kind === 'emails_sent').reduce((n, e) => n + e.count, 0),
            letters: dayEvents
              .filter((e) => e.kind === 'letters_printed' || e.kind === 'letters_downloaded')
              .reduce((n, e) => n + e.count, 0),
          };
        }),
      });
    })();
  }, []);

  if (!stats) return <p className={styles.muted}>Loading analytics…</p>;

  const bars = [
    { label: 'Letters printed', value: stats.printed },
    { label: 'Letters downloaded (PDF)', value: stats.downloaded },
    { label: 'Emails sent', value: stats.emailsSent },
    { label: 'Emails failed', value: stats.emailsFailed },
  ];
  const max = Math.max(1, ...bars.map((b) => b.value));

  return (
    <>
      <h1 className={styles.h1}>Analytics</h1>
      <p className={styles.sub}>Your Creative Director usage at a glance.</p>

      <div className={styles.statRow}>
        <div className={`${styles.card} ${styles.statCard}`}>
          <div className={`${styles.iconBadge} ${styles.iconOrange}`} style={{ marginBottom: 0 }}>
            <IconPrinter size={22} />
          </div>
          <div>
            <div className={styles.stat}>{(stats.printed + stats.downloaded).toLocaleString('en-IN')}</div>
            <div className={styles.statLabel}>letters output</div>
          </div>
        </div>
        <div className={`${styles.card} ${styles.statCard}`}>
          <div className={`${styles.iconBadge} ${styles.iconTeal}`} style={{ marginBottom: 0 }}>
            <IconSend size={22} />
          </div>
          <div>
            <div className={styles.stat}>{stats.emailsSent.toLocaleString('en-IN')}</div>
            <div className={styles.statLabel}>emails sent</div>
          </div>
        </div>
        <div className={`${styles.card} ${styles.statCard}`}>
          <div className={`${styles.iconBadge} ${styles.iconIndigo}`} style={{ marginBottom: 0 }}>
            <IconRocket size={22} />
          </div>
          <div>
            <div className={styles.stat}>{stats.campaigns}</div>
            <div className={styles.statLabel}>campaigns</div>
          </div>
        </div>
        <div className={`${styles.card} ${styles.statCard}`}>
          <div className={`${styles.iconBadge} ${styles.iconRose}`} style={{ marginBottom: 0 }}>
            <IconUsers size={22} />
          </div>
          <div>
            <div className={styles.stat}>{stats.people.toLocaleString('en-IN')}</div>
            <div className={styles.statLabel}>people in {stats.databases} databases</div>
          </div>
        </div>
      </div>

      <div className={styles.card} style={{ marginTop: 16 }}>
        <h3 style={{ marginTop: 0, fontFamily: 'var(--font-outfit), sans-serif' }}>
          <IconChart size={17} /> Output breakdown
        </h3>
        {bars.map((b) => (
          <div key={b.label} style={{ marginBottom: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 5 }}>
              <span>{b.label}</span>
              <strong>{b.value.toLocaleString('en-IN')}</strong>
            </div>
            <div style={{ height: 10, borderRadius: 99, background: 'var(--cd-surface-2)', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${Math.max((b.value / max) * 100, b.value > 0 ? 3 : 0)}%`,
                  height: '100%',
                  borderRadius: 99,
                  background: 'linear-gradient(90deg,#f26a36,#ea7c28)',
                }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className={styles.card} style={{ marginTop: 16 }}>
        <h3 style={{ marginTop: 0, fontFamily: 'var(--font-outfit), sans-serif' }}>Recent activity</h3>
        {stats.recent.length === 0 ? (
          <p className={styles.muted}>No activity yet — create your first campaign.</p>
        ) : (
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, lineHeight: 1.9 }}>
            {stats.recent.map((r, i) => (
              <li key={i}>
                {KIND_LABEL[r.kind] || r.kind}
                {r.count > 1 ? ` × ${r.count}` : ''} —{' '}
                {new Date(r.created_at).toLocaleString('en-IN', {
                  day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
                })}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={styles.card} style={{ marginTop: 16 }}>
        <h3 style={{ marginTop: 0, fontFamily: 'var(--font-jakarta), sans-serif' }}>
          Last 7 days
        </h3>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', height: 110 }}>
          {stats.last7.map((d, i) => {
            const total = d.emails + d.letters;
            const peak = Math.max(1, ...stats.last7.map((x) => x.emails + x.letters));
            return (
              <div key={i} style={{ flex: 1, textAlign: 'center' }}>
                <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>{total || ''}</div>
                <div
                  style={{
                    height: Math.max(6, (total / peak) * 72),
                    borderRadius: 8,
                    background:
                      total > 0
                        ? 'linear-gradient(180deg,#f26a36,#ea580c)'
                        : 'repeating-linear-gradient(45deg,#e7e5e4 0 5px,#f5f5f4 5px 10px)',
                  }}
                />
                <div className={styles.muted} style={{ fontSize: 11.5, marginTop: 5 }}>{d.day}</div>
              </div>
            );
          })}
        </div>
        <p className={styles.muted} style={{ marginBottom: 0 }}>
          Emails + printed/downloaded letters per day.
        </p>
      </div>

      <div className={styles.card} style={{ marginTop: 16 }}>
        <h3 style={{ marginTop: 0, fontFamily: 'var(--font-jakarta), sans-serif' }}>
          Email log — every send, saved
        </h3>
        {stats.emailLog.length === 0 ? (
          <p className={styles.muted}>No emails sent yet. Every campaign email will be logged here with time and status.</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr><th>Time</th><th>To</th><th>Subject</th><th>Status</th></tr>
              </thead>
              <tbody>
                {stats.emailLog.map((log, i) => (
                  <tr key={i}>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {new Date(log.created_at).toLocaleString('en-IN', {
                        day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
                      })}
                    </td>
                    <td>{log.recipient_name ? `${log.recipient_name} <${log.recipient_email}>` : log.recipient_email}</td>
                    <td>{log.subject || '—'}</td>
                    <td>
                      <span
                        className={styles.badge}
                        style={
                          log.status === 'sent'
                            ? { background: '#dcfce7', color: '#166534' }
                            : { background: '#fee2e2', color: '#991b1b' }
                        }
                        title={log.error || ''}
                      >
                        {log.status === 'sent' ? 'Sent' : 'Failed'}
                      </span>
                      {log.status !== 'sent' && log.error ? (
                        <div className={styles.muted} style={{ fontSize: 11.5 }}>{log.error}</div>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className={styles.card} style={{ marginTop: 16 }}>
        <h3 style={{ marginTop: 0, fontFamily: 'var(--font-jakarta), sans-serif' }}>Login log</h3>
        {stats.loginLog.length === 0 ? (
          <p className={styles.muted}>No logins recorded yet.</p>
        ) : (
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, lineHeight: 1.9 }}>
            {stats.loginLog.map((log, i) => (
              <li key={i}>
                Signed in —{' '}
                {new Date(log.created_at).toLocaleString('en-IN', {
                  day: 'numeric', month: 'short', year: 'numeric',
                  hour: 'numeric', minute: '2-digit',
                })}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
