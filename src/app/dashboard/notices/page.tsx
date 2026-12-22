'use client';

/** Public Notices + Press Releases (Phase 10): customers publish
 *  notices/releases to a public page (/notices/[slug]) they can
 *  share on WhatsApp. Six types (notice / press / advisory /
 *  statement / circular / announcement), four sheet designs with an
 *  accent colour. Free plan: 2 published at a time; Pro and
 *  Business unlimited. No letter credits are charged. */
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import {
  getDashboardClient, resolveWorkspace, planById, dashboardApi,
  type CommProfile, type LetterTemplate,
} from '@/lib/dashboard/client';
import {
  categoriesFor, slugifyNotice, formatNoticeDate, noticeExcerpt,
  noticeLanguages, NOTICE_LANGS, NOTICE_TYPES, NOTICE_STYLES, NOTICE_ACCENTS,
  NOTICE_FONTS, defaultFontFor, isNoticeFont,
  type NoticeType, type NoticeStyle, type NoticeFontPreset, type PublicNotice,
  type NoticeLetterhead, type NoticeTranslation,
} from '@/lib/notices';
import { templatesFor, type NoticeTemplate } from '@/lib/notice-templates';
import {
  buildNoticeHtml, buildNoticeDocx, buildNoticePosterSvg, svgToPngBlob,
  embedNoticePosterFonts,
  qrPngBlob, downloadBlob, noticeFileBase,
} from '@/lib/notice-export';
import { qrSvg } from '@/lib/qr';
import NoticeSheet from '@/components/notices/NoticeSheet';
import styles from '../dashboard.module.css';
import {
  IconMegaphone, IconNewspaper, IconSearch, IconTrash, IconPencil,
  IconGlobe, IconCheck, IconX, IconSparkles, IconPrinter, IconLayers,
  IconAlert, IconShieldStar, IconMail, IconRocket,
} from '../icons';
import { ConfirmDialog, toast, humanError, type ConfirmRequest } from '../ui';

const FREE_PUBLISHED_LIMIT = 2;

/* ── Six publication types + four sheet designs (Phase 13) ──────
   Canonical order/defaults live here so the UI is complete even
   before the core NOTICE_TYPES / NOTICE_STYLES lists land; labels
   and descriptions from those exports overlay these defaults. */
interface TypeMeta {
  id: NoticeType; label: string; plural: string; hint: string;
  defaultStyle: NoticeStyle; defaultAccent: string;
  titleLabel: string; subjectLabel: string; detailsLabel: string;
  noLabel: string; contactLabel: string; aiPlaceholder: string;
  emptyHint: string; templateCategory: string;
}
const TYPE_META: TypeMeta[] = [
  {
    id: 'notice', label: 'Public Notice', plural: 'Public Notices',
    hint: 'Auction, tender, AGM, recruitment — the SBI-style bank notice.',
    defaultStyle: 'bank-classic', defaultAccent: '#22409a',
    titleLabel: 'Title', subjectLabel: 'Subject',
    detailsLabel: 'Notice details', noLabel: 'Notice No.',
    contactLabel: 'Contact name', templateCategory: 'Public Notice',
    aiPlaceholder: 'e.g. Gold auction notice, last date 30 Dec, contact loan department',
    emptyHint: 'Auction, tender, AGM, recruitment — publish once and share the link with everyone.',
  },
  {
    id: 'press', label: 'Press Release', plural: 'Press Releases',
    hint: 'Achievement, event or launch for newspapers and media.',
    defaultStyle: 'letterhead-press', defaultAccent: '#c2410c',
    titleLabel: 'Headline', subjectLabel: 'Sub-headline',
    detailsLabel: 'Release details', noLabel: 'Release No.',
    contactLabel: 'Media contact name', templateCategory: 'Press Release',
    aiPlaceholder: 'e.g. Our society completed 25 years, 5,000 members, programme on Sunday',
    emptyHint: 'Announce an achievement, event or launch — publish once, share everywhere.',
  },
  {
    id: 'advisory', label: 'Advisory', plural: 'Advisories',
    hint: 'Safety / fraud / service advisory with numbered instructions.',
    defaultStyle: 'framed', defaultAccent: '#b91c1c',
    titleLabel: 'Advisory title', subjectLabel: 'Subject — who it applies to',
    detailsLabel: 'Advisory details', noLabel: 'Advisory No.',
    contactLabel: 'Helpline contact name', templateCategory: 'Advisory',
    aiPlaceholder: 'e.g. Fraud calls asking OTP — bank never asks OTP, report on helpline',
    emptyHint: 'Warn customers about fraud, branch closure or service changes — clear numbered steps and a helpline.',
  },
  {
    id: 'statement', label: 'Statement', plural: 'Statements',
    hint: 'Official position on an issue — the MEA-style statement.',
    defaultStyle: 'framed', defaultAccent: '#0b2c4a',
    titleLabel: 'Statement title', subjectLabel: 'Subject — one-line summary',
    detailsLabel: 'Statement details', noLabel: 'Statement No.',
    contactLabel: 'Contact name', templateCategory: 'Statement',
    aiPlaceholder: 'e.g. Clarify rumour about branch shifting — branch stays, services normal',
    emptyHint: 'State your official position clearly when rumours or questions need one calm answer.',
  },
  {
    id: 'circular', label: 'Circular', plural: 'Circulars',
    hint: 'Internal instructions to branches, staff or members.',
    defaultStyle: 'bank-classic', defaultAccent: '#004c8f',
    titleLabel: 'Circular title', subjectLabel: 'Subject',
    detailsLabel: 'Circular details', noLabel: 'Circular / Ref. No.',
    contactLabel: 'Issuing office contact', templateCategory: 'Circular',
    aiPlaceholder: 'e.g. New KYC form from 1 Jan for all branches, old form stops',
    emptyHint: 'Send one clear instruction — reference number, who it is to, effective date, action required.',
  },
  {
    id: 'announcement', label: 'Announcement', plural: 'Announcements',
    hint: 'New scheme, branch, timings or offer for customers.',
    defaultStyle: 'poster-card', defaultAccent: '#0f766e',
    titleLabel: 'Headline', subjectLabel: 'Sub-headline',
    detailsLabel: 'Announcement details', noLabel: 'Announcement No.',
    contactLabel: 'Contact name', templateCategory: 'Announcement',
    aiPlaceholder: 'e.g. New evening counter 4-7 pm from Monday for senior citizens',
    emptyHint: 'Announce a new scheme, counter, branch or timing — headline first, steps to avail.',
  },
];

interface StyleMeta { id: NoticeStyle; label: string; hint: string }
const STYLE_META: StyleMeta[] = [
  { id: 'bank-classic', label: 'Bank Classic', hint: 'SBI-style notice — centred heading, formal rules' },
  { id: 'letterhead-press', label: 'Letterhead Press', hint: 'BOB-style release on your letterhead' },
  { id: 'poster-card', label: 'Poster Card', hint: 'Accent banner card — notice-board / WhatsApp' },
  { id: 'framed', label: 'Framed Official', hint: 'HDFC / MEA-style ruled frame, statement date bar' },
];

/** Overlay label/description from a core export list, whatever its
 *  entry shape (string, {id|value|type|style,label|name,...} or a
 *  record keyed by id). Unknown shapes simply keep local defaults. */
function overlayLabels<T extends { id: string; label: string; hint: string }>(
  base: T[], raw: unknown,
): T[] {
  const found = new Map<string, { label?: string; hint?: string }>();
  const take = (id: unknown, v: unknown) => {
    if (typeof id !== 'string') return;
    if (typeof v === 'string') { found.set(id, { label: v }); return; }
    if (v && typeof v === 'object') {
      const o = v as Record<string, unknown>;
      const label = [o.label, o.name, o.title].find((x) => typeof x === 'string');
      const hint = [o.description, o.hint, o.desc].find((x) => typeof x === 'string');
      found.set(id, { label: label as string | undefined, hint: hint as string | undefined });
    }
  };
  if (Array.isArray(raw)) {
    raw.forEach((e) => {
      if (typeof e === 'string') take(e, e);
      else if (e && typeof e === 'object') {
        const o = e as Record<string, unknown>;
        take(o.id ?? o.value ?? o.type ?? o.style ?? o.key, o);
      }
    });
  } else if (raw && typeof raw === 'object') {
    Object.entries(raw as Record<string, unknown>).forEach(([k, v]) => take(k, v));
  }
  return base.map((m) => {
    const o = found.get(m.id);
    return o ? { ...m, label: o.label || m.label, hint: o.hint || m.hint } : m;
  });
}

const TYPES = overlayLabels(TYPE_META, NOTICE_TYPES as unknown);
const STYLES = overlayLabels(STYLE_META, NOTICE_STYLES as unknown);
const typeMeta = (t: NoticeType): TypeMeta =>
  TYPES.find((m) => m.id === t) ?? TYPES[0];
const styleMeta = (st: string): StyleMeta =>
  STYLES.find((m) => m.id === st) ?? STYLES[0];
const isStyle = (v: unknown): v is NoticeStyle =>
  STYLES.some((m) => m.id === v);
const safeAccent = (v: string, fallback: string) =>
  (/^#[0-9a-fA-F]{6}$/.test(v.trim()) ? v.trim().toLowerCase() : fallback);

const ACCENT_PRESETS: { name: string; value: string }[] = [
  ...NOTICE_ACCENTS.map((a) => ({ name: a.label, value: a.value })),
  { name: 'SBI Blue', value: '#22409a' },
  { name: 'HDFC Blue', value: '#004c8f' },
  { name: 'MEA Navy', value: '#0b2c4a' },
  { name: 'Alert Red', value: '#b91c1c' },
].filter((preset, i, all) =>
  all.findIndex((x) => x.value === preset.value) === i);

const TYPE_ICONS: Record<NoticeType, typeof IconMegaphone> = {
  notice: IconMegaphone, press: IconNewspaper, advisory: IconAlert,
  statement: IconShieldStar, circular: IconMail, announcement: IconRocket,
};

/** Tiny sheet mock for the design picker — same accent the real
 *  NoticeSheet preview (right) will use, so the choice is honest. */
function StyleMiniPreview({ style, accent }: { style: NoticeStyle; accent: string }) {
  const line = (w: string, h = 5, bg = '#d8dee6', margin = '0 auto 5px') => (
    <div style={{ width: w, height: h, borderRadius: 3, background: bg, margin }} />
  );
  const sheet: CSSProperties = {
    height: 92, borderRadius: 8, background: '#fff', overflow: 'hidden',
    border: '1px solid #e5e0d5', boxSizing: 'border-box', position: 'relative',
  };
  if (style === 'poster-card') {
    return (
      <div style={{ ...sheet, background: '#f6f3ec', padding: 7 }}>
        <div style={{
          background: accent, borderRadius: 6, padding: '7px 8px', marginBottom: 6,
        }}>
          {line('72%', 7, 'rgba(255,255,255,0.95)', '0 auto 4px')}
          {line('48%', 5, 'rgba(255,255,255,0.65)', '0 auto')}
        </div>
        <div style={{ background: '#fff', borderRadius: 6, padding: '7px 8px' }}>
          {line('100%')}{line('88%')}{line('60%', 5, '#d8dee6', '0 auto 0')}
        </div>
      </div>
    );
  }
  if (style === 'framed') {
    return (
      <div style={{ ...sheet, padding: 5 }}>
        <div style={{
          border: `2px solid ${accent}`, outline: `1px solid ${accent}`,
          outlineOffset: 2, height: '100%', boxSizing: 'border-box',
          padding: '8px 8px 4px',
        }}>
          {line('58%', 7, accent, '0 auto 5px')}
          <div style={{
            background: accent, opacity: 0.16, height: 9, borderRadius: 3,
            margin: '0 0 6px',
          }} />
          {line('100%')}{line('86%')}{line('64%', 5, '#d8dee6', '0 auto 0')}
        </div>
      </div>
    );
  }
  if (style === 'letterhead-press') {
    return (
      <div style={{ ...sheet, padding: '9px 10px' }}>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 6 }}>
          <div style={{
            width: 16, height: 16, borderRadius: '50%', background: accent, flexShrink: 0,
          }} />
          <div style={{ flex: 1 }}>
            {line('78%', 6, '#9aa5b1', '0 0 4px')}
            {line('52%', 4, '#ccd3dc', '0')}
          </div>
        </div>
        <div style={{ height: 2.5, background: accent, borderRadius: 2, marginBottom: 7 }} />
        {line('84%', 8, '#4b5563', '0 0 6px')}
        {line('100%', 5, '#d8dee6', '0 0 5px')}
        {line('92%', 5, '#d8dee6', '0 0 5px')}
        {line('58%', 5, '#d8dee6', '0')}
      </div>
    );
  }
  /* bank-classic */
  return (
    <div style={{ ...sheet, padding: '9px 10px' }}>
      <div style={{
        position: 'absolute', top: 0, right: 0, width: 26, height: 26,
        background: accent, borderBottomLeftRadius: 26, opacity: 0.9,
      }} />
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 7 }}>
        <div style={{
          width: 15, height: 15, borderRadius: 4, background: accent, flexShrink: 0,
        }} />
        {line('56%', 6, '#9aa5b1', '0')}
      </div>
      {line('52%', 8, accent, '0 auto 4px')}
      <div style={{ borderTop: `2px solid ${accent}`, borderBottom: `1px solid ${accent}`, height: 2, margin: '0 0 7px' }} />
      {line('100%')}{line('94%')}{line('70%', 5, '#d8dee6', '0 auto 0')}
    </div>
  );
}

interface Draft {
  id: string | null;
  type: NoticeType;
  title: string;
  subject: string;
  category: string;
  body: string;
  organisation: string;
  profileId: string;
  imageUrl: string;
  lang: string;
  date: string;
  slug: string;
  status: 'draft' | 'published';
  /* Phase 12 structured fields */
  noticeNo: string;
  place: string;
  issuingAuthority: string;
  validTill: string;
  signatoryName: string;
  signatoryDesignation: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  boilerplate: string;
  quote: string;
  quoteBy: string;
  releaseLine: string;
  /* Phase 13 design */
  designStyle: NoticeStyle;
  accentColor: string;
  /* Phase 14 typography */
  fontPreset: NoticeFontPreset;
  headingFont: NoticeFontPreset | '';
  fontScale: number;
  lineHeight: number; // 0 = preset default
  headingWeight: number;
  translations: Record<string, NoticeTranslation>;
}

const defaultCategory = (type: NoticeType): string => {
  const cats = categoriesFor(type);
  return (type === 'notice' ? cats[5] : cats[0]) ?? cats[0] ?? 'General';
};

const emptyDraft = (type: NoticeType): Draft => ({
  id: null, type, title: '', subject: '',
  category: defaultCategory(type),
  body: '', organisation: '', profileId: '', imageUrl: '',
  lang: 'en', date: new Date().toISOString().slice(0, 10),
  slug: '', status: 'draft',
  noticeNo: '', place: '', issuingAuthority: '', validTill: '',
  signatoryName: '', signatoryDesignation: '',
  contactName: '', contactPhone: '', contactEmail: '',
  boilerplate: '', quote: '', quoteBy: '', releaseLine: '',
  designStyle: typeMeta(type).defaultStyle,
  accentColor: typeMeta(type).defaultAccent,
  fontPreset: defaultFontFor(typeMeta(type).defaultStyle),
  headingFont: '', fontScale: 1, lineHeight: 0, headingWeight: 800,
  translations: {},
});

/** Columns added by dashboard-phase12-notices-pro.sql; stripped and
 *  retried when the migration has not run yet. */
/** Phase-13 design columns; stripped first on a schema error so a
 *  pre-migration save still keeps every Phase-12 field. */
const DESIGN_KEYS = ['design_style', 'accent_color', 'font_preset',
  'heading_font', 'font_scale', 'line_height', 'heading_weight'] as const;

const PHASE12_KEYS = [
  'notice_no', 'place', 'issuing_authority', 'subject', 'valid_till',
  'signatory_name', 'signatory_designation', 'contact_name',
  'contact_phone', 'contact_email', 'boilerplate', 'quote',
  'quote_by', 'release_line', 'translations',
] as const;

const langLabel = (id: string) =>
  NOTICE_LANGS.find((l) => l.id === id)?.label ?? id;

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
  const [templates, setTemplates] = useState<LetterTemplate[]>([]);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiBusy, setAiBusy] = useState('');
  const [activeLang, setActiveLang] = useState('en');
  const [showPreview, setShowPreview] = useState(true);
  const [exportBusy, setExportBusy] = useState('');
  const [guided, setGuided] = useState<NoticeTemplate | null>(null);
  const [autosavedAt, setAutosavedAt] = useState('');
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
      const tpl = await supabase.from('cd_templates').select('*')
        .eq('owner_id', ws.ownerId)
        .in('category', TYPES.map((t) => t.templateCategory))
        .order('updated_at', { ascending: false });
      setTemplates((tpl.data as LetterTemplate[]) ?? []);
      setPlan(String(account.data?.plan || 'free'));
    } catch (err) {
      setLoadError(humanError(err, 'Could not load your notices.'));
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  // Autosave the open draft on this device (indicator below editor).
  useEffect(() => {
    if (!draft || (!draft.title.trim() && !draft.body.trim())) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem('cd-notice-autosave', JSON.stringify(draft));
        setAutosavedAt(new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }));
      } catch { /* storage full/blocked: manual save still works */ }
    }, 1200);
    return () => clearTimeout(t);
  }, [draft]);

  const publishedCount = items.filter((i) => i.status === 'published').length;
  const isFree = planById(plan).id === 'free';

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((i) =>
      i.type === tab &&
      (statusFilter === 'all' || i.status === statusFilter) &&
      (categoryFilter === 'all' || i.category === categoryFilter) &&
      (!q || `${i.title} ${i.category} ${i.organisation} ${typeMeta(i.type).label} ${styleMeta(String(i.design_style || '')).label} ${i.body}`.toLowerCase().includes(q)));
  }, [items, tab, search, statusFilter, categoryFilter]);

  const counts = useMemo(() => Object.fromEntries(
    TYPES.map((t) => [t.id, items.filter((i) => i.type === t.id).length]),
  ) as Record<NoticeType, number>, [items]);

  function startNew() {
    try {
      const saved = localStorage.getItem('cd-notice-autosave');
      if (saved) {
        const d = JSON.parse(saved) as Draft;
        if (d && d.type === tab && (d.title.trim() || d.body.trim())) {
          const restored = { ...emptyDraft(tab), ...d };
          if (!isStyle(restored.designStyle)) {
            restored.designStyle = typeMeta(tab).defaultStyle;
          }
          restored.accentColor = safeAccent(
            String(restored.accentColor || ''), typeMeta(tab).defaultAccent);
          if (!isNoticeFont(restored.fontPreset)) {
            restored.fontPreset = defaultFontFor(restored.designStyle);
          }
          if (restored.headingFont && !isNoticeFont(restored.headingFont)) {
            restored.headingFont = '';
          }
          setDraft(restored);
          setActiveLang(restored.lang || 'en');
          toast('Restored your autosaved draft.');
          return;
        }
      }
    } catch { /* ignore */ }
    const d = emptyDraft(tab);
    const def = profiles.find((p) => p.is_default) ?? profiles[0];
    if (def) { d.profileId = def.id; d.organisation = def.organisation || def.name || ''; }
    setDraft(d);
    setActiveLang(d.lang);
    setGuided(null);
  }

  function startEdit(n: PublicNotice) {
    setDraft({
      ...emptyDraft(n.type),
      id: n.id, type: n.type, title: n.title, subject: n.subject || '',
      category: n.category,
      body: n.body, organisation: n.organisation, profileId: n.profile_id || '',
      imageUrl: n.image_url, lang: n.lang || 'en',
      date: String(n.notice_date).slice(0, 10), slug: n.slug, status: n.status,
      noticeNo: n.notice_no || '', place: n.place || '',
      issuingAuthority: n.issuing_authority || '',
      validTill: n.valid_till ? String(n.valid_till).slice(0, 10) : '',
      signatoryName: n.signatory_name || '',
      signatoryDesignation: n.signatory_designation || '',
      contactName: n.contact_name || '', contactPhone: n.contact_phone || '',
      contactEmail: n.contact_email || '', boilerplate: n.boilerplate || '',
      quote: n.quote || '', quoteBy: n.quote_by || '',
      releaseLine: n.release_line || '',
      designStyle: isStyle(n.design_style)
        ? n.design_style : typeMeta(n.type).defaultStyle,
      accentColor: safeAccent(
        String(n.accent_color || ''), typeMeta(n.type).defaultAccent),
      fontPreset: isNoticeFont(n.font_preset)
        ? n.font_preset
        : defaultFontFor(isStyle(n.design_style)
          ? n.design_style : typeMeta(n.type).defaultStyle),
      headingFont: isNoticeFont(n.heading_font) ? n.heading_font : '',
      fontScale: Number(n.font_scale) > 0 ? Number(n.font_scale) : 1,
      lineHeight: Number(n.line_height) > 0 ? Number(n.line_height) : 0,
      headingWeight: [600, 700, 800].includes(Number(n.heading_weight))
        ? Number(n.heading_weight) : 800,
      translations: (n.translations && typeof n.translations === 'object')
        ? n.translations : {},
    });
    setActiveLang(n.lang || 'en');
    setGuided(null);
  }

  function insertMark(before: string, after = '', placeholder = 'text') {
    const ta = bodyRef.current;
    if (!ta || !draft) return;
    const { selectionStart: s, selectionEnd: e, value } = ta;
    const selected = value.slice(s, e) || placeholder;
    const next = value.slice(0, s) + before + selected + after + value.slice(e);
    setVariant({ body: next });
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(s + before.length, s + before.length + selected.length);
    });
  }

  /* Active language variant: primary lang edits title/subject/body
     columns, other tabs edit translations[lang]. */
  const variant: NoticeTranslation = draft
    ? activeLang === draft.lang
      ? { title: draft.title, subject: draft.subject, body: draft.body }
      : draft.translations[activeLang] ?? { title: '', subject: '', body: '' }
    : { title: '', subject: '', body: '' };

  function setVariant(patch: Partial<NoticeTranslation>) {
    if (!draft) return;
    if (activeLang === draft.lang) {
      setDraft({ ...draft, ...patch });
    } else {
      setDraft({
        ...draft,
        translations: {
          ...draft.translations,
          [activeLang]: { ...variant, ...patch },
        },
      });
    }
  }

  /** Assemble the PublicNotice shape used by preview + exports. */
  function draftNotice(): PublicNotice | null {
    if (!draft) return null;
    const prof = profiles.find((x) => x.id === draft.profileId);
    const letterhead: NoticeLetterhead = prof ? {
      organisation: prof.organisation || draft.organisation,
      name: prof.name, designation: prof.designation, address: prof.address,
      phone: prof.phone, email: prof.email, logo_url: prof.logo_url || '',
      header_text: prof.header_text, footer_text: prof.footer_text,
      header_image_url: prof.header_image_url || '',
      footer_image_url: prof.footer_image_url || '',
      signature_name: prof.signature_name,
    } : { organisation: draft.organisation };
    return {
      id: draft.id || 'draft', user_id: ownerRef.current, type: draft.type,
      title: draft.title, subject: draft.subject, category: draft.category,
      body: draft.body, organisation: draft.organisation,
      profile_id: draft.profileId || null, image_url: draft.imageUrl,
      lang: draft.lang, slug: draft.slug, status: draft.status,
      notice_date: draft.date, published_at: null, letterhead,
      outward_no: prof?.outward_prefix
        ? `${prof.outward_prefix}${prof.outward_next ?? ''}` : '',
      notice_no: draft.noticeNo, place: draft.place,
      issuing_authority: draft.issuingAuthority,
      valid_till: draft.validTill || null,
      signatory_name: draft.signatoryName,
      signatory_designation: draft.signatoryDesignation,
      contact_name: draft.contactName, contact_phone: draft.contactPhone,
      contact_email: draft.contactEmail, boilerplate: draft.boilerplate,
      quote: draft.quote, quote_by: draft.quoteBy,
      release_line: draft.releaseLine,
      design_style: draft.designStyle,
      accent_color: safeAccent(draft.accentColor, typeMeta(draft.type).defaultAccent),
      font_preset: draft.fontPreset,
      heading_font: draft.headingFont,
      font_scale: draft.fontScale,
      line_height: draft.lineHeight,
      heading_weight: draft.headingWeight,
      translations: draft.translations,
      created_at: '', updated_at: '',
    };
  }

  const shareUrl = () => draft?.slug
    ? `${window.location.origin}/notices/${draft.slug}` : '';

  function applyGuided(t: NoticeTemplate) {
    if (!draft) return;
    const apply = () => {
      const tplDesign = t as NoticeTemplate & {
        design_style?: string; designStyle?: string;
        accent_color?: string; accentColor?: string;
      };
      const tplStyle = t.style ?? tplDesign.design_style ?? tplDesign.designStyle;
      const tplAccent = tplDesign.accent_color ?? tplDesign.accentColor;
      setDraft((d) => (d ? {
        ...d, category: t.category, title: t.title,
        subject: t.subject, body: t.body,
        designStyle: isStyle(tplStyle) ? tplStyle : d.designStyle,
        accentColor: tplAccent
          ? safeAccent(tplAccent, d.accentColor) : d.accentColor,
      } : d));
      setActiveLang(draft.lang);
      setGuided(t);
      toast(`"${t.label}" template inserted — fill every ______ blank.`);
    };
    if (draft.title.trim() || draft.body.trim()) {
      setConfirmReq({
        title: 'Replace current text?',
        body: `The "${t.label}" template will replace the current title, subject and text. Structured fields stay as they are.`,
        confirmLabel: 'Replace',
        onConfirm: apply,
      });
    } else apply();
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
    if (!draft.title.trim()) { toast(`Give the ${langLabel(draft.lang)} (main) version a title first.`, true); return; }
    if (!draft.body.trim()) { toast(`Write the ${langLabel(draft.lang)} (main) text first.`, true); return; }
    const alreadyPublished = draft.id
      ? items.find((i) => i.id === draft.id)?.status === 'published'
      : false;
    if (publish && isFree && !alreadyPublished && publishedCount >= FREE_PUBLISHED_LIMIT) {
      setLimitPopup(true);
      return;
    }
    setBusy('save');
    const supabase = getDashboardClient();
    const prof = profiles.find((x) => x.id === draft.profileId);
    const letterhead: NoticeLetterhead = prof ? {
      organisation: prof.organisation || draft.organisation,
      name: prof.name, designation: prof.designation, address: prof.address,
      phone: prof.phone, email: prof.email, logo_url: prof.logo_url || '',
      header_text: prof.header_text, footer_text: prof.footer_text,
      header_image_url: prof.header_image_url || '',
      footer_image_url: prof.footer_image_url || '',
      signature_name: prof.signature_name,
    } : { organisation: draft.organisation };
    const outwardNo = prof?.outward_prefix
      ? `${prof.outward_prefix}${prof.outward_next ?? ''}` : '';
    const cleanTranslations = Object.fromEntries(
      Object.entries(draft.translations)
        .filter(([id, v]) => id !== draft.lang && (v.title.trim() || v.body.trim()))
        .map(([id, v]) => [id, {
          title: v.title.trim(), subject: v.subject.trim(), body: v.body.trim(),
        }]));
    const payload: Record<string, unknown> = {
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
      letterhead,
      outward_no: outwardNo,
      notice_no: draft.noticeNo.trim(),
      place: draft.place.trim(),
      issuing_authority: draft.issuingAuthority.trim(),
      subject: draft.subject.trim(),
      valid_till: draft.validTill || null,
      signatory_name: draft.signatoryName.trim(),
      signatory_designation: draft.signatoryDesignation.trim(),
      contact_name: draft.contactName.trim(),
      contact_phone: draft.contactPhone.trim(),
      contact_email: draft.contactEmail.trim(),
      boilerplate: draft.boilerplate.trim(),
      quote: draft.quote.trim(),
      quote_by: draft.quoteBy.trim(),
      release_line: draft.releaseLine.trim(),
      design_style: draft.designStyle,
      accent_color: safeAccent(draft.accentColor, typeMeta(draft.type).defaultAccent),
      font_preset: draft.fontPreset,
      heading_font: draft.headingFont,
      font_scale: draft.fontScale,
      line_height: draft.lineHeight,
      heading_weight: draft.headingWeight,
      translations: cleanTranslations,
      updated_at: new Date().toISOString(),
    };
    try {
      let error: unknown = null;
      const write = async (data: Record<string, unknown>) => draft.id
        ? supabase.from('cd_public_notices')
            .update(data).eq('id', draft.id).eq('user_id', ownerRef.current)
        : supabase.from('cd_public_notices').insert(data);
      ({ error } = await write(payload));
      // Newer columns may not exist yet: strip in stages (design
      // first, then Phase-12, then letterhead) and retry, so saving
      // never breaks before the migrations run and each stage keeps
      // everything the server can already store.
      let strippedDesign = false;
      let stripped = false;
      const schemaErr = () => error && /column|schema cache|does not exist/i.test(
        String((error as { message?: string }).message ?? error));
      if (schemaErr()) {
        const rest = { ...payload };
        DESIGN_KEYS.forEach((k) => { delete rest[k]; });
        strippedDesign = true;
        ({ error } = await write(rest));
        if (schemaErr()) {
          PHASE12_KEYS.forEach((k) => { delete rest[k]; });
          stripped = true;
          ({ error } = await write(rest));
          if (schemaErr()) {
            delete rest.letterhead;
            delete rest.outward_no;
            ({ error } = await write(rest));
          }
        }
      }
      if (error) {
        if (isMissingTable(error)) {
          setNotReady(true);
          toast('Public Notice is being set up — please try again shortly.', true);
        } else if (/check constraint|violates.*check/i.test(
          String((error as { message?: string }).message ?? error))) {
          toast(`"${typeMeta(draft.type).label}" needs the server update (phase 13) before it can be saved. Your text is autosaved on this device.`, true);
        } else toast(humanError(error, 'Could not save. Please try again.'), true);
        return;
      }
      toast((publish
        ? `${typeMeta(draft.type).label} published — share link is ready.`
        : 'Saved as draft.')
        + (stripped
          ? ' Note: structured fields/translations are not stored until the server update (phase 12) runs.'
          : strippedDesign
            ? ' Note: design style/colour are not stored until the server update (phase 13) runs.'
            : ''), stripped || strippedDesign);
      try { localStorage.removeItem('cd-notice-autosave'); } catch { /* ignore */ }
      setAutosavedAt('');
      setDraft(null);
      await load();
    } finally {
      setBusy('');
    }
  }

  async function aiWrite(mode: 'generate' | 'improve') {
    if (!draft) return;
    if (mode === 'generate' && !aiPrompt.trim() && !draft.title.trim()) {
      toast('Tell AI what this is about first — one line is enough.', true);
      return;
    }
    if (mode === 'improve' && !draft.body.trim()) {
      toast('Write a rough draft first, then AI will improve it.', true);
      return;
    }
    setAiBusy(mode);
    try {
      const r = await dashboardApi<{
        title: string; subject: string; body: string;
        quote: string; quoteBy: string; boilerplate: string;
      }>('/api/dashboard/notice-ai', {
        method: 'POST',
        body: JSON.stringify({
          prompt: aiPrompt, mode, type: draft.type, category: draft.category,
          lang: draft.lang, organisation: draft.organisation,
          title: draft.title, subject: draft.subject,
          body: draft.body, date: draft.date,
        }),
      });
      setDraft((d) => (d ? {
        ...d,
        title: r.title || d.title,
        subject: r.subject || d.subject,
        body: r.body || d.body,
        quote: r.quote || d.quote,
        quoteBy: r.quoteBy || d.quoteBy,
        boilerplate: r.boilerplate || d.boilerplate,
      } : d));
      setActiveLang(draft.lang);
      toast('AI draft ready — read it, fix blanks (______), then save.');
    } catch (err) {
      toast(humanError(err, 'AI writing failed. Please try again.'), true);
    } finally {
      setAiBusy('');
    }
  }

  async function aiTranslate() {
    if (!draft) return;
    if (activeLang === draft.lang) {
      toast('Open a Marathi / Hindi / English tab first, then translate into it.', true);
      return;
    }
    if (!draft.title.trim() && !draft.body.trim()) {
      toast(`Write the ${langLabel(draft.lang)} version first, then translate.`, true);
      return;
    }
    setAiBusy('translate');
    try {
      const r = await dashboardApi<{ title: string; subject: string; body: string }>(
        '/api/dashboard/notice-ai', {
          method: 'POST',
          body: JSON.stringify({
            mode: 'translate', type: draft.type, category: draft.category,
            lang: draft.lang, targetLang: activeLang,
            organisation: draft.organisation,
            title: draft.title, subject: draft.subject, body: draft.body,
          }),
        });
      setDraft((d) => (d ? {
        ...d,
        translations: {
          ...d.translations,
          [activeLang]: {
            title: r.title || '', subject: r.subject || '', body: r.body || '',
          },
        },
      } : d));
      toast(`${langLabel(activeLang)} version ready — read it once, then save.`);
    } catch (err) {
      toast(humanError(err, 'AI translation failed. Please try again.'), true);
    } finally {
      setAiBusy('');
    }
  }

  async function saveAsTemplate() {
    if (!draft) return;
    if (!draft.title.trim() || !draft.body.trim()) {
      toast('Write title and text first, then save as template.', true);
      return;
    }
    setBusy('template');
    // cd_templates has no design columns: the style/accent ride in a
    // trailing marker comment, stripped again on loadTemplate, so a
    // template reopens with the exact design it was saved with.
    const designMarker = `\n\n<!--sw-notice-design:${JSON.stringify({
      style: draft.designStyle,
      accent: safeAccent(draft.accentColor, typeMeta(draft.type).defaultAccent),
    })}-->`;
    const { data, error } = await getDashboardClient().from('cd_templates').insert({
      owner_id: ownerRef.current,
      name: draft.title.trim().slice(0, 90),
      category: typeMeta(draft.type).templateCategory,
      subject: draft.title.trim(),
      body: draft.body.trim() + designMarker,
      lang: draft.lang,
      updated_at: new Date().toISOString(),
    }).select('*').single();
    setBusy('');
    if (error) { toast(humanError(error, 'Could not save template.'), true); return; }
    setTemplates((cur) => [data as LetterTemplate, ...cur]);
    toast('Saved as template — reuse it any time from Templates below.');
  }

  function loadTemplate(t: LetterTemplate) {
    const type: NoticeType =
      TYPES.find((m) => m.templateCategory === t.category)?.id ?? 'notice';
    setTab(type);
    const d = emptyDraft(type);
    const def = profiles.find((p) => p.is_default) ?? profiles[0];
    if (def) { d.profileId = def.id; d.organisation = def.organisation || def.name || ''; }
    d.title = t.subject || t.name;
    d.body = t.body || '';
    const marker = d.body.match(/<!--sw-notice-design:(\{[^}]*\})-->\s*$/);
    if (marker) {
      d.body = d.body.slice(0, marker.index).trimEnd();
      try {
        const saved = JSON.parse(marker[1]) as { style?: string; accent?: string };
        if (isStyle(saved.style)) d.designStyle = saved.style;
        d.accentColor = safeAccent(String(saved.accent || ''), d.accentColor);
      } catch { /* marker unreadable: type defaults stay */ }
    }
    d.lang = t.lang || 'en';
    setDraft(d);
    setActiveLang(d.lang);
    setGuided(null);
    toast(`Template “${t.name}” loaded — edit and publish.`);
  }

  async function duplicate(n: PublicNotice) {
    setBusy(`dup-${n.id}`);
    const payload: Record<string, unknown> = {
      user_id: ownerRef.current,
      type: n.type,
      title: `${n.title} (copy)`,
      category: n.category,
      body: n.body,
      organisation: n.organisation,
      profile_id: n.profile_id,
      image_url: n.image_url,
      lang: n.lang,
      notice_date: new Date().toISOString().slice(0, 10),
      slug: slugifyNotice(n.title),
      status: 'draft',
      published_at: null,
      letterhead: n.letterhead ?? {},
      outward_no: n.outward_no ?? '',
      notice_no: n.notice_no ?? '', place: n.place ?? '',
      issuing_authority: n.issuing_authority ?? '',
      subject: n.subject ?? '', valid_till: n.valid_till ?? null,
      signatory_name: n.signatory_name ?? '',
      signatory_designation: n.signatory_designation ?? '',
      contact_name: n.contact_name ?? '',
      contact_phone: n.contact_phone ?? '',
      contact_email: n.contact_email ?? '',
      boilerplate: n.boilerplate ?? '', quote: n.quote ?? '',
      quote_by: n.quote_by ?? '', release_line: n.release_line ?? '',
      design_style: isStyle(n.design_style)
        ? n.design_style : typeMeta(n.type).defaultStyle,
      accent_color: safeAccent(
        String(n.accent_color || ''), typeMeta(n.type).defaultAccent),
      font_preset: isNoticeFont(n.font_preset) ? n.font_preset : '',
      heading_font: isNoticeFont(n.heading_font) ? n.heading_font : '',
      font_scale: Number(n.font_scale) > 0 ? Number(n.font_scale) : 1,
      line_height: Number(n.line_height) > 0 ? Number(n.line_height) : 0,
      heading_weight: [600, 700, 800].includes(Number(n.heading_weight))
        ? Number(n.heading_weight) : 800,
      translations: n.translations ?? {},
      updated_at: new Date().toISOString(),
    };
    const insert = (data: Record<string, unknown>) =>
      getDashboardClient().from('cd_public_notices').insert(data);
    const schemaErr = (e: unknown) => Boolean(e) &&
      /column|schema cache|does not exist/i.test(
        String((e as { message?: string }).message ?? e));
    let { error } = await insert(payload);
    if (schemaErr(error)) {
      const rest = { ...payload };
      DESIGN_KEYS.forEach((k) => { delete rest[k]; });
      ({ error } = await insert(rest));
      if (schemaErr(error)) {
        PHASE12_KEYS.forEach((k) => { delete rest[k]; });
        delete rest.letterhead;
        delete rest.outward_no;
        ({ error } = await insert(rest));
      }
    }
    setBusy('');
    if (error) {
      if (isMissingTable(error)) setNotReady(true);
      toast(/check constraint|violates.*check/i.test(
        String((error as { message?: string }).message ?? error))
        ? `"${typeMeta(n.type).label}" needs the server update (phase 13) before it can be duplicated.`
        : humanError(error, 'Could not duplicate.'), true);
      return;
    }
    toast('Duplicated as draft.');
    await load();
  }

  function printLetterhead() {
    const notice = draftNotice();
    if (!notice || !variant.title.trim() || !variant.body.trim()) {
      toast('Write title and text first, then print.', true);
      return;
    }
    const w = window.open('', '_blank');
    if (!w) { toast('Print popup was blocked — allow popups and try again.', true); return; }
    w.document.write(buildNoticeHtml(notice, activeLang, shareUrl() || undefined));
    w.document.close();
    w.focus();
    setTimeout(() => { try { w.print(); } catch { /* user can print manually */ } }, 450);
  }

  async function exportNotice(kind: 'pdf' | 'docx' | 'html' | 'poster' | 'qr') {
    const notice = draftNotice();
    if (!notice || !variant.title.trim() || !variant.body.trim()) {
      toast('Write title and text first, then export.', true);
      return;
    }
    const url = shareUrl();
    if (kind === 'qr' && !url) {
      toast('Save & publish first — the QR code needs your public link.', true);
      return;
    }
    setExportBusy(kind);
    try {
      const base = noticeFileBase(notice);
      if (kind === 'pdf') {
        const { downloadNoticePdf } = await import('@/lib/dashboard/notice-pdf');
        await downloadNoticePdf(notice, activeLang, url || undefined);
      } else if (kind === 'docx') {
        downloadBlob(new Blob([buildNoticeDocx(notice, activeLang) as BlobPart], {
          type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        }), `${base}.docx`);
      } else if (kind === 'html') {
        downloadBlob(new Blob([buildNoticeHtml(notice, activeLang, url || undefined)], {
          type: 'text/html;charset=utf-8',
        }), `${base}.html`);
      } else if (kind === 'poster') {
        const svg = await embedNoticePosterFonts(
          buildNoticePosterSvg(notice, activeLang, url || undefined), notice);
        downloadBlob(await svgToPngBlob(svg, 1080, 1350), `${base}-poster.png`);
        if (!url) toast('Poster downloaded. Save & publish to add a QR code to it.');
      } else {
        downloadBlob(await qrPngBlob(url), `${base}-qr.png`);
      }
      if (kind !== 'poster' || url) toast('Download started — check your downloads.');
    } catch (err) {
      toast(humanError(err, 'Export failed. Please try again.'), true);
    } finally {
      setExportBusy('');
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
      title: `Delete this ${typeMeta(n.type).label.toLowerCase()}?`,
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

  const tabBtn = (meta: TypeMeta) => {
    const Icon = TYPE_ICONS[meta.id];
    return (
      <button
        key={meta.id}
        type="button"
        role="tab"
        aria-selected={tab === meta.id}
        title={meta.hint}
        onClick={() => { setTab(meta.id); setCategoryFilter('all'); }}
        className={tab === meta.id ? styles.btn : styles.btnGhost}
        style={{ flex: '1 1 150px', minHeight: 48 }}
      >
        <Icon size={17} /> {meta.plural} ({counts[meta.id]})
      </button>
    );
  };

  return (
    <div>
      <h1 className={styles.h1}>Notices &amp; Announcements</h1>
      <p className={styles.sub}>
        Publish public notices, press releases, advisories, statements,
        circulars and announcements on your own shareable page — pick a
        bank-style design and colour, send the link on WhatsApp or print
        it. No letter credits are charged.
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
        {TYPES.map((meta) => tabBtn(meta))}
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
                {Array.from(new Set([
                  ...categoriesFor(tab),
                  ...items.filter((i) => i.type === tab).map((i) => i.category),
                ])).filter(Boolean).map((c) => <option key={c} value={c}>{c}</option>)}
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
              {(() => { const Icon = TYPE_ICONS[tab]; return <Icon size={16} />; })()}
              New {typeMeta(tab).label.toLowerCase()}
            </button>
          </div>

          {templates.length > 0 && (
            <div className={styles.card} style={{ marginBottom: 14, padding: 16 }}>
              <strong style={{ fontSize: 14 }}>Templates — tap to reuse</strong>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                {templates.map((t) => (
                  <button key={t.id} type="button"
                    className={`${styles.btnGhost} ${styles.btnSmall}`}
                    onClick={() => loadTemplate(t)}>
                    <IconLayers size={14} /> {t.name}
                    <span style={{ color: 'var(--cd-muted)', fontWeight: 600 }}>· {t.category}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {loading ? (
            <div className={styles.card} aria-busy="true">Loading…</div>
          ) : visible.length === 0 ? (
            <div className={`${styles.card} ${styles.emptyState}`}>
              <div className={`${styles.iconBadge} ${styles.iconOrange}`}>
                {(() => { const Icon = TYPE_ICONS[tab]; return <Icon size={24} />; })()}
              </div>
              <h3 style={{ margin: '0 0 6px' }}>
                No {typeMeta(tab).plural.toLowerCase()} yet
              </h3>
              <p style={{ margin: 0 }}>{typeMeta(tab).emptyHint}</p>
            </div>
          ) : (
            <div className={styles.grid}>
              {visible.map((n) => (
                <article key={n.id} className={styles.card}
                  style={{
                    display: 'flex', flexDirection: 'column', gap: 8,
                    borderTop: `4px solid ${safeAccent(String(n.accent_color || ''), typeMeta(n.type).defaultAccent)}`,
                  }}>
                  {n.image_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={n.image_url} alt="" style={{
                      width: '100%', height: 130, objectFit: 'cover', borderRadius: 12,
                    }} />
                  )}
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span className={styles.badge} style={{
                      background: safeAccent(String(n.accent_color || ''), typeMeta(n.type).defaultAccent),
                      color: '#fff',
                    }}>{typeMeta(n.type).label}</span>
                    <span className={styles.badge}>{n.category}</span>
                    <span className={styles.badge}>
                      {styleMeta(isStyle(n.design_style) ? n.design_style : typeMeta(n.type).defaultStyle).label}
                    </span>
                    <span className={styles.badge} style={n.status === 'published'
                      ? { background: '#dcfce7', color: '#166534' }
                      : { background: '#fef3c7', color: '#92400e' }}>
                      {n.status === 'published' ? 'Published' : 'Draft'}
                    </span>
                    <span style={{ fontSize: 12, color: 'var(--cd-muted)' }}>
                      {formatNoticeDate(n.notice_date)}
                    </span>
                    {n.valid_till && (
                      <span className={styles.badge}
                        style={{ background: '#fef3c7', color: '#92400e' }}>
                        Last date {formatNoticeDate(n.valid_till)}
                      </span>
                    )}
                    {noticeLanguages(n).length > 1 && (
                      <span className={styles.badge}>
                        {noticeLanguages(n).map((l) => l.toUpperCase()).join(' · ')}
                      </span>
                    )}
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
                      disabled={busy === `dup-${n.id}`} onClick={() => duplicate(n)}>
                      <IconLayers size={14} /> Duplicate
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
        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div className={styles.card} style={{ flex: '2 1 460px', minWidth: 'min(460px, 100%)' }}>
          <h2 style={{ margin: '0 0 4px', fontSize: 20 }}>
            {draft.id ? 'Edit' : 'New'} {typeMeta(draft.type).label.toLowerCase()}
          </h2>
          <p style={{ margin: '0 0 18px', color: 'var(--cd-muted)', fontSize: 13.5 }}>
            {draft.status === 'published'
              ? 'This is live on the public page. Saving updates it instantly.'
              : 'Save as draft first, or publish straight away to get your share link.'}
          </p>

          <div style={{
            border: '1.5px solid #eee1cf', borderRadius: 16,
            padding: 16, marginBottom: 18, background: '#fffdf8',
          }}>
            <div className={styles.row} style={{ marginBottom: 4 }}>
              <div className={styles.field} style={{ marginBottom: 0 }}>
                <label className={styles.label} htmlFor="n-type">Type</label>
                <select id="n-type" className={styles.select} value={draft.type}
                  onChange={(e) => {
                    const type = e.target.value as NoticeType;
                    setTab(type);
                    setDraft({
                      ...draft, type,
                      category: categoriesFor(type).includes(draft.category)
                        ? draft.category : defaultCategory(type),
                    });
                  }}>
                  {TYPES.map((t) => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                </select>
              </div>
              <div className={styles.field} style={{ marginBottom: 0 }}>
                <span className={styles.label}>Design</span>
                <p style={{ margin: '10px 0 0', color: 'var(--cd-muted)', fontSize: 13, lineHeight: 1.55 }}>
                  {typeMeta(draft.type).hint} The preview updates exactly as
                  readers, print and PDF will see it.
                </p>
              </div>
            </div>

            <div role="radiogroup" aria-label="Design style" style={{
              display: 'grid', gap: 10, marginTop: 12,
              gridTemplateColumns: 'repeat(auto-fill, minmax(min(150px, 100%), 1fr))',
            }}>
              {STYLES.map((st) => {
                const on = draft.designStyle === st.id;
                const accent = safeAccent(draft.accentColor, typeMeta(draft.type).defaultAccent);
                return (
                  <button key={st.id} type="button" role="radio" aria-checked={on}
                    title={st.hint}
                    onClick={() => setDraft({
                      ...draft, designStyle: st.id,
                      fontPreset: draft.fontPreset === defaultFontFor(draft.designStyle)
                        ? defaultFontFor(st.id) : draft.fontPreset,
                    })}
                    style={{
                      textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit',
                      background: on ? '#fff8f0' : '#fff', borderRadius: 14,
                      border: on ? `2px solid ${accent}` : '1.5px solid #e7dccb',
                      padding: 10, minHeight: 44,
                    }}>
                    <StyleMiniPreview style={st.id} accent={accent} />
                    <span style={{
                      display: 'flex', alignItems: 'center', gap: 6,
                      fontWeight: 800, fontSize: 13.5, marginTop: 8,
                    }}>
                      {on && <IconCheck size={14} />} {st.label}
                    </span>
                    <span style={{
                      display: 'block', color: 'var(--cd-muted)',
                      fontSize: 12, lineHeight: 1.45, marginTop: 2,
                    }}>{st.hint}</span>
                  </button>
                );
              })}
            </div>

            <div style={{ marginTop: 16 }}>
              <span className={styles.label}>Accent colour</span>
              <div style={{
                display: 'flex', gap: 8, flexWrap: 'wrap',
                alignItems: 'center', marginTop: 8,
              }}>
                {ACCENT_PRESETS.map((preset) => {
                  const on = safeAccent(draft.accentColor, '') === preset.value;
                  return (
                    <button key={preset.value} type="button" title={preset.name}
                      aria-label={`Accent ${preset.name}`}
                      aria-pressed={on}
                      onClick={() => setDraft({ ...draft, accentColor: preset.value })}
                      style={{
                        width: 40, height: 40, borderRadius: '50%', cursor: 'pointer',
                        background: preset.value, color: '#fff',
                        border: on ? '3px solid #27303a' : '2px solid #fff',
                        boxShadow: '0 1px 5px rgba(39,48,58,0.25)',
                        display: 'inline-flex', alignItems: 'center',
                        justifyContent: 'center', padding: 0,
                      }}>
                      {on && <IconCheck size={16} />}
                    </button>
                  );
                })}
                <label style={{
                  display: 'inline-flex', alignItems: 'center', gap: 8,
                  fontSize: 13, fontWeight: 700, cursor: 'pointer',
                }}>
                  <input type="color" aria-label="Custom accent colour"
                    value={safeAccent(draft.accentColor, typeMeta(draft.type).defaultAccent)}
                    onChange={(e) => setDraft({ ...draft, accentColor: e.target.value })}
                    style={{
                      width: 44, height: 40, padding: 2, cursor: 'pointer',
                      border: '1.5px solid #e7dccb', borderRadius: 10, background: '#fff',
                    }} />
                  Custom
                </label>
                <input className={styles.input} aria-label="Accent colour hex"
                  value={draft.accentColor} spellCheck={false}
                  placeholder="#22409a"
                  onChange={(e) => setDraft({
                    ...draft,
                    accentColor: e.target.value.startsWith('#')
                      ? e.target.value : `#${e.target.value}`,
                  })}
                  style={{ flex: '0 1 120px', minHeight: 44, textTransform: 'lowercase' }} />
                <button type="button" className={`${styles.btnGhost} ${styles.btnSmall}`}
                  style={{ minHeight: 44 }}
                  onClick={() => setDraft({
                    ...draft,
                    designStyle: typeMeta(draft.type).defaultStyle,
                    accentColor: typeMeta(draft.type).defaultAccent,
                    fontPreset: defaultFontFor(typeMeta(draft.type).defaultStyle),
                    headingFont: '', fontScale: 1, lineHeight: 0,
                    headingWeight: 800,
                  })}>
                  Reset to {typeMeta(draft.type).label} default
                </button>
              </div>
              {!/^#[0-9a-fA-F]{6}$/.test(draft.accentColor.trim()) && (
                <p role="alert" style={{ margin: '8px 0 0', fontSize: 12.5, color: '#b91c1c' }}>
                  Enter a colour like #22409a — until then the{' '}
                  {typeMeta(draft.type).label} default colour is used.
                </p>
              )}
            </div>

            <div style={{ marginTop: 18 }}>
              <span className={styles.label}>Font</span>
              <p style={{ margin: '4px 0 10px', color: 'var(--cd-muted)', fontSize: 13, lineHeight: 1.55 }}>
                Bank/official typefaces with matching Marathi–Hindi fonts.
                Preview, public page, PDF and poster all use the same font.
              </p>
              <div role="radiogroup" aria-label="Font" style={{
                display: 'grid', gap: 10,
                gridTemplateColumns: 'repeat(auto-fill, minmax(min(210px, 100%), 1fr))',
              }}>
                {NOTICE_FONTS.map((f) => {
                  const on = draft.fontPreset === f.id;
                  const accent = safeAccent(draft.accentColor, typeMeta(draft.type).defaultAccent);
                  return (
                    <button key={f.id} type="button" role="radio" aria-checked={on}
                      title={f.desc}
                      onClick={() => setDraft({ ...draft, fontPreset: f.id })}
                      style={{
                        textAlign: 'left', cursor: 'pointer',
                        background: on ? '#fff8f0' : '#fff', borderRadius: 14,
                        border: on ? `2px solid ${accent}` : '1.5px solid #e7dccb',
                        padding: '12px 14px', minHeight: 44,
                      }}>
                      <span style={{
                        display: 'block', fontFamily: f.headingStack,
                        fontWeight: 700, fontSize: 18, lineHeight: 1.35,
                        color: '#27303a',
                      }}>{f.sample}</span>
                      <span style={{
                        display: 'flex', alignItems: 'center', gap: 6,
                        fontWeight: 800, fontSize: 13, marginTop: 6,
                      }}>
                        {on && <IconCheck size={14} />} {f.label}
                        {defaultFontFor(draft.designStyle) === f.id && (
                          <span style={{
                            fontSize: 10.5, fontWeight: 800, color: accent,
                            border: `1px solid ${accent}`, borderRadius: 999,
                            padding: '1px 7px', textTransform: 'uppercase',
                            letterSpacing: '0.05em',
                          }}>Design default</span>
                        )}
                      </span>
                      <span style={{
                        display: 'block', color: 'var(--cd-muted)',
                        fontSize: 12, lineHeight: 1.45, marginTop: 2,
                      }}>{f.desc}</span>
                    </button>
                  );
                })}
              </div>

              <div className={styles.row} style={{ marginTop: 14 }}>
                <div className={styles.field} style={{ marginBottom: 0 }}>
                  <label className={styles.label} htmlFor="n-heading-font">
                    Heading font
                  </label>
                  <select id="n-heading-font" className={styles.select}
                    value={draft.headingFont}
                    onChange={(e) => setDraft({
                      ...draft,
                      headingFont: e.target.value as NoticeFontPreset | '',
                    })}>
                    <option value="">Same as font above</option>
                    {NOTICE_FONTS.map((f) => (
                      <option key={f.id} value={f.id}>{f.label} headings</option>
                    ))}
                  </select>
                </div>
                <div className={styles.field} style={{ marginBottom: 0 }}>
                  <label className={styles.label} htmlFor="n-heading-weight">
                    Heading weight
                  </label>
                  <select id="n-heading-weight" className={styles.select}
                    value={draft.headingWeight}
                    onChange={(e) => setDraft({
                      ...draft, headingWeight: Number(e.target.value),
                    })}>
                    <option value={600}>Semi-bold</option>
                    <option value={700}>Bold</option>
                    <option value={800}>Extra bold</option>
                  </select>
                </div>
              </div>

              <div className={styles.row} style={{ marginTop: 12 }}>
                <div className={styles.field} style={{ marginBottom: 0 }}>
                  <label className={styles.label} htmlFor="n-font-size">
                    Text size — {Math.round(draft.fontScale * 100)}%
                  </label>
                  <input id="n-font-size" type="range" min={0.9} max={1.2}
                    step={0.05} value={draft.fontScale}
                    onChange={(e) => setDraft({
                      ...draft, fontScale: Number(e.target.value),
                    })}
                    style={{ width: '100%', minHeight: 44, accentColor: '#b3541e' }} />
                </div>
                <div className={styles.field} style={{ marginBottom: 0 }}>
                  <label className={styles.label} htmlFor="n-line-height">
                    Line spacing — {draft.lineHeight
                      ? draft.lineHeight.toFixed(2) : 'Auto'}
                  </label>
                  <input id="n-line-height" type="range" min={0} max={2}
                    step={0.05}
                    value={draft.lineHeight || 1.5}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setDraft({ ...draft, lineHeight: v <= 1.5 ? 0 : v });
                    }}
                    style={{ width: '100%', minHeight: 44, accentColor: '#b3541e' }} />
                </div>
              </div>
            </div>
          </div>

          <div style={{
            border: '1.5px solid #f0ddca', background: '#fff8f0',
            borderRadius: 16, padding: 16, marginBottom: 18,
          }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15 }}>
              <IconSparkles size={17} /> AI writing
            </strong>
            <p style={{ margin: '6px 0 10px', color: 'var(--cd-muted)', fontSize: 13, lineHeight: 1.55 }}>
              One line is enough. AI writes in your selected language and category —
              you review and edit before saving. Unknown details stay as ______ blanks.
            </p>
            <textarea className={styles.textarea} rows={2} value={aiPrompt}
              aria-label="Tell AI what this is about"
              placeholder={typeMeta(draft.type).aiPlaceholder}
              onChange={(e) => setAiPrompt(e.target.value)} />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
              <button type="button" className={styles.btn} disabled={Boolean(aiBusy)}
                onClick={() => aiWrite('generate')} style={{ flex: '1 1 170px', minHeight: 46 }}>
                <IconSparkles size={15} />
                {aiBusy === 'generate' ? 'AI is writing…' : 'Generate with AI'}
              </button>
              <button type="button" className={styles.btnGhost} disabled={Boolean(aiBusy)}
                onClick={() => aiWrite('improve')} style={{ flex: '1 1 170px', minHeight: 46 }}>
                {aiBusy === 'improve' ? 'Improving…' : 'Improve my draft'}
              </button>
            </div>
          </div>

          {templatesFor(draft.type).length > 0 && (
          <div style={{ marginBottom: 18 }}>
            <strong style={{ fontSize: 14.5 }}>Guided templates</strong>
            <p style={{ margin: '4px 0 10px', color: 'var(--cd-muted)', fontSize: 13, lineHeight: 1.55 }}>
              Start from the correct official shape — then fill every ______ blank.
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {templatesFor(draft.type).map((t) => (
                <button key={t.id} type="button" title={t.hint}
                  className={`${styles.btnGhost} ${styles.btnSmall}`}
                  style={guided?.id === t.id
                    ? { borderColor: '#e86a17', color: '#b3541e' } : undefined}
                  onClick={() => applyGuided(t)}>
                  {t.label}
                </button>
              ))}
            </div>
            {guided && (
              <div style={{
                marginTop: 12, padding: '12px 16px', borderRadius: 14,
                background: '#fff8f0', border: '1.5px solid #f0ddca',
                fontSize: 13.5, lineHeight: 1.6,
              }}>
                <strong>Before publishing, fill:</strong>
                <ul style={{ margin: '6px 0 0', paddingLeft: 20 }}>
                  {guided.prompts.map((prompt) => <li key={prompt}>{prompt}</li>)}
                </ul>
              </div>
            )}
          </div>
          )}

          <div style={{ marginBottom: 16 }}>
            <strong style={{ fontSize: 14.5 }}>Language versions</strong>
            <p style={{ margin: '4px 0 10px', color: 'var(--cd-muted)', fontSize: 13, lineHeight: 1.55 }}>
              Write in {langLabel(draft.lang)} (main), then open another tab and
              translate — readers switch language on the public page.
              Marathi + English together is the common bank practice.
            </p>
            <div role="tablist" aria-label="Language version"
              style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              {Array.from(new Set(['mr', 'hi', 'en', draft.lang,
                ...Object.keys(draft.translations)])).map((id) => {
                const filled = id === draft.lang
                  ? Boolean(draft.title.trim() || draft.body.trim())
                  : Boolean(draft.translations[id]?.title.trim() ||
                      draft.translations[id]?.body.trim());
                return (
                  <button key={id} type="button" role="tab"
                    aria-selected={activeLang === id}
                    className={activeLang === id ? styles.btn : styles.btnGhost}
                    style={{ minHeight: 44, padding: '8px 16px' }}
                    onClick={() => setActiveLang(id)}>
                    {langLabel(id)}{id === draft.lang ? ' (main)' : ''}
                    {filled ? ' ✓' : ''}
                  </button>
                );
              })}
              <select aria-label="Add another language" className={styles.select}
                style={{ flex: '0 1 190px', minHeight: 44 }} value=""
                onChange={(e) => { if (e.target.value) setActiveLang(e.target.value); }}>
                <option value="">+ More languages…</option>
                {NOTICE_LANGS.filter((l) => !['mr', 'hi', 'en'].includes(l.id))
                  .map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
              </select>
              {activeLang !== draft.lang && (
                <button type="button" className={styles.btnGhost}
                  disabled={Boolean(aiBusy)} onClick={aiTranslate}
                  style={{ minHeight: 44 }}>
                  <IconSparkles size={15} />
                  {aiBusy === 'translate'
                    ? 'Translating…'
                    : `AI translate ${langLabel(draft.lang)} → ${langLabel(activeLang)}`}
                </button>
              )}
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="n-title">
              {typeMeta(draft.type).titleLabel} *
              {activeLang !== draft.lang ? ` — ${langLabel(activeLang)}` : ''}
            </label>
            <input id="n-title" className={styles.input} value={variant.title}
              placeholder={draft.type === 'press' || draft.type === 'announcement'
                ? '8–15 words, e.g. Our society crosses 5,000 members'
                : draft.type === 'advisory'
                  ? 'e.g. Advisory: fraud calls asking for OTP'
                  : draft.type === 'statement'
                    ? 'e.g. Statement on branch services'
                    : draft.type === 'circular'
                      ? 'e.g. Circular: new KYC form from 1 January'
                      : 'e.g. Public auction of pledged gold ornaments'}
              onChange={(e) => setVariant({ title: e.target.value })} />
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="n-subject">
              {typeMeta(draft.type).subjectLabel}
              {activeLang !== draft.lang ? ` — ${langLabel(activeLang)}` : ''}
            </label>
            <input id="n-subject" className={styles.input} value={variant.subject}
              placeholder={draft.type === 'press' || draft.type === 'announcement'
                ? 'One line that expands the headline'
                : draft.type === 'circular'
                  ? 'e.g. Adoption of new KYC form — all branches'
                  : draft.type === 'advisory'
                    ? 'e.g. For all account holders — please read'
                    : 'e.g. Auction of pledged gold ornaments of defaulting borrowers'}
              onChange={(e) => setVariant({ subject: e.target.value })} />
          </div>

          <div className={styles.row}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="n-cat">Category</label>
              <select id="n-cat" className={styles.select} value={draft.category}
                onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
                {Array.from(new Set([draft.category, ...categoriesFor(draft.type)]))
                  .filter(Boolean)
                  .map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="n-date">Date</label>
              <input id="n-date" type="date" className={styles.input} value={draft.date}
                onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="n-lang">Main language</label>
              <select id="n-lang" className={styles.select} value={draft.lang}
                onChange={(e) => {
                  if (activeLang === draft.lang) setActiveLang(e.target.value);
                  setDraft({ ...draft, lang: e.target.value });
                }}>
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
                    signatoryName: draft.signatoryName || p?.signature_name || p?.name || '',
                    signatoryDesignation: draft.signatoryDesignation || p?.designation || '',
                    contactName: draft.contactName || p?.name || '',
                    contactPhone: draft.contactPhone || p?.phone || '',
                    contactEmail: draft.contactEmail || p?.email || '',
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


          <div style={{
            border: '1.5px solid #eee1cf', borderRadius: 16,
            padding: 16, marginBottom: 18, background: '#fffdf8',
          }}>
            <strong style={{ fontSize: 14.5 }}>
              {typeMeta(draft.type).detailsLabel}
            </strong>
            <p style={{ margin: '4px 0 14px', color: 'var(--cd-muted)', fontSize: 13, lineHeight: 1.55 }}>
              {draft.type === 'press'
                ? 'Release line, dateline place, quote, About boilerplate and media contact — shown on the public page, PDF and poster.'
                : draft.type === 'advisory'
                  ? 'Advisory number, validity, issuing authority and helpline — shown on the public page, PDF and poster. Keep the helpline number correct.'
                  : draft.type === 'statement'
                    ? 'Statement number, place, issuing authority and contact — shown on the public page, PDF and poster.'
                    : draft.type === 'circular'
                      ? 'Circular / reference number, place, issuing authority and contact. Write “To: …” and the effective date at the top of the text (AI does this for you).'
                      : draft.type === 'announcement'
                        ? 'Announcement number, place, last date and contact — shown on the public page, PDF and poster.'
                        : 'Notice number, place, issuing authority, last date, signatory and contact — shown on the letterhead, public page, PDF and poster.'}
            </p>
            <div className={styles.row}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="n-noticeno">{typeMeta(draft.type).noLabel}</label>
                <input id="n-noticeno" type="text" className={styles.input}
                  value={draft.noticeNo} placeholder="e.g. HO/2026/114"
                  onChange={(e) => setDraft({ ...draft, noticeNo: e.target.value })} />
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="n-place">{draft.type === 'press' || draft.type === 'statement' ? 'Place (dateline city)' : 'Place'}</label>
                <input id="n-place" type="text" className={styles.input}
                  value={draft.place} placeholder="e.g. Gangamasla"
                  onChange={(e) => setDraft({ ...draft, place: e.target.value })} />
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="n-validtill">
                  {draft.type === 'advisory' ? 'Valid till / review date'
                    : draft.type === 'circular' ? 'Valid till (if time-bound)'
                    : 'Last date / valid till'}
                </label>
                <input id="n-validtill" type="date" className={styles.input}
                  value={draft.validTill} placeholder=""
                  onChange={(e) => setDraft({ ...draft, validTill: e.target.value })} />
              </div>
            </div>
            <div className={styles.row}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="n-authority">
                  {draft.type === 'circular' ? 'Issued by (authority)' : 'Issuing authority'}
                </label>
                <input id="n-authority" type="text" className={styles.input}
                  value={draft.issuingAuthority}
                  placeholder={draft.type === 'circular'
                    ? 'e.g. Head Office — Operations Department'
                    : 'e.g. Office of the Branch Manager'}
                  onChange={(e) => setDraft({ ...draft, issuingAuthority: e.target.value })} />
              </div>
              {(draft.type === 'press' || draft.type === 'statement') && (
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="n-release">Release line</label>
                  <input id="n-release" className={styles.input} value={draft.releaseLine}
                    placeholder="FOR IMMEDIATE RELEASE"
                    onChange={(e) => setDraft({ ...draft, releaseLine: e.target.value })} />
                </div>
              )}
            </div>
            <div className={styles.row}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="n-signname">Signatory name</label>
                <input id="n-signname" type="text" className={styles.input}
                  value={draft.signatoryName} placeholder="Authorised signatory"
                  onChange={(e) => setDraft({ ...draft, signatoryName: e.target.value })} />
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="n-signdesig">Signatory designation</label>
                <input id="n-signdesig" type="text" className={styles.input}
                  value={draft.signatoryDesignation} placeholder="e.g. Branch Manager"
                  onChange={(e) => setDraft({ ...draft, signatoryDesignation: e.target.value })} />
              </div>
            </div>
            <div className={styles.row}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="n-contactname">{typeMeta(draft.type).contactLabel}</label>
                <input id="n-contactname" type="text" className={styles.input}
                  value={draft.contactName} placeholder="Person to contact"
                  onChange={(e) => setDraft({ ...draft, contactName: e.target.value })} />
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="n-contactphone">
                  {draft.type === 'advisory' ? 'Helpline number' : 'Contact phone'}
                </label>
                <input id="n-contactphone" type="tel" className={styles.input}
                  value={draft.contactPhone} placeholder="e.g. 98XXXXXXXX"
                  onChange={(e) => setDraft({ ...draft, contactPhone: e.target.value })} />
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="n-contactemail">Contact email</label>
                <input id="n-contactemail" type="email" className={styles.input}
                  value={draft.contactEmail} placeholder="e.g. office@example.in"
                  onChange={(e) => setDraft({ ...draft, contactEmail: e.target.value })} />
              </div>
            </div>
            {(draft.type === 'press' || draft.type === 'statement') && (
              <>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="n-quote">Quote</label>
                  <textarea id="n-quote" className={styles.textarea} rows={2}
                    value={draft.quote}
                    placeholder="One strong line from a named person"
                    onChange={(e) => setDraft({ ...draft, quote: e.target.value })} />
                </div>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="n-quoteby">Quote by</label>
                  <input id="n-quoteby" className={styles.input} value={draft.quoteBy}
                    placeholder="e.g. Shri ______, Chairman"
                    onChange={(e) => setDraft({ ...draft, quoteBy: e.target.value })} />
                </div>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="n-boilerplate">
                    About the organisation (boilerplate)
                  </label>
                  <textarea id="n-boilerplate" className={styles.textarea} rows={3}
                    value={draft.boilerplate}
                    placeholder="2-3 lines: who you are, since when, members/branches — reused in every release"
                    onChange={(e) => setDraft({ ...draft, boilerplate: e.target.value })} />
                </div>
              </>
            )}
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="n-body">
              Text *{activeLang !== draft.lang ? ` — ${langLabel(activeLang)}` : ''}
            </label>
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
              value={variant.body}
              placeholder={`Write the full ${typeMeta(draft.type).label.toLowerCase()} here.\n\nUse **bold** for important lines, ## for headings and - for list points.`}
              onChange={(e) => setVariant({ body: e.target.value })} />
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

          {autosavedAt && (
            <p style={{ fontSize: 12.5, color: 'var(--cd-muted)', margin: '4px 0 0' }}>
              ✓ Autosaved on this device at {autosavedAt}
            </p>
          )}
          <div style={{ marginTop: 16 }}>
            <strong style={{ fontSize: 14.5 }}>
              Export — {langLabel(activeLang)} version
            </strong>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
              {([
                ['pdf', 'PDF (A4 letterhead)'],
                ['docx', 'Word (DOCX)'],
                ['html', 'HTML file'],
                ['poster', 'Poster image'],
                ['qr', 'QR code'],
              ] as const).map(([kind, label]) => (
                <button key={kind} type="button"
                  className={`${styles.btnGhost} ${styles.btnSmall}`}
                  disabled={Boolean(exportBusy)}
                  onClick={() => exportNotice(kind)}
                  style={{ minHeight: 44, flex: '1 1 130px' }}>
                  {exportBusy === kind ? 'Preparing…' : label}
                </button>
              ))}
              <button type="button" className={`${styles.btnGhost} ${styles.btnSmall}`}
                onClick={() => setShowPreview((v) => !v)}
                style={{ minHeight: 44, flex: '1 1 130px' }}>
                {showPreview ? 'Hide preview' : 'Show preview'}
              </button>
            </div>
            {draft.slug && (
              <div style={{
                display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap',
                marginTop: 12, fontSize: 13, color: 'var(--cd-muted)',
              }}>
                <span className="sw-notice-qr" style={{ width: 72, height: 72, display: 'block' }}
                  dangerouslySetInnerHTML={{ __html: qrSvg(shareUrl()) }} />
                <span style={{ wordBreak: 'break-all' }}>
                  Public link with QR: <strong>{shareUrl()}</strong>
                </span>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 16 }}>
            <button type="button" className={styles.btn} disabled={busy === 'save'}
              onClick={() => save(true)} style={{ flex: '1 1 180px', minHeight: 48 }}>
              <IconCheck size={16} /> {draft.status === 'published' ? 'Save & keep published' : 'Save & publish'}
            </button>
            <button type="button" className={styles.btnGhost} disabled={busy === 'save'}
              onClick={() => save(false)} style={{ flex: '1 1 140px', minHeight: 48 }}>
              Save draft
            </button>
            <button type="button" className={styles.btnGhost} disabled={busy === 'template'}
              onClick={saveAsTemplate} style={{ flex: '1 1 160px', minHeight: 48 }}>
              <IconLayers size={15} /> Save as template
            </button>
            <button type="button" className={styles.btnGhost}
              onClick={printLetterhead} style={{ flex: '1 1 180px', minHeight: 48 }}>
              <IconPrinter size={15} /> Print on letterhead
            </button>
            <button type="button" className={styles.btnGhost} disabled={busy === 'save'}
              onClick={() => setDraft(null)} style={{ flex: '1 1 110px', minHeight: 48 }}>
              Cancel
            </button>
          </div>
        </div>

        {showPreview && (
          <aside aria-label="Exact preview" style={{
            flex: '1 1 360px', minWidth: 'min(360px, 100%)',
            position: 'sticky', top: 16,
          }}>
            <strong style={{ fontSize: 14.5 }}>
              Preview — exactly as readers see it ({langLabel(activeLang)})
            </strong>
            <p style={{ margin: '4px 0 12px', color: 'var(--cd-muted)', fontSize: 13 }}>
              Same sheet as the public page and print. PDF/DOCX/poster use the same content.
            </p>
            {(() => {
              const notice = draftNotice();
              return notice ? (
                <NoticeSheet notice={notice} lang={activeLang}
                  qrUrl={shareUrl() || undefined} />
              ) : null;
            })()}
          </aside>
        )}
        </div>
      )}

      {limitPopup && (
        <div className={styles.modalOverlay} role="dialog" aria-modal="true"
          aria-label="Free plan limit reached">
          <div className={styles.modalCard}>
            <h2>Free plan limit reached</h2>
            <p style={{ color: 'var(--cd-muted)', lineHeight: 1.6 }}>
              The Free plan keeps {FREE_PUBLISHED_LIMIT} items (notices, releases,
              advisories, statements, circulars, announcements)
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
