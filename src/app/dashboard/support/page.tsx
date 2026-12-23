'use client';

/** Data Support (Phase 3, redesigned batch B 2026-12-16): help topics
 *  + support tickets with a chat conversation thread
 *  (cd_ticket_messages). Behaviour preserved from the batch-2 thread. */
import { useCallback, useEffect, useState } from 'react';
import { getDashboardClient } from '@/lib/dashboard/client';
import styles from '../dashboard.module.css';
import { SectionScene } from '../mascot';
import {
  IconLifeBuoy, IconCheck, IconPlus, IconChevronDown, IconSend, IconPen, IconChat, IconX,
  IconUpload, IconDownload,
} from '../icons';
import { BrandLogo } from '../logo';
import Link from 'next/link';
import { ConfirmDialog, toast, humanError, type ConfirmRequest, useMessageToasts } from '../ui';
import { parsePlanRequest } from '@/lib/dashboard/plan-request';
import { fmtDate, fmtDateTime, relTime, statusPill } from '../format';

type Priority = 'low' | 'normal' | 'high' | 'urgent';

interface Ticket {
  id: string;
  category: string;
  priority?: string;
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

interface TicketAttachment {
  id: string;
  ticket_id: string;
  message_id: string | null;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  data_base64: string;
  created_at: string;
}
interface PendingFile {
  file_name: string;
  mime_type: string;
  size_bytes: number;
  data_base64: string;
}

const PRIORITIES: { value: Priority; label: string; pill: string }[] = [
  { value: 'low', label: 'Low', pill: 'pillInfo' },
  { value: 'normal', label: 'Normal', pill: 'pillNeutral' },
  { value: 'high', label: 'High', pill: 'pillWarning' },
  { value: 'urgent', label: 'Urgent', pill: 'pillDanger' },
];
const priorityOf = (t: Ticket): Priority =>
  (PRIORITIES.some((x) => x.value === t.priority) ? t.priority : 'normal') as Priority;
const priorityMeta = (t: Ticket) => PRIORITIES.find((x) => x.value === priorityOf(t))!;
const PRIORITY_RANK: Record<Priority, number> = { urgent: 0, high: 1, normal: 2, low: 3 };

const MAX_ATTACH_BYTES = 512 * 1024;
const ATTACH_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf'];
const fmtSize = (n: number) =>
  n >= 1024 * 1024 ? `${(n / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;

/** Validate + read one attachment (image/PDF, max 512 KB). Toasts and
 *  returns null on any problem so the ticket itself can still send. */
async function readAttachment(file: File): Promise<PendingFile | null> {
  if (!ATTACH_TYPES.includes(file.type)) {
    toast(`“${file.name}” is not supported — attach a PNG, JPG, WebP, GIF or PDF.`, true);
    return null;
  }
  if (file.size === 0) {
    toast(`“${file.name}” is empty — please choose another file.`, true);
    return null;
  }
  if (file.size > MAX_ATTACH_BYTES) {
    toast(
      `“${file.name}” is ${fmtSize(file.size)} — attachments must be 512 KB or smaller. ` +
        'Please compress it or take a smaller screenshot.',
      true
    );
    return null;
  }
  try {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result || ''));
      r.onerror = () => reject(new Error('read failed'));
      r.readAsDataURL(file);
    });
    const data_base64 = dataUrl.split(',')[1] || '';
    if (!data_base64) throw new Error('empty');
    return {
      file_name: file.name.slice(0, 180),
      mime_type: file.type,
      size_bytes: file.size,
      data_base64,
    };
  } catch {
    toast(`Could not read “${file.name}” — please try again.`, true);
    return null;
  }
}

const CATEGORIES: { value: string; label: string }[] = [
  { value: 'general', label: 'General' },
  { value: 'data-import', label: 'Data import' },
  { value: 'smtp-email', label: 'SMTP / email' },
  { value: 'campaign', label: 'Campaigns' },
  { value: 'bug', label: 'Something is broken' },
];
const categoryLabel = (v: string) =>
  v.startsWith('plan-upgrade:')
    ? 'Plan upgrade'
    : v === 'plan'
      ? 'Plan / billing'
      : (CATEGORIES.find((c) => c.value === v)?.label ?? v);

const HELP: { q: string; a: string }[] = [
  {
    q: 'How do I import my customers?',
    a: 'Databases → Import CSV / Excel, paste SQL INSERT data, create a database manually, or link a Google Sheet. Columns like name, email, phone, amount and date of birth are detected automatically.',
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
  const [form, setForm] = useState<{ category: string; subject: string; message: string; priority: Priority }>(
    { category: 'general', subject: '', message: '', priority: 'normal' }
  );
  const [attachments, setAttachments] = useState<TicketAttachment[]>([]);
  const [newAttachment, setNewAttachment] = useState<PendingFile | null>(null);
  const [replyAttachment, setReplyAttachment] = useState<PendingFile | null>(null);
  const [priorityFilter, setPriorityFilter] = useState<'all' | Priority>('all');
  const [urgentFirst, setUrgentFirst] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useMessageToasts(error, notice);
  const [myInitial, setMyInitial] = useState('Y');
  const [photoUrl, setPhotoUrl] = useState('');
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState<'all' | 'open' | 'answered' | 'closed'>('all');
  const [query, setQuery] = useState('');
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [editDraft, setEditDraft] = useState<{ subject: string; message: string } | null>(null);
  const [seen, setSeen] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(localStorage.getItem('cd-support-seen') || '{}');
    } catch {
      return {};
    }
  });
  const markSeen = (ticketId: string) => {
    setSeen((prev) => {
      const next = { ...prev, [ticketId]: new Date().toISOString() };
      try {
        localStorage.setItem('cd-support-seen', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const load = useCallback(async () => {
    const supabase = getDashboardClient();
    const { data, error: loadErr } = await supabase
      .from('cd_support_tickets')
      .select('*')
      .order('created_at', { ascending: false });
    if (loadErr) {
      setLoadError(humanError(loadErr, 'Could not load your tickets.'));
      return;
    }
    setLoadError('');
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
    // Attachments (tolerant: [] until dashboard-phase7-support.sql runs).
    const { data: atts, error: attErr } = await supabase
      .from('cd_ticket_attachments')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);
    setAttachments(attErr ? [] : (((atts as TicketAttachment[]) ?? []).reverse()));
  }, []);

  /** Save one attachment; false (never throws) when the phase-7
   *  migration has not run yet, so the ticket/reply still counts. */
  const saveAttachment = useCallback(
    async (
      userId: string,
      ticketId: string,
      messageId: string | null,
      file: PendingFile
    ): Promise<boolean> => {
      const { data, error: err } = await getDashboardClient()
        .from('cd_ticket_attachments')
        .insert({
          ticket_id: ticketId,
          message_id: messageId,
          user_id: userId,
          file_name: file.file_name,
          mime_type: file.mime_type,
          size_bytes: file.size_bytes,
          data_base64: file.data_base64,
        })
        .select('*')
        .single();
      if (err || !data) return false;
      setAttachments((prev) => [...prev, data as TicketAttachment]);
      return true;
    },
    []
  );

  async function sendReply(ticket: Ticket) {
    const attachment = replyAttachment;
    const body = replyDraft.trim() || (attachment ? `Attachment: ${attachment.file_name}` : '');
    if (!body || replyBusy) return;
    setReplyBusy(true);
    // Optimistic: show the message instantly, sync in background.
    const tempId = `temp-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      {
        id: tempId,
        ticket_id: ticket.id,
        sender_type: 'user',
        sender_email: '',
        body,
        created_at: new Date().toISOString(),
      },
    ]);
    setTickets((prev) =>
      prev.map((x) => (x.id === ticket.id ? { ...x, status: 'open' } : x))
    );
    setReplyDraft('');
    setReplyAttachment(null);
    try {
      const supabase = getDashboardClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error('Please log in again.');
      const { data: createdMsg, error: err } = await supabase
        .from('cd_ticket_messages')
        .insert({
          ticket_id: ticket.id,
          user_id: auth.user.id,
          sender_type: 'user',
          sender_email: auth.user.email || '',
          body,
        })
        .select('*')
        .single();
      if (err) throw err;
      let attachmentSaved = true;
      if (attachment) {
        attachmentSaved = await saveAttachment(
          auth.user.id, ticket.id, (createdMsg as TicketMessage | null)?.id ?? null, attachment
        );
      }
      // Replying always reopens — follow-up goes back to team queue.
      supabase
        .from('cd_support_tickets')
        .update({ status: 'open', updated_at: new Date().toISOString() })
        .eq('id', ticket.id)
        .then(() => undefined, () => undefined);
      toast(
        attachment && !attachmentSaved
          ? 'Reply sent, but the attachment could not be saved yet — attachments switch on after a pending update. Please mention the file in your reply.'
          : 'Reply sent. The SWInfoSystems team will answer here.',
        Boolean(attachment && !attachmentSaved)
      );
      load(); // background sync, do not block the UI
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setReplyDraft(replyDraft.trim() ? body : '');
      setReplyAttachment(attachment);
      toast(humanError(err, 'Reply could not be sent. Please try again.'), true);
    } finally {
      setReplyBusy(false);
    }
  }

  useEffect(() => {
    load();
    getDashboardClient()
      .auth.getUser()
      .then(({ data }) => {
        const name =
          (data.user?.user_metadata?.full_name as string) || data.user?.email || 'You';
        setMyInitial(name.charAt(0).toUpperCase());
        if (data.user) {
          getDashboardClient()
            .from('cd_profiles')
            .select('photo_url')
            .eq('id', data.user.id)
            .maybeSingle()
            .then(({ data: profile }) => {
              if (profile?.photo_url) setPhotoUrl(profile.photo_url);
            }, () => undefined);
        }
      })
      .catch(() => undefined);
  }, [load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.subject.trim() || !form.message.trim()) {
      toast('Please write a subject and a message.', true);
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const supabase = getDashboardClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error('Please log in again.');
      const base = {
        user_id: auth.user.id,
        category: form.category,
        subject: form.subject.trim(),
        message: form.message.trim(),
      };
      let { data: created, error: err } = await supabase
        .from('cd_support_tickets')
        .insert({ ...base, priority: form.priority })
        .select('*')
        .single();
      let prioritySaved = !err;
      // Tolerant: priority column arrives with dashboard-phase7-support.sql
      // (or the overhaul migration). Until then, send without it.
      if (err && /priority|schema cache|column/i.test(String(err.message || ''))) {
        ({ data: created, error: err } = await supabase
          .from('cd_support_tickets')
          .insert(base)
          .select('*')
          .single());
        prioritySaved = false;
      }
      if (err) throw err;
      const ticketRow = created as Ticket | null;
      if (ticketRow) {
        setTickets((prev) => [
          { ...ticketRow, priority: ticketRow.priority ?? form.priority },
          ...prev,
        ]);
      }
      let attachmentSaved = true;
      if (newAttachment && ticketRow) {
        attachmentSaved = await saveAttachment(auth.user.id, ticketRow.id, null, newAttachment);
      }
      setForm({ category: 'general', subject: '', message: '', priority: 'normal' });
      setNewAttachment(null);
      const notes: string[] = [];
      if (!prioritySaved && form.priority !== 'normal')
        notes.push('priority could not be saved yet');
      if (newAttachment && !attachmentSaved)
        notes.push('the attachment could not be saved yet');
      toast(
        notes.length
          ? `Ticket sent, but ${notes.join(' and ')} — that switches on after a pending update. The team still has your message.`
          : 'Ticket sent. The SWInfoSystems team will reply here.',
        notes.length > 0
      );
      load();
    } catch (err) {
      toast(humanError(err, 'Could not send ticket.'), true);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!openTicket) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenTicket(null);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [openTicket]);

  const myAvatar = photoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={photoUrl} alt="" />
  ) : (
    myInitial
  );
  const threadOf = (t: Ticket) => messages.filter((m) => m.ticket_id === t.id);
  const attachmentsOf = (t: Ticket) => attachments.filter((a) => a.ticket_id === t.id);
  const renderAttachments = (list: TicketAttachment[]) =>
    list.length === 0 ? null : (
      <div style={{ display: 'grid', gap: 7, marginTop: 9 }}>
        {list.map((a) => {
          const href = `data:${a.mime_type};base64,${a.data_base64}`;
          const isImage = a.mime_type.startsWith('image/');
          return (
            <div
              key={a.id}
              style={{
                display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap',
                background: 'var(--cd-surface)', border: '1px solid var(--cd-border)',
                borderRadius: 12, padding: '8px 10px', color: 'var(--cd-text)',
              }}
            >
              {isImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={href}
                  alt={a.file_name}
                  style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 9, flexShrink: 0 }}
                />
              ) : (
                <span className={`${styles.pill} ${styles.pillDanger}`} style={{ flexShrink: 0 }}>PDF</span>
              )}
              <span style={{ flex: 1, minWidth: 'min(140px, 100%)' }}>
                <strong style={{ display: 'block', fontSize: 13, overflowWrap: 'anywhere' }}>{a.file_name}</strong>
                <span className={styles.muted} style={{ fontSize: 12 }}>{fmtSize(a.size_bytes)}</span>
              </span>
              <a
                href={href}
                download={a.file_name}
                className={`${styles.btnGhost} ${styles.btnSmall}`}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none' }}
              >
                <IconDownload size={14} /> Download
              </a>
            </div>
          );
        })}
      </div>
    );
  const attachmentPicker = (
    pending: PendingFile | null,
    setPending: (f: PendingFile | null) => void,
    label: string
  ) => (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
      <label
        className={`${styles.btnGhost} ${styles.btnSmall}`}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 7, cursor: 'pointer', minHeight: 42 }}
      >
        <IconUpload size={15} /> {pending ? 'Replace file' : label}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
          aria-label={label}
          style={{ display: 'none' }}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            const read = await readAttachment(file);
            if (read) setPending(read);
          }}
        />
      </label>
      {pending ? (
        <span style={{ display: 'inline-flex', gap: 7, alignItems: 'center', flexWrap: 'wrap', fontSize: 13 }}>
          <strong style={{ overflowWrap: 'anywhere' }}>{pending.file_name}</strong>
          <span className={styles.muted}>{fmtSize(pending.size_bytes)}</span>
          <button
            type="button"
            className={`${styles.btnGhost} ${styles.btnSmall}`}
            onClick={() => setPending(null)}
          >
            Remove
          </button>
        </span>
      ) : (
        <span className={styles.muted} style={{ fontSize: 12.5 }}>
          Screenshot or PDF, up to 512 KB.
        </span>
      )}
    </div>
  );
  const isUnread = (t: Ticket) => {
    const thread = threadOf(t);
    const lastAdmin = [...thread].reverse().find((m) => m.sender_type === 'admin');
    if (lastAdmin) return !seen[t.id] || lastAdmin.created_at > seen[t.id];
    return t.status === 'answered' && !seen[t.id];
  };
  const visibleTickets = tickets
    .filter((t) => {
    if (priorityFilter !== 'all' && priorityOf(t) !== priorityFilter) return false;
    if (filter === 'open' && t.status !== 'open') return false;
    if (filter === 'answered' && t.status !== 'answered') return false;
    if (filter === 'closed' && !['closed', 'approved', 'rejected'].includes(t.status)) return false;
    const q = query.trim().toLowerCase();
    if (q && !`${t.subject} ${t.message} ${categoryLabel(t.category)} ${priorityOf(t)}`.toLowerCase().includes(q))
      return false;
    return true;
    })
    .sort((a, b) =>
      urgentFirst
        ? PRIORITY_RANK[priorityOf(a)] - PRIORITY_RANK[priorityOf(b)] ||
          b.created_at.localeCompare(a.created_at)
        : b.created_at.localeCompare(a.created_at)
    );
  const unreadCount = tickets.filter(isUnread).length;
  const openCount = tickets.filter((t) => t.status === 'open').length;

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 'min(280px, 100%)' }}>
        <h1 className={styles.h1}>Data Support</h1>
        <p className={styles.sub}>
          Help with importing data, SMTP, campaigns and plans — answers below, or raise a ticket
          and the SWInfoSystems team replies here.
        </p>
        </div>
        <SectionScene scene="support" />
      </div>
      {error && <div className={styles.error}>{error}</div>}
      {notice && (
        <div className={styles.notice}>
          <IconCheck size={17} />
          <span>{notice}</span>
        </div>
      )}

      {tickets.length > 0 && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
          <span className={`${styles.pill} ${styles.pillNeutral}`}>
            {tickets.length} ticket{tickets.length === 1 ? '' : 's'}
          </span>
          {openCount > 0 && (
            <span className={`${styles.pill} ${styles.pillWarning}`}>
              {openCount} waiting for the team
            </span>
          )}
          {unreadCount > 0 && (
            <span className={`${styles.pill} ${styles.pillDanger}`}>
              {unreadCount} team repl{unreadCount === 1 ? 'y' : 'ies'} to read
            </span>
          )}
        </div>
      )}

      <div className={styles.card} style={{ marginBottom: 16 }}>
        <h3 style={{ marginTop: 0 }}>Common questions</h3>
        {HELP.map((h) => (
          <details key={h.q} className={styles.helpItem}>
            <summary>
              {h.q}
              <IconChevronDown size={17} />
            </summary>
            <p className={styles.muted} style={{ margin: '8px 0 2px', lineHeight: 1.6, fontSize: 14 }}>{h.a}</p>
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
          <div className={styles.field}>
            <label className={styles.label}>Category</label>
            <div className={styles.categoryChips} role="radiogroup" aria-label="Ticket category">
              {CATEGORIES.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  role="radio"
                  aria-checked={form.category === c.value}
                  className={`${styles.categoryChip} ${form.category === c.value ? styles.categoryChipActive : ''}`}
                  onClick={() => setForm({ ...form, category: c.value })}
                >
                  {c.label}
                </button>
              ))}
            </div>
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
          <div className={styles.field}>
            <label className={styles.label}>Priority</label>
            <div className={styles.categoryChips} role="radiogroup" aria-label="Ticket priority">
              {PRIORITIES.map((pr) => (
                <button
                  key={pr.value}
                  type="button"
                  role="radio"
                  aria-checked={form.priority === pr.value}
                  className={`${styles.categoryChip} ${form.priority === pr.value ? styles.categoryChipActive : ''}`}
                  onClick={() => setForm({ ...form, priority: pr.value })}
                >
                  {pr.label}
                </button>
              ))}
            </div>
            <p className={styles.muted} style={{ margin: '7px 0 0', fontSize: 12.5 }}>
              Urgent is for work that is fully stopped — the team sees urgent tickets first.
            </p>
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Attachment (optional)</label>
            {attachmentPicker(newAttachment, setNewAttachment, 'Attach screenshot / PDF')}
          </div>
          <button className={styles.btn} disabled={busy}>
            <IconLifeBuoy size={16} /> {busy ? 'Sending…' : 'Send ticket'}
          </button>
        </form>
      </div>

      <div className={styles.pendingBanner} style={{ marginBottom: 16 }}>
        <IconLifeBuoy size={20} />
        <p style={{ margin: 0, flex: 1, minWidth: 'min(220px, 100%)', fontSize: 14 }}>
          <strong>Want a bigger plan?</strong> Upgrade requests are handled on the Plan page,
          with live status tracking — not inside support tickets.
        </p>
        <Link href="/dashboard/plan" className={`${styles.btn} ${styles.btnSmall}`}>
          Open User Plan
        </Link>
      </div>

      <h2 className={styles.sectionTitle}>My tickets</h2>
      {tickets.length > 0 && (
        <>
          <div className={styles.filterChips} role="tablist" aria-label="Filter tickets">
            {(
              [
                ['all', 'All'],
                ['open', 'Waiting for team'],
                ['answered', 'Team replied'],
                ['closed', 'Decided / closed'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={filter === value}
                className={`${styles.filterChip} ${filter === value ? styles.filterChipOn : ''}`}
                onClick={() => setFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className={styles.filterChips} role="group" aria-label="Filter by priority">
            {(
              [
                ['all', 'All priorities'],
                ['urgent', 'Urgent'],
                ['high', 'High'],
                ['normal', 'Normal'],
                ['low', 'Low'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={priorityFilter === value}
                className={`${styles.filterChip} ${priorityFilter === value ? styles.filterChipOn : ''}`}
                onClick={() => setPriorityFilter(value)}
              >
                {label}
                {value !== 'all' &&
                  ` (${tickets.filter((t) => priorityOf(t) === value).length})`}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={urgentFirst}
              className={`${styles.filterChip} ${urgentFirst ? styles.filterChipOn : ''}`}
              onClick={() => setUrgentFirst((v) => !v)}
            >
              Urgent first
            </button>
          </div>
          <div className={styles.field}>
            <input
              className={styles.input}
              type="search"
              placeholder="Search my tickets…"
              aria-label="Search my tickets"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </>
      )}
      {loadError && tickets.length === 0 ? (
        <div className={`${styles.card} ${styles.emptyState}`} role="alert">
          <BrandLogo size={84} />
          <p style={{ margin: '10px 0 14px' }}>
            <strong>Tickets could not load.</strong>
            <br />
            <span className={styles.muted}>{loadError}</span>
          </p>
          <button type="button" className={styles.btn} onClick={() => load()}>
            Retry
          </button>
        </div>
      ) : tickets.length === 0 ? (
        <div className={`${styles.card} ${styles.emptyState}`}>
          <BrandLogo size={84} />
          <p style={{ margin: '10px 0 0' }}>
            No tickets yet — everything is working. Raise one above if you need us.
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {visibleTickets.length === 0 && (
            <div className={`${styles.card} ${styles.emptyState}`}>
              <p style={{ margin: 0 }}>No tickets match this filter.</p>
            </div>
          )}
          {visibleTickets.map((t) => {
            const thread = threadOf(t);
            const unread = isUnread(t);
            const lastAt = thread.length ? thread[thread.length - 1].created_at : t.created_at;
            return (
              <div
                key={t.id}
                className={styles.card}
                style={unread ? { borderColor: 'var(--cd-accent)' } : undefined}
              >
                <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                  {unread && <span className={styles.unreadDot} style={{ marginTop: 7 }} aria-label="Team replied" />}
                  <div style={{ flex: 1, minWidth: 'min(200px, 100%)' }}>
                    <strong style={{ fontSize: 15.5, overflowWrap: 'anywhere' }}>{t.subject}</strong>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 7 }}>
                      <span
                        className={`${styles.pill} ${styles[statusPill(t.status === 'answered' ? 'success' : t.status)]}`}
                      >
                        {t.status === 'answered' ? 'replied' : t.status}
                      </span>
                      <span className={`${styles.pill} ${styles.pillNeutral}`}>
                        {categoryLabel(t.category)}
                      </span>
                      <span className={`${styles.pill} ${styles[priorityMeta(t).pill]}`}>
                        {priorityMeta(t).label} priority
                      </span>
                      {attachmentsOf(t).length > 0 && (
                        <span className={`${styles.pill} ${styles.pillInfo}`}>
                          {attachmentsOf(t).length} attachment{attachmentsOf(t).length === 1 ? '' : 's'}
                        </span>
                      )}
                      {unread && (
                        <span className={`${styles.pill} ${styles.pillDanger}`}>team replied</span>
                      )}
                      <span className={`${styles.pill} ${styles.pillNeutral}`}>
                        <IconChat size={12} /> {thread.length + 1} message{thread.length ? 's' : ''}
                      </span>
                    </div>
                    <p className={styles.muted} style={{ margin: '8px 0 0', fontSize: 12.5 }}>
                      Raised {fmtDate(t.created_at)} · last activity {relTime(lastAt)} ({fmtDateTime(lastAt)})
                    </p>
                  </div>
                  <button
                    type="button"
                    className={`${styles.btn} ${styles.btnSmall}`}
                    onClick={() => {
                      setOpenTicket(t.id);
                      setReplyDraft('');
                      setReplyAttachment(null);
                      setEditDraft(null);
                      markSeen(t.id);
                    }}
                  >
                    {unread ? 'Read reply' : 'Open conversation'}
                  </button>
                </div>
                {(
                  <p
                    className={styles.muted}
                    style={{
                      margin: '10px 0 0', fontSize: 14, lineHeight: 1.55,
                      display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {thread.length ? thread[thread.length - 1].body : t.message}
                  </p>
                )}
                {false && !threadReady && t.admin_reply && (
                  <div className={styles.notice} style={{ marginTop: 12, marginBottom: 0 }}>
                    <span>
                      <strong>SWInfoSystems reply:</strong> {t.admin_reply}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {openTicket && (() => {
        const t = tickets.find((x) => x.id === openTicket);
        if (!t) return null;
        const thread = threadOf(t);
        return (
          <div
            className={`${styles.modalOverlay} ${styles.convoOverlay}`}
            onClick={() => setOpenTicket(null)}
            role="presentation"
          >
            <div
              className={styles.convoPopup}
              role="dialog"
              aria-modal="true"
              aria-label={`Conversation: ${t.subject}`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className={styles.convoHead}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h3>{t.subject}</h3>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 7 }}>
                    <span className={`${styles.pill} ${styles[statusPill(t.status === 'answered' ? 'success' : t.status)]}`}>
                      {t.status === 'answered' ? 'replied' : t.status}
                    </span>
                    <span className={`${styles.pill} ${styles.pillNeutral}`}>{categoryLabel(t.category)}</span>
                    <span className={`${styles.pill} ${styles[priorityMeta(t).pill]}`}>
                      {priorityMeta(t).label} priority
                    </span>
                    {attachmentsOf(t).length > 0 && (
                      <span className={`${styles.pill} ${styles.pillInfo}`}>
                        {attachmentsOf(t).length} attachment{attachmentsOf(t).length === 1 ? '' : 's'}
                      </span>
                    )}
                    <span className={`${styles.pill} ${styles.pillNeutral}`}>Raised {fmtDate(t.created_at)}</span>
                  </div>
                </div>
                <button
                  type="button"
                  className={styles.btnGhost}
                  style={{ minHeight: 42, width: 42, padding: 0, borderRadius: '50%', flexShrink: 0 }}
                  aria-label="Close conversation"
                  onClick={() => setOpenTicket(null)}
                >
                  <IconX size={18} />
                </button>
              </div>
              <div className={styles.convoBody}>

                    <div className={styles.chatScroll}>
                      <div className={`${styles.chatRow} ${styles.chatRowMine}`}>
                        <span className={styles.chatAvatar} aria-hidden="true">{myAvatar}</span>
                        <div className={`${styles.chatBubble} ${styles.chatBubbleMine}`}>
                          {t.message}
                          {renderAttachments(attachmentsOf(t).filter((a) => !a.message_id))}
                          <small className={styles.chatMeta}>
                            You · {fmtDateTime(t.created_at)} · first message
                          </small>
                        </div>
                      </div>
                      {thread.map((m) => {
                        const mine = m.sender_type === 'user';
                        return (
                          <div
                            key={m.id}
                            className={`${styles.chatRow} ${mine ? styles.chatRowMine : styles.chatRowTheirs}`}
                          >
                            <span
                              className={`${styles.chatAvatar} ${mine ? '' : styles.chatAvatarTeam}`}
                              aria-hidden="true"
                            >
                              {mine ? myAvatar : <IconPen size={16} />}
                            </span>
                            <div
                              className={`${styles.chatBubble} ${mine ? styles.chatBubbleMine : styles.chatBubbleTheirs}`}
                            >
                              {m.body}
                              {renderAttachments(attachmentsOf(t).filter((a) => a.message_id === m.id))}
                              <small className={styles.chatMeta}>
                                {mine ? 'You' : 'SWInfoSystems team'} · {fmtDateTime(m.created_at)} ({relTime(m.created_at)})
                              </small>
                            </div>
                          </div>
                        );
                      })}
                      {thread.length === 0 && t.admin_reply && (
                        <div className={`${styles.chatRow} ${styles.chatRowTheirs}`}>
                          <span className={`${styles.chatAvatar} ${styles.chatAvatarTeam}`} aria-hidden="true">
                            <IconPen size={16} />
                          </span>
                          <div className={`${styles.chatBubble} ${styles.chatBubbleTheirs}`}>
                            {t.admin_reply}
                            <small className={styles.chatMeta}>SWInfoSystems team · earlier reply</small>
                          </div>
                        </div>
                      )}
                      {thread.length === 0 && !t.admin_reply && (
                        <div className={styles.emptyState} style={{ padding: '10px 6px' }}>
                          <BrandLogo size={56} />
                          <p style={{ margin: '6px 0 0', fontSize: 13.5 }}>
                            No replies yet — the team will answer here.
                          </p>
                        </div>
                      )}
                    </div>
                    {(t.status === 'open' || t.status === 'answered') && (
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className={`${styles.btnGhost} ${styles.btnSmall}`}
                          onClick={() =>
                            setEditDraft(
                              editDraft ? null : { subject: t.subject, message: t.message }
                            )
                          }
                        >
                          {editDraft ? 'Cancel edit' : 'Edit ticket'}
                        </button>
                        <button
                          type="button"
                          className={`${styles.btnDanger} ${styles.btnSmall}`}
                          onClick={() =>
                            setConfirm({
                              title: parsePlanRequest(t) ? 'Withdraw this request?' : 'Delete this ticket?',
                              body: 'The ticket and its conversation will be removed. This cannot be undone.',
                              confirmLabel: parsePlanRequest(t) ? 'Withdraw' : 'Delete ticket',
                              danger: true,
                              onConfirm: async () => {
                                setTickets((prev) => prev.filter((x) => x.id !== t.id));
                                setOpenTicket(null);
                                const { error: delErr } = await getDashboardClient()
                                  .from('cd_support_tickets')
                                  .delete()
                                  .eq('id', t.id);
                                if (delErr) {
                                  toast(humanError(delErr, 'Could not delete the ticket.'), true);
                                  load();
                                  return;
                                }
                                toast('Ticket removed.');
                              },
                            })
                          }
                        >
                          {parsePlanRequest(t) ? 'Withdraw request' : 'Delete ticket'}
                        </button>
                      </div>
                    )}
                    {editDraft && (
                      <div style={{ display: 'grid', gap: 9 }}>
                        <input
                          className={styles.input}
                          aria-label="Ticket subject"
                          value={editDraft.subject}
                          onChange={(e) => setEditDraft({ ...editDraft, subject: e.target.value })}
                        />
                        <textarea
                          className={styles.textarea}
                          rows={3}
                          aria-label="Ticket message"
                          value={editDraft.message}
                          onChange={(e) => setEditDraft({ ...editDraft, message: e.target.value })}
                        />
                        <button
                          type="button"
                          className={styles.btn}
                          disabled={!editDraft.subject.trim() || !editDraft.message.trim()}
                          onClick={async () => {
                            const { error: editErr } = await getDashboardClient()
                              .from('cd_support_tickets')
                              .update({
                                subject: editDraft.subject.trim(),
                                message: editDraft.message.trim(),
                                updated_at: new Date().toISOString(),
                              })
                              .eq('id', t.id);
                            if (editErr) {
                              toast(humanError(editErr, 'Could not save the edit.'), true);
                              return;
                            }
                            setTickets((prev) =>
                              prev.map((x) =>
                                x.id === t.id
                                  ? { ...x, subject: editDraft.subject.trim(), message: editDraft.message.trim() }
                                  : x
                              )
                            );
                            toast('Ticket updated.');
                            setEditDraft(null);
                            load();
                          }}
                        >
                          Save changes
                        </button>
                      </div>
                    )}
                    {threadReady ? (
                      <div style={{ position: 'sticky', bottom: 0, background: 'var(--cd-surface)', paddingTop: 8, display: 'grid', gap: 8 }}>
                      {attachmentPicker(replyAttachment, setReplyAttachment, 'Attach screenshot / PDF')}
                      <div className={styles.convoReply}>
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
                          disabled={replyBusy || (!replyDraft.trim() && !replyAttachment)}
                          onClick={() => sendReply(t)}
                        >
                          <IconSend size={15} /> {replyBusy ? 'Sending…' : 'Send reply'}
                        </button>
                      </div>
                      </div>
                    ) : (
                      <p className={styles.muted} style={{ margin: 0 }}>
                        Conversation replies are not switched on yet — please raise a new
                        ticket above if you need to add anything.
                      </p>
                    )}
                  
              </div>
            </div>
          </div>
        );
      })()}
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </>
  );
}
