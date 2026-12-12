'use client';

/** Communication (sender / mailer) profiles — saved sender identities. */
import { useEffect, useState } from 'react';
import { getDashboardClient, type CommProfile } from '@/lib/dashboard/client';
import styles from '../dashboard.module.css';
import { IconTrash, IconMail } from '../icons';

const EMPTY = {
  name: '',
  designation: '',
  organisation: '',
  email: '',
  phone: '',
  address: '',
  header_text: '',
  footer_text: '',
  signature_name: '',
  is_default: false,
};

export default function ProfilesPage() {
  const [profiles, setProfiles] = useState<CommProfile[]>([]);
  const [form, setForm] = useState({ ...EMPTY });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load() {
    const { data, error: err } = await getDashboardClient()
      .from('cd_communication_profiles')
      .select('*')
      .order('created_at', { ascending: false });
    if (err) setError(err.message);
    else setProfiles((data as CommProfile[]) ?? []);
  }
  useEffect(() => {
    load();
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const supabase = getDashboardClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error('Please log in again.');
      if (form.is_default) {
        await supabase
          .from('cd_communication_profiles')
          .update({ is_default: false })
          .eq('user_id', auth.user.id);
      }
      const payload = { ...form, user_id: auth.user.id, updated_at: new Date().toISOString() };
      const { error: err } = editingId
        ? await supabase.from('cd_communication_profiles').update(payload).eq('id', editingId)
        : await supabase.from('cd_communication_profiles').insert(payload);
      if (err) throw err;
      setNotice(editingId ? 'Profile updated.' : 'Profile saved. Use it in any campaign.');
      setForm({ ...EMPTY });
      setEditingId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!confirm('Delete this communication profile?')) return;
    const { error: err } = await getDashboardClient()
      .from('cd_communication_profiles')
      .delete()
      .eq('id', id);
    if (err) setError(err.message);
    else load();
  }

  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <>
      <h1 className={styles.h1}>Communication Profiles</h1>
      <p className={styles.sub}>
        Your sender identities — name, designation, header, footer and signature, saved once and
        reused in every campaign.
      </p>
      {error && <div className={styles.error}>{error}</div>}
      {notice && <div className={styles.notice}>{notice}</div>}

      <div className={styles.grid} style={{ marginBottom: 22 }}>
        {profiles.map((p) => (
          <div key={p.id} className={styles.card}>
            <h3 style={{ margin: '0 0 4px' }}>
              {p.organisation || p.name || 'Profile'} {p.is_default && <span className={styles.badge}>Default</span>}
            </h3>
            <p className={styles.muted} style={{ margin: '0 0 4px' }}>
              {[p.name, p.designation].filter(Boolean).join(' · ')}
            </p>
            <p className={styles.muted} style={{ margin: '0 0 12px' }}>
              {[p.phone, p.email, p.address].filter(Boolean).join(' · ')}
            </p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                className={`${styles.btnGhost} ${styles.btnSmall}`}
                onClick={() => {
                  setEditingId(p.id);
                  setForm({
                    name: p.name, designation: p.designation, organisation: p.organisation,
                    email: p.email, phone: p.phone, address: p.address,
                    header_text: p.header_text, footer_text: p.footer_text,
                    signature_name: p.signature_name, is_default: p.is_default,
                  });
                  window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
                }}
              >
                Edit
              </button>
              <button className={`${styles.btnGhost} ${styles.btnSmall}`} onClick={() => remove(p.id)}>
                <IconTrash /> Delete
              </button>
            </div>
          </div>
        ))}
        {profiles.length === 0 && (
          <div className={`${styles.card} ${styles.emptyState}`}>
            <div className={`${styles.iconBadge} ${styles.iconIndigo}`}><IconMail size={24} /></div>
            <p style={{ margin: 0 }}>No profiles yet — create your first below, e.g. your bank, school or business identity.</p>
          </div>
        )}
      </div>

      <form className={styles.card} onSubmit={save}>
        <h2 style={{ marginTop: 0, fontSize: 18 }}>{editingId ? 'Edit profile' : 'New communication profile'}</h2>
        <div className={styles.row}>
          <div className={styles.field}>
            <label className={styles.label}>Organisation</label>
            <input className={styles.input} value={form.organisation} onChange={set('organisation')} placeholder="e.g. Shree Sahakari Bank Ltd." />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Sender name</label>
            <input className={styles.input} value={form.name} onChange={set('name')} placeholder="e.g. Sanket Wanve" />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Designation</label>
            <input className={styles.input} value={form.designation} onChange={set('designation')} placeholder="e.g. Branch Manager" />
          </div>
        </div>
        <div className={styles.row}>
          <div className={styles.field}>
            <label className={styles.label}>Phone</label>
            <input className={styles.input} value={form.phone} onChange={set('phone')} placeholder="e.g. 98765 43210" />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Email</label>
            <input className={styles.input} value={form.email} onChange={set('email')} placeholder="office@example.com" />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Address</label>
            <input className={styles.input} value={form.address} onChange={set('address')} placeholder="Office address" />
          </div>
        </div>
        <div className={styles.field}>
          <label className={styles.label}>Header line (top of letter)</label>
          <input className={styles.input} value={form.header_text} onChange={set('header_text')} placeholder="e.g. Shree Sahakari Bank Ltd. · Gangamasla Branch" />
        </div>
        <div className={styles.field}>
          <label className={styles.label}>Footer line (bottom of letter)</label>
          <input className={styles.input} value={form.footer_text} onChange={set('footer_text')} placeholder="e.g. Head Office: Main Road · Reg. No. 1234" />
        </div>
        <div className={styles.row}>
          <div className={styles.field}>
            <label className={styles.label}>Signature name (printed under sign)</label>
            <input className={styles.input} value={form.signature_name} onChange={set('signature_name')} placeholder="Leave blank to sign by hand" />
          </div>
          <div className={styles.field} style={{ alignSelf: 'end' }}>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14, fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={form.is_default}
                onChange={(e) => setForm((f) => ({ ...f, is_default: e.target.checked }))}
              />
              Make this my default profile
            </label>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className={styles.btn} disabled={busy}>
            {busy ? 'Saving…' : editingId ? 'Update profile' : 'Save profile'}
          </button>
          {editingId && (
            <button type="button" className={styles.btnGhost} onClick={() => { setEditingId(null); setForm({ ...EMPTY }); }}>
              Cancel edit
            </button>
          )}
        </div>
      </form>
    </>
  );
}
