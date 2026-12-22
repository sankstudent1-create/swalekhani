import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  fetchNoticeBySlug, formatNoticeDate, noticeBodyHtml, noticeExcerpt,
} from '@/lib/notices';
import ShareActions from '../share-actions';
import styles from '../notices.module.css';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const notice = await fetchNoticeBySlug(slug);
  if (!notice) return { title: 'Notice not found — Swalekhani' };
  const kind = notice.type === 'press' ? 'Press Release' : 'Public Notice';
  const description = noticeExcerpt(notice.body, 155);
  return {
    title: `${notice.title} — ${kind} | Swalekhani`,
    description,
    alternates: { canonical: `/notices/${notice.slug}` },
    openGraph: {
      title: notice.title,
      description,
      type: 'article',
      publishedTime: notice.published_at ?? undefined,
      images: notice.image_url && !notice.image_url.startsWith('data:')
        ? [notice.image_url]
        : ['/dashboard-logo.png'],
    },
  };
}

export default async function NoticeDetailPage({ params }: Props) {
  const { slug } = await params;
  const notice = await fetchNoticeBySlug(slug);
  if (!notice) notFound();

  const kind = notice.type === 'press' ? 'Press Release' : 'Public Notice';
  const lh = notice.letterhead && typeof notice.letterhead === 'object' ? notice.letterhead : null;
  const hasLetterhead = Boolean(lh && (lh.organisation || lh.logo_url || lh.header_text || lh.header_image_url));

  return (
    <main className={styles.wrap} lang={notice.lang || 'en'}>
      <div className={styles.inner}>
        <Link href="/" className={styles.brand}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/dashboard-logo.png" alt="Swalekhani" />
          <span>
            <span className={styles.brandName}>Swalekhani</span>
            <br />
            <span className={styles.brandTag}>LETTERS THAT GET ANSWERS</span>
          </span>
        </Link>

        <article className={styles.sheet}>
          {hasLetterhead && lh && (
            <header className={styles.letterhead}>
              {lh.header_image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={lh.header_image_url} alt="" className={styles.lhHeaderImg} />
              ) : (
                <div className={styles.lhRow}>
                  {lh.logo_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={lh.logo_url} alt="" className={styles.lhLogo} />
                  )}
                  <div>
                    <div className={styles.lhOrg}>{lh.organisation || notice.organisation}</div>
                    {lh.address && <div className={styles.lhLine}>{lh.address}</div>}
                    {(lh.phone || lh.email) && (
                      <div className={styles.lhLine}>
                        {[lh.phone, lh.email].filter(Boolean).join('  ·  ')}
                      </div>
                    )}
                    {lh.header_text && <div className={styles.lhLine}>{lh.header_text}</div>}
                  </div>
                </div>
              )}
              <div className={styles.lhMeta}>
                <span>{notice.outward_no ? `Outward No.: ${notice.outward_no}` : ''}</span>
                <span>Date: {formatNoticeDate(notice.notice_date)}</span>
              </div>
            </header>
          )}
          <div className={styles.kicker}>{kind} · {notice.category}</div>
          <h1 className={styles.title}>{notice.title}</h1>
          <div className={styles.detailMeta}>
            {notice.organisation && <strong style={{ color: '#27303a' }}>{notice.organisation}</strong>}
            <span>{formatNoticeDate(notice.notice_date)}</span>
          </div>
          {notice.image_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={notice.image_url} alt="" className={styles.heroImg} />
          )}
          <div
            className={styles.body}
            dangerouslySetInnerHTML={{ __html: noticeBodyHtml(notice.body) }}
          />
          {hasLetterhead && lh && (lh.signature_name || lh.name || lh.footer_text || lh.footer_image_url) && (
            <footer className={styles.lhFooter}>
              {(lh.signature_name || lh.name) && (
                <div className={styles.lhSign}>
                  <div>{lh.signature_name || lh.name}</div>
                  {lh.designation && <div className={styles.lhLine}>{lh.designation}</div>}
                  {lh.organisation && <div className={styles.lhLine}>{lh.organisation}</div>}
                </div>
              )}
              {lh.footer_image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={lh.footer_image_url} alt="" className={styles.lhFooterImg} />
              ) : lh.footer_text ? (
                <div className={styles.lhFooterText}>{lh.footer_text}</div>
              ) : null}
            </footer>
          )}
          <ShareActions title={notice.title} slug={notice.slug} />
        </article>

        <p className={styles.footer}>
          <Link href="/notices">← All public notices &amp; press releases</Link>
          <br />
          Published with Swalekhani · Swinfosystems LLP
        </p>
      </div>
    </main>
  );
}
