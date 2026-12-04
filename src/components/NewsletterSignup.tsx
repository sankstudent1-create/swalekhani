'use client';

/**
 * NewsletterSignup — opt-in newsletter signup.
 *
 * What the user is told, in the component itself (no fine print elsewhere):
 * - What they get: one short email a month — new letter templates and
 *   writing tips. Nothing else, no ads for other products.
 * - Explicit consent checkbox — the form cannot be submitted without it,
 *   and the API refuses it too.
 * - No confirmation email is sent yet: there is no email sender in this
 *   repo. The on-screen confirmation is the confirmation, and the
 *   component says so honestly ("we'll write to you" is NOT promised
 *   until a sender exists — see docs/push-newsletter-setup.md).
 * - The unsubscribe link is shown in the confirmation, and every
 *   newsletter email must carry it in its footer (template in the docs).
 *
 * NOTE: this component is not mounted anywhere yet — layout.tsx is owned
 * by the coordinator. Suggested home: the site footer.
 */
import { useState } from 'react';

type State =
  | { kind: 'idle' }
  | { kind: 'working' }
  | { kind: 'done'; email: string; unsubscribeUrl: string }
  | { kind: 'error'; message: string };

export default function NewsletterSignup() {
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<State>({ kind: 'idle' });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!consent) {
      setState({ kind: 'error', message: 'Please tick the checkbox so we know you asked for these emails.' });
      return;
    }
    setState({ kind: 'working' });
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, consent: true, source: 'newsletter-signup' }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
        email?: string;
        unsubscribeUrl?: string;
      };
      if (!res.ok || !data.ok) {
        setState({ kind: 'error', message: data.error ?? 'Something went wrong. Please try again.' });
        return;
      }
      setState({
        kind: 'done',
        email: data.email ?? email,
        unsubscribeUrl: data.unsubscribeUrl ?? '',
      });
    } catch {
      setState({ kind: 'error', message: 'Something went wrong reaching our server. Please try again.' });
    }
  }

  if (state.kind === 'done') {
    return (
      <section
        aria-label="Newsletter signup"
        className="rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-5"
      >
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">You are subscribed.</h2>
        <p className="mt-2 text-sm">
          We will send one short email a month to <strong>{state.email}</strong> — new letter
          templates and writing tips, nothing else.
        </p>
        <p className="mt-2 text-sm">
          Our email sender is still being set up, so no email has been sent yet — your address is
          saved with your consent, and you will only ever get the monthly letter. You can leave at
          any time, in one click:
        </p>
        {state.unsubscribeUrl && (
          <p className="mt-2 text-sm">
            <a href={state.unsubscribeUrl} className="text-blue-500 hover:underline break-all">
              Unsubscribe {state.email}
            </a>
          </p>
        )}
      </section>
    );
  }

  return (
    <section
      aria-label="Newsletter signup"
      className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 p-5"
    >
      <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Swalekhani letters, once a month</h2>
      <p className="mt-2 text-sm">
        One short email a month — new letter templates and writing tips. Nothing else, and we never
        share your address with anyone.
      </p>
      <form onSubmit={submit} className="mt-4 space-y-3">
        <label className="block text-sm font-medium" htmlFor="newsletter-email">
          Email address
        </label>
        <input
          id="newsletter-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
          className="w-full rounded-lg border border-slate-300 dark:border-white/20 bg-white dark:bg-white/10 px-3 py-2 text-slate-900 dark:text-white"
        />
        <label className="flex items-start gap-2 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5"
          />
          <span>
            Yes, email me the monthly Swalekhani letter. I know I can unsubscribe in one click from
            any email.
          </span>
        </label>
        {state.kind === 'error' && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {state.message}
          </p>
        )}
        <button
          type="submit"
          disabled={state.kind === 'working'}
          className="rounded-lg bg-[#f26a36] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          {state.kind === 'working' ? 'Subscribing…' : 'Subscribe'}
        </button>
      </form>
    </section>
  );
}
