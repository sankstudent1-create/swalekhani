'use client';

/** Public Notices + Press Releases (Phase 10): customers publish
 *  notices/releases to a public page (/notices/[slug]) they can
 *  share on WhatsApp. Free plan: 2 published at a time; Pro and
 *  Business unlimited. No letter credits are charged. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  getDashboardClient, resolveWorkspace, planById,
  type CommProfile,
} from '@/lib/dashboard/client';
import {
  categoriesFor, slugifyNotice, formatNoticeDate, noticeExcerpt,
  NOTICE_LANGS, type NoticeType, type PublicNotice,
} from '@/lib/notices';
import styles from '../dashboard.module.css';
import {
  IconMegaphone, IconNewspaper, IconSearch, IconTrash, IconPencil,
  IconGlobe, IconCheck, IconX,
} from '../icons';
import { ConfirmDialog, toast, humanError, type ConfirmRequest } from '../ui';

const FREE_PUBLISHED_LIMIT = 2;

interface Draft {
  id: string | null;
  type: NoticeType;
  title: string;
  category: string;
  body: string;
  organisation: string;
  profileId: string;
  imageUrl: string;
  lang: string;
  date: string;
  slug: string;
  status: 'draft' | 'published';
}

const emptyDraft = (type: NoticeType): Draft => ({
  id: null, type, title: '',
  category: categoriesFor(type)[type === 'notice' ? 5 : 0],
  body: '', organisation: '', profileId: '', imageUrl: '',
  lang: 'en', date: new Date().toISOString().slice(0, 10),
  slug: '', status: 'draft',
});

const isMissingTable = (err: unknown) =>
  /cd_public_notices|does not exist|schema cache/i.test(
    String((err as { message?: string })?.message ?? err ?? ''));

export default function NoticesPage() {
  const [tab, setTab] = useState<NoticeType>('notice');
  const [items, setItems] = useState<PublicNotice[]>([]);
  const [profiles, setProfiles] = useState<CommProfile[]>([]);
  const [plan, setPlan] = useState('free');
  const [loading, setLoading] = useState(true);
  const [notReady, setNotReady] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState('');
  const [confirmReq, setConfirmReq] = useState<ConfirmRequest | null>(null);
  const [limitPopup, setLimitPopup] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const ownerRef = useRef<string>('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = getDashboardClient();
      const ws = await resolveWorkspace();
      if (!ws) { setLoadError('Please sign in again.'); setLoading(false); return; }
      ownerRef.current = ws.ownerId;
      const [notices, profs, account] = await Promise.all([
        supabase.from('cd_public_notices').select('*')
          .eq('user_id', ws.ownerId)
          .order('notice_date', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase.from('cd_communication_profiles').select('*')
          .eq('user_id', ws.ownerId).order('created_at', { ascending: true }),
        supabase.from('cd_profiles').select('plan').eq('id', ws.ownerId).maybeSingle(),
      ]);
      if (notices.error) {
        if (isMissingTable(notices.error)) setNotReady(true);
        else setLoadError(humanError(notices.error, 'Could not load your notices.'));
      } else {
        setNotReady(false);
        setItems((notices.data as PublicNotice[]) ?? []);
      }
      setProfiles((profs.data as CommProfile[]) ?? []);
      setPlan(String(account.data?.plan || 'free'));
    } catch (err) {
      setLoadError(humanError(err, 'Could not load your notices.'));
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const publishedCount = items.filter((i) => i.status === 'published').length;
  const isFree = planById(plan).id === 'free';

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((i) =>
      i.type === tab &&
      (statusFilter === 'all' || i.status === statusFilter) &&
      (categoryFilter === 'all' || i.category === categoryFilter) &&
      (!q || `${i.title} ${i.category} ${i.organisation} ${i.body}`.toLowerCase().includes(q)));
  }, [items, tab, search, statusFilter, categoryFilter]);

  const counts = useMemo(() => ({
    notice: items.filter((i) => i.type === 'notice').length,
    press: items.filter((i) => i.type === 'press').length,
  }), [items]);

  function startNew() {
    const d = emptyDraft(tab);
    const def = profiles.find((p) => p.is_default) ?? profiles[0];
    if (def) { d.profileId = def.id; d.organisation = def.organisation || def.name || ''; }
    setDraft(d);
  }

  function startEdit(n: PublicNotice) {
    setDraft({
      id: n.id, type: n.type, title: n.title, category: n.category,
      body: n.body, organisation: n.organisation, profileId: n.profile_id || '',
      imageUrl: n.image_url, lang: n.lang || 'en',
      date: String(n.notice_date).slice(0, 10), slug: n.slug, status: n.status,
    });
  }

  function insertMark(before: string, after = '', placeholder = 'text') {
    const ta = bodyRef.current;
    if (!ta || !draft) return;
    const { selectionStart: s, selectionEnd: e, value } = ta;
    const selected = value.slice(s, e) || placeholder;
    const next = value.slice(0, s) + before + selected + after + value.slice(e);
    setDraft({ ...draft, body: next });
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(s + before.length, s + before.length + selected.length);
    });
  }

  async function onImage(file: File | undefined) {
    if (!file || !draft) return;
    if (!file.type.startsWith('image/')) { toast('Choose an image file (JPG or PNG).', true); return; }
    if (file.size > 8 * 1024 * 1024) { toast('Image is too large — keep it under 8 MB.', true); return; }
    try {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bmp.width * scale);
      canvas.height = Math.round(bmp.height * scale);
      canvas.getContext('2d')?.drawImage(bmp, 0, 0, canvas.width, canvas.height);
      setDraft({ ...draft, imageUrl: canvas.toDataURL('image/jpeg', 0.82) });
      toast('Image attached.');
    } catch {
      toast('Could not read that image. Try another file.', true);
    }
  }

  async function save(publish: boolean) {
    if (!draft) return;
    if (!draft.title.trim()) { toast('Give it a title first.', true); return; }
    if (!draft.body.trim()) { toast('Write the notice text first.', true); return; }
    const alreadyPublished = draft.id
      ? items.find((i) => i.id === draft.id)?.status === 'published'
      : false;
    if (publish && isFree && !alreadyPublished && publishedCount >= FREE_PUBLISHED_LIMIT) {
      setLimitPopup(true);
      return;
    }
    setBusy('save');
    const supabase = getDashboardClient();
    const payload = {
      user_id: ownerRef.current,
      type: draft.type,
      title: draft.title.trim(),
      category: draft.category,
      body: draft.body.trim(),
      organisation: draft.organisation.trim(),
      profile_id: draft.profileId || null,
      image_url: draft.imageUrl,
      lang: draft.lang,
      notice_date: draft.date || new Date().toISOString().slice(0, 10),
      slug: draft.slug || slugifyNotice(draft.title),
      status: publish ? 'published' : 'draft',
      published_at: publish ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    };
    try {
      let error: unknown = null;
      if (draft.id) {
        ({ error } = await supabase.from('cd_public_notices')
          .update(payload).eq('id', draft.id).eq('user_id', ownerRef.current));
      } else {
        ({ error } = await supabase.from('cd_public_notices').insert(payload));
      }
      if (error) {
        if (isMissingTable(error)) {
          setNotReady(true);
          toast('Public Notice is being set up — please try again shortly.', true);
        } else toast(humanError(error, 'Could not save. Please try again.'), true);
        return;
      }
      toast(publish
        ? `${draft.type === 'press' ? 'Press release' : 'Notice'} published — share link is ready.`
        : 'Saved as draft.');
      setDraft(null);
      await load();
    } finally {
      setBusy('');
    }
  }

  async function togglePublish(n: PublicNotice) {
    const publish = n.status !== 'published';
    if (publish && isFree && publishedCount >= FREE_PUBLISHED_LIMIT) {
      setLimitPopup(true);
      return;
    }
    setBusy(`pub-${n.id}`);
    const { error } = await getDashboardClient()
      .from('cd_public_notices')
      .update({
        status: publish ? 'published' : 'draft',
        published_at: publish ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', n.id).eq('user_id', ownerRef.current);
    setBusy('');
    if (error) { toast(humanError(error, 'Could not update. Please try again.'), true); return; }
    toast(publish ? 'Published — now visible on the public page.' : 'Unpublished — hidden from the public page.');
    await load();
  }

  function remove(n: PublicNotice) {
    setConfirmReq({
      title: `Delete this ${n.type === 'press' ? 'press release' : 'notice'}?`,
      body: `“${n.title}” will be deleted permanently and its public link will stop working.`,
      confirmLabel: 'Delete',
      danger: true,
      onConfirm: async () => {
        const { error } = await getDashboardClient()
          .from('cd_public_notices').delete()
          .eq('id', n.id).eq('user_id', ownerRef.current);
        if (error) { toast(humanError(error, 'Could not delete. Please try again.'), true); return; }
        toast('Deleted.');
        await load();
      },
    });
  }

  async function copyLink(n: PublicNotice) {
    const url = `${window.location.origin}/notices/${n.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      toast('Share link copied.');
    } catch {
      toast(`Copy this link: ${url}`, true);
    }
  }

  const tabBtn = (type: NoticeType, label: string, Icon: typeof IconMegaphone) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === type}
      onClick={() => { setTab(type); setCategoryFilter('all'); }}
      className={tab === type ? styles.btn : styles.btnGhost}
      style={{ flex: '1 1 160px', minHeight: 48 }}
    >
      <Icon size={17} /> {label} ({counts[type]})
    </button>
  );

  return (
    <div>
      <h1 className={styles.h1}>Public Notice</h1>
      <p className={styles.sub}>
        Publish public notices and press releases on your own shareable page.
        Send the link on WhatsApp or print it — no letter credits are charged.
        {isFree && <> Free plan: {publishedCount}/{FREE_PUBLISHED_LIMIT} published.</>}
      </p>

      {notReady && (
        <div className={styles.error} role="alert">
          Public Notice is being set up on the server. Your drafts cannot be
          saved yet — please try again shortly.
        </div>
      )}
      {loadError && !notReady && (
        <div className={styles.error} role="alert">
          {loadError}{' '}
          <button type="button" className={styles.btnGhost} onClick={load}>Retry</button>
        </div>
      )}

      <div role="tablist" aria-label="Notice type"
        style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
        {tabBtn('notice', 'Public Notices', IconMegaphone)}
        {tabBtn('press', 'Press Releases', IconNewspaper)}
      </div>

      {!draft && (
        <>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
            <div className={styles.field} style={{ flex: '2 1 200px', marginBottom: 0 }}>
              <label className={styles.label} htmlFor="notice-search">Search</label>
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: 12, top: 13, color: 'var(--cd-muted)' }}>
                  <IconSearch size={16} />
                </span>
                <input id="notice-search" className={styles.input} style={{ paddingLeft: 36 }}
                  placeholder="Title, category, organisation…"
                  value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
            </div>
            <div className={styles.field} style={{ flex: '1 1 140px', marginBottom: 0 }}>
              <label className={styles.label} htmlFor="notice-cat">Category</label>
              <select id="notice-cat" className={styles.select} value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}>
                <option value="all">All categories</option>
                {categoriesFor(tab).map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className={styles.field} style={{ flex: '1 1 130px', marginBottom: 0 }}>
              <label className={styles.label} htmlFor="notice-status">Status</label>
              <select id="notice-status" className={styles.select} value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}>
                <option value="all">All</option>
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>
            <button type="button" className={styles.btn} onClick={startNew}
              style={{ alignSelf: 'end', minHeight: 48, flex: '1 1 180px' }}>
              {tab === 'press' ? <IconNewspaper size={16} /> : <IconMegaphone size={16} />}
              New {tab === 'press' ? 'press release' : 'notice'}
            </button>
          </div>

          {loading ? (
            <div className={styles.card} aria-busy="true">Loading…</div>
          ) : visible.length === 0 ? (
            <div className={`${styles.card} ${styles.emptyState}`}>
              <div className={`${styles.iconBadge} ${styles.iconOrange}`}>
                {tab === 'press' ? <IconNewspaper size={24} /> : <IconMegaphone size={24} />}
              </div>
              <h3 style={{ margin: '0 0 6px' }}>
                No {tab === 'press' ? 'press releases' : 'public notices'} yet
              </h3>
              <p style={{ margin: 0 }}>
                {tab === 'press'
                  ? 'Announce an achievement, event or statement — publish once, share everywhere.'
                  : 'Auction, tender, AGM, recruitment — publish once and share the link with everyone.'}
              </p>
            </div>
          ) : (
            <div className={styles.grid}>
              {visible.map((n) => (
                <article key={n.id} className={styles.card}
                  style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {n.image_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={n.image_url} alt="" style={{
                      width: '100%', height: 130, objectFit: 'cover', borderRadius: 12,
                    }} />
                  )}
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span className={styles.badge}>{n.category}</span>
                    <span className={styles.badge} style={n.status === 'published'
                      ? { background: '#dcfce7', color: '#166534' }
                      : { background: '#fef3c7', color: '#92400e' }}>
                      {n.status === 'published' ? 'Published' : 'Draft'}
                    </span>
                    <span style={{ fontSize: 12, color: 'var(--cd-muted)' }}>
                      {formatNoticeDate(n.notice_date)}
                    </span>
                  </div>
                  <h3 style={{ margin: 0, fontSize: 16.5, lineHeight: 1.35 }}>{n.title}</h3>
                  {n.organisation && (
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--cd-muted)' }}>
                      {n.organisation}
                    </div>
                  )}
                  <p style={{ margin: 0, fontSize: 13.5, color: 'var(--cd-muted)', lineHeight: 1.55, flex: 1 }}>
                    {noticeExcerpt(n.body, 130)}
                  </p>
                  {n.status === 'published' && (
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <a className={`${styles.btnGhost} ${styles.btnSmall}`}
                        href={`/notices/${n.slug}`} target="_blank" rel="noreferrer">
                        <IconGlobe size={14} /> View page
                      </a>
                      <button type="button" className={`${styles.btnGhost} ${styles.btnSmall}`}
                        onClick={() => copyLink(n)}>Copy link</button>
                      <a className={`${styles.btnGhost} ${styles.btnSmall}`}
                        href={`https://wa.me/?text=${encodeURIComponent(`${n.title}\n${typeof window !== 'undefined' ? window.location.origin : ''}/notices/${n.slug}`)}`}
                        target="_blank" rel="noreferrer">WhatsApp</a>
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button type="button" className={`${styles.btnGhost} ${styles.btnSmall}`}
                      onClick={() => startEdit(n)}>
                      <IconPencil size={14} /> Edit
                    </button>
                    <button type="button" className={`${styles.btnGhost} ${styles.btnSmall}`}
                      disabled={busy === `pub-${n.id}`} onClick={() => togglePublish(n)}>
                      {n.status === 'published' ? 'Unpublish' : 'Publish'}
                    </button>
                    <button type="button" className={`${styles.btnGhost} ${styles.btnSmall}`}
                      onClick={() => remove(n)} aria-label={`Delete ${n.title}`}>
                      <IconTrash size={14} /> Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {draft && (
        <div className={styles.card} style={{ maxWidth: 820 }}>
          <h2 style={{ margin: '0 0 4px', fontSize: 20 }}>
            {draft.id ? 'Edit' : 'New'} {draft.type === 'press' ? 'press release' : 'public notice'}
          </h2>
          <p style={{ margin: '0 0 18px', color: 'var(--cd-muted)', fontSize: 13.5 }}>
            {draft.status === 'published'
              ? 'This is live on the public page. Saving updates it instantly.'
              : 'Save as draft first, or publish straight away to get your share link.'}
          </p>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="n-title">Title *</label>
            <input id="n-title" className={styles.input} value={draft.title}
              placeholder={draft.type === 'press'
                ? 'e.g. Our society crosses 5,000 members'
                : 'e.g. Public auction of pledged gold ornaments'}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          </div>

          <div className={styles.row}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="n-cat">Category</label>
              <select id="n-cat" className={styles.select} value={draft.category}
                onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
                {categoriesFor(draft.type).map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="n-date">Date</label>
              <input id="n-date" type="date" className={styles.input} value={draft.date}
                onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="n-lang">Language</label>
              <select id="n-lang" className={styles.select} value={draft.lang}
                onChange={(e) => setDraft({ ...draft, lang: e.target.value })}>
                {NOTICE_LANGS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
              </select>
            </div>
          </div>

          <div className={styles.row}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="n-profile">Organisation (from sender profile)</label>
              <select id="n-profile" className={styles.select} value={draft.profileId}
                onChange={(e) => {
                  const p = profiles.find((x) => x.id === e.target.value);
                  setDraft({
                    ...draft, profileId: e.target.value,
                    organisation: p ? (p.organisation || p.name || draft.organisation) : draft.organisation,
                  });
                }}>
                <option value="">Type manually below</option>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>{p.organisation || p.name}</option>
                ))}
              </select>
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="n-org">Organisation name shown</label>
              <input id="n-org" className={styles.input} value={draft.organisation}
                placeholder="e.g. Shree Ganesh Urban Credit Society"
                onChange={(e) => setDraft({ ...draft, organisation: e.target.value })} />
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="n-body">Text *</label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
              <button type="button" className={`${styles.btnGhost} ${styles.btnSmall}`}
                onClick={() => insertMark('**', '**', 'bold text')}><strong>B</strong></button>
              <button type="button" className={`${styles.btnGhost} ${styles.btnSmall}`}
                onClick={() => insertMark('*', '*', 'italic text')}><em>I</em></button>
              <button type="button" className={`${styles.btnGhost} ${styles.btnSmall}`}
                onClick={() => insertMark('## ', '', 'Heading')}>Heading</button>
              <button type="button" className={`${styles.btnGhost} ${styles.btnSmall}`}
                onClick={() => insertMark('- ', '', 'List point')}>• List point</button>
            </div>
            <textarea id="n-body" ref={bodyRef} className={styles.textarea} rows={10}
              value={draft.body}
              placeholder={'Write the full notice here.\n\nUse **bold** for important lines, ## for headings and - for list points.'}
              onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="n-image">Photo / poster (optional)</label>
            {draft.imageUrl ? (
              <div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={draft.imageUrl} alt="" style={{
                  width: '100%', maxHeight: 220, objectFit: 'cover', borderRadius: 12, marginBottom: 8,
                }} />
                <button type="button" className={`${styles.btnGhost} ${styles.btnSmall}`}
                  onClick={() => setDraft({ ...draft, imageUrl: '' })}>
                  <IconX size={14} /> Remove image
                </button>
              </div>
            ) : (
              <input id="n-image" type="file" accept="image/*" className={styles.input}
                onChange={(e) => onImage(e.target.files?.[0])} />
            )}
          </div>

          {draft.slug && (
            <p style={{ fontSize: 13, color: 'var(--cd-muted)', wordBreak: 'break-all' }}>
              Public link: <strong>/notices/{draft.slug}</strong>
            </p>
          )}

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 8 }}>
            <button type="button" className={styles.btn} disabled={busy === 'save'}
              onClick={() => save(true)} style={{ flex: '1 1 180px', minHeight: 48 }}>
              <IconCheck size={16} /> {draft.status === 'published' ? 'Save & keep published' : 'Publish now'}
            </button>
            <button type="button" className={styles.btnGhost} disabled={busy === 'save'}
              onClick={() => save(false)} style={{ flex: '1 1 150px', minHeight: 48 }}>
              Save as draft
            </button>
            <button type="button" className={styles.btnGhost} disabled={busy === 'save'}
              onClick={() => setDraft(null)} style={{ flex: '1 1 110px', minHeight: 48 }}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {limitPopup && (
        <div className={styles.modalOverlay} role="dialog" aria-modal="true"
          aria-label="Free plan limit reached">
          <div className={styles.modalCard}>
            <h2>Free plan limit reached</h2>
            <p style={{ color: 'var(--cd-muted)', lineHeight: 1.6 }}>
              The Free plan keeps {FREE_PUBLISHED_LIMIT} notices / press releases
              published at a time. Unpublish an older one, or upgrade to Pro for
              unlimited publishing.
            </p>
            <div className={styles.modalActions}>
              <Link href="/dashboard/plan" className={styles.btn}>See Pro plan</Link>
              <button type="button" className={styles.btnGhost}
                onClick={() => setLimitPopup(false)}>Not now</button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog request={confirmReq} onClose={() => setConfirmReq(null)} />
    </div>
  );
}
