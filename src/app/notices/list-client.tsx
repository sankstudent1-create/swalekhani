'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  categoriesFor, formatNoticeDate, noticeExcerpt, noticeExpired,
  noticeLanguages, type NoticeType, type PublicNotice,
} from '@/lib/notices';
import styles from './notices.module.css';

export default function NoticesList({ items }: { items: PublicNotice[] }) {
  const [tab, setTab] = useState<'all' | NoticeType>('all');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');

  const cats = useMemo(() => {
    const set = new Set<string>();
    items.forEach((i) => { if (tab === 'all' || i.type === tab) set.add(i.category); });
    const known = [...categoriesFor('notice'), ...categoriesFor('press')];
    return known.filter((c) => set.has(c));
  }, [items, tab]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((i) =>
      (tab === 'all' || i.type === tab) &&
      (category === 'all' || i.category === category) &&
      (!q || `${i.title} ${i.organisation} ${i.category} ${i.body}`.toLowerCase().includes(q)));
  }, [items, tab, search, category]);

  const tabBtn = (value: 'all' | NoticeType, label: string) => (
    <button type="button" aria-pressed={tab === value}
      className={`${styles.tab} ${tab === value ? styles.tabOn : ''}`}
      onClick={() => { setTab(value); setCategory('all'); }}>
      {label}
    </button>
  );

  return (
    <>
      <div className={styles.tabs} role="group" aria-label="Filter by type">
        {tabBtn('all', 'All')}
        {tabBtn('notice', 'Public Notices')}
        {tabBtn('press', 'Press Releases')}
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
              ? 'No notice matches your search. Try different words.'
              : 'Public notices and press releases from Swalekhani customers will appear here.'}
          </p>
        </div>
      ) : (
        <div className={styles.grid}>
          {visible.map((n) => (
            <Link key={n.id} href={`/notices/${n.slug}`} className={styles.card}>
              {n.image_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={n.image_url} alt="" className={styles.cardImg} loading="lazy" />
              )}
              <div className={styles.meta}>
                <span className={`${styles.pill} ${n.type === 'press' ? styles.pillPress : ''}`}>
                  {n.type === 'press' ? 'Press Release' : 'Public Notice'}
                </span>
                <span className={styles.pill}>{n.category}</span>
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
              <span style={{ fontWeight: 700, color: '#b3541e', fontSize: 14 }}>
                Read full {n.type === 'press' ? 'release' : 'notice'} →
              </span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
