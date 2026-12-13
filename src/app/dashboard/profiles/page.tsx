'use client';

/** Communication profiles with logo + signature (B/W clear sign
 *  conversion), inline header/footer editing and live PDF-look
 *  preview (2026-12-13, his ask). */
import { useEffect, useRef, useState } from 'react';
import { getDashboardClient, type CommProfile } from '@/lib/dashboard/client';
import styles from '../dashboard.module.css';
import { IconTrash, IconMail, IconUpload, IconEye, IconCheck } from '../icons';

const EMPTY = {
  name: '', designation: '', organisation: '', email: '', phone: '',
  address: '', header_text: '', footer_text: '', signature_name: '',
  logo_url: '', signature_url: '', logo_position: 'center', logo_size: 'medium',
  outward_prefix: '', outward_next: 1, is_default: false,
};

/** Resize an image file to a data URL (max dimension). */
function imageToDataUrl(file: File, maxDim: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

/** Convert a signature photo to a clear black signature on
 *  transparent background: grayscale + threshold (strength 0-100). */
function signatureToBlackWhite(dataUrl: string, strength: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 520;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const threshold = 90 + strength * 1.4; // 90..230
      for (let i = 0; i < data.data.length; i += 4) {
        const gray =
          0.299 * data.data[i] + 0.587 * data.data[i + 1] + 0.114 * data.data[i + 2];
        if (gray < threshold) {
          data.data[i] = 17; data.data[i + 1] = 24; data.data[i + 2] = 39;
          data.data[i + 3] = Math.min(255, (threshold - gray) * 3);
        } else {
          data.data[i + 3] = 0;
        }
      }
      ctx.putImageData(data, 0, 0);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
}

export default function ProfilesPage() {
  const [profiles, setProfiles] = useState<CommProfile[]>([]);
  const [form, setForm] = useState({ ...EMPTY });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmDelete, setConfirmDelete] = useState('');
  const [signStrength, setSignStrength] = useState(55);
  const [rawSign, setRawSign] = useState('');
  const logoRef = useRef<HTMLInputElement>(null);
  const signRef = useRef<HTMLInputElement>(null);

  async function load() {
    const { data, error: err } = await getDashboardClient()
      .from('cd_communication_profiles')
      .select('*')
      .order('created_at', { ascending: false });
    if (err) setError(err.message);
    else setProfiles((data as CommProfile[]) ?? []);
  }
  useEffect(() => { load(); }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(''); setNotice('');
    try {
      const supabase = getDashboardClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error('Please log in again.');
      if (form.is_default) {
        await supabase.from('cd_communication_profiles')
          .update({ is_default: false }).eq('user_id', auth.user.id);
      }
      const payload = { ...form, user_id: auth.user.id, updated_at: new Date().toISOString() };
      const { error: err } = editingId
        ? await supabase.from('cd_communication_profiles').update(payload).eq('id', editingId)
        : await supabase.from('cd_communication_profiles').insert(payload);
      if (err) throw err;
      setNotice(editingId ? 'Profile updated.' : 'Profile saved. Use it in any campaign.');
      setForm({ ...EMPTY }); setEditingId(null); setRawSign('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
    } finally { setBusy(false); }
  }

  async function remove(id: string) {
    if (confirmDelete !== id) { setConfirmDelete(id); return; }
    setConfirmDelete('');
    const { error: err } = await getDashboardClient()
      .from('cd_communication_profiles').delete().eq('id', id);
    if (err) setError(err.message); else load();
  }

  const set = (k: keyof typeof EMPTY) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  async function onLogo(file: File) {
    try {
      const url = await imageToDataUrl(file, 320);
      setForm((f) => ({ ...f, logo_url: url }));
    } catch { setError('Could not read that logo image.'); }
  }

  async function onSign(file: File) {
    try {
      const raw = await imageToDataUrl(file, 900);
      setRawSign(raw);
      const bw = await signatureToBlackWhite(raw, signStrength);
      setForm((f) => ({ ...f, signature_url: bw }));
      setNotice('Signature converted to clear black on transparent background. Adjust strength if needed.');
    } catch { setError('Could not read that signature image.'); }
  }

  async function adjustSign(strength: number) {
    setSignStrength(strength);
    if (!rawSign) return;
    const bw = await signatureToBlackWhite(rawSign, strength);
    setForm((f) => ({ ...f, signature_url: bw }));
  }

  return (
    <>
      <h1 className={styles.h1}>Communication Profiles</h1>
      <p className={styles.sub}>
        Your sender identities with logo and signature — edit header and footer inline and see
        exactly how the profile looks on the PDF.
      </p>
      {error && <div className={styles.error}>{error}</div>}
      {notice && <div className={styles.notice}><IconCheck size={16} /><span>{notice}</span></div>}

      <div className={styles.grid} style={{ marginBottom: 22 }}>
        {profiles.map((p) => (
          <div key={p.id} className={styles.card}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              {p.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.logo_url} alt="" style={{ width: 46, height: 46, objectFit: 'contain', borderRadius: 10 }} />
              ) : (
                <span className={`${styles.iconBadge} ${styles.iconIndigo}`} style={{ marginBottom: 0 }}>
                  <IconMail size={22} />
                </span>
              )}
              <h3 style={{ margin: 0 }}>
                {p.organisation || p.name || 'Profile'}{' '}
                {p.is_default && <span className={styles.badge}>Default</span>}
              </h3>
            </div>
            <p className={styles.muted} style={{ margin: '10px 0 4px' }}>
              {[p.name, p.designation].filter(Boolean).join(' · ')}
            </p>
            <p className={styles.muted} style={{ margin: '0 0 12px' }}>
              {[p.phone, p.email, p.address].filter(Boolean).join(' · ')}
            </p>
            {p.signature_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.signature_url} alt="Signature" style={{ height: 40, objectFit: 'contain', display: 'block', marginBottom: 12 }} />
            )}
            <div className={styles.cardActions}>
              <button
                className={`${styles.btnGhost} ${styles.btnSmall}`}
                onClick={() => {
                  setEditingId(p.id);
                  setForm({
                    name: p.name, designation: p.designation, organisation: p.organisation,
                    email: p.email, phone: p.phone, address: p.address,
                    header_text: p.header_text, footer_text: p.footer_text,
                    signature_name: p.signature_name, logo_url: p.logo_url ?? '',
                    signature_url: p.signature_url ?? '',
                    logo_position: p.logo_position ?? 'center',
                    logo_size: p.logo_size ?? 'medium',
                    outward_prefix: p.outward_prefix ?? '',
                    outward_next: p.outward_next ?? 1, is_default: p.is_default,
                  });
                  setRawSign('');
                  window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
                }}
              >
                <IconEye size={15} /> Edit + preview
              </button>
              <button className={`${styles.btnGhost} ${styles.btnSmall}`} onClick={() => remove(p.id)}>
                <IconTrash /> {confirmDelete === p.id ? 'Tap again to delete' : 'Delete'}
              </button>
            </div>
          </div>
        ))}
        {profiles.length === 0 && (
          <div className={`${styles.card} ${styles.emptyState}`}>
            <div className={`${styles.iconBadge} ${styles.iconIndigo}`}><IconMail size={24} /></div>
            <p style={{ margin: 0 }}>No profiles yet — create your first below.</p>
          </div>
        )}
      </div>

      <form className={styles.card} onSubmit={save}>
        <h2 style={{ marginTop: 0, fontSize: 18, fontFamily: 'var(--font-jakarta), sans-serif' }}>
          {editingId ? 'Edit profile' : 'New communication profile'}
        </h2>
        <div className={styles.row}>
          <div className={styles.field}>
            <label className={styles.label}>Organisation</label>
            <input className={styles.input} value={form.organisation} onChange={set('organisation')} placeholder="e.g. Swinfosystems LLP" />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Sender name</label>
            <input className={styles.input} value={form.name} onChange={set('name')} placeholder="e.g. Sanket Wanve" />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Designation</label>
            <input className={styles.input} value={form.designation} onChange={set('designation')} placeholder="e.g. Chief Executive Officer" />
          </div>
        </div>
        <div className={styles.row}>
          <div className={styles.field}>
            <label className={styles.label}>Phone</label>
            <input className={styles.input} value={form.phone} onChange={set('phone')} />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Email</label>
            <input className={styles.input} value={form.email} onChange={set('email')} />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Address</label>
            <input className={styles.input} value={form.address} onChange={set('address')} />
          </div>
        </div>

        <div className={styles.row}>
          <div className={styles.field}>
            <label className={styles.label}>Logo (prints on letterhead)</label>
            <input ref={logoRef} type="file" accept="image/*" style={{ display: 'none' }}
              onChange={(e) => e.target.files?.[0] && onLogo(e.target.files[0])} />
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <button type="button" className={styles.btnGhost} onClick={() => logoRef.current?.click()}>
                <IconUpload size={15} /> {form.logo_url ? 'Change logo' : 'Add logo'}
              </button>
              {form.logo_url && (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={form.logo_url} alt="Logo" style={{ height: 44, objectFit: 'contain' }} />
                  <button type="button" className={styles.btnGhost}
                    onClick={() => setForm((f) => ({ ...f, logo_url: '' }))}>Remove</button>
                </>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
              <span className={styles.muted} style={{ alignSelf: 'center' }}>Logo position:</span>
              {(['left', 'center', 'right'] as const).map((pos) => (
                <button
                  key={pos}
                  type="button"
                  className={form.logo_position === pos ? styles.btn : styles.btnGhost}
                  style={{ borderRadius: 999, textTransform: 'capitalize' }}
                  onClick={() => setForm((f) => ({ ...f, logo_position: pos }))}
                >
                  {pos === 'center' ? 'Centre' : pos}
                </button>
              ))}
              <span className={styles.muted} style={{ alignSelf: 'center', marginLeft: 8 }}>Size:</span>
              {(['small', 'medium', 'large'] as const).map((size) => (
                <button
                  key={size}
                  type="button"
                  className={form.logo_size === size ? styles.btn : styles.btnGhost}
                  style={{ borderRadius: 999, textTransform: 'capitalize' }}
                  onClick={() => setForm((f) => ({ ...f, logo_size: size }))}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Signature photo → clear black sign</label>
            <input ref={signRef} type="file" accept="image/*" style={{ display: 'none' }}
              onChange={(e) => e.target.files?.[0] && onSign(e.target.files[0])} />
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <button type="button" className={styles.btnGhost} onClick={() => signRef.current?.click()}>
                <IconUpload size={15} /> {form.signature_url ? 'Change sign photo' : 'Add sign photo'}
              </button>
              {form.signature_url && (
                <button type="button" className={styles.btnGhost}
                  onClick={() => { setForm((f) => ({ ...f, signature_url: '' })); setRawSign(''); }}>
                  Remove
                </button>
              )}
            </div>
            {rawSign && (
              <label style={{ display: 'block', marginTop: 10, fontSize: 12.5, color: 'var(--cd-muted)' }}>
                Black strength: {signStrength}
                <input type="range" min={0} max={100} value={signStrength}
                  onChange={(e) => adjustSign(Number(e.target.value))}
                  style={{ width: '100%' }} />
              </label>
            )}
            <p className={styles.muted} style={{ margin: '6px 0 0' }}>
              Photo of your sign on white paper works best — background becomes transparent,
              ink becomes clear black.
            </p>
          </div>
        </div>

        <div className={styles.row}>
          <div className={styles.field}>
            <label className={styles.label}>Outward No. prefix (जावक क्र.)</label>
            <input
              className={styles.input}
              value={form.outward_prefix}
              onChange={set('outward_prefix')}
              placeholder="e.g. SW/2026/ or जावक/2026/"
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Next outward number</label>
            <input
              className={styles.input}
              type="number"
              min={1}
              value={form.outward_next}
              onChange={(e) =>
                setForm((f) => ({ ...f, outward_next: Math.max(1, parseInt(e.target.value, 10) || 1) }))
              }
            />
            <p className={styles.muted} style={{ margin: '6px 0 0' }}>
              Every printed/emailed letter gets the next number automatically, like institutions do.
            </p>
          </div>
        </div>
        <div className={styles.field}>
          <label className={styles.label}>Signature name (printed under sign)</label>
          <input className={styles.input} value={form.signature_name} onChange={set('signature_name')} />
        </div>

        <h3 style={{ fontFamily: 'var(--font-jakarta), sans-serif', margin: '22px 0 6px' }}>
          <IconEye size={17} /> How this profile looks on the PDF
        </h3>
        <p className={styles.muted} style={{ marginTop: 0 }}>
          Click the header line or footer line inside the paper to edit them inline.
        </p>
        <div className={styles.letterPreview} key={editingId ?? 'new-profile'}>
          <div
            style={{
              textAlign:
                form.logo_position === 'left' ? 'left' : form.logo_position === 'right' ? 'right' : 'center',
            }}
          >
            {form.logo_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={form.logo_url}
                alt="Logo"
                style={{
                  height: form.logo_size === 'small' ? 40 : form.logo_size === 'large' ? 84 : 58,
                  objectFit: 'contain',
                  marginBottom: 6,
                  display: 'block',
                  marginLeft: form.logo_position === 'left' ? 0 : 'auto',
                  marginRight: form.logo_position === 'right' ? 0 : 'auto',
                }}
              />
            )}
            <div style={{ fontWeight: 700, fontSize: 19, letterSpacing: 0.4, color: '#7c2d12' }}>
              {form.organisation || 'Your Organisation'}
            </div>
            <div
              contentEditable
              suppressContentEditableWarning
              onBlur={(e) => setForm((f) => ({ ...f, header_text: e.currentTarget.textContent ?? '' }))}
              style={{ color: '#57534e', fontSize: 12.5, marginTop: 2, outline: '1px dashed #fdba74', borderRadius: 6, padding: '2px 8px', display: 'inline-block', minWidth: 220 }}
              title="Click to edit header line"
            >
              {form.header_text || 'Click to write header line'}
            </div>
            {(form.address || form.phone || form.email) && (
              <div style={{ color: '#57534e', fontSize: 12.5, marginTop: 4 }}>
                {[form.address, form.phone, form.email].filter(Boolean).join(' · ')}
              </div>
            )}
          </div>
          <div style={{ borderTop: '2.2px solid #ea580c', marginTop: 12 }} />
          <div style={{ borderTop: '0.7px solid #fdba74', marginTop: 2.5, marginBottom: 16 }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 16, color: '#44403c' }}>
            <span>Outward No.: {form.outward_prefix}{form.outward_next}</span>
            <span>Date: {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
          </div>
          <div style={{ marginBottom: 14 }}>
            <div>To,</div>
            <div style={{ fontWeight: 700 }}>Customer Name</div>
            <div>Customer address from your database</div>
          </div>
          <div style={{ fontWeight: 700, fontSize: 14.5, marginBottom: 16, textDecoration: 'underline', textDecorationColor: '#fdba74' }}>
            Subject: Your letter subject appears here
          </div>
          <p style={{ margin: '0 0 14px' }}>Dear Customer,</p>
          <p style={{ margin: '0 0 14px', textAlign: 'justify' }}>
            Your personalised letter body appears here, exactly as it will print on the PDF —
            same letterhead, same signature, same footer.
          </p>
          <div style={{ marginTop: 30, textAlign: 'right' }}>
            Yours faithfully,
            {form.signature_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={form.signature_url} alt="Signature" style={{ height: 54, objectFit: 'contain', display: 'block', margin: '8px 0 2px auto' }} />
            ) : (
              <div style={{ height: 44 }} />
            )}
            <div style={{ fontWeight: 700 }}>{form.signature_name || form.name || 'Your Name'}</div>
            {form.designation && <div>{form.designation}</div>}
            {form.organisation && <div>{form.organisation}</div>}
          </div>
          <div
            contentEditable
            suppressContentEditableWarning
            onBlur={(e) => setForm((f) => ({ ...f, footer_text: e.currentTarget.textContent ?? '' }))}
            style={{ marginTop: 44, paddingTop: 8, borderTop: '1px solid #e7e5e4', textAlign: 'center', color: '#78716c', fontSize: 11, outline: '1px dashed #fdba74', borderRadius: 6 }}
            title="Click to edit footer line"
          >
            {form.footer_text || 'Click to write footer line'}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 20, flexWrap: 'wrap', alignItems: 'center' }}>
          <button className={styles.btn} disabled={busy}>
            {busy ? 'Saving…' : editingId ? 'Update profile' : 'Save profile'}
          </button>
          {editingId && (
            <button type="button" className={styles.btnGhost}
              onClick={() => { setEditingId(null); setForm({ ...EMPTY }); setRawSign(''); }}>
              Cancel edit
            </button>
          )}
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14, fontWeight: 600 }}>
            <input type="checkbox" checked={form.is_default}
              onChange={(e) => setForm((f) => ({ ...f, is_default: e.target.checked }))} />
            Make this my default profile
          </label>
        </div>
      </form>
    </>
  );
}
