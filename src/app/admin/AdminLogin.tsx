'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

/**
 * AdminLogin — the secret-entry form for /admin.
 *
 * The secret is POSTed to /api/admin/session, which checks it server-side
 * and sets an httpOnly session cookie. The secret is never stored in the
 * browser, never rendered back, and never appears in a URL.
 */
export default function AdminLogin() {
  const router = useRouter();
  const [secret, setSecret] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/admin/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? 'Login failed.');
        return;
      }
      setSecret('');
      router.refresh();
    } catch {
      setError('Could not reach the server. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 py-16 sm:px-6">
      <h1 className="font-heading text-2xl font-bold text-slate-900 dark:text-white">
        Admin dashboard
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-white/70">
        This area is for the site operator only. Enter the admin secret to
        see subscribers, send the newsletter, and test push notifications.
        The secret is checked on the server and never stored in your browser.
      </p>
      <form
        onSubmit={onSubmit}
        className="mt-8 rounded-2xl border border-slate-900/10 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-white/5"
      >
        <label
          htmlFor="admin-secret"
          className="block text-sm font-semibold text-slate-900 dark:text-white"
        >
          Admin secret
        </label>
        <input
          id="admin-secret"
          type="password"
          autoComplete="current-password"
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
          placeholder="Paste the admin secret"
          className="mt-2 w-full rounded-lg border border-slate-900/15 bg-[#faf8f3] px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#ea7c28] dark:border-white/15 dark:bg-black/20 dark:text-white"
        />
        {error ? (
          <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-400">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={busy || secret.length === 0}
          className="mt-4 w-full rounded-lg bg-[#ea7c28] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#d96a1a] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? 'Checking…' : 'Log in'}
        </button>
        <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-white/50">
          The secret lives in the Vercel environment variables
          (NEWSLETTER_ADMIN_SECRET, or the shared PUSH_TEST_ADMIN_SECRET).
          Ask the site owner if you do not have it.
        </p>
      </form>
    </main>
  );
}
