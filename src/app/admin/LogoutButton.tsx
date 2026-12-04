'use client';

import { useRouter } from 'next/navigation';

/** Clears the admin session cookie and reloads /admin to the login form. */
export default function LogoutButton() {
  const router = useRouter();

  async function onLogout() {
    await fetch('/api/admin/session', { method: 'DELETE' }).catch(() => {});
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={() => void onLogout()}
      className="rounded-lg border border-slate-900/15 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-white/80 dark:hover:bg-white/10"
    >
      Log out
    </button>
  );
}
