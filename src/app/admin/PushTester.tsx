'use client';

import { useState } from 'react';

/**
 * PushTester — send one VAPID test ping to a chosen push subscription.
 *
 * The list comes from the server (IDs only, no keys). The ping has no
 * message body: the service worker shows its fixed test message. This
 * proves VAPID keys + the stored subscription + the service worker all
 * work, without sending content to anyone.
 */
export default function PushTester({ ids }: { ids: string[] }) {
  const [id, setId] = useState(ids[0] ?? '');
  const [result, setResult] = useState('');
  const [resultKind, setResultKind] = useState<'ok' | 'error' | ''>('');
  const [busy, setBusy] = useState(false);

  async function onSend() {
    if (!id) return;
    setResult('');
    setResultKind('');
    setBusy(true);
    try {
      const res = await fetch('/api/admin/push-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setResult(data.error ?? 'Something went wrong.');
        setResultKind('error');
        return;
      }
      setResult(data.message ?? 'Test push accepted by the push service.');
      setResultKind('ok');
    } catch {
      setResult('Could not reach the server. Try again.');
      setResultKind('error');
    } finally {
      setBusy(false);
    }
  }

  if (ids.length === 0) {
    return (
      <section aria-labelledby="push-heading" className="rounded-2xl border border-slate-900/10 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-white/5">
        <h2 id="push-heading" className="font-heading text-lg font-semibold text-slate-900 dark:text-white">
          Push test sender
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-white/70">
          No push subscriptions yet. Once a reader enables notifications in
          Settings, their subscription ID will appear here and a test ping
          can be sent to it.
        </p>
      </section>
    );
  }

  return (
    <section aria-labelledby="push-heading" className="rounded-2xl border border-slate-900/10 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-white/5">
      <h2 id="push-heading" className="font-heading text-lg font-semibold text-slate-900 dark:text-white">
        Push test sender
      </h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-white/70">
        Sends one VAPID test ping (no message body) to the chosen
        subscription. The browser shows the fixed test notification.
      </p>
      <label htmlFor="push-id" className="mt-4 block text-sm font-semibold text-slate-900 dark:text-white">
        Subscription ID
      </label>
      <select
        id="push-id"
        value={id}
        onChange={(e) => setId(e.target.value)}
        className="mt-1 w-full rounded-lg border border-slate-900/15 bg-[#faf8f3] px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#ea7c28] dark:border-white/15 dark:bg-black/20 dark:text-white"
      >
        {ids.map((subId) => (
          <option key={subId} value={subId}>
            {subId}
          </option>
        ))}
      </select>
      <button
        type="button"
        disabled={!id || busy}
        onClick={() => void onSend()}
        className="mt-4 rounded-lg bg-[#ea7c28] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#d96a1a] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? 'Sending…' : 'Send test push'}
      </button>
      {result ? (
        <p
          role="status"
          className={
            resultKind === 'error'
              ? 'mt-3 text-sm text-red-700 dark:text-red-400'
              : 'mt-3 text-sm text-green-700 dark:text-green-400'
          }
        >
          {result}
        </p>
      ) : null}
    </section>
  );
}
