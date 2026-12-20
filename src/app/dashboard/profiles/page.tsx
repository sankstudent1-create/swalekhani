'use client';

/** Communication profiles with logo + signature (B/W clear sign
 *  conversion), inline header/footer editing and live PDF-look
 *  preview (2026-12-13, his ask). */
import { useEffect, useRef, useState } from 'react';
import {
  cleanLetterHtml, getDashboardClient, isMissingColumnError, type CommProfile,
} from '@/lib/dashboard/client';
import { resolveClosing } from '@/lib/dashboard/closing';
import styles from '../dashboard.module.css';
import { IconTrash, IconMail, IconUpload, IconEye, IconCheck, IconSearch } from '../icons';
import { BrandLogo } from '../logo';
import { fmtDate } from '../format';
import { toast, humanError } from '../ui';

const EMPTY = {
  name: '', designation: '', organisation: '', email: '', phone: '',
  address: '', header_text: '', footer_text: '', signature_name: '',
  logo_url: '', signature_url: '', logo_position: 'center', logo_size: 'medium',
  outward_prefix: '', outward_next: 1, is_default: false,
  header_mode: 'manual', header_image_url: '', header_html: '',
  footer_mode: 'manual', footer_image_url: '', footer_html: '',
  header_layout: 'stacked',
  closing_style: 'letter', closing_text: '',
};

/** Which header/footer mode to show when editing a saved profile.
 *  A valid saved mode always wins (the user chose it); only when the
 *  mode is missing/unknown do we detect from the saved data:
 *  pasted HTML -> paste, uploaded image -> image, else manual. */
function detectMode(
  savedMode: string | null | undefined,
  html: string | null | undefined,
  imageUrl: string | null | undefined
): 'manual' | 'image' | 'html' {
  if (savedMode === 'manual' || savedMode === 'image' || savedMode === 'html') return savedMode;
  if (html?.trim()) return 'html';
  if (imageUrl?.trim()) return 'image';
  return 'manual';
}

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
  const [dupBusy, setDupBusy] = useState('');
  const [search, setSearch] = useState('');
  const [signStrength, setSignStrength] = useState(55);
  const [rawSign, setRawSign] = useState('');
  const logoRef = useRef<HTMLInputElement>(null);
  const signRef = useRef<HTMLInputElement>(null);
  const headerImgRef = useRef<HTMLInputElement>(null);
  const footerImgRef = useRef<HTMLInputElement>(null);
  const headerHtmlRef = useRef<HTMLInputElement>(null);
  const footerHtmlRef = useRef<HTMLInputElement>(null);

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
    // A profile with no name and no organisation is unusable in
    // campaigns and impossible to tell apart in lists — block it.
    if (!form.name.trim() && !form.organisation.trim()) {
      toast('Add a sender name or organisation first — a profile needs at least one.', true);
      return;
    }
    if (form.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())) {
      toast('That email address does not look complete. Check it and try again.', true);
      return;
    }
    setBusy(true); setError(''); setNotice('');
    try {
      const supabase = getDashboardClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error('Please log in again.');
      if (form.is_default) {
        const { error: clearErr } = await supabase.from('cd_communication_profiles')
          .update({ is_default: false }).eq('user_id', auth.user.id);
        if (clearErr) throw clearErr;
      }
      // Sanitize pasted header/footer HTML at save time too (render
      // paths sanitize again, so older rows are covered either way).
      const payload = {
        ...form,
        name: form.name.trim(),
        organisation: form.organisation.trim(),
        email: form.email.trim(),
        header_html: cleanLetterHtml(form.header_html || ''),
        footer_html: cleanLetterHtml(form.footer_html || ''),
        user_id: auth.user.id,
        updated_at: new Date().toISOString(),
      };
      const write = (body: Record<string, unknown>) =>
        editingId
          ? supabase.from('cd_communication_profiles').update(body)
              .eq('id', editingId).eq('user_id', auth.user!.id).select('id')
          : supabase.from('cd_communication_profiles').insert(body).select('id');
      let { data: written, error: err } = await write(payload);
      let closingNote = '';
      if (err && isMissingColumnError(err)) {
        // Batch-B migration not run yet: save everything else and say
        // plainly that the closing choice could not be stored.
        const rest: Record<string, unknown> = { ...payload };
        delete rest.closing_style;
        delete rest.closing_text;
        ({ data: written, error: err } = await write(rest));
        closingNote =
          ' Note: the closing style was not saved — it needs the one-time database update (dashboard-batch-b-schema.sql). Letters keep the Yours faithfully closing until then.';
      }
      if (err) throw err;
      // No affected row = nothing was saved (deleted elsewhere or
      // not owned) — never claim success for that.
      if (!written?.length)
        throw new Error('This profile could not be saved — it may have been deleted. Refresh and try again.');
      const msg = (editingId ? 'Profile updated.' : 'Profile saved. Use it in any campaign.') + closingNote;
      setNotice(msg);
      toast(editingId ? 'Profile updated.' : 'Profile saved.');
      setForm({ ...EMPTY }); setEditingId(null); setRawSign('');
      await load();
    } catch (err) {
      const msg = humanError(err, 'Could not save this profile.');
      setError(msg);
      toast(msg, true);
    } finally { setBusy(false); }
  }

  async function duplicateProfile(p: CommProfile) {
    setDupBusy(p.id);
    setError('');
    try {
      const supabase = getDashboardClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error('Please log in again.');
      const payload: Record<string, unknown> = {
        user_id: auth.user.id,
        // Every field copied — logo, signature, header/footer,
        // closing, outward settings — except identity and default.
        name: `${p.name || p.organisation || 'Profile'} (copy)`,
        designation: p.designation ?? '',
        organisation: p.organisation ?? '',
        email: p.email ?? '',
        phone: p.phone ?? '',
        address: p.address ?? '',
        header_text: p.header_text ?? '',
        footer_text: p.footer_text ?? '',
        signature_name: p.signature_name ?? '',
        logo_url: p.logo_url ?? '',
        signature_url: p.signature_url ?? '',
        logo_position: p.logo_position ?? 'center',
        logo_size: p.logo_size ?? 'medium',
        outward_prefix: p.outward_prefix ?? '',
        outward_next: p.outward_next ?? 1,
        header_mode: detectMode(p.header_mode, p.header_html, p.header_image_url),
        header_image_url: p.header_image_url ?? '',
        header_html: cleanLetterHtml(p.header_html || ''),
        footer_mode: detectMode(p.footer_mode, p.footer_html, p.footer_image_url),
        footer_image_url: p.footer_image_url ?? '',
        footer_html: cleanLetterHtml(p.footer_html || ''),
        header_layout: p.header_layout ?? 'stacked',
        closing_style: p.closing_style ?? 'letter',
        closing_text: p.closing_text ?? '',
        is_default: false,
        updated_at: new Date().toISOString(),
      };
      let { data: inserted, error: err } = await supabase
        .from('cd_communication_profiles').insert(payload).select('id,name').single();
      if (err && isMissingColumnError(err)) {
        const rest = { ...payload };
        delete rest.closing_style;
        delete rest.closing_text;
        ({ data: inserted, error: err } = await supabase
          .from('cd_communication_profiles').insert(rest).select('id,name').single());
      }
      if (err) throw err;
      if (!inserted) throw new Error('Duplicate was not created. Please try again.');
      await load();
      toast(`Duplicated as “${inserted.name}”. It is not the default — edit it to make changes.`);
    } catch (err) {
      const msg = humanError(err, 'Could not duplicate this profile.');
      setError(msg);
      toast(msg, true);
    } finally {
      setDupBusy('');
    }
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

  async function onBanner(file: File, key: 'header_image_url' | 'footer_image_url') {
    try {
      const url = await imageToDataUrl(file, 1500);
      setForm((f) => ({ ...f, [key]: url }));
    } catch { setError('Could not read that image.'); }
  }

  async function onHtmlFile(file: File, key: 'header_html' | 'footer_html') {
    try {
      const text = await file.text();
      setForm((f) => ({ ...f, [key]: text.slice(0, 60000) }));
    } catch { setError('Could not read that HTML file.'); }
  }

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

  const shown = profiles.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${p.organisation} ${p.name} ${p.designation} ${p.email}`
      .toLowerCase()
      .includes(q);
  });

  return (
    <>
      <h1 className={styles.h1}>Communication Profiles</h1>
      <p className={styles.sub}>
        Your sender identities with logo and signature — edit header and footer inline and see
        exactly how the profile looks on the PDF.
      </p>
      {error && <div className={styles.error}>{error}</div>}
      {notice && <div className={styles.notice}><IconCheck size={16} /><span>{notice}</span></div>}

      {profiles.length > 0 && (
        <div className={styles.searchRow} style={{ marginBottom: 16 }}>
          <div className={styles.field} style={{ flex: '1 1 220px', minWidth: 0, maxWidth: 420, marginBottom: 0 }}>
            <label className={styles.label}>
              <IconSearch size={13} /> Search profiles
            </label>
            <input
              className={styles.input}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by organisation, name or email…"
            />
          </div>
          <span className={`${styles.pill} ${styles.pillNeutral}`} style={{ alignSelf: 'end' }}>
            {shown.length} of {profiles.length}
          </span>
        </div>
      )}

      <div className={styles.grid} style={{ marginBottom: 22 }}>
        {shown.map((p) => (
          <div key={p.id} className={styles.card} style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              {p.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.logo_url} alt="" style={{ width: 46, height: 46, objectFit: 'contain', borderRadius: 10 }} />
              ) : (
                <span className={`${styles.iconBadge} ${styles.iconIndigo}`} style={{ marginBottom: 0 }}>
                  <IconMail size={22} />
                </span>
              )}
              <h3 style={{ margin: 0, minWidth: 0, overflowWrap: 'anywhere' }}>
                {p.organisation || p.name || 'Profile'}{' '}
                {p.is_default && (
                  <span className={`${styles.pill} ${styles.pillSuccess}`}>Default</span>
                )}{' '}
                <span className={`${styles.pill} ${styles.pillNeutral}`}>
                  {p.closing_style === 'notice'
                    ? 'Notice closing'
                    : p.closing_style === 'custom'
                      ? 'Custom closing'
                      : 'Letter closing'}
                </span>
              </h3>
            </div>
            <p className={styles.muted} style={{ margin: '10px 0 4px', overflowWrap: 'anywhere' }}>
              {[p.name, p.designation].filter(Boolean).join(' · ')}
            </p>
            <p className={styles.muted} style={{ margin: '0 0 6px', overflowWrap: 'anywhere' }}>
              {[p.phone, p.email, p.address].filter(Boolean).join(' · ')}
            </p>
            <p className={styles.muted} style={{ margin: '0 0 12px', fontSize: 12.5 }}>
              Created {fmtDate(p.created_at)}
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
                    header_mode: detectMode(p.header_mode, p.header_html, p.header_image_url),
                    header_image_url: p.header_image_url ?? '',
                    header_html: p.header_html ?? '',
                    footer_mode: detectMode(p.footer_mode, p.footer_html, p.footer_image_url),
                    footer_image_url: p.footer_image_url ?? '',
                    footer_html: p.footer_html ?? '',
                    header_layout: p.header_layout ?? 'stacked',
                    closing_style: p.closing_style ?? 'letter',
                    closing_text: p.closing_text ?? '',
                  });
                  setRawSign('');
                  window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
                }}
              >
                <IconEye size={15} /> Edit + preview
              </button>
              <button
                className={`${styles.btnGhost} ${styles.btnSmall}`}
                disabled={dupBusy === p.id}
                onClick={() => duplicateProfile(p)}
              >
                {dupBusy === p.id ? 'Duplicating…' : 'Duplicate'}
              </button>
              <button
                className={`${confirmDelete === p.id ? styles.btnDanger : styles.btnGhost} ${styles.btnSmall}`}
                onClick={() => remove(p.id)}
              >
                <IconTrash /> {confirmDelete === p.id ? 'Tap again to delete' : 'Delete'}
              </button>
            </div>
          </div>
        ))}
        {profiles.length === 0 && (
          <div className={`${styles.card} ${styles.emptyState}`}>
            <BrandLogo size={84} />
            <p style={{ margin: '12px 0 0' }}>
              No profiles yet — create your first sender identity in the form below.
            </p>
          </div>
        )}
        {profiles.length > 0 && shown.length === 0 && (
          <div className={`${styles.card} ${styles.emptyState}`}>
            <BrandLogo size={72} />
            <p style={{ margin: '12px 0 16px' }}>No profile matches “{search}”.</p>
            <button className={styles.btnGhost} onClick={() => setSearch('')}>
              Clear search
            </button>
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
            <input className={styles.input} value={form.organisation} onChange={set('organisation')} placeholder="e.g. Example Company" />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Sender name</label>
            <input className={styles.input} value={form.name} onChange={set('name')} placeholder="e.g. John Smith" />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Designation</label>
            <input className={styles.input} value={form.designation} onChange={set('designation')} placeholder="e.g. Chief Executive Officer" />
          </div>
        </div>
        <div className={styles.row}>
          <div className={styles.field}>
            <label className={styles.label}>Phone</label>
            <input className={styles.input} type="tel" inputMode="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} placeholder="e.g. 9000000001" />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Email</label>
            <input className={styles.input} type="email" inputMode="email" autoComplete="email" value={form.email} onChange={set('email')} placeholder="e.g. office@example.com" />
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
            {form.header_mode === 'manual' ? (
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
            ) : (
              <p className={styles.muted} style={{ margin: '10px 0 0' }}>
                Logo position and size apply only when the header is &ldquo;Write lines
                myself&rdquo; — your ready header already contains its logo.
              </p>
            )}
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

        <div className={styles.field}>
          <label className={styles.label}>Closing style (end of every letter)</label>
          <div className={styles.categoryChips} role="radiogroup" aria-label="Closing style">
            {(
              [
                ['letter', 'Letter — Yours faithfully'],
                ['notice', 'Notice — For organisation + Authorised Signatory'],
                ['custom', 'Custom closing text'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={form.closing_style === value}
                className={`${styles.categoryChip} ${form.closing_style === value ? styles.categoryChipActive : ''}`}
                onClick={() => setForm((f) => ({ ...f, closing_style: value }))}
              >
                {label}
              </button>
            ))}
          </div>
          <p className={styles.muted} style={{ margin: '8px 0 0' }}>
            {form.closing_style === 'notice'
              ? 'Notices do not use “Yours faithfully”. The letter ends with “For ' +
                (form.organisation || 'your organisation') +
                '”, your sign, and “Authorised Signatory”.'
              : form.closing_style === 'custom'
                ? 'Your own closing lines print above the sign, then name, designation and organisation.'
                : 'Classic letter closing: “Yours faithfully,” (भवदीय / आपला विश्वासू in Hindi/Marathi), then sign, name, designation and organisation.'}
          </p>
          {form.closing_style === 'custom' && (
            <textarea
              className={styles.textarea}
              style={{ marginTop: 10 }}
              rows={3}
              value={form.closing_text}
              onChange={set('closing_text')}
              placeholder={'e.g. With warm regards,\nor one line per row'}
              aria-label="Custom closing text"
            />
          )}
        </div>


        <h3 style={{ fontFamily: 'var(--font-jakarta), sans-serif', margin: '22px 0 6px' }}>
          Header &amp; footer design
        </h3>
        <p className={styles.muted} style={{ marginTop: 0 }}>
          Choose one way for the header and one way for the footer. Only that way&apos;s
          options will show. Switching way does not delete what you typed in another way.
        </p>
        {(
          [
            ['header', 'Header (top of letter)'],
            ['footer', 'Footer (bottom of letter)'],
          ] as const
        ).map(([kind, title]) => {
          const mode = kind === 'header' ? form.header_mode : form.footer_mode;
          const img = kind === 'header' ? form.header_image_url : form.footer_image_url;
          const html = kind === 'header' ? form.header_html : form.footer_html;
          const setMode = (m: string) =>
            setForm((f) => ({ ...f, [kind === 'header' ? 'header_mode' : 'footer_mode']: m }));
          return (
            <div key={kind} className={styles.field} style={{ border: '1px solid var(--cd-border)', borderRadius: 16, padding: 16, marginBottom: 14 }}>
              <label className={styles.label}>{title}</label>
              <div
                role="radiogroup"
                aria-label={`How to make the ${kind}`}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit,minmax(min(190px,100%),1fr))',
                  gap: 10, marginBottom: 14,
                }}
              >
                {(
                  [
                    ['manual', 'Write lines myself', `Type the ${kind} line here. We arrange logo and details for you.`],
                    ['html', `Paste ready ${kind}`, `Already have a made ${kind}? Paste it (HTML or text) or upload its .html file. Nothing else to fill.`],
                    ['image', 'Upload image', `Upload a photo/image of your ready letterhead ${kind}. It prints as-is.`],
                  ] as const
                ).map(([m, label, desc]) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={mode === m}
                    onClick={() => setMode(m)}
                    style={{
                      textAlign: 'left', cursor: 'pointer', font: 'inherit',
                      borderRadius: 14, padding: '12px 14px', minHeight: 44,
                      border: mode === m ? '2px solid var(--cd-accent)' : '1.5px solid var(--cd-border)',
                      background: mode === m ? 'var(--cd-accent-soft, #fff7ed)' : 'var(--cd-surface)',
                      color: 'inherit',
                    }}
                  >
                    <strong style={{ display: 'block', fontSize: 14.5 }}>
                      {mode === m ? '● ' : '○ '}{label}
                    </strong>
                    <span className={styles.muted} style={{ display: 'block', fontSize: 12.5, marginTop: 3, lineHeight: 1.45 }}>
                      {desc}
                    </span>
                  </button>
                ))}
              </div>
              {mode === 'manual' && (
                <div className={styles.field}>
                  <label className={styles.label}>
                    {kind === 'header' ? 'Header line' : 'Footer line'}
                  </label>
                  <input
                    className={styles.input}
                    value={kind === 'header' ? form.header_text : form.footer_text}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        [kind === 'header' ? 'header_text' : 'footer_text']: e.target.value,
                      }))
                    }
                    placeholder={
                      kind === 'header'
                        ? 'e.g. Registered Office · CIN · Website'
                        : 'e.g. Thank you for your business · www.example.com'
                    }
                  />
                  <p className={styles.muted} style={{ margin: '6px 0 0' }}>
                    {kind === 'header'
                      ? 'Prints under your organisation name, above the address line.'
                      : 'Prints centred at the bottom of every letter.'}
                  </p>
                </div>
              )}
              {kind === 'header' && mode === 'manual' && (
                <div>
                  <label className={styles.label}>Arrangement</label>
                  <select
                    className={styles.select}
                    value={form.header_layout}
                    onChange={(e) => setForm((f) => ({ ...f, header_layout: e.target.value }))}
                  >
                    <option value="stacked">Logo above, details below (position setting)</option>
                    <option value="logo-left-data-centre">Logo left, details centre (inline)</option>
                    <option value="logo-left-data-right">Logo left, details right (inline)</option>
                    <option value="logo-right-data-left">Logo right, details left (inline)</option>
                    <option value="logo-centre-data-left">Logo centre, details left (inline)</option>
                    <option value="data-only">Details only, no logo</option>
                  </select>
                  <p className={styles.muted} style={{ margin: '6px 0 0' }}>
                    Organisation, header line, address/phone/email arrange as selected. Edit the
                    header/footer lines inline in the paper below.
                  </p>
                </div>
              )}
              {mode === 'image' && (
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    ref={kind === 'header' ? headerImgRef : footerImgRef}
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e) =>
                      e.target.files?.[0] &&
                      onBanner(e.target.files[0], kind === 'header' ? 'header_image_url' : 'footer_image_url')
                    }
                  />
                  <button
                    type="button"
                    className={styles.btnGhost}
                    onClick={() => (kind === 'header' ? headerImgRef : footerImgRef).current?.click()}
                  >
                    <IconUpload size={15} /> {img ? `Change ${kind} image` : `Upload ${kind} image`}
                  </button>
                  {img && (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={img} alt={kind} style={{ height: 44, maxWidth: 'min(260px, 100%)', objectFit: 'contain' }} />
                      <button
                        type="button"
                        className={styles.btnGhost}
                        onClick={() =>
                          setForm((f) => ({ ...f, [kind === 'header' ? 'header_image_url' : 'footer_image_url']: '' }))
                        }
                      >
                        Remove
                      </button>
                    </>
                  )}
                  <p className={styles.muted} style={{ margin: 0, width: '100%' }}>
                    Only this image is used for the {kind} — logo, layout and typed lines are
                    ignored. Prints exactly as uploaded.
                  </p>
                </div>
              )}
              {mode === 'html' && (
                <div>
                  <textarea
                    className={styles.textarea}
                    rows={5}
                    value={html}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, [kind === 'header' ? 'header_html' : 'footer_html']: e.target.value }))
                    }
                    placeholder={`Paste your ready ${kind} here…`}
                  />
                  <input
                    ref={kind === 'header' ? headerHtmlRef : footerHtmlRef}
                    type="file"
                    accept=".html,.htm,text/html"
                    style={{ display: 'none' }}
                    onChange={(e) =>
                      e.target.files?.[0] &&
                      onHtmlFile(e.target.files[0], kind === 'header' ? 'header_html' : 'footer_html')
                    }
                  />
                  <button
                    type="button"
                    className={styles.btnGhost}
                    style={{ marginTop: 8 }}
                    onClick={() => (kind === 'header' ? headerHtmlRef : footerHtmlRef).current?.click()}
                  >
                    <IconUpload size={15} /> Upload .html file
                  </button>
                  <p className={styles.muted} style={{ margin: '6px 0 0' }}>
                    Only this is used for the {kind} — logo, layout and typed lines are ignored.
                    Shows live in the preview below.
                  </p>
                </div>
              )}
            </div>
          );
        })}

        <h3 style={{ fontFamily: 'var(--font-jakarta), sans-serif', margin: '22px 0 6px' }}>
          <IconEye size={17} /> How this profile looks on the PDF
        </h3>
        <p className={styles.muted} style={{ marginTop: 0 }}>
          This preview follows the ways you chose above.
          {form.header_mode === 'manual' || form.footer_mode === 'manual'
            ? ' Typed header/footer lines can also be edited by clicking them inside the paper.'
            : ''}
        </p>
        <div className={styles.letterPreview} key={editingId ?? 'new-profile'}>
          {form.header_mode === 'image' ? (
            form.header_image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={form.header_image_url} alt="Header" style={{ width: '100%', objectFit: 'contain', display: 'block' }} />
            ) : (
              <div style={{ border: '1.5px dashed #fdba74', borderRadius: 10, padding: 18, textAlign: 'center', color: '#9a3412', fontSize: 13.5 }}>
                Upload your ready header image above — it will appear here.
              </div>
            )
          ) : form.header_mode === 'html' ? (
            form.header_html.trim() ? (
              <div dangerouslySetInnerHTML={{ __html: cleanLetterHtml(form.header_html) }} />
            ) : (
              <div style={{ border: '1.5px dashed #fdba74', borderRadius: 10, padding: 18, textAlign: 'center', color: '#9a3412', fontSize: 13.5 }}>
                Paste your ready header above — it will appear here.
              </div>
            )
          ) : form.header_layout !== 'stacked' ? (
            <div
              style={{
                display: 'flex', alignItems: 'center', gap: 16,
                flexDirection: form.header_layout === 'logo-right-data-left' ? 'row-reverse' : 'row',
              }}
            >
              {form.header_layout !== 'data-only' && form.logo_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={form.logo_url}
                  alt="Logo"
                  style={{
                    height: form.logo_size === 'small' ? 40 : form.logo_size === 'large' ? 84 : 58,
                    objectFit: 'contain', flexShrink: 0,
                    marginLeft: form.header_layout === 'logo-centre-data-left' ? 'auto' : 0,
                    marginRight: form.header_layout === 'logo-centre-data-left' ? 'auto' : 0,
                  }}
                />
              )}
              <div
                style={{
                  flex: 1,
                  textAlign:
                    form.header_layout === 'logo-left-data-centre'
                      ? 'center'
                      : form.header_layout === 'logo-left-data-right'
                        ? 'right'
                        : 'left',
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 19, letterSpacing: 0.4, color: '#7c2d12' }}>
                  {form.organisation || 'Your Organisation'}
                </div>
                <div
                  contentEditable
                  suppressContentEditableWarning
                  onBlur={(e) => { const v = (e.currentTarget.textContent ?? '').trim(); setForm((f) => ({ ...f, header_text: v === 'Click to write header line' ? '' : v })); }}
                  style={{ color: '#57534e', fontSize: 12.5, marginTop: 2, outline: '1px dashed #fdba74', borderRadius: 6, padding: '2px 8px', display: 'inline-block', minWidth: 'min(220px, 100%)' }}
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
            </div>
          ) : (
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
                onBlur={(e) => { const v = (e.currentTarget.textContent ?? '').trim(); setForm((f) => ({ ...f, header_text: v === 'Click to write header line' ? '' : v })); }}
                style={{ color: '#57534e', fontSize: 12.5, marginTop: 2, outline: '1px dashed #fdba74', borderRadius: 6, padding: '2px 8px', display: 'inline-block', minWidth: 'min(220px, 100%)' }}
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
          )}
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
          {(() => {
            const closing = resolveClosing(
              {
                ...form,
                signature_name: form.signature_name || form.name || 'Your Name',
                organisation: form.organisation || 'Your Organisation',
              },
              'en'
            );
            if (!closing) return null;
            return (
              <div className={styles.closingBlock}>
                {closing.topLines.map((line, i) => (
                  <div key={i}>{line}</div>
                ))}
                {form.signature_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={form.signature_url} alt="Signature" style={{ height: 54, objectFit: 'contain' }} />
                ) : (
                  <div style={{ height: 44 }} />
                )}
                {closing.bottomLines.map((line, i) => (
                  <div key={i} style={{ fontWeight: line.bold ? 700 : 400 }}>{line.text}</div>
                ))}
              </div>
            );
          })()}
          {form.footer_mode === 'image' ? (
            form.footer_image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={form.footer_image_url} alt="Footer" style={{ width: '100%', objectFit: 'contain', display: 'block', marginTop: 44 }} />
            ) : (
              <div style={{ marginTop: 44, border: '1.5px dashed #fdba74', borderRadius: 10, padding: 14, textAlign: 'center', color: '#9a3412', fontSize: 13.5 }}>
                Upload your ready footer image above — it will appear here.
              </div>
            )
          ) : form.footer_mode === 'html' ? (
            form.footer_html.trim() ? (
              <div style={{ marginTop: 44 }} dangerouslySetInnerHTML={{ __html: cleanLetterHtml(form.footer_html) }} />
            ) : (
              <div style={{ marginTop: 44, border: '1.5px dashed #fdba74', borderRadius: 10, padding: 14, textAlign: 'center', color: '#9a3412', fontSize: 13.5 }}>
                Paste your ready footer above — it will appear here.
              </div>
            )
          ) : (
          <div
            contentEditable
            suppressContentEditableWarning
            onBlur={(e) => { const v = (e.currentTarget.textContent ?? '').trim(); setForm((f) => ({ ...f, footer_text: v === 'Click to write footer line' ? '' : v })); }}
            style={{ marginTop: 44, paddingTop: 8, borderTop: '1px solid #e7e5e4', textAlign: 'center', color: '#78716c', fontSize: 11, outline: '1px dashed #fdba74', borderRadius: 6 }}
            title="Click to edit footer line"
          >
            {form.footer_text || 'Click to write footer line'}
          </div>
          )}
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
