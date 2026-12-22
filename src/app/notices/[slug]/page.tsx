import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  fetchNoticeBySlug, noticeExcerpt, noticeLanguages, NOTICE_TYPES,
} from '@/lib/notices';
import NoticeDetailClient from '../notice-detail-client';
import styles from '../notices.module.css';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const notice = await fetchNoticeBySlug(slug);
  if (!notice) return { title: 'Notice not found — Swalekhani' };
  const kind = NOTICE_TYPES.find((t) => t.id === notice.type)?.label ?? 'Public Notice';
  const description = notice.subject?.trim() || noticeExcerpt(notice.body, 155);
  return {
    title: `${notice.title} — ${kind} | Swalekhani`,
    description,
    alternates: {
      canonical: `/notices/${notice.slug}`,
      languages: Object.fromEntries(
        noticeLanguages(notice).map((l) => [l, `/notices/${notice.slug}`])),
    },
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

        <NoticeDetailClient notice={notice} />

        <p className={styles.footer}>
          <Link href="/notices">← All notices &amp; announcements</Link>
          <br />
          Published with Swalekhani · Swinfosystems LLP
        </p>
      </div>
    </main>
  );
}
