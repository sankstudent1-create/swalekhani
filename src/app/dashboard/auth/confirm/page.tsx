'use client';

/** Email-confirmation landing (from the signup confirmation link).
 *  Handles ?code= (PKCE) and #access_token (implicit) link shapes,
 *  expired-link errors with a resend option. */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getDashboardClient } from '@/lib/dashboard/client';
import styles from '../../dashboard.module.css';
import { AuthShell, friendlyAuthError } from '../../auth-shell';
import { IconMail, IconCheck } from '../../icons';

type Phase = 'checking' | 'confirmed' | 'expired';

export default function AuthConfirmPage() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>('checking');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    (async () => {
      const supabase = getDashboardClient();
      const url = new URL(window.location.href);
      const hash = new URLSearchParams(url.hash.replace(/^#/, ''));
      const errDesc =
        url.searchParams.get('error_description') || hash.get('error_description');
      if (errDesc) {
        setError(friendlyAuthError(new Error(decodeURIComponent(errDesc.replace(/\+/g, ' ')))));
        setPhase('expired');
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
          window.history.replaceState(null, '', '/dashboard/auth/confirm');
          setEmail(data.session.user.email ?? '');
          setPhase('confirmed');
        } else {
          setPhase('expired');
        }
      } catch (err) {
        setError(friendlyAuthError(err));
        setPhase('expired');
      }
    })();
  }, []);

  async function resend(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const { error: err } = await getDashboardClient().auth.resend({
        type: 'signup',
        email: email.trim(),
        options: { emailRedirectTo: `${window.location.origin}/dashboard/auth/confirm` },
      });
      if (err) throw err;
      setNotice(`Confirmation link sent again to ${email.trim()}. Check inbox and spam.`);
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Welcome"
      kicker="Write once. Reach everyone."
      artText="Your Creative Director workspace is ready — campaigns, databases, birthday letters and your own SMTP email, all in one calm place."
      heading={
        phase === 'checking'
          ? 'Confirming your email…'
          : phase === 'confirmed'
            ? 'Email confirmed'
            : 'Link expired'
      }
      sub={
        phase === 'checking'
          ? 'Please wait a moment.'
          : phase === 'confirmed'
            ? 'Your account is active. Welcome to Swalekhani Creative Director.'
            : 'This confirmation link has expired or was already used. Get a fresh one below.'
      }
    >
      {error && <div className={styles.error}>{error}</div>}
      {notice && (
        <div className={styles.notice}>
          <IconCheck size={17} />
          <span>{notice}</span>
        </div>
      )}

      {phase === 'checking' && <p className={styles.muted}>Checking your confirmation link…</p>}

      {phase === 'confirmed' && (
        <div>
          <div className={styles.notice}>
            <IconCheck size={17} />
            <span>{email ? `${email} is confirmed. ` : ''}You are signed in and ready to write your first letter.</span>
          </div>
          <button
            className={styles.btn}
            style={{ width: '100%', padding: '15px 20px', borderRadius: 14, fontSize: 15 }}
            onClick={() => router.replace('/dashboard')}
          >
            Open my dashboard
          </button>
        </div>
      )}

      {phase === 'expired' && (
        <form onSubmit={resend}>
          <div className={styles.floatField}>
            <IconMail size={17} />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Your account email"
              autoComplete="email"
              aria-label="Email address"
            />
          </div>
          <button
            className={styles.btn}
            style={{ width: '100%', padding: '15px 20px', borderRadius: 14, fontSize: 15 }}
            disabled={busy}
          >
            {busy ? 'Sending…' : 'Resend confirmation email'}
          </button>
          <p style={{ textAlign: 'center', fontSize: 13.5, margin: '16px 0 0' }}>
            Already confirmed? <Link href="/dashboard/login" style={{ fontWeight: 700 }}>Sign in</Link>
          </p>
        </form>
      )}
    </AuthShell>
  );
}
