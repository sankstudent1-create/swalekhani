'use client';

/** Forgot password: request a Supabase recovery email that lands on
 *  /dashboard/reset-password (origin-based, works preview + prod). */
import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { getDashboardClient } from '@/lib/dashboard/client';
import styles from '../dashboard.module.css';
import { AuthShell, friendlyAuthError } from '../auth-shell';
import { IconMail, IconCheck } from '../icons';
import { validateEmailAddress, INVALID_EMAIL_MESSAGE } from '@/lib/security/email';

function ForgotForm() {
  const params = useSearchParams();
  const [email, setEmail] = useState(params.get('email') ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sentTo, setSentTo] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const cleanEmail = validateEmailAddress(email);
    if (!cleanEmail) { setError(INVALID_EMAIL_MESSAGE); return; }
    setBusy(true);
    setError('');
    try {
      const { error: err } = await getDashboardClient().auth.resetPasswordForEmail(
        cleanEmail,
        { redirectTo: `${window.location.origin}/dashboard/reset-password` }
      );
      if (err) throw err;
      setSentTo(cleanEmail);
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Forgot password"
      kicker="Write once. Reach everyone."
      artText="No problem — we will email you a secure link to set a new password. Your campaigns, databases and letters stay exactly where you left them."
      heading="Reset your password"
      sub="Type your account email and we will send a reset link."
    >
      {error && <div className={styles.error}>{error}</div>}
      {sentTo ? (
        <div>
          <div className={styles.notice}>
            <IconCheck size={17} />
            <span>
              If an account exists for <strong>{sentTo}</strong>, a password reset link is
              on its way. Open it and set a new password. Check spam if it does not arrive
              in a few minutes. The link works once and expires — request a fresh one here
              if needed.
            </span>
          </div>
          <button
            className={styles.btnGhost}
            style={{ width: '100%', padding: '14px 20px', borderRadius: 14 }}
            onClick={() => setSentTo('')}
          >
            Send again / use another email
          </button>
          <p style={{ textAlign: 'center', fontSize: 13.5, margin: '16px 0 0' }}>
            Remembered it? <Link href="/dashboard/login" style={{ fontWeight: 700 }}>Sign in</Link>
          </p>
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <div className={styles.floatField}>
            <IconMail size={17} />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              autoComplete="email"
              aria-label="Email address"
            />
          </div>
          <button
            className={styles.btn}
            style={{ width: '100%', padding: '15px 20px', borderRadius: 14, fontSize: 15 }}
            disabled={busy}
          >
            {busy ? 'Sending…' : 'Send reset link'}
          </button>
        </form>
      )}
    </AuthShell>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ForgotForm />
    </Suspense>
  );
}
