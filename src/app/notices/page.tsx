import type { Metadata } from 'next';
import Link from 'next/link';
import { fetchPublishedNotices } from '@/lib/notices';
import NoticesList from './list-client';
import styles from './notices.module.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Public Notices & Press Releases — Swalekhani',
  description:
    'Public notices and press releases published by credit societies, schools and businesses on Swalekhani — auctions, tenders, AGM meetings, announcements and more.',
  alternates: { canonical: '/notices' },
  openGraph: {
    title: 'Public Notices & Press Releases — Swalekhani',
    description: 'Auctions, tenders, AGM notices, announcements and press releases from Swalekhani customers.',
    type: 'website',
  },
};

export default async function NoticesPage() {
  const items = await fetchPublishedNotices();
  return (
    <main className={styles.wrap}>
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
        <h1 className={styles.h1}>Public Notices &amp; Press Releases</h1>
        <p className={styles.sub}>
          Official notices and announcements published by credit societies,
          schools and businesses using Swalekhani.
        </p>
        <NoticesList items={items} />
        <p className={styles.footer}>
          Want to publish your notice here? <Link href="/dashboard/notices">Open your Swalekhani dashboard</Link>
          <br />
          Swalekhani · Swinfosystems LLP
        </p>
      </div>
    </main>
  );
}
