import type { Metadata } from 'next';
import Link from 'next/link';
import { fetchPublishedNotices } from '@/lib/notices';
import NoticesList from './list-client';
import styles from './notices.module.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Notices, Press Releases, Advisories & Announcements — Swalekhani',
  description:
    'Public notices, press releases, advisories, statements, circulars and announcements published by credit societies, schools and businesses on Swalekhani — auctions, tenders, AGM meetings and more.',
  alternates: { canonical: '/notices' },
  openGraph: {
    title: 'Notices, Press Releases, Advisories & Announcements — Swalekhani',
    description: 'Auctions, tenders, AGM notices, advisories, statements, circulars and announcements from Swalekhani customers.',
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
        <h1 className={styles.h1}>Notices &amp; Announcements</h1>
        <p className={styles.sub}>
          Official public notices, press releases, advisories, statements,
          circulars and announcements published by credit societies,
          schools and businesses using Swalekhani.
        </p>
        <NoticesList items={items} />
        <p className={styles.footer}>
          Want to publish your notice here? <Link href="/dashboard/notices">Open your Swalekhani dashboard</Link>
          {' · '}<Link href="/dashboard/signup">Create a free account</Link>
          {' · '}<Link href="/tools/letterpad-generator">Free letterpad generator</Link>
          {' · '}<Link href="/guides">Letter writing guides</Link>
          <br />
          Swalekhani · Swinfosystems LLP
        </p>
      </div>
    </main>
  );
}
