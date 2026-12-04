'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

type State =
  | { kind: 'working' }
  | { kind: 'done'; message: string }
  | { kind: 'error'; message: string };

export default function UnsubscribeClient() {
  const searchParams = useSearchParams();
  const [state, setState] = useState<State>({ kind: 'working' });

  useEffect(() => {
    const email = searchParams.get('email');
    const token = searchParams.get('token');
    if (!email || !token) {
      setState({
        kind: 'error',
        message:
          'This unsubscribe link is incomplete — it needs both an email address and a token. Open the link from the bottom of one of our emails, or write to advsanket01@gmail.com and we will remove you by hand.',
      });
      return;
    }
    let cancelled = false;
    fetch('/api/newsletter/unsubscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, token }),
    })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
        if (cancelled) return;
        if (res.ok) {
          setState({ kind: 'done', message: data.message ?? 'You have been unsubscribed.' });
        } else {
          setState({
            kind: 'error',
            message:
              data.error ??
              'This unsubscribe link did not work. Write to advsanket01@gmail.com and we will remove you by hand.',
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setState({
            kind: 'error',
            message:
              'Something went wrong reaching our server. Please try again, or write to advsanket01@gmail.com and we will remove you by hand.',
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  if (state.kind === 'working') {
    return (
      <p className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 p-5">
        Unsubscribing you…
      </p>
    );
  }
  if (state.kind === 'done') {
    return (
      <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-5">
        <p className="font-semibold text-emerald-900 dark:text-emerald-100">Done — you are unsubscribed.</p>
        <p className="mt-2">{state.message}</p>
        <p className="mt-4">
          <a href="/" className="text-blue-500 hover:underline">
            Back to Swalekhani
          </a>
        </p>
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-5">
      <p className="font-semibold text-amber-900 dark:text-amber-100">That link did not work.</p>
      <p className="mt-2">{state.message}</p>
      <p className="mt-4">
        <a href="/" className="text-blue-500 hover:underline">
          Back to Swalekhani
        </a>
      </p>
    </div>
  );
}
