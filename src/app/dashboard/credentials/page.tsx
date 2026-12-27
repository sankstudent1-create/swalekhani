'use client';

/** Manage Credentials (Phase 2): SMTP accounts for emailing campaigns.
 *  Settings auto-detect from the email address; the password is sent
 *  once to the server, encrypted there, and never shown again. */
import { useCallback, useEffect, useState } from 'react';
import { dashboardApi, detectSmtp, type SmtpCredential } from '@/lib/dashboard/client';
import styles from '../dashboard.module.css';
import { SectionScene } from '../mascot';
import { IconKey, IconSend, IconTrash, IconCheck, IconPlus } from '../icons';
import { BrandLogo } from '../logo';
import { fmtDateTime, statusPill } from '../format';
import { toast, humanError, useMessageToasts } from '../ui';

const EMPTY_FORM = {
  name: '',
  from_name: '',
  from_email: '',
  host: '',
  port: '465',
  secure: true,
  username: '',
  password: '',
  is_default: true,
};

export default function CredentialsPage() {
  const [creds, setCreds] = useState<SmtpCredential[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useMessageToasts(error, notice);
  const [busy, setBusy] = useState('');
  const [form, setForm] = useState({ ...EMPTY_FORM });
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
      setError(humanError(err, 'Could not load credentials.'));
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
      const wasEditing = Boolean(editingId);
      const prev = creds.find((c) => c.id === credential.id);
      // If connection settings changed, the old "Test passed" no
      // longer describes this credential — clear it locally until a
      // fresh test runs. (Server row keeps history; display must
      // not claim a pass for untested settings.)
      const settingsChanged = Boolean(
        wasEditing &&
          prev &&
          (form.password ||
            prev.from_email !== credential.from_email ||
            prev.host !== credential.host ||
            prev.port !== credential.port ||
            prev.secure !== credential.secure ||
            prev.username !== credential.username)
      );
      const shown: SmtpCredential = settingsChanged
        ? { ...credential, last_tested_at: null, last_test_ok: null }
        : credential;
      setCreds((cur) => {
        const rest = cur
          .filter((c) => c.id !== credential.id)
          .map((c) => (credential.is_default ? { ...c, is_default: false } : c));
        return [shown, ...rest];
      });
      setEditingId('');
      setHint('');
      setForm({ ...EMPTY_FORM });
      const msg = wasEditing
        ? settingsChanged
          ? 'Credential updated — settings changed, so the old test result was cleared. Tap "Send test" to verify the new settings.'
          : 'Credential updated. Tap "Send test" to verify it still works.'
        : 'Credential saved securely. Now tap "Send test" to verify it works.';
      setNotice(msg);
      toast(wasEditing ? 'Credential updated.' : 'Credential saved securely.');
    } catch (err) {
      const msg = humanError(err, 'Could not save credential.');
      setError(msg);
      toast(msg, true);
    } finally {
      setBusy('');
    }
  }

  /** One-click default: re-save the same credential with
   *  is_default=true and a blank password (server keeps the saved
   *  password and clears is_default on the others). */
  async function makeDefault(c: SmtpCredential) {
    setBusy(`default-${c.id}`);
    setError('');
    setNotice('');
    try {
      const { credential } = await dashboardApi<{ credential: SmtpCredential }>(
        '/api/dashboard/smtp',
        {
          method: 'POST',
          body: JSON.stringify({
            id: c.id,
            name: c.name,
            from_name: c.from_name,
            from_email: c.from_email,
            host: c.host,
            port: c.port,
            secure: c.secure,
            username: c.username,
            password: '',
            is_default: true,
          }),
        }
      );
      if (!credential?.is_default)
        throw new Error('Default sender was not changed. Please try again.');
      setCreds((cur) =>
        cur.map((x) =>
          x.id === credential.id
            ? { ...x, is_default: true }
            : { ...x, is_default: false }
        )
      );
      const msg = `“${credential.name || credential.from_email}” is now the default sender for campaigns.`;
      setNotice(msg);
      toast('Default sender updated.');
    } catch (err) {
      const msg = humanError(err, 'Could not change the default sender.');
      setError(msg);
      toast(msg, true);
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
      setError(humanError(err, 'SMTP test failed.'));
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
      toast('Credential deleted.');
    } catch (err) {
      const msg = humanError(err, 'Could not delete.');
      setError(msg);
      toast(msg, true);
    }
  }

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 'min(280px, 100%)' }}>
        <h1 className={styles.h1}>Manage Credentials</h1>
        <p className={styles.sub}>
          Campaign letters are emailed through <strong>your own email (SMTP)</strong> — connect it
          here so letters go from your address. Settings auto-detect from your email address.
          Your password is encrypted on the server and never shown again — not even to you.
        </p>
        </div>
        <SectionScene scene="credentials" />
      </div>
      {error && <div className={styles.error}>{error}</div>}
      {notice && (
        <div className={styles.notice}>
          <IconCheck size={17} />
          <span>{notice}</span>
        </div>
      )}

      <div className={styles.card} style={{ marginBottom: 18, lineHeight: 1.65, fontSize: 14.5 }}>
        <strong>Two different senders — please read:</strong>
        <ul style={{ margin: '8px 0 0', paddingLeft: 20 }}>
          <li>
            <strong>Swalekhani platform sender</strong> (e.g. “Team Swalekhani Developers”) sends
            only Swalekhani&apos;s own emails — account notices, support replies and the newsletter.
            It does <strong>not</strong> send your campaign letters, so a campaign email from the
            platform sender does not mean your own sending is set up.
          </li>
          <li>
            <strong>Your own SMTP</strong> (this page) sends your campaign letters from your own
            address. Campaign email needs a paid plan (Pro or above — email is locked on Free)
            <em> and</em> one saved credential here. Print/PDF letters work without it.
          </li>
        </ul>
      </div>

      {creds.length === 0 ? (
        <div className={`${styles.card} ${styles.emptyState}`} style={{ marginBottom: 18 }}>
          <BrandLogo size={84} />
          <p style={{ margin: '10px 0 0' }}>
            No email credential yet — campaign letters cannot be emailed until you add your
            Gmail, Zoho or domain email below and send a test. (Print/PDF letters still work,
            and Swalekhani&apos;s own platform emails are unaffected.)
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
                {!c.is_default && (
                  <button
                    className={`${styles.btnGhost} ${styles.btnSmall}`}
                    disabled={busy === `default-${c.id}`}
                    onClick={() => makeDefault(c)}
                  >
                    <IconCheck size={14} /> {busy === `default-${c.id}` ? 'Setting…' : 'Make default'}
                  </button>
                )}
                <button
                  className={`${confirmDelete === c.id ? styles.btnDanger : styles.btnGhost} ${styles.btnSmall}`}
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
          <div className={styles.field}>
            <label className={styles.label}>Credential name (label for you)</label>
            <input
              className={styles.input}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Office Gmail, Bank notices email"
              maxLength={120}
            />
          </div>
          <div className={styles.row}>
            <div className={styles.field}>
              <label className={styles.label}>Sender email *</label>
              <input
                className={styles.input}
                type="email"
                required
                value={form.from_email}
                onChange={(e) => onEmail(e.target.value)}
                placeholder="john.smith@example.com"
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>Sender name (shown to receivers)</label>
              <input
                className={styles.input}
                value={form.from_name}
                onChange={(e) => setForm({ ...form, from_name: e.target.value })}
                placeholder="e.g. Example Company Office"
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
                  setForm({ ...EMPTY_FORM });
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
