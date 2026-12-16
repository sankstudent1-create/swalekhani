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

interface TicketMessage {
  id: string;
  ticket_id: string;
  sender_type: 'admin' | 'user';
  sender_email: string;
  body: string;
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
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [threadReady, setThreadReady] = useState(true);
  const [openTicket, setOpenTicket] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [replyBusy, setReplyBusy] = useState(false);
  const [form, setForm] = useState({ category: 'general', subject: '', message: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const supabase = getDashboardClient();
    const { data } = await supabase
      .from('cd_support_tickets')
      .select('*')
      .order('created_at', { ascending: false });
    setTickets((data as Ticket[]) ?? []);
    // Conversation thread (tolerant: until the batch-2 migration is
    // run, this errors and the page shows the old single-reply view).
    const { data: msgs, error: msgErr } = await supabase
      .from('cd_ticket_messages')
      .select('*')
      .order('created_at', { ascending: true });
    if (msgErr) {
      setThreadReady(false);
      setMessages([]);
    } else {
      setThreadReady(true);
      setMessages((msgs as TicketMessage[]) ?? []);
    }
  }, []);

  async function sendReply(ticket: Ticket) {
    const body = replyDraft.trim();
    if (!body) return;
    setReplyBusy(true);
    setError('');
    setNotice('');
    try {
      const supabase = getDashboardClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error('Please log in again.');
      const { error: err } = await supabase.from('cd_ticket_messages').insert({
        ticket_id: ticket.id,
        user_id: auth.user.id,
        sender_type: 'user',
        sender_email: auth.user.email || '',
        body,
      });
      if (err) {
        throw new Error(
          'Conversation is not switched on yet. Your reply was not sent — please raise a new ticket for now.'
        );
      }
      // Waiting on the team again (unless already decided).
      if (ticket.status === 'open' || ticket.status === 'answered') {
        await supabase
          .from('cd_support_tickets')
          .update({ status: 'open', updated_at: new Date().toISOString() })
          .eq('id', ticket.id);
      }
      setReplyDraft('');
      setNotice('Reply sent. The SWInfoSystems team will answer here.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send reply.');
    } finally {
      setReplyBusy(false);
    }
  }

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
          {tickets.map((t) => {
            const thread = messages.filter((m) => m.ticket_id === t.id);
            const lastFromAdmin =
              thread.length > 0 && thread[thread.length - 1].sender_type === 'admin';
            const unread = t.status === 'answered' || lastFromAdmin;
            const open = openTicket === t.id;
            const stamp = (v: string) =>
              new Date(v).toLocaleString('en-IN', {
                day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
              });
            return (
              <div key={t.id} className={styles.card}>
                <strong>{t.subject}</strong>{' '}
                <span className={styles.badge}>
                  {t.status === 'answered' ? 'replied' : t.status}
                </span>{' '}
                {unread && (
                  <span
                    style={{
                      background: '#dc2626', color: '#fff', borderRadius: 999,
                      padding: '2px 9px', fontSize: 11.5, fontWeight: 800,
                    }}
                  >
                    team replied
                  </span>
                )}{' '}
                <span className={styles.muted}>
                  {t.category} ·{' '}
                  {new Date(t.created_at).toLocaleDateString('en-IN', {
                    day: 'numeric', month: 'short', year: 'numeric',
                  })}
                  {thread.length > 0 ? ` · ${thread.length} message${thread.length > 1 ? 's' : ''}` : ''}
                </span>
                <p style={{ margin: '8px 0 0', fontSize: 14, lineHeight: 1.6 }}>{t.message}</p>
                {!threadReady && t.admin_reply && (
                  <div className={styles.notice} style={{ marginTop: 12, marginBottom: 0 }}>
                    <span>
                      <strong>SWInfoSystems reply:</strong> {t.admin_reply}
                    </span>
                  </div>
                )}
                <button
                  type="button"
                  className={`${styles.btn} ${styles.btnGhost} ${styles.btnSmall}`}
                  style={{ marginTop: 12 }}
                  onClick={() => {
                    setOpenTicket(open ? null : t.id);
                    setReplyDraft('');
                  }}
                >
                  {open ? 'Hide conversation' : 'Open conversation'}
                </button>
                {open && (
                  <div style={{ marginTop: 14, display: 'grid', gap: 10 }}>
                    <div
                      style={{
                        display: 'grid', gap: 9, maxHeight: 380, overflowY: 'auto',
                        padding: 14, borderRadius: 16,
                        background: 'var(--cd-surface-2, #fbf9f4)',
                        border: '1px solid var(--cd-border)',
                      }}
                    >
                      <div
                        style={{
                          justifySelf: 'end', maxWidth: '82%', padding: '10px 13px',
                          borderRadius: 16, borderBottomRightRadius: 5, fontSize: 14,
                          lineHeight: 1.55, overflowWrap: 'anywhere',
                          background: 'linear-gradient(135deg,#f26a36,#ea7c28)', color: '#fff',
                        }}
                      >
                        {t.message}
                        <small style={{ display: 'block', marginTop: 5, fontSize: 11, opacity: 0.8, fontWeight: 650 }}>
                          You · {stamp(t.created_at)} · first message
                        </small>
                      </div>
                      {thread.map((m) => (
                        <div
                          key={m.id}
                          style={{
                            justifySelf: m.sender_type === 'user' ? 'end' : 'start',
                            maxWidth: '82%', padding: '10px 13px', borderRadius: 16,
                            borderBottomRightRadius: m.sender_type === 'user' ? 5 : 16,
                            borderBottomLeftRadius: m.sender_type === 'admin' ? 5 : 16,
                            fontSize: 14, lineHeight: 1.55, overflowWrap: 'anywhere',
                            background:
                              m.sender_type === 'user'
                                ? 'linear-gradient(135deg,#f26a36,#ea7c28)'
                                : 'var(--cd-surface, #fff)',
                            color: m.sender_type === 'user' ? '#fff' : 'inherit',
                            border:
                              m.sender_type === 'admin' ? '1px solid var(--cd-border)' : 'none',
                          }}
                        >
                          {m.body}
                          <small style={{ display: 'block', marginTop: 5, fontSize: 11, opacity: 0.75, fontWeight: 650 }}>
                            {m.sender_type === 'admin' ? 'SWInfoSystems team' : 'You'} · {stamp(m.created_at)}
                          </small>
                        </div>
                      ))}
                      {thread.length === 0 && t.admin_reply && (
                        <div
                          style={{
                            justifySelf: 'start', maxWidth: '82%', padding: '10px 13px',
                            borderRadius: 16, borderBottomLeftRadius: 5, fontSize: 14,
                            lineHeight: 1.55, overflowWrap: 'anywhere',
                            background: 'var(--cd-surface, #fff)',
                            border: '1px solid var(--cd-border)',
                          }}
                        >
                          {t.admin_reply}
                          <small style={{ display: 'block', marginTop: 5, fontSize: 11, opacity: 0.75, fontWeight: 650 }}>
                            SWInfoSystems team · earlier reply
                          </small>
                        </div>
                      )}
                      {thread.length === 0 && !t.admin_reply && (
                        <p className={styles.muted} style={{ margin: 0, textAlign: 'center' }}>
                          No replies yet — the team will answer here.
                        </p>
                      )}
                    </div>
                    {threadReady ? (
                      <div style={{ display: 'flex', gap: 9, alignItems: 'flex-end' }}>
                        <textarea
                          className={styles.textarea}
                          style={{ flex: 1, minHeight: 52 }}
                          rows={2}
                          placeholder="Write a reply…"
                          aria-label="Reply to the team"
                          value={replyDraft}
                          onChange={(e) => setReplyDraft(e.target.value)}
                        />
                        <button
                          type="button"
                          className={styles.btn}
                          disabled={replyBusy || !replyDraft.trim()}
                          onClick={() => sendReply(t)}
                        >
                          {replyBusy ? 'Sending…' : 'Send reply'}
                        </button>
                      </div>
                    ) : (
                      <p className={styles.muted} style={{ margin: 0 }}>
                        Conversation replies are not switched on yet — please raise a new
                        ticket above if you need to add anything.
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
