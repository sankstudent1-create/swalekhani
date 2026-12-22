'use client';

import { useState } from 'react';
import { NOTICE_TYPES, type PublicNotice } from '@/lib/notices';
import styles from './notices.module.css';

export default function ShareActions({
  notice, lang,
}: { notice: PublicNotice; lang: string }) {
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState('');
  const url = () => `${window.location.origin}/notices/${notice.slug}`;
  const kind = NOTICE_TYPES.find((t) => t.id === notice.type)?.label ?? 'Public Notice';

  async function copy() {
    try {
      await navigator.clipboard.writeText(url());
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt('Copy this link:', url());
    }
  }

  async function downloadPdf() {
    setBusy('pdf');
    try {
      const { downloadNoticePdf } = await import('@/lib/dashboard/notice-pdf');
      await downloadNoticePdf(notice, lang, url());
    } catch {
      window.print();
    } finally {
      setBusy('');
    }
  }

  async function downloadQr() {
    setBusy('qr');
    try {
      const { qrPngBlob, downloadBlob, noticeFileBase } =
        await import('@/lib/notice-export');
      downloadBlob(await qrPngBlob(url()), `${noticeFileBase(notice)}-qr.png`);
    } finally {
      setBusy('');
    }
  }

  return (
    <div className={`${styles.actions} sw-notice-actions`}>
      <a
        className={`${styles.btn} ${styles.btnWa}`}
        href={`https://wa.me/?text=${encodeURIComponent(`${kind}: ${notice.title}\n${typeof window !== 'undefined' ? window.location.origin : 'https://swalekhani.swinfosystems.tech'}/notices/${notice.slug}`)}`}
        target="_blank" rel="noreferrer"
      >
        Share on WhatsApp
      </a>
      <button type="button" className={styles.btn} onClick={copy}>
        {copied ? 'Link copied ✓' : 'Copy link'}
      </button>
      <button type="button" className={`${styles.btn} ${styles.btnPrimary}`}
        disabled={busy === 'pdf'} onClick={downloadPdf}>
        {busy === 'pdf' ? 'Preparing PDF…' : 'Download PDF'}
      </button>
      <button type="button" className={styles.btn}
        disabled={busy === 'qr'} onClick={downloadQr}>
        {busy === 'qr' ? 'Preparing…' : 'QR code'}
      </button>
      <button type="button" className={styles.btn}
        onClick={() => window.print()}>
        Print on letterhead
      </button>
    </div>
  );
}
