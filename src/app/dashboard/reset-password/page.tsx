'use client';

/** Reset password landing (from the recovery email link).
 *  Handles both Supabase link shapes: ?code= (PKCE) and
 *  #access_token=…&type=recovery (implicit), plus error params for
 *  expired/used links. */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getDashboardClient } from '@/lib/dashboard/client';
import styles from '../dashboard.module.css';
import { AuthShell, friendlyAuthError } from '../auth-shell';
import { IconKey, IconCheck } from '../icons';

type Phase = 'checking' | 'ready' | 'invalid' | 'done';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>('checking');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      const supabase = getDashboardClient();
      const url = new URL(window.location.href);
      const hash = new URLSearchParams(url.hash.replace(/^#/, ''));
      const errDesc =
        url.searchParams.get('error_description') || hash.get('error_description');
      if (errDesc) {
        setError(friendlyAuthError(new Error(decodeURIComponent(errDesc.replace(/\+/g, ' ')))));
        setPhase('invalid');
        return;
      }
      try {
        const code = url.searchParams.get('code');
        const access = hash.get('access_token');
        const refresh = hash.get('refresh_token');
        if (code) {
          const { error: err } = await supabase.auth.exchangeCodeForSession(code);
          if (err) throw err;
        } else if (access && refresh) {
          const { error: err } = await supabase.auth.setSession({
            access_token: access,
            refresh_token: refresh,
          });
          if (err) throw err;
        }
        const { data } = await supabase.auth.getSession();
        if (data.session) {
          // Clean tokens out of the address bar.
          window.history.replaceState(null, '', '/dashboard/reset-password');
          setPhase('ready');
        } else {
          setPhase('invalid');
        }
      } catch (err) {
        setError(friendlyAuthError(err));
        setPhase('invalid');
      }
    })();
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Use at least 8 characters for the new password.');
      return;
    }
    if (password !== confirm) {
      setError('Both passwords do not match. Type the same password twice.');
      return;
    }
    setBusy(true);
    try {
      const supabase = getDashboardClient();
      const { error: err } = await supabase.auth.updateUser({ password });
      if (err) throw err;
      setPhase('done');
      // Sign out the recovery session so the new password is what
      // gets used next — clean, predictable state.
      await supabase.auth.signOut().catch(() => {});
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="New password"
      kicker="Letters that get answers"
      artText="Set a strong new password for your Creative Director account. One letter, personalised for everyone — protected by a password only you know."
      heading="Set a new password"
      sub={
        phase === 'checking'
          ? 'Checking your reset link…'
          : phase === 'invalid'
            ? 'This reset link cannot be used.'
            : phase === 'done'
              ? 'Your password has been changed.'
              : 'Choose a new password for your account.'
      }
    >
      {error && <div className={styles.error}>{error}</div>}

      {phase === 'checking' && <p className={styles.muted}>Please wait a moment…</p>}

      {phase === 'invalid' && (
        <div>
          <p className={styles.muted} style={{ marginTop: 0 }}>
            Reset links work once and expire after a short time. Request a fresh link and
            open it soon after it arrives.
          </p>
          <Link
            href="/dashboard/forgot-password"
            className={styles.btn}
            style={{ width: '100%', boxSizing: 'border-box', padding: '15px 20px', borderRadius: 14, fontSize: 15, justifyContent: 'center' }}
          >
            Request a new reset link
          </Link>
        </div>
      )}

      {phase === 'ready' && (
        <form onSubmit={submit}>
          <div className={styles.floatField}>
            <IconKey size={17} />
            <input
              type={show ? 'text' : 'password'}
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="New password (8+ characters)"
              autoComplete="new-password"
              aria-label="New password"
            />
            <button type="button" className={styles.showBtn} onClick={() => setShow((v) => !v)}>
              {show ? 'HIDE' : 'SHOW'}
            </button>
          </div>
          <div className={styles.floatField}>
            <IconKey size={17} />
            <input
              type={show ? 'text' : 'password'}
              required
              minLength={8}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Type the new password again"
              autoComplete="new-password"
              aria-label="Confirm new password"
            />
          </div>
          <button
            className={styles.btn}
            style={{ width: '100%', padding: '15px 20px', borderRadius: 14, fontSize: 15 }}
            disabled={busy}
          >
            {busy ? 'Saving…' : 'Save new password'}
          </button>
        </form>
      )}

      {phase === 'done' && (
        <div>
          <div className={styles.notice}>
            <IconCheck size={17} />
            <span>Password changed successfully. Sign in with your new password.</span>
          </div>
          <button
            className={styles.btn}
            style={{ width: '100%', padding: '15px 20px', borderRadius: 14, fontSize: 15 }}
            onClick={() => router.replace('/dashboard/login')}
          >
            Go to sign in
          </button>
        </div>
      )}
    </AuthShell>
  );
}
