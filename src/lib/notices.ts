/** Public Notices + Press Releases — shared types, categories and
 *  the public (anon) reader used by /notices pages. Owner CRUD lives
 *  in the dashboard page via the dashboard client + RLS. */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export type NoticeType = 'notice' | 'press';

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
  translations?: Record<string, NoticeTranslation> | null;
  created_at: string;
  updated_at: string;
}

/** Devanagari-first stack so Marathi/Hindi never falls back to a
 *  phone default font (standing design rule). */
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

export const categoriesFor = (type: NoticeType): readonly string[] =>
  type === 'press' ? PRESS_CATEGORIES : NOTICE_CATEGORIES;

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
  notice: string; press: string; noticeNo: string; outwardNo: string;
  date: string; place: string; subject: string; validTill: string;
  closed: string; contact: string; mediaContact: string; about: string;
  authorisedSignatory: string; forImmediateRelease: string;
}

const LABELS: Record<string, NoticeLabels> = {
  en: {
    notice: 'Public Notice', press: 'Press Release', noticeNo: 'Notice No.',
    outwardNo: 'Outward No.', date: 'Date', place: 'Place', subject: 'Subject',
    validTill: 'Last date', closed: 'Closed — last date has passed',
    contact: 'For details, contact', mediaContact: 'Media contact',
    about: 'About', authorisedSignatory: 'Authorised Signatory',
    forImmediateRelease: 'FOR IMMEDIATE RELEASE',
  },
  hi: {
    notice: 'सार्वजनिक सूचना', press: 'प्रेस विज्ञप्ति', noticeNo: 'सूचना क्र.',
    outwardNo: 'जावक क्र.', date: 'दिनांक', place: 'स्थान', subject: 'विषय',
    validTill: 'अंतिम तिथि', closed: 'समाप्त — अंतिम तिथि बीत चुकी है',
    contact: 'विवरण हेतु संपर्क करें', mediaContact: 'मीडिया संपर्क',
    about: 'परिचय', authorisedSignatory: 'अधिकृत हस्ताक्षरकर्ता',
    forImmediateRelease: 'तत्काल प्रकाशनार्थ',
  },
  mr: {
    notice: 'जाहीर सूचना', press: 'प्रसिद्धीपत्रक', noticeNo: 'सूचना क्र.',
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
 *  Render to safe HTML: escape first, then apply the few marks. */
export function noticeBodyHtml(body: string): string {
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
      out.push(`<ul>${list.map((li) => `<li>${inline(li)}</li>`).join('')}</ul>`);
      list = [];
    }
  };
  for (const raw of String(body || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    if (line.startsWith('- ') || line.startsWith('• ')) { list.push(line.slice(2)); continue; }
    flush();
    if (line.startsWith('## ')) out.push(`<h3>${inline(line.slice(3))}</h3>`);
    else if (line.startsWith('# ')) out.push(`<h2>${inline(line.slice(2))}</h2>`);
    else out.push(`<p>${inline(line)}</p>`);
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
