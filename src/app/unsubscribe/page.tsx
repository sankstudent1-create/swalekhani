/**
 * /unsubscribe — one-click newsletter unsubscribe, no login required.
 * URL shape: /unsubscribe?email=...&token=...
 * The page calls POST /api/newsletter/unsubscribe automatically on load
 * (the link itself IS the confirmation — one click, no extra buttons),
 * then shows the result. A bad or stale link shows a plain explanation
 * and the contact email instead of a dead end.
 */
import { Metadata } from 'next';
import { Suspense } from 'react';
import UnsubscribeClient from './UnsubscribeClient';

export const metadata: Metadata = {
  title: 'Unsubscribe — Swalekhani',
  description: 'Unsubscribe from the Swalekhani newsletter in one click. No login needed.',
  alternates: { canonical: '/unsubscribe' },
};

export default function UnsubscribePage() {
  return (
    <main className="min-h-screen bg-[#faf8f3] dark:bg-[#0a0d13] text-slate-700 dark:text-white/80 p-8 pt-24 max-w-2xl mx-auto">
      <h1 className="text-4xl font-bold text-slate-900 dark:text-white mb-6">Unsubscribe</h1>
      <Suspense
        fallback={
          <p className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 p-5">
            Working on it…
          </p>
        }
      >
        <UnsubscribeClient />
      </Suspense>
    </main>
  );
}
