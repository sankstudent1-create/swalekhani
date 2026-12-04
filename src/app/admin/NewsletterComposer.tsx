'use client';

import { useState } from 'react';

/**
 * NewsletterComposer — subject + body, dry-run count, and send.
 *
 * Dry run calls POST /api/admin/newsletter with dryRun: true and shows
 * how many subscribed readers would get the mail — it sends nothing.
 * Send asks for confirmation first, then sends to subscribed readers
 * only; the per-reader unsubscribe footer is appended by the server
 * route (POST /api/newsletter/send). The composer never sees tokens.
 */
export default function NewsletterComposer({ subscribedCount }: { subscribedCount: number }) {
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [result, setResult] = useState('');
  const [resultKind, setResultKind] = useState<'ok' | 'error' | ''>('');
  const [busy, setBusy] = useState(false);

  async function call(dryRun: boolean) {
    setResult('');
    setResultKind('');
    setBusy(true);
    try {
      const res = await fetch('/api/admin/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject, body, dryRun }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setResult(data.error ?? 'Something went wrong.');
        setResultKind('error');
        return;
      }
      if (data.dryRun) {
        setResult(
          `Dry run — nothing was sent. ${data.wouldSend} subscribed reader(s) would get “${data.subject}”.`,
        );
      } else {
        setResult(
          data.message ??
            `Sent to ${data.sent} of ${data.total} reader(s).`,
        );
      }
      setResultKind('ok');
    } catch {
      setResult('Could not reach the server. Try again.');
      setResultKind('error');
    } finally {
      setBusy(false);
    }
  }

  function onSend() {
    if (
      !window.confirm(
        `Send “${subject.trim()}” to ${subscribedCount} subscribed reader(s)? This cannot be undone.`,
      )
    ) {
      return;
    }
    void call(false);
  }

  const valid = subject.trim().length > 0 && body.trim().length > 0;

  return (
    <section aria-labelledby="composer-heading" className="rounded-2xl border border-slate-900/10 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-white/5">
      <h2 id="composer-heading" className="font-heading text-lg font-semibold text-slate-900 dark:text-white">
        Newsletter composer
      </h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-white/70">
        Sends to subscribed readers only. The server appends the required
        footer with each reader&apos;s own one-click unsubscribe link.
        Dry-run first — it counts recipients and sends nothing.
      </p>
      <label htmlFor="nl-subject" className="mt-4 block text-sm font-semibold text-slate-900 dark:text-white">
        Subject
      </label>
      <input
        id="nl-subject"
        type="text"
        value={subject}
        maxLength={200}
        onChange={(e) => setSubject(e.target.value)}
        placeholder="e.g. Swalekhani — December letter-writing tips"
        className="mt-1 w-full rounded-lg border border-slate-900/15 bg-[#faf8f3] px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#ea7c28] dark:border-white/15 dark:bg-black/20 dark:text-white"
      />
      <label htmlFor="nl-body" className="mt-4 block text-sm font-semibold text-slate-900 dark:text-white">
        Body (plain text)
      </label>
      <textarea
        id="nl-body"
        value={body}
        maxLength={20000}
        rows={8}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Write the newsletter here. Plain text only — no HTML."
        className="mt-1 w-full rounded-lg border border-slate-900/15 bg-[#faf8f3] px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#ea7c28] dark:border-white/15 dark:bg-black/20 dark:text-white"
      />
      <p className="mt-1 text-xs text-slate-500 dark:text-white/50">
        {subject.length}/200 characters subject · {body.length}/20,000 body
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          disabled={!valid || busy}
          onClick={() => void call(true)}
          className="rounded-lg border border-slate-900/15 bg-white px-4 py-2 text-sm font-semibold text-slate-900 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/15 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
        >
          {busy ? 'Working…' : `Dry run — count recipients (${subscribedCount} subscribed)`}
        </button>
        <button
          type="button"
          disabled={!valid || busy || subscribedCount === 0}
          onClick={onSend}
          className="rounded-lg bg-[#ea7c28] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#d96a1a] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? 'Working…' : 'Send to subscribed readers'}
        </button>
      </div>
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
