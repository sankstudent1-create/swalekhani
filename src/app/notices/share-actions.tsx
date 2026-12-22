'use client';

import { useState } from 'react';
import styles from './notices.module.css';

export default function ShareActions({ title, slug }: { title: string; slug: string }) {
  const [copied, setCopied] = useState(false);
  const url = () => `${window.location.origin}/notices/${slug}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url());
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt('Copy this link:', url());
    }
  }

  return (
    <div className={styles.actions}>
      <a
        className={`${styles.btn} ${styles.btnWa}`}
        href={`https://wa.me/?text=${encodeURIComponent(`${title}\n${typeof window !== 'undefined' ? window.location.origin : 'https://swalekhani.swinfosystems.tech'}/notices/${slug}`)}`}
        target="_blank" rel="noreferrer"
      >
        Share on WhatsApp
      </a>
      <button type="button" className={styles.btn} onClick={copy}>
        {copied ? 'Link copied ✓' : 'Copy link'}
      </button>
      <button type="button" className={`${styles.btn} ${styles.btnPrimary}`}
        onClick={() => window.print()}>
        Print on letterhead / PDF
      </button>
    </div>
  );
}
