'use client';

/** Manage Credentials (Phase 2): SMTP accounts for emailing campaigns.
 *  Settings auto-detect from the email address; the password is sent
 *  once to the server, encrypted there, and never shown again. */
import { useCallback, useEffect, useState } from 'react';
import { dashboardApi, detectSmtp, type SmtpCredential } from '@/lib/dashboard/client';
import styles from '../dashboard.module.css';
import { IconKey, IconSend, IconTrash, IconCheck, IconPlus } from '../icons';
import { PenMascot } from '../mascot';
import { fmtDateTime, statusPill } from '../format';

export default function CredentialsPage() {
  const [creds, setCreds] = useState<SmtpCredential[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');
  const [form, setForm] = useState({
    name: '',
    from_name: '',
    from_email: '',
    host: '',
    port: '465',
    secure: true,
    username: '',
    password: '',
    is_default: true,
  });
  const [hint, setHint] = useState('');
  const [confirmDelete, setConfirmDelete] = useState('');
  const [editingId, setEditingId] = useState('');

  const load = useCallback(async () => {
    try {
      const { credentials } = await dashboardApi<{ credentials: SmtpCredential[] }>(
        '/api/dashboard/smtp'
      );
      setCreds(credentials);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load credentials.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function onEmail(email: string) {
    const d = detectSmtp(email);
    setHint(d.hint);
    setForm((f) => ({
      ...f,
      from_email: email,
      host: d.host || f.host,
      port: String(d.port),
      secure: d.secure,
      username: d.username || f.username,
    }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy('save');
    setError('');
    setNotice('');
    try {
      const { credential } = await dashboardApi<{ credential: SmtpCredential }>(
        '/api/dashboard/smtp',
        {
          method: 'POST',
          body: JSON.stringify({ ...form, id: editingId || undefined, port: parseInt(form.port, 10) || 465 }),
        }
      );
      setCreds((cur) => {
        const rest = cur
          .filter((c) => c.id !== credential.id)
          .map((c) => (credential.is_default ? { ...c, is_default: false } : c));
        return [credential, ...rest];
      });
      const wasEditing = Boolean(editingId);
      setEditingId('');
      setForm({ ...form, password: '', name: '' });
      setNotice(
        wasEditing
          ? 'Credential updated. Tap "Send test" to verify it still works.'
          : 'Credential saved securely. Now tap "Send test" to verify it works.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save credential.');
    } finally {
      setBusy('');
    }
  }

  async function test(id: string) {
    setBusy(id);
    setError('');
    setNotice('');
    try {
      const r = await dashboardApi<{ sentTo: string }>('/api/dashboard/smtp/test', {
        method: 'POST',
        body: JSON.stringify({ id }),
      });
      setNotice(`Test email sent to ${r.sentTo} — check that inbox. This credential is ready for campaigns.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'SMTP test failed.');
      await load();
    } finally {
      setBusy('');
    }
  }

  async function remove(id: string) {
    if (confirmDelete !== id) {
      setConfirmDelete(id);
      return;
    }
    setConfirmDelete('');
    try {
      await dashboardApi(`/api/dashboard/smtp?id=${id}`, { method: 'DELETE' });
      setCreds((cur) => cur.filter((c) => c.id !== id));
      setNotice('Credential deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete.');
    }
  }

  return (
    <>
      <h1 className={styles.h1}>Manage Credentials</h1>
      <p className={styles.sub}>
        Connect your own email (SMTP) so campaigns can be emailed directly. Settings
        auto-detect from your email address. Your password is encrypted on the server
        and never shown again — not even to you.
      </p>
      {error && <div className={styles.error}>{error}</div>}
      {notice && (
        <div className={styles.notice}>
          <IconCheck size={17} />
          <span>{notice}</span>
        </div>
      )}

      {creds.length === 0 ? (
        <div className={`${styles.card} ${styles.emptyState}`} style={{ marginBottom: 18 }}>
          <PenMascot size={84} />
          <p style={{ margin: '10px 0 0' }}>
            No email credential yet — add your Gmail, Zoho or domain email below,
            send a test, and campaign emailing unlocks.
          </p>
        </div>
      ) : (
        <div className={styles.grid} style={{ marginBottom: 18 }}>
          {creds.map((c) => (
            <div key={c.id} className={styles.card}>
              <h3 style={{ margin: '0 0 6px', fontSize: 16, fontFamily: 'var(--font-outfit), sans-serif' }}>
                {c.name || c.from_email} {c.is_default && <span className={styles.badge}>Default</span>}
              </h3>
              <p className={styles.muted} style={{ margin: '0 0 4px' }}>
                From: {c.from_name ? `${c.from_name} <${c.from_email}>` : c.from_email}
              </p>
              <p className={styles.muted} style={{ margin: '0 0 12px' }}>
                {c.host}:{c.port} {c.secure ? '(SSL)' : '(STARTTLS)'}
                {c.last_tested_at && (
                  <>
                    {' · '}
                    <span className={`${styles.pill} ${styles[statusPill(c.last_test_ok ? 'success' : 'failed')]}`}>
                      {c.last_test_ok ? 'Test passed' : 'Last test failed'}
                    </span>{' '}
                    {fmtDateTime(c.last_tested_at)}
                  </>
                )}
              </p>
              <div className={styles.cardActions}>
                <button
                  className={`${styles.btn} ${styles.btnSmall}`}
                  disabled={busy === c.id}
                  onClick={() => test(c.id)}
                >
                  <IconSend size={14} /> {busy === c.id ? 'Sending…' : 'Send test'}
                </button>
                <button
                  className={`${styles.btnGhost} ${styles.btnSmall}`}
                  onClick={() => {
                    setEditingId(c.id);
                    setForm({
                      name: c.name || '', from_name: c.from_name || '',
                      from_email: c.from_email, host: c.host,
                      port: String(c.port), secure: c.secure,
                      username: c.username || c.from_email, password: '',
                      is_default: c.is_default,
                    });
                    setHint('Editing — leave password blank to keep the saved password, or type a new one to replace it.');
                    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
                  }}
                >
                  Edit
                </button>
                <button
                  className={`${styles.btnGhost} ${styles.btnSmall}`}
                  style={confirmDelete === c.id ? { background: '#dc2626', color: '#fff', borderColor: '#dc2626' } : undefined}
                  onClick={() => remove(c.id)}
                >
                  <IconTrash /> {confirmDelete === c.id ? 'Tap again to delete' : 'Delete'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className={styles.card}>
        <div className={styles.stepHead}>
          <span className={styles.stepNum}>
            <IconPlus size={17} />
          </span>
          <div>
            <h2>{editingId ? 'Edit email credential' : 'Add email credential'}</h2>
            <p>Type your email — server settings fill automatically.</p>
          </div>
        </div>
        <form onSubmit={save}>
          <div className={styles.row}>
            <div className={styles.field}>
              <label className={styles.label}>Sender email *</label>
              <input
                className={styles.input}
                type="email"
                required
                value={form.from_email}
                onChange={(e) => onEmail(e.target.value)}
                placeholder="you@gmail.com or hq@yourcompany.in"
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>Sender name (shown to receivers)</label>
              <input
                className={styles.input}
                value={form.from_name}
                onChange={(e) => setForm({ ...form, from_name: e.target.value })}
                placeholder="e.g. Gangamasla Branch Office"
              />
            </div>
          </div>
          {hint && (
            <div className={styles.notice} style={{ background: 'var(--cd-accent-soft)', borderColor: 'transparent', color: 'var(--cd-accent-ink)' }}>
              <span>{hint}</span>
            </div>
          )}
          <div className={styles.row}>
            <div className={styles.field}>
              <label className={styles.label}>SMTP host *</label>
              <input
                className={styles.input}
                required
                value={form.host}
                onChange={(e) => setForm({ ...form, host: e.target.value })}
                placeholder="smtp.gmail.com"
              />
            </div>
            <div className={styles.field} style={{ maxWidth: 140 }}>
              <label className={styles.label}>Port</label>
              <input
                className={styles.input}
                inputMode="numeric"
                value={form.port}
                onChange={(e) => setForm({ ...form, port: e.target.value })}
              />
            </div>
            <div className={styles.field} style={{ maxWidth: 190 }}>
              <label className={styles.label}>Security</label>
              <select
                className={styles.select}
                value={form.secure ? 'ssl' : 'starttls'}
                onChange={(e) => setForm({ ...form, secure: e.target.value === 'ssl' })}
              >
                <option value="ssl">SSL (port 465)</option>
                <option value="starttls">STARTTLS (port 587)</option>
              </select>
            </div>
          </div>
          <div className={styles.row}>
            <div className={styles.field}>
              <label className={styles.label}>Username</label>
              <input
                className={styles.input}
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="Usually your full email"
                autoComplete="username"
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>
                Password / App Password {editingId ? '(blank = keep saved)' : '*'}
              </label>
              <input
                className={styles.input}
                type="password"
                required={!editingId}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Stored encrypted, never shown again"
                autoComplete="new-password"
              />
            </div>
          </div>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13.5, margin: '2px 0 16px' }}>
            <input
              type="checkbox"
              checked={form.is_default}
              onChange={(e) => setForm({ ...form, is_default: e.target.checked })}
            />
            Use as default sender for campaigns
          </label>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button className={styles.btn} disabled={busy === 'save'}>
              <IconKey size={16} />{' '}
              {busy === 'save'
                ? editingId ? 'Updating…' : 'Saving…'
                : editingId ? 'Update credential' : 'Save credential securely'}
            </button>
            {editingId && (
              <button
                type="button"
                className={styles.btnGhost}
                onClick={() => {
                  setEditingId(''); setHint('');
                  setForm({ name: '', from_name: '', from_email: '', host: '', port: '465', secure: true, username: '', password: '', is_default: true });
                }}
              >
                Cancel edit
              </button>
            )}
          </div>
        </form>
      </div>
    </>
  );
}
