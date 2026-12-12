'use client';

/** Data Support (Phase 3): help topics + support tickets to the
 *  SWInfoSystems team, with status and replies. */
import { useCallback, useEffect, useState } from 'react';
import { getDashboardClient } from '@/lib/dashboard/client';
import styles from '../dashboard.module.css';
import { IconLifeBuoy, IconCheck, IconPlus } from '../icons';

interface Ticket {
  id: string;
  category: string;
  subject: string;
  message: string;
  status: string;
  admin_reply: string;
  created_at: string;
}

const HELP: { q: string; a: string }[] = [
  {
    q: 'How do I import my customers?',
    a: 'Databases → Import CSV / Excel, or paste SQL INSERT data. Columns like name, email, phone, amount and date of birth are detected automatically.',
  },
  {
    q: 'Gmail says my password is wrong in SMTP',
    a: 'Gmail needs an App Password, not your normal password: Google Account → Security → 2-Step Verification → App passwords. Paste that 16-letter password in Manage Credentials.',
  },
  {
    q: 'How do birthday letters work?',
    a: 'If a database has a date-of-birth column, the dashboard home shows today\'s birthdays every day. One click prepares personalised birthday letters to print or email.',
  },
  {
    q: 'Is my data private?',
    a: 'Yes. Every database, profile and credential belongs only to your account (row-level security). SMTP passwords are encrypted on the server and never shown again.',
  },
  {
    q: 'How many emails can I send?',
    a: 'Up to 200 per campaign send through your own SMTP. Your email provider may have its own daily limit (Gmail is about 500/day).',
  },
];

export default function SupportPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [form, setForm] = useState({ category: 'general', subject: '', message: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const { data } = await getDashboardClient()
      .from('cd_support_tickets')
      .select('*')
      .order('created_at', { ascending: false });
    setTickets((data as Ticket[]) ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const supabase = getDashboardClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error('Please log in again.');
      const { error: err } = await supabase.from('cd_support_tickets').insert({
        user_id: auth.user.id,
        category: form.category,
        subject: form.subject.trim(),
        message: form.message.trim(),
      });
      if (err) throw err;
      setForm({ category: 'general', subject: '', message: '' });
      setNotice('Ticket sent. The SWInfoSystems team will reply here.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send ticket.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1 className={styles.h1}>Data Support</h1>
      <p className={styles.sub}>
        Help with importing data, SMTP, campaigns and plans — answers below, or raise a ticket
        and the SWInfoSystems team replies here.
      </p>
      {error && <div className={styles.error}>{error}</div>}
      {notice && (
        <div className={styles.notice}>
          <IconCheck size={17} />
          <span>{notice}</span>
        </div>
      )}

      <div className={styles.card} style={{ marginBottom: 16 }}>
        <h3 style={{ marginTop: 0, fontFamily: 'var(--font-outfit), sans-serif' }}>Common questions</h3>
        {HELP.map((h) => (
          <details key={h.q} style={{ padding: '10px 0', borderTop: '1px solid var(--cd-border)' }}>
            <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: 14.5 }}>{h.q}</summary>
            <p className={styles.muted} style={{ margin: '8px 0 2px', lineHeight: 1.6 }}>{h.a}</p>
          </details>
        ))}
      </div>

      <div className={styles.card} style={{ marginBottom: 16 }}>
        <div className={styles.stepHead}>
          <span className={styles.stepNum}>
            <IconPlus size={17} />
          </span>
          <div>
            <h2>New support ticket</h2>
            <p>Describe the problem — include what you tried.</p>
          </div>
        </div>
        <form onSubmit={submit}>
          <div className={styles.row}>
            <div className={styles.field} style={{ maxWidth: 220 }}>
              <label className={styles.label}>Category</label>
              <select
                className={styles.select}
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                <option value="general">General</option>
                <option value="data-import">Data import</option>
                <option value="smtp-email">SMTP / email</option>
                <option value="campaign">Campaigns</option>
                <option value="plan">Plan / billing</option>
                <option value="bug">Something is broken</option>
              </select>
            </div>
            <div className={styles.field}>
              <label className={styles.label}>Subject *</label>
              <input
                className={styles.input}
                required
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                placeholder="Short summary"
              />
            </div>
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Message *</label>
            <textarea
              className={styles.textarea}
              rows={4}
              required
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              placeholder="What happened? What did you expect?"
            />
          </div>
          <button className={styles.btn} disabled={busy}>
            <IconLifeBuoy size={16} /> {busy ? 'Sending…' : 'Send ticket'}
          </button>
        </form>
      </div>

      <h2 className={styles.sectionTitle}>My tickets</h2>
      {tickets.length === 0 ? (
        <p className={styles.muted}>No tickets yet.</p>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {tickets.map((t) => (
            <div key={t.id} className={styles.card}>
              <strong>{t.subject}</strong>{' '}
              <span className={styles.badge}>{t.status}</span>{' '}
              <span className={styles.muted}>
                {t.category} ·{' '}
                {new Date(t.created_at).toLocaleDateString('en-IN', {
                  day: 'numeric', month: 'short', year: 'numeric',
                })}
              </span>
              <p style={{ margin: '8px 0 0', fontSize: 14, lineHeight: 1.6 }}>{t.message}</p>
              {t.admin_reply && (
                <div className={styles.notice} style={{ marginTop: 12, marginBottom: 0 }}>
                  <span>
                    <strong>SWInfoSystems reply:</strong> {t.admin_reply}
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
