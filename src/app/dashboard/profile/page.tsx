'use client';

/** My Profile (Phase 3): identity, contact details, plan summary,
 *  login activity, password change. */
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { getDashboardClient, CD_PLANS } from '@/lib/dashboard/client';
import styles from '../dashboard.module.css';
import { useMessageToasts, humanError, toast } from '../ui';
import {
  IconUser, IconCheck, IconCrown, IconSmartphone, IconMonitor,
  IconTablet, IconMapPin, IconGlobe, IconUpload, IconTrash,
} from '../icons';
import { BrandLogo } from '../logo';
import { fmtDate, fmtDateTime, relTime } from '../format';

interface LoginLog {
  event: string;
  created_at: string;
  ip_address?: string | null;
  device?: string | null;
  browser?: string | null;
  os?: string | null;
  city?: string | null;
  region?: string | null;
  country?: string | null;
}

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
  const [logs, setLogs] = useState<LoginLog[]>([]);
  const [logsRich, setLogsRich] = useState(true);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState('');
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useMessageToasts(error, notice);

  useEffect(() => {
    (async () => {
      const supabase = getDashboardClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      setEmail(auth.user.email || '');
      const { data: profile } = await supabase
        .from('cd_profiles')
        .select('*')
        .eq('id', auth.user.id)
        .maybeSingle();
      if (profile) setForm((f) => ({ ...f, ...(profile as ProfileRow) }));
      // Own login rows only (owner-only RLS on cd_login_logs). Rich
      // columns (IP/device/location) exist after the activity
      // migration — fall back to the original columns until then.
      const rich = await supabase
        .from('cd_login_logs')
        .select('event,created_at,ip_address,device,browser,os,city,region,country')
        .order('created_at', { ascending: false })
        .limit(15);
      if (rich.error) {
        setLogsRich(false);
        const { data: logRows } = await supabase
          .from('cd_login_logs')
          .select('event,created_at')
          .order('created_at', { ascending: false })
          .limit(15);
        setLogs((logRows as LoginLog[]) ?? []);
      } else {
        setLogs((rich.data as LoginLog[]) ?? []);
      }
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
      window.dispatchEvent(
        new CustomEvent('cd-profile-updated', {
          detail: { photo_url: form.photo_url.trim(), full_name: form.full_name.trim() },
        }),
      );
      setNotice('Profile saved.');
    } catch (err) {
      setError(humanError(err, 'Could not save profile.'));
    } finally {
      setBusy('');
    }
  }

  /** Centre-crop to a square, resize to max 512px, JPEG data URL.
   *  Stored in cd_profiles.photo_url — same pattern as sender-profile
   *  logos, so no storage bucket is needed and every avatar that
   *  already reads photo_url (Super Admin, support) picks it up. */
  function resizePhoto(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        const side = Math.min(img.naturalWidth, img.naturalHeight);
        if (!side) return reject(new Error('That image could not be read. Try another photo.'));
        const size = Math.min(512, side);
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Photo resize is not supported in this browser.'));
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(
          img,
          (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side,
          0, 0, size, size,
        );
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('That image could not be read. Try a JPG or PNG photo.'));
      };
      img.src = url;
    });
  }

  async function persistPhoto(photoUrl: string) {
    const supabase = getDashboardClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) throw new Error('Please log in again.');
    const { data: updated, error: err } = await supabase
      .from('cd_profiles')
      .update({ photo_url: photoUrl, updated_at: new Date().toISOString() })
      .eq('id', auth.user.id)
      .select('id');
    if (err) throw err;
    if (!updated || updated.length === 0) {
      // No profile row yet — create it with the current form values.
      const { error: insErr } = await supabase.from('cd_profiles').upsert({
        id: auth.user.id,
        full_name: form.full_name.trim(),
        photo_url: photoUrl,
        phone: form.phone.trim(),
        organisation: form.organisation.trim(),
        role_title: form.role_title.trim(),
        city: form.city.trim(),
        updated_at: new Date().toISOString(),
      });
      if (insErr) throw insErr;
    }
    setForm((f) => ({ ...f, photo_url: photoUrl }));
    window.dispatchEvent(
      new CustomEvent('cd-profile-updated', { detail: { photo_url: photoUrl } }),
    );
  }

  async function onPhotoSelected(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast('Please choose an image file (JPG or PNG).', true);
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast('Photo is too large — please choose one under 10 MB.', true);
      return;
    }
    setBusy('photo');
    try {
      const dataUrl = await resizePhoto(file);
      await persistPhoto(dataUrl);
      toast('Profile photo updated.');
    } catch (err) {
      toast(humanError(err, 'Could not update profile photo.'), true);
    } finally {
      setBusy('');
      if (photoInputRef.current) photoInputRef.current.value = '';
    }
  }

  async function removePhoto() {
    setBusy('photo');
    try {
      await persistPhoto('');
      toast('Profile photo removed.');
    } catch (err) {
      toast(humanError(err, 'Could not remove profile photo.'), true);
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
      setError(humanError(err, 'Could not change password.'));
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
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
              <button
                type="button"
                className={styles.btn}
                style={{ minHeight: 44 }}
                disabled={busy === 'photo'}
                onClick={() => photoInputRef.current?.click()}
              >
                <IconUpload size={16} />{' '}
                {busy === 'photo' ? 'Uploading…' : form.photo_url ? 'Change photo' : 'Upload photo'}
              </button>
              {form.photo_url && (
                <button
                  type="button"
                  className={styles.btnGhost}
                  style={{ minHeight: 44 }}
                  disabled={busy === 'photo'}
                  onClick={removePhoto}
                >
                  <IconTrash size={15} /> Remove photo
                </button>
              )}
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                hidden
                aria-label="Choose profile photo"
                onChange={(e) => onPhotoSelected(e.target.files?.[0])}
              />
            </div>
            <p className={styles.muted} style={{ margin: '8px 0 0', fontSize: 12.5 }}>
              Square crop, resized automatically. Shown in the header and sidebar.
            </p>
          </div>
        </div>
        <form onSubmit={save}>
          <div className={styles.row}>
            <div className={styles.field}>
              <label className={styles.label}>Full name</label>
              <input className={styles.input} value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} placeholder="e.g. John Smith" />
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
              <input className={styles.input} value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="e.g. Example City" />
            </div>
          </div>
          {!form.photo_url.startsWith('data:') && (
            <div className={styles.field}>
              <label className={styles.label}>Or paste a profile photo URL (optional)</label>
              <input className={styles.input} value={form.photo_url} onChange={(e) => setForm({ ...form, photo_url: e.target.value })} placeholder="https://…/photo.jpg" />
            </div>
          )}
          <button className={styles.btn} disabled={busy === 'save'}>
            <IconUser size={16} /> {busy === 'save' ? 'Saving…' : 'Save profile'}
          </button>
        </form>
      </div>

      <div className={styles.grid}>
        <div className={styles.card}>
          <h3 style={{ marginTop: 0 }}>Change password</h3>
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
          <h3 style={{ marginTop: 0 }}>Recent login activity</h3>
          <p className={styles.muted} style={{ marginTop: 0 }}>
            Only you can see this. If a login looks unfamiliar, change your password.
          </p>
          {logs.length === 0 ? (
            <div className={styles.emptyState} style={{ padding: '14px 10px' }}>
              <BrandLogo size={64} />
              <p style={{ margin: '8px 0 0' }}>No activity recorded yet.</p>
            </div>
          ) : (
            <div className={styles.timeline}>
              {logs.map((l, i) => {
                const DeviceIcon =
                  l.device === 'Mobile'
                    ? IconSmartphone
                    : l.device === 'Tablet'
                      ? IconTablet
                      : IconMonitor;
                const place = [l.city, l.region, l.country].filter(Boolean).join(', ');
                return (
                  <div key={i} className={styles.timelineRow}>
                    <span className={styles.timelineIcon}>
                      <DeviceIcon size={19} />
                    </span>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                        <strong style={{ fontSize: 14 }}>
                          {l.device || 'Signed in'}
                          {l.browser ? ` · ${l.browser}` : ''}
                          {l.os ? ` on ${l.os}` : ''}
                        </strong>
                        {i === 0 && (
                          <span className={`${styles.pill} ${styles.pillSuccess}`}>Latest</span>
                        )}
                      </div>
                      <div className={styles.muted} style={{ fontSize: 12.5, marginTop: 3, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                        <span>
                          {relTime(l.created_at)} · {fmtDateTime(l.created_at)}
                        </span>
                        {place && (
                          <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
                            <IconMapPin size={13} /> {place}
                          </span>
                        )}
                        {l.ip_address && (
                          <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
                            <IconGlobe size={13} /> IP {l.ip_address}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {!logsRich && logs.length > 0 && (
            <p className={styles.muted} style={{ marginBottom: 0 }}>
              Device and location details will appear here once activity tracking is
              switched on for your account.
            </p>
          )}
        </div>
      </div>
    </>
  );
}
