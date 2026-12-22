'use client';

/** Public list: All + the six publication types, category/search
 *  filters, cards carrying each item's type, design style and
 *  accent colour so the list matches the sheet it opens. */
import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  categoriesFor, formatNoticeDate, noticeExcerpt, noticeExpired,
  noticeLanguages, NOTICE_TYPES, NOTICE_STYLES,
  type NoticeType, type PublicNotice,
} from '@/lib/notices';
import styles from './notices.module.css';

const TYPE_LABEL: Record<NoticeType, string> = {
  notice: 'Public Notice', press: 'Press Release', advisory: 'Advisory',
  statement: 'Statement', circular: 'Circular', announcement: 'Announcement',
};
const TYPE_PLURAL: Record<NoticeType, string> = {
  notice: 'Public Notices', press: 'Press Releases', advisory: 'Advisories',
  statement: 'Statements', circular: 'Circulars', announcement: 'Announcements',
};
const TYPE_ACCENT: Record<NoticeType, string> = {
  notice: '#22409a', press: '#c2410c', advisory: '#b91c1c',
  statement: '#0b2c4a', circular: '#004c8f', announcement: '#0f766e',
};

/** All six tabs always present; labels from the core list where it
 *  provides them, local plurals otherwise. */
const TABS: { id: NoticeType; label: string }[] = (
  Object.keys(TYPE_LABEL) as NoticeType[]
).map((id) => ({
  id,
  label: NOTICE_TYPES.find((t) => t.id === id)?.label || TYPE_PLURAL[id],
}));

const styleLabel = (n: PublicNotice): string => {
  const found = NOTICE_STYLES.find((st) => st.id === n.design_style);
  if (found) return found.label;
  const fallback = NOTICE_TYPES.find((t) => t.id === n.type)?.defaultStyle;
  return NOTICE_STYLES.find((st) => st.id === fallback)?.label || '';
};

const accentOf = (n: PublicNotice): string =>
  (/^#[0-9a-fA-F]{6}$/.test(String(n.accent_color || '').trim())
    ? String(n.accent_color).trim().toLowerCase()
    : TYPE_ACCENT[n.type] ?? '#22409a');

export default function NoticesList({ items }: { items: PublicNotice[] }) {
  const [tab, setTab] = useState<'all' | NoticeType>('all');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');

  const counts = useMemo(() => Object.fromEntries(
    TABS.map((t) => [t.id, items.filter((i) => i.type === t.id).length]),
  ) as Record<NoticeType, number>, [items]);

  const cats = useMemo(() => {
    const present = new Set<string>();
    items.forEach((i) => {
      if ((tab === 'all' || i.type === tab) && i.category) present.add(i.category);
    });
    const known = TABS.flatMap((t) => [...categoriesFor(t.id)]);
    return [
      ...known.filter((c, i) => present.has(c) && known.indexOf(c) === i),
      ...[...present].filter((c) => !known.includes(c)),
    ];
  }, [items, tab]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((i) =>
      (tab === 'all' || i.type === tab) &&
      (category === 'all' || i.category === category) &&
      (!q || `${i.title} ${i.organisation} ${i.category} ${TYPE_LABEL[i.type] ?? ''} ${i.body}`
        .toLowerCase().includes(q)));
  }, [items, tab, search, category]);

  const tabBtn = (value: 'all' | NoticeType, label: string, count: number) => (
    <button key={value} type="button" aria-pressed={tab === value}
      className={`${styles.tab} ${tab === value ? styles.tabOn : ''}`}
      onClick={() => { setTab(value); setCategory('all'); }}>
      {label} ({count})
    </button>
  );

  return (
    <>
      <div className={styles.tabs} role="group" aria-label="Filter by type">
        {tabBtn('all', 'All', items.length)}
        {TABS.map((t) => tabBtn(t.id, TYPE_PLURAL[t.id], counts[t.id]))}
      </div>
      <div className={styles.controls}>
        <input className={styles.search} type="search" value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search notices, organisations…" aria-label="Search notices" />
        <select className={styles.select} value={category}
          onChange={(e) => setCategory(e.target.value)} aria-label="Category">
          <option value="all">All categories</option>
          {cats.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {visible.length === 0 ? (
        <div className={styles.empty}>
          <h2 style={{ margin: '0 0 8px', color: '#27303a' }}>Nothing here yet</h2>
          <p style={{ margin: 0 }}>
            {items.length
              ? `No ${tab === 'all' ? 'item' : TYPE_LABEL[tab].toLowerCase()} matches your search. Try different words.`
              : 'Public notices, press releases, advisories, statements, circulars and announcements from Swalekhani customers will appear here.'}
          </p>
        </div>
      ) : (
        <div className={styles.grid}>
          {visible.map((n) => {
            const accent = accentOf(n);
            return (
              <Link key={n.id} href={`/notices/${n.slug}`} className={styles.card}
                style={{ borderTop: `4px solid ${accent}` }}>
                {n.image_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={n.image_url} alt="" className={styles.cardImg} loading="lazy" />
                )}
                <div className={styles.meta}>
                  <span className={styles.pill}
                    style={{ background: accent, color: '#fff' }}>
                    {TYPE_LABEL[n.type] ?? 'Public Notice'}
                  </span>
                  <span className={styles.pill}>{n.category}</span>
                  {styleLabel(n) && (
                    <span className={styles.pill}
                      style={{ background: '#fff', border: `1.5px solid ${accent}`, color: accent }}>
                      {styleLabel(n)}
                    </span>
                  )}
                  <span>{formatNoticeDate(n.notice_date)}</span>
                  {n.valid_till && (
                    <span className={styles.pill} style={noticeExpired(n.valid_till)
                      ? { background: '#fee2e2', color: '#991b1b' } : undefined}>
                      {noticeExpired(n.valid_till)
                        ? 'Closed'
                        : `Last date ${formatNoticeDate(n.valid_till)}`}
                    </span>
                  )}
                  {noticeLanguages(n).length > 1 && (
                    <span className={styles.pill}>
                      {noticeLanguages(n).map((l) => l.toUpperCase()).join(' · ')}
                    </span>
                  )}
                </div>
                <h2 className={styles.cardTitle}>{n.title}</h2>
                {n.organisation && <div className={styles.org}>{n.organisation}</div>}
                <p className={styles.excerpt}>
                  {n.subject?.trim() || noticeExcerpt(n.body)}
                </p>
                <span style={{ fontWeight: 700, color: accent, fontSize: 14 }}>
                  Read full {(TYPE_LABEL[n.type] ?? 'notice').toLowerCase()} →
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
