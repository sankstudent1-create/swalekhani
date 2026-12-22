/** Public Notices + Press Releases — shared types, categories and
 *  the public (anon) reader used by /notices pages. Owner CRUD lives
 *  in the dashboard page via the dashboard client + RLS. */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export type NoticeType = 'notice' | 'press';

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
  created_at: string;
  updated_at: string;
}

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

export function formatNoticeDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(`${String(iso).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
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
