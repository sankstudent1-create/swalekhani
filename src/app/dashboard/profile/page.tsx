'use client';

/** My Profile (Phase 3): identity, contact details, plan summary,
 *  login activity, password change. */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getDashboardClient, CD_PLANS } from '@/lib/dashboard/client';
import styles from '../dashboard.module.css';
import { IconUser, IconCheck, IconCrown } from '../icons';
import { PenMascot } from '../mascot';
import { fmtDate, fmtDateTime, relTime } from '../format';

interface ProfileRow {
  full_name: string;
  photo_url: string;
  plan: string;
  phone: string;
  organisation: string;
  role_title: string;
  city: string;
  created_at: string;
}

export default function ProfilePage() {
  const [email, setEmail] = useState('');
  const [form, setForm] = useState<ProfileRow>({
    full_name: '', photo_url: '', plan: 'free', phone: '',
    organisation: '', role_title: '', city: '', created_at: '',
  });
  const [logs, setLogs] = useState<{ event: string; created_at: string }[]>([]);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    (async () => {
      const supabase = getDashboardClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      setEmail(auth.user.email || '');
      const [{ data: profile }, { data: logRows }] = await Promise.all([
        supabase.from('cd_profiles').select('*').eq('id', auth.user.id).maybeSingle(),
        supabase
          .from('cd_login_logs')
          .select('event,created_at')
          .order('created_at', { ascending: false })
          .limit(8),
      ]);
      if (profile) setForm((f) => ({ ...f, ...(profile as ProfileRow) }));
      setLogs((logRows as { event: string; created_at: string }[]) ?? []);
    })();
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy('save');
    setError('');
    setNotice('');
    try {
      const supabase = getDashboardClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error('Please log in again.');
      const { error: err } = await supabase
        .from('cd_profiles')
        .upsert({
          id: auth.user.id,
          full_name: form.full_name.trim(),
          photo_url: form.photo_url.trim(),
          phone: form.phone.trim(),
          organisation: form.organisation.trim(),
          role_title: form.role_title.trim(),
          city: form.city.trim(),
          updated_at: new Date().toISOString(),
        });
      if (err) throw err;
      await supabase.auth.updateUser({ data: { full_name: form.full_name.trim() } });
      setNotice('Profile saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save profile.');
    } finally {
      setBusy('');
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setBusy('password');
    setError('');
    setNotice('');
    try {
      const { error: err } = await getDashboardClient().auth.updateUser({ password });
      if (err) throw err;
      setPassword('');
      setNotice('Password changed. Use the new password next time you log in.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change password.');
    } finally {
      setBusy('');
    }
  }

  const plan = CD_PLANS.find((p) => p.id === form.plan) ?? CD_PLANS[0];

  return (
    <>
      <h1 className={styles.h1}>My Profile</h1>
      <p className={styles.sub}>Your Creative Director identity — shown in the welcome card and used across the dashboard.</p>
      {error && <div className={styles.error}>{error}</div>}
      {notice && (
        <div className={styles.notice}>
          <IconCheck size={17} />
          <span>{notice}</span>
        </div>
      )}

      <div className={styles.card} style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap', marginBottom: 18 }}>
          <span className={styles.avatar} style={{ width: 64, height: 64, fontSize: 26 }}>
            {form.photo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={form.photo_url} alt="" />
            ) : (
              (form.full_name || email || 'D').charAt(0).toUpperCase()
            )}
          </span>
          <div>
            <strong style={{ fontSize: 18 }}>{form.full_name || 'Your name'}</strong>
            <p className={styles.muted} style={{ margin: '2px 0', overflowWrap: 'anywhere' }}>{email}</p>
            {form.created_at && (
              <p className={styles.muted} style={{ margin: '0 0 6px', fontSize: 12.5 }}>
                Member since {fmtDate(form.created_at)}
              </p>
            )}
            <span className={styles.badge}>
              <IconCrown size={12} /> {plan.name} plan
            </span>{' '}
            <Link href="/dashboard/plan" style={{ fontSize: 13, fontWeight: 700 }}>
              View plans
            </Link>
          </div>
        </div>
        <form onSubmit={save}>
          <div className={styles.row}>
            <div className={styles.field}>
              <label className={styles.label}>Full name</label>
              <input className={styles.input} value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} placeholder="e.g. Sanket Wanve" />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>Phone / WhatsApp</label>
              <input className={styles.input} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91 …" />
            </div>
          </div>
          <div className={styles.row}>
            <div className={styles.field}>
              <label className={styles.label}>Organisation</label>
              <input className={styles.input} value={form.organisation} onChange={(e) => setForm({ ...form, organisation: e.target.value })} placeholder="Bank / school / business name" />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>Your role</label>
              <input className={styles.input} value={form.role_title} onChange={(e) => setForm({ ...form, role_title: e.target.value })} placeholder="e.g. Branch Manager" />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>City / village</label>
              <input className={styles.input} value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="e.g. Gangamasla" />
            </div>
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Profile photo URL (optional)</label>
            <input className={styles.input} value={form.photo_url} onChange={(e) => setForm({ ...form, photo_url: e.target.value })} placeholder="https://…/photo.jpg" />
          </div>
          <button className={styles.btn} disabled={busy === 'save'}>
            <IconUser size={16} /> {busy === 'save' ? 'Saving…' : 'Save profile'}
          </button>
        </form>
      </div>

      <div className={styles.grid}>
        <div className={styles.card}>
          <h3 style={{ marginTop: 0, fontFamily: 'var(--font-outfit), sans-serif' }}>Change password</h3>
          <form onSubmit={changePassword}>
            <div className={styles.field}>
              <label className={styles.label}>New password</label>
              <input
                className={styles.input}
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                autoComplete="new-password"
              />
            </div>
            <button className={styles.btnGhost} disabled={busy === 'password'}>
              {busy === 'password' ? 'Changing…' : 'Change password'}
            </button>
          </form>
        </div>
        <div className={styles.card}>
          <h3 style={{ marginTop: 0, fontFamily: 'var(--font-outfit), sans-serif' }}>Recent login activity</h3>
          {logs.length === 0 ? (
            <div className={styles.emptyState} style={{ padding: '14px 10px' }}>
              <PenMascot size={64} />
              <p style={{ margin: '8px 0 0' }}>No activity recorded yet.</p>
            </div>
          ) : (
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, lineHeight: 1.9 }}>
              {logs.map((l, i) => (
                <li key={i}>
                  {l.event} — {fmtDateTime(l.created_at)}{' '}
                  <span className={styles.muted}>({relTime(l.created_at)})</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
