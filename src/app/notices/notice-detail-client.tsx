'use client';

/** Public notice/press page body: language switcher (Marathi /
 *  Hindi / English + any stored variant) over the shared
 *  NoticeSheet, so readers see exactly the editor preview. */
import { useState, useSyncExternalStore } from 'react';
import { NOTICE_LANGS, noticeLanguages, type PublicNotice } from '@/lib/notices';
import NoticeSheet from '@/components/notices/NoticeSheet';
import ShareActions from './share-actions';
import styles from './notices.module.css';

export default function NoticeDetailClient({ notice }: { notice: PublicNotice }) {
  const langs = noticeLanguages(notice);
  const [lang, setLang] = useState(notice.lang || 'en');
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => '',
  );
  const url = origin ? `${origin}/notices/${notice.slug}` : '';

  return (
    <>
      {langs.length > 1 && (
        <div className={styles.tabs} role="tablist" aria-label="Read in language">
          {langs.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={lang === id}
              className={`${styles.tab} ${lang === id ? styles.tabOn : ''}`}
              onClick={() => setLang(id)}
            >
              {NOTICE_LANGS.find((l) => l.id === id)?.label ?? id}
            </button>
          ))}
        </div>
      )}
      <NoticeSheet notice={notice} lang={lang} qrUrl={url || undefined} />
      <ShareActions notice={notice} lang={lang} />
    </>
  );
}
