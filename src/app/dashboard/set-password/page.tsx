'use client';

/** Set-password landing for team invite (and recovery) email links.
 *  The invite link signs the user in with a one-time session but no
 *  password exists yet — this page asks them to create one before
 *  entering the dashboard, so next time they can sign in normally.
 *  Handles both Supabase link shapes: ?code= (PKCE) and
 *  #access_token=…&type=invite|recovery (implicit), plus error
 *  params for expired/used links. */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getDashboardClient } from '@/lib/dashboard/client';
import styles from '../dashboard.module.css';
import { AuthShell, friendlyAuthError } from '../auth-shell';
import { IconKey, IconCheck } from '../icons';

type Phase = 'checking' | 'ready' | 'invalid' | 'done';

export default function SetPasswordPage() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>('checking');
  const [email, setEmail] = useState('');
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
          setEmail(data.session.user.email ?? '');
          // Clean tokens out of the address bar.
          window.history.replaceState(null, '', '/dashboard/set-password');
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
      setError('Use at least 8 characters for your password.');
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
      // Welcome toast once the dashboard shell mounts.
      try {
        sessionStorage.setItem(
          'cd-welcome-toast',
          'Password set — welcome to Swalekhani. Next time, sign in with your email and this password.'
        );
      } catch {}
      setTimeout(() => router.replace('/dashboard'), 900);
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Welcome to Swalekhani"
      kicker="Letters that get answers"
      artText="You have been invited to a Swalekhani workspace. Set your password once, then write letters, send notices and reach everyone from your dashboard."
      heading="Set your password"
      sub={
        phase === 'checking'
          ? 'Checking your invite link…'
          : phase === 'invalid'
            ? 'This invite link cannot be used.'
            : phase === 'done'
              ? 'Your password is set. Opening your dashboard…'
              : email
                ? `Create a password for ${email}. You will use it to sign in next time.`
                : 'Create a password for your account. You will use it to sign in next time.'
      }
    >
      {error && <div className={styles.error}>{error}</div>}

      {phase === 'checking' && <p className={styles.muted}>Please wait a moment…</p>}

      {phase === 'invalid' && (
        <div>
          <p className={styles.muted} style={{ marginTop: 0 }}>
            Invite links work once and expire after a short time. Ask the person who
            invited you to resend the invite from User Management, or if you already
            set a password, sign in below.
          </p>
          <Link
            href="/dashboard/login"
            className={styles.btn}
            style={{ width: '100%', boxSizing: 'border-box', padding: '15px 20px', borderRadius: 14, fontSize: 15, justifyContent: 'center' }}
          >
            Go to sign in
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
              placeholder="Create password (8+ characters)"
              autoComplete="new-password"
              aria-label="Create password"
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
              placeholder="Type the password again"
              autoComplete="new-password"
              aria-label="Confirm password"
            />
          </div>
          <button
            className={styles.btn}
            style={{ width: '100%', padding: '15px 20px', borderRadius: 14, fontSize: 15 }}
            disabled={busy}
          >
            {busy ? 'Saving…' : 'Set password and open dashboard'}
          </button>
        </form>
      )}

      {phase === 'done' && (
        <div className={styles.notice}>
          <IconCheck size={17} />
          <span>Password set successfully. Welcome to Swalekhani!</span>
        </div>
      )}
    </AuthShell>
  );
}
