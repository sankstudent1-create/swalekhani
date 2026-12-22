/** Public Notices + Press Releases — shared types, categories and
 *  the public (anon) reader used by /notices pages. Owner CRUD lives
 *  in the dashboard page via the dashboard client + RLS. */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export type NoticeType =
  | 'notice' | 'press' | 'advisory' | 'statement' | 'circular' | 'announcement';

/** Sheet designs, modelled on Indian bank / official formats:
 *  bank-classic — SBI-style public notice (logo top-left, centred
 *    underlined heading, corner accent, justified body);
 *  letterhead-press — Bank of Baroda press release on letterhead
 *    (logo + website/email, Place/Date, bold headline, dateline);
 *  poster-card — BOB poster notice (accent banner, white rounded
 *    card on a soft tinted background);
 *  framed — HDFC press / MEA statement / embassy advisory
 *    (ruled frame, centred heading, statement date bar). */
export type NoticeStyle =
  | 'bank-classic' | 'letterhead-press' | 'poster-card' | 'framed';

/** One language variant of the reader-facing text. The primary
 *  language lives in title/subject/body columns; other languages
 *  live in translations jsonb keyed by language id. */
export interface NoticeTranslation {
  title: string;
  subject: string;
  body: string;
}

export interface PublicNotice {
  id: string;
  user_id: string;
  type: NoticeType;
  title: string;
  category: string;
  body: string;
  organisation: string;
  profile_id: string | null;
  image_url: string;
  lang: string;
  slug: string;
  status: 'draft' | 'published';
  notice_date: string;
  published_at: string | null;
  letterhead?: NoticeLetterhead | null;
  outward_no?: string;
  /* Phase 12 structured fields (optional until the migration runs;
     every reader must tolerate them being absent). */
  notice_no?: string;
  place?: string;
  issuing_authority?: string;
  /** Notice subject line / press sub-headline. */
  subject?: string;
  /** Last date to act / respond (ISO date), '' when none. */
  valid_till?: string | null;
  signatory_name?: string;
  signatory_designation?: string;
  contact_name?: string;
  contact_phone?: string;
  contact_email?: string;
  /** Press "About the organisation" boilerplate. */
  boilerplate?: string;
  quote?: string;
  quote_by?: string;
  /** Press release line, e.g. FOR IMMEDIATE RELEASE. */
  release_line?: string;
  /* Phase 13 design fields (optional until the migration runs;
     '' / absent = default style for the type, style accent). */
  design_style?: NoticeStyle | '' | null;
  /** Accent colour as #rrggbb, '' / absent = style default. */
  accent_color?: string | null;
  /* Phase 14 typography (optional until migration; '' / absent =
     default font for the design style, scale 1, line-height auto). */
  font_preset?: NoticeFontPreset | '' | null;
  /** Heading-only preset override; '' = same as font_preset. */
  heading_font?: NoticeFontPreset | '' | null;
  /** Body size scale 0.9–1.2 (1 = standard). */
  font_scale?: number | null;
  /** Body line-height 1.5–2.0 (0/absent = preset default). */
  line_height?: number | null;
  /** Heading weight 600 | 700 | 800. */
  heading_weight?: number | null;
  translations?: Record<string, NoticeTranslation> | null;
  created_at: string;
  updated_at: string;
}

/** Devanagari-first stack so Marathi/Hindi never falls back to a
 *  phone default font (standing design rule). */
/** Font presets (Phase 14), modelled on Indian bank / official
 *  typography: SBI/BOB/HDFC notices are clean sans (Poppins/Noto
 *  Sans), MEA statements and newspaper press releases are serif
 *  (Source Serif / Times-like Liberation Serif), Marathi/Hindi
 *  official text reads best in Noto/Tiro/Martel Devanagari, Hind
 *  and Mukta are the screen-official Devanagari sans faces, Baloo 2
 *  and Rajdhani are display faces for posters/announcements.
 *  Every preset pairs a Latin face with a Devanagari face of the
 *  same character so EN/MR/HI never fall back to a phone default;
 *  other scripts keep their Noto script font in every renderer. */
export type NoticeFontPreset =
  | 'bank-sans' | 'official-serif' | 'classic-times' | 'newspaper'
  | 'hind-official' | 'mukta-modern' | 'poster-display' | 'rajdhani-head';

export interface NoticeFontMeta {
  id: NoticeFontPreset; label: string; desc: string;
  /** CSS stacks (web sheet, HTML export, poster). */
  headingStack: string; bodyStack: string;
  /** @react-pdf family names, Latin first then Devanagari. */
  pdfHeading: string[]; pdfBody: string[];
  /** DOCX font names (Latin / complex-script). */
  docxHeading: string; docxBody: string; docxCs: string;
  /** Default body line-height for this preset. */
  lineHeight: number;
  /** Live specimen shown in the picker. */
  sample: string;
}

const DEVA_SANS = "'Noto Sans Devanagari','Nirmala UI','Mangal'";
const DEVA_SERIF = "'Noto Serif Devanagari','Tiro Devanagari Hindi','Mangal'";

export const NOTICE_FONTS: NoticeFontMeta[] = [
  {
    id: 'bank-sans', label: 'Bank Sans',
    desc: 'SBI / BOB notice style — Poppins headings, clean Noto body. Best all-round bank look.',
    headingStack: `'Poppins',${DEVA_SANS},system-ui,sans-serif`,
    bodyStack: `'Noto Sans',${DEVA_SANS},system-ui,sans-serif`,
    pdfHeading: ['NoticePoppins', 'NoticeDeva'],
    pdfBody: ['NoticeNotoSans', 'NoticeDeva'],
    docxHeading: 'Poppins', docxBody: 'Calibri', docxCs: 'Noto Sans Devanagari',
    lineHeight: 1.78, sample: 'जाहीर सूचना · Public Notice',
  },
  {
    id: 'official-serif', label: 'Official Serif',
    desc: 'MEA statement style — Source Serif with Noto Serif Devanagari. Formal and calm.',
    headingStack: `'Source Serif 4',${DEVA_SERIF},Georgia,serif`,
    bodyStack: `'Source Serif 4',${DEVA_SERIF},Georgia,serif`,
    pdfHeading: ['NoticeSourceSerif', 'NoticeDevaSerif'],
    pdfBody: ['NoticeSourceSerif', 'NoticeDevaSerif'],
    docxHeading: 'Georgia', docxBody: 'Georgia', docxCs: 'Noto Serif Devanagari',
    lineHeight: 1.82, sample: 'निवेदन · Official Statement',
  },
  {
    id: 'classic-times', label: 'Classic Times',
    desc: 'Newspaper / court-notice serif — Times-like Latin, Tiro Devanagari for Marathi/Hindi.',
    headingStack: `'Liberation Serif','Tiro Devanagari Marathi','Tiro Devanagari Hindi',${DEVA_SERIF},'Times New Roman',serif`,
    bodyStack: `'Liberation Serif','Tiro Devanagari Marathi','Tiro Devanagari Hindi',${DEVA_SERIF},'Times New Roman',serif`,
    pdfHeading: ['NoticeLiberation', 'NoticeTiroMr', 'NoticeDevaSerif'],
    pdfBody: ['NoticeLiberation', 'NoticeTiroMr', 'NoticeDevaSerif'],
    docxHeading: 'Times New Roman', docxBody: 'Times New Roman',
    docxCs: 'Tiro Devanagari Marathi',
    lineHeight: 1.75, sample: 'प्रसिद्धीपत्रक · Press Release',
  },
  {
    id: 'newspaper', label: 'Newspaper',
    desc: 'Martel — sturdy Devanagari-first serif made for Hindi/Marathi newsprint.',
    headingStack: `'Martel',${DEVA_SERIF},Georgia,serif`,
    bodyStack: `'Martel',${DEVA_SERIF},Georgia,serif`,
    pdfHeading: ['NoticeMartel', 'NoticeDevaSerif'],
    pdfBody: ['NoticeMartel', 'NoticeDevaSerif'],
    docxHeading: 'Martel', docxBody: 'Martel', docxCs: 'Martel',
    lineHeight: 1.85, sample: 'परिपत्रक · Circular',
  },
  {
    id: 'hind-official', label: 'Hind Official',
    desc: 'Hind — the government/screen Devanagari sans. Very readable at small sizes.',
    headingStack: `'Hind',${DEVA_SANS},system-ui,sans-serif`,
    bodyStack: `'Hind',${DEVA_SANS},system-ui,sans-serif`,
    pdfHeading: ['NoticeHind', 'NoticeDeva'],
    pdfBody: ['NoticeHind', 'NoticeDeva'],
    docxHeading: 'Hind', docxBody: 'Hind', docxCs: 'Hind',
    lineHeight: 1.8, sample: 'मार्गदर्शक सूचना · Advisory',
  },
  {
    id: 'mukta-modern', label: 'Mukta Modern',
    desc: 'Mukta — friendly humanist sans, great for customer-facing notices and posters.',
    headingStack: `'Mukta',${DEVA_SANS},system-ui,sans-serif`,
    bodyStack: `'Mukta',${DEVA_SANS},system-ui,sans-serif`,
    pdfHeading: ['NoticeMukta', 'NoticeDeva'],
    pdfBody: ['NoticeMukta', 'NoticeDeva'],
    docxHeading: 'Mukta', docxBody: 'Mukta', docxCs: 'Mukta',
    lineHeight: 1.78, sample: 'घोषणा · Announcement',
  },
  {
    id: 'poster-display', label: 'Poster Display',
    desc: 'Baloo 2 display headings with Mukta body — notice-board and WhatsApp posters.',
    headingStack: `'Baloo 2',${DEVA_SANS},system-ui,sans-serif`,
    bodyStack: `'Mukta',${DEVA_SANS},system-ui,sans-serif`,
    pdfHeading: ['NoticeBaloo', 'NoticeDeva'],
    pdfBody: ['NoticeMukta', 'NoticeDeva'],
    docxHeading: 'Baloo 2', docxBody: 'Mukta', docxCs: 'Mukta',
    lineHeight: 1.75, sample: 'जाहीर सूचना · PUBLIC NOTICE',
  },
  {
    id: 'rajdhani-head', label: 'Rajdhani Head',
    desc: 'Rajdhani condensed headings with Hind body — modern bank / fintech feel.',
    headingStack: `'Rajdhani',${DEVA_SANS},system-ui,sans-serif`,
    bodyStack: `'Hind',${DEVA_SANS},system-ui,sans-serif`,
    pdfHeading: ['NoticeRajdhani', 'NoticeDeva'],
    pdfBody: ['NoticeHind', 'NoticeDeva'],
    docxHeading: 'Rajdhani', docxBody: 'Hind', docxCs: 'Hind',
    lineHeight: 1.78, sample: 'सार्वजनिक सूचना · Public Notice',
  },
];

/** Default font preset per sheet design. */
const STYLE_FONTS: Record<NoticeStyle, NoticeFontPreset> = {
  'bank-classic': 'bank-sans',
  'letterhead-press': 'bank-sans',
  'poster-card': 'poster-display',
  framed: 'official-serif',
};

export const defaultFontFor = (style: NoticeStyle): NoticeFontPreset =>
  STYLE_FONTS[style] ?? 'bank-sans';

export const isNoticeFont = (v: unknown): v is NoticeFontPreset =>
  NOTICE_FONTS.some((f) => f.id === v);

export const noticeFontMeta = (id: NoticeFontPreset): NoticeFontMeta =>
  NOTICE_FONTS.find((f) => f.id === id) ?? NOTICE_FONTS[0];

export interface NoticeTypography {
  preset: NoticeFontMeta;
  heading: NoticeFontMeta;
  /** Body size scale, clamped 0.9–1.2. */
  scale: number;
  /** Body line-height, clamped 1.5–2.0. */
  lineHeight: number;
  /** Heading weight 600 | 700 | 800. */
  headingWeight: number;
}

/** The typography a notice actually renders with: saved preset /
 *  heading override / size / line-height / weight, else the
 *  design-style defaults. Every renderer uses this one resolver. */
export function resolveNoticeTypography(
  n: Pick<PublicNotice, 'type' | 'design_style' | 'font_preset' |
    'heading_font' | 'font_scale' | 'line_height' | 'heading_weight'>,
): NoticeTypography {
  const preset = noticeFontMeta(
    isNoticeFont(n.font_preset) ? n.font_preset
      : defaultFontFor(resolveNoticeStyle(n)));
  const heading = isNoticeFont(n.heading_font)
    ? noticeFontMeta(n.heading_font) : preset;
  const scaleRaw = Number(n.font_scale);
  const scale = Number.isFinite(scaleRaw) && scaleRaw > 0
    ? Math.min(1.2, Math.max(0.9, scaleRaw)) : 1;
  const lhRaw = Number(n.line_height);
  const lineHeight = Number.isFinite(lhRaw) && lhRaw > 0
    ? Math.min(2, Math.max(1.5, lhRaw)) : preset.lineHeight;
  const w = Number(n.heading_weight);
  const headingWeight = w === 600 || w === 700 ? w : 800;
  return { preset, heading, scale, lineHeight, headingWeight };
}

export const NOTICE_FONT_STACK =
  "'Poppins','Noto Sans Devanagari','Nirmala UI','Mangal',system-ui,sans-serif";
export const NOTICE_SERIF_STACK =
  "'Source Serif 4','Noto Serif Devanagari','Tiro Devanagari Hindi',Georgia,serif";

export interface NoticeLetterhead {
  organisation?: string;
  name?: string;
  designation?: string;
  address?: string;
  phone?: string;
  email?: string;
  website?: string;
  logo_url?: string;
  header_text?: string;
  footer_text?: string;
  header_image_url?: string;
  footer_image_url?: string;
  signature_name?: string;
}

export const NOTICE_CATEGORIES = [
  'Auction', 'Tender', 'Meeting / AGM', 'Lost & Found', 'Recruitment', 'General',
] as const;

export const PRESS_CATEGORIES = [
  'Announcement', 'Achievement', 'Event', 'Statement',
] as const;

export const ADVISORY_CATEGORIES = [
  'Travel', 'Safety', 'Health', 'Weather', 'Urgent', 'General',
] as const;

export const STATEMENT_CATEGORIES = [
  'Official Statement', 'Clarification', 'Condolence', 'Policy', 'General',
] as const;

export const CIRCULAR_CATEGORIES = [
  'Office Order', 'Policy', 'HR / Staff', 'Rates & Charges', 'Holiday', 'General',
] as const;

export const ANNOUNCEMENT_CATEGORIES = [
  'Launch', 'Event', 'Result', 'Holiday', 'General',
] as const;

const CATEGORIES: Record<NoticeType, readonly string[]> = {
  notice: NOTICE_CATEGORIES,
  press: PRESS_CATEGORIES,
  advisory: ADVISORY_CATEGORIES,
  statement: STATEMENT_CATEGORIES,
  circular: CIRCULAR_CATEGORIES,
  announcement: ANNOUNCEMENT_CATEGORIES,
};

export const categoriesFor = (type: NoticeType): readonly string[] =>
  CATEGORIES[type] ?? NOTICE_CATEGORIES;

/** The six document types. `heading` is the English sheet heading
 *  (localised headings come from noticeLabels); `defaultStyle` is
 *  used when the notice carries no design_style of its own. */
export const NOTICE_TYPES: {
  id: NoticeType; label: string; heading: string; defaultStyle: NoticeStyle;
}[] = [
  { id: 'notice', label: 'Public Notice', heading: 'PUBLIC NOTICE', defaultStyle: 'bank-classic' },
  { id: 'press', label: 'Press Release', heading: 'PRESS RELEASE', defaultStyle: 'letterhead-press' },
  { id: 'advisory', label: 'Advisory', heading: 'ADVISORY', defaultStyle: 'framed' },
  { id: 'statement', label: 'Statement', heading: 'STATEMENT', defaultStyle: 'framed' },
  { id: 'circular', label: 'Circular', heading: 'CIRCULAR', defaultStyle: 'bank-classic' },
  { id: 'announcement', label: 'Announcement', heading: 'ANNOUNCEMENT', defaultStyle: 'poster-card' },
];

export const NOTICE_STYLES: { id: NoticeStyle; label: string; desc: string }[] = [
  {
    id: 'bank-classic', label: 'Bank Classic',
    desc: 'Bank public-notice format — logo top-left, centred underlined heading, justified text.',
  },
  {
    id: 'letterhead-press', label: 'Letterhead Press',
    desc: 'Press release on letterhead — website/email, Place & Date, bold headline and dateline.',
  },
  {
    id: 'poster-card', label: 'Poster Card',
    desc: 'Colour banner with a white rounded card on a soft background — made for sharing.',
  },
  {
    id: 'framed', label: 'Framed Official',
    desc: 'Ruled frame with centred heading — statements, advisories and official releases.',
  },
];

export const defaultStyleFor = (type: NoticeType): NoticeStyle =>
  NOTICE_TYPES.find((t) => t.id === type)?.defaultStyle ?? 'bank-classic';

/** The style a notice actually renders in: its saved design_style
 *  when valid, else the default for its type. */
export function resolveNoticeStyle(
  n: Pick<PublicNotice, 'type' | 'design_style'>,
): NoticeStyle {
  const s = n.design_style;
  return s && NOTICE_STYLES.some((x) => x.id === s) ? s : defaultStyleFor(n.type);
}

/** Accent presets offered in the editor (bank / official colours). */
export const NOTICE_ACCENTS: { id: string; label: string; value: string }[] = [
  { id: 'bank-blue', label: 'Bank Blue', value: '#1d4e9e' },
  { id: 'bob-orange', label: 'Baroda Orange', value: '#e86a17' },
  { id: 'deep-navy', label: 'Deep Navy', value: '#1f3a5f' },
  { id: 'maroon', label: 'Maroon', value: '#7f1d2d' },
  { id: 'teal', label: 'Teal', value: '#0f766e' },
  { id: 'forest', label: 'Forest Green', value: '#166534' },
  { id: 'royal-purple', label: 'Royal Purple', value: '#5b21b6' },
  { id: 'charcoal', label: 'Charcoal', value: '#27303a' },
];

/** Style-default accents, used when accent_color is unset. */
const STYLE_ACCENTS: Record<NoticeStyle, string> = {
  'bank-classic': '#1d4e9e',
  'letterhead-press': '#e86a17',
  'poster-card': '#e86a17',
  framed: '#1f3a5f',
};

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

/** The accent a notice renders with: its saved #rrggbb when valid,
 *  else the default for its resolved style. Always #rrggbb. */
export function resolveNoticeAccent(
  n: Pick<PublicNotice, 'type' | 'design_style' | 'accent_color'>,
): string {
  const c = (n.accent_color || '').trim();
  return HEX_RE.test(c) ? c.toLowerCase() : STYLE_ACCENTS[resolveNoticeStyle(n)];
}

/** #rrggbb + alpha → rgba() string, for soft tints of the accent. */
export function accentTint(hex: string, alpha: number): string {
  const m = /^#([0-9a-fA-F]{6})$/.exec(hex.trim());
  if (!m) return hex;
  const v = parseInt(m[1], 16);
  return `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${alpha})`;
}

export const NOTICE_LANGS: { id: string; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिंदी (Hindi)' },
  { id: 'mr', label: 'मराठी (Marathi)' },
  { id: 'gu', label: 'ગુજરાતી (Gujarati)' },
  { id: 'bn', label: 'বাংলা (Bengali)' },
  { id: 'ta', label: 'தமிழ் (Tamil)' },
  { id: 'te', label: 'తెలుగు (Telugu)' },
  { id: 'kn', label: 'ಕನ್ನಡ (Kannada)' },
  { id: 'ml', label: 'മലയാളം (Malayalam)' },
  { id: 'pa', label: 'ਪੰਜਾਬੀ (Punjabi)' },
];

export function slugifyNotice(title: string): string {
  const base = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
  const suffix = Math.random().toString(36).slice(2, 8);
  return `${base || 'notice'}-${suffix}`;
}

export const noticeUrl = (slug: string) => `/notices/${slug}`;

/** Languages this notice can actually be read in: primary first,
 *  then translations that carry text. */
export function noticeLanguages(n: Pick<PublicNotice, 'lang' | 'translations'>): string[] {
  const langs = [n.lang || 'en'];
  const tr = n.translations && typeof n.translations === 'object' ? n.translations : {};
  for (const [id, v] of Object.entries(tr)) {
    if (id !== langs[0] && v && (v.title?.trim() || v.body?.trim())) langs.push(id);
  }
  return langs;
}

export interface ResolvedNoticeText extends NoticeTranslation { lang: string }

/** Title/subject/body in the requested language, falling back to
 *  the primary language when that variant is missing or empty. */
export function resolveNoticeText(
  n: Pick<PublicNotice, 'lang' | 'title' | 'subject' | 'body' | 'translations'>,
  lang?: string,
): ResolvedNoticeText {
  const primary = n.lang || 'en';
  if (lang && lang !== primary) {
    const v = n.translations?.[lang];
    if (v && (v.title?.trim() || v.body?.trim())) {
      return {
        lang,
        title: v.title?.trim() || n.title,
        subject: v.subject?.trim() || n.subject || '',
        body: v.body?.trim() || n.body,
      };
    }
  }
  return { lang: primary, title: n.title, subject: n.subject || '', body: n.body };
}

export interface NoticeLabels {
  notice: string; press: string; advisory: string; statement: string;
  circular: string; announcement: string;
  noticeNo: string; outwardNo: string;
  date: string; place: string; subject: string; validTill: string;
  closed: string; contact: string; mediaContact: string; about: string;
  authorisedSignatory: string; forImmediateRelease: string;
}

const LABELS: Record<string, NoticeLabels> = {
  en: {
    notice: 'Public Notice', press: 'Press Release', advisory: 'Advisory',
    statement: 'Statement', circular: 'Circular', announcement: 'Announcement',
    noticeNo: 'Notice No.',
    outwardNo: 'Outward No.', date: 'Date', place: 'Place', subject: 'Subject',
    validTill: 'Last date', closed: 'Closed — last date has passed',
    contact: 'For details, contact', mediaContact: 'Media contact',
    about: 'About', authorisedSignatory: 'Authorised Signatory',
    forImmediateRelease: 'FOR IMMEDIATE RELEASE',
  },
  hi: {
    notice: 'सार्वजनिक सूचना', press: 'प्रेस विज्ञप्ति', advisory: 'परामर्श सूचना',
    statement: 'वक्तव्य', circular: 'परिपत्र', announcement: 'घोषणा',
    noticeNo: 'सूचना क्र.',
    outwardNo: 'जावक क्र.', date: 'दिनांक', place: 'स्थान', subject: 'विषय',
    validTill: 'अंतिम तिथि', closed: 'समाप्त — अंतिम तिथि बीत चुकी है',
    contact: 'विवरण हेतु संपर्क करें', mediaContact: 'मीडिया संपर्क',
    about: 'परिचय', authorisedSignatory: 'अधिकृत हस्ताक्षरकर्ता',
    forImmediateRelease: 'तत्काल प्रकाशनार्थ',
  },
  mr: {
    notice: 'जाहीर सूचना', press: 'प्रसिद्धीपत्रक', advisory: 'मार्गदर्शक सूचना',
    statement: 'निवेदन', circular: 'परिपत्रक', announcement: 'घोषणा',
    noticeNo: 'सूचना क्र.',
    outwardNo: 'जावक क्र.', date: 'दिनांक', place: 'ठिकाण', subject: 'विषय',
    validTill: 'शेवटची तारीख', closed: 'बंद — शेवटची तारीख उलटून गेली आहे',
    contact: 'अधिक माहितीसाठी संपर्क', mediaContact: 'माध्यम संपर्क',
    about: 'परिचय', authorisedSignatory: 'अधिकृत स्वाक्षरीकर्ता',
    forImmediateRelease: 'तात्काळ प्रसिद्धीसाठी',
  },
};

/** Chrome labels for a language; languages without a full label set
 *  yet fall back to English labels around their translated text. */
export const noticeLabels = (lang: string): NoticeLabels => LABELS[lang] ?? LABELS.en;

/** Sheet heading for a type in a language, e.g. PUBLIC NOTICE /
 *  जाहीर सूचना. Renderers uppercase it for Latin scripts. */
export const noticeHeading = (type: NoticeType, lang = 'en'): string =>
  noticeLabels(lang)[type] ?? noticeLabels(lang).notice;

/** True when valid_till is a real date before today (local). */
export function noticeExpired(validTill: string | null | undefined): boolean {
  if (!validTill) return false;
  const d = String(validTill).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  return d < new Date().toISOString().slice(0, 10);
}

const DATE_LOCALES: Record<string, string> = {
  en: 'en-IN', hi: 'hi-IN', mr: 'mr-IN', gu: 'gu-IN', bn: 'bn-IN',
  ta: 'ta-IN', te: 'te-IN', kn: 'kn-IN', ml: 'ml-IN', pa: 'pa-IN',
};

export function formatNoticeDate(iso: string | null | undefined, lang = 'en'): string {
  if (!iso) return '';
  const d = new Date(`${String(iso).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(DATE_LOCALES[lang] ?? 'en-IN', {
    day: 'numeric', month: 'long', year: 'numeric',
  });
}

/** Body is stored as light markdown (**bold**, ## heading, - list).
 *  Render to safe HTML: escape first, then apply the few marks.
 *  With `numbered` (advisories), every paragraph/list line becomes
 *  a numbered point in one <ol>; headings stay unnumbered and
 *  restart the sequence after them. */
export function noticeBodyHtml(body: string, opts?: { numbered?: boolean }): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const inline = (s: string) =>
    esc(s)
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>');
  const out: string[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) {
      const tag = opts?.numbered ? 'ol' : 'ul';
      out.push(`<${tag}>${list.map((li) => `<li>${inline(li)}</li>`).join('')}</${tag}>`);
      list = [];
    }
  };
  for (const raw of String(body || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) { if (!opts?.numbered) flush(); continue; }
    if (line.startsWith('- ') || line.startsWith('• ')) { list.push(line.slice(2)); continue; }
    if (line.startsWith('## ') || line.startsWith('# ')) {
      flush();
      const level = line.startsWith('## ') ? 3 : 2;
      out.push(`<h${level}>${inline(line.slice(level))}</h${level}>`);
    } else if (opts?.numbered) {
      list.push(line);
    } else {
      flush();
      out.push(`<p>${inline(line)}</p>`);
    }
  }
  flush();
  return out.join('');
}

export interface NoticeBlock {
  type: 'h2' | 'h3' | 'p' | 'li';
  /** Inline segments; bold/italic from **marks** / *marks*. */
  segments: { text: string; bold?: boolean; italic?: boolean }[];
}

const parseInline = (s: string): NoticeBlock['segments'] => {
  const out: NoticeBlock['segments'] = [];
  const re = /\*\*([^*]+)\*\*|\*([^*]+)\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s)) !== null) {
    if (m.index > last) out.push({ text: s.slice(last, m.index) });
    out.push(m[1] !== undefined ? { text: m[1], bold: true } : { text: m[2], italic: true });
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push({ text: s.slice(last) });
  return out.length ? out : [{ text: s }];
};

/** Parse the light-markdown body into blocks for PDF/DOCX/poster
 *  renderers (the HTML renderer above applies the same rules). */
export function parseNoticeBlocks(body: string): NoticeBlock[] {
  const blocks: NoticeBlock[] = [];
  for (const raw of String(body || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('- ') || line.startsWith('• ')) {
      blocks.push({ type: 'li', segments: parseInline(line.slice(2)) });
    } else if (line.startsWith('## ')) {
      blocks.push({ type: 'h3', segments: parseInline(line.slice(3)) });
    } else if (line.startsWith('# ')) {
      blocks.push({ type: 'h2', segments: parseInline(line.slice(2)) });
    } else {
      blocks.push({ type: 'p', segments: parseInline(line) });
    }
  }
  return blocks;
}

/** Blocks with advisory numbering: paragraph/list blocks get a
 *  running number (restarting after each heading), headings get
 *  null. PDF/DOCX renderers use this for advisory points. */
export function numberedNoticeBlocks(
  body: string,
): { block: NoticeBlock; number: number | null }[] {
  let n = 0;
  return parseNoticeBlocks(body).map((block) => {
    if (block.type === 'h2' || block.type === 'h3') { n = 0; return { block, number: null }; }
    n += 1;
    return { block, number: n };
  });
}

export const noticePlainText = (body: string): string =>
  parseNoticeBlocks(body)
    .map((b) => b.segments.map((s) => s.text).join(''))
    .join('\n\n');

export const noticeExcerpt = (body: string, max = 160): string => {
  const text = String(body || '')
    .replace(/[#*>-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
};

/* ── Public reader (server components, anon key, published only) ── */
let publicClient: SupabaseClient | null = null;
function getPublicClient(): SupabaseClient | null {
  if (publicClient) return publicClient;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;
  publicClient = createClient(url, anon, { auth: { persistSession: false } });
  return publicClient;
}

export async function fetchPublishedNotices(limit = 100): Promise<PublicNotice[]> {
  const supabase = getPublicClient();
  if (!supabase) return [];
  try {
    const { data, error } = await supabase
      .from('cd_public_notices')
      .select('*')
      .eq('status', 'published')
      .order('notice_date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) return [];
    return (data as PublicNotice[]) ?? [];
  } catch {
    return [];
  }
}

export async function fetchNoticeBySlug(slug: string): Promise<PublicNotice | null> {
  const supabase = getPublicClient();
  if (!supabase) return null;
  try {
    const { data, error } = await supabase
      .from('cd_public_notices')
      .select('*')
      .eq('slug', slug)
      .eq('status', 'published')
      .maybeSingle();
    if (error) return null;
    return (data as PublicNotice) ?? null;
  } catch {
    return null;
  }
}
