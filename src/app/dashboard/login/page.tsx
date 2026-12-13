'use client';

/** Creative Director login / sign up (2026-12-13 redesign, Orbis
 *  style): curved art panel with orb artwork that flips sides
 *  between sign-in and create-account, floating icon fields,
 *  show/hide password, remember me, forgot password. */
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { getDashboardClient } from '@/lib/dashboard/client';
import styles from '../dashboard.module.css';
import { IconUser, IconMail, IconKey, IconCheck, IconPen, IconRocket, IconDatabase, IconCake, IconSend } from '../icons';
import { CdLogo } from '../logo';

export default function DashboardLoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const supabase = getDashboardClient();
      if (mode === 'signup') {
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { full_name: name.trim() } },
        });
        if (err) throw err;
        if (!data.session) {
          setNotice('Account created. Please confirm your email from the link we sent, then log in.');
          setMode('login');
          return;
        }
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (err) throw err;
      }
      router.replace('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function forgotPassword() {
    if (!email.trim()) {
      setError('Type your email above first, then tap Forgot password.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { error: err } = await getDashboardClient().auth.resetPasswordForEmail(
        email.trim(),
        { redirectTo: `${window.location.origin}/dashboard/login` }
      );
      if (err) throw err;
      setNotice(`Password reset link sent to ${email.trim()} — check your inbox.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send reset link.');
    } finally {
      setBusy(false);
    }
  }

  const art = (
    <section className={`${styles.loginArt} ${mode === 'signup' ? styles.loginArtRight : ''}`} aria-hidden="true">
      <CdLogo size={56} light />
      {mode === 'signup' ? (
        <>
          <h1>Hello, friend</h1>
          <div className={styles.kicker}>Write once. Reach everyone.</div>
          <p>
            Free for everyone. Bring your customers, members or students — one letter,
            personalised for each person, sent in a single click.
          </p>
        </>
      ) : (
        <>
          <h1>Welcome back</h1>
          <div className={styles.kicker}>Letters that get answers</div>
          <p>
            Campaigns, databases and birthdays stay where you left them.
            Write once, reach everyone — pick up the next letter.
          </p>
        </>
      )}
      <div className={styles.showcase}>
        <div className={styles.miniLetter}>
          <h5>Dear <span className={styles.merge}>Ramesh Patil</span>,</h5>
          <p>
            Your loan repayment of <span className={styles.merge}>₹50,000</span> was due on{' '}
            <span className={styles.merge}>15 June 2025</span>. Please clear the outstanding
            amount at the earliest…
          </p>
          <p style={{ marginTop: 8, fontWeight: 750, color: '#9a3412' }}>
            One letter → personalised for 200 people
          </p>
        </div>
        <div className={styles.showChips}>
          <span><IconRocket size={13} /> Bulk campaigns</span>
          <span><IconDatabase size={13} /> CSV · Excel · SQL</span>
          <span><IconSend size={13} /> Your own SMTP email</span>
          <span><IconCake size={13} /> Birthday letters</span>
        </div>
        <div className={styles.showStats}>
          <span><b>25</b><small>LANGUAGES</small></span>
          <span><b>1 click</b><small>PRINT · PDF · EMAIL</small></span>
          <span><b>Free</b><small>TO START</small></span>
        </div>
      </div>
      <div className={styles.orb} style={{ width: 150, height: 150, right: '4%', bottom: '-6%', opacity: 0.85 }} />
      <div className={styles.orb} style={{ width: 80, height: 80, left: '-4%', bottom: '2%' }} />
    </section>
  );

  const form = (
    <section className={styles.loginFormSide}>
      <h2>{mode === 'signup' ? 'Create account' : 'Sign in'}</h2>
      <p className={styles.sub} style={{ marginBottom: 24 }}>
        {mode === 'signup'
          ? 'It takes a minute. No card needed.'
          : 'Use your email to get back to your dashboard.'}
      </p>
      {error && <div className={styles.error}>{error}</div>}
      {notice && (
        <div className={styles.notice}>
          <IconCheck size={17} />
          <span>{notice}</span>
        </div>
      )}
      <form onSubmit={submit}>
        {mode === 'signup' && (
          <div className={styles.floatField}>
            <IconUser size={17} />
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full name"
              autoComplete="name"
              aria-label="Full name"
            />
          </div>
        )}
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
        <div className={styles.floatField}>
          <IconKey size={17} />
          <input
            type={showPassword ? 'text' : 'password'}
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            aria-label="Password"
          />
          <button
            type="button"
            className={styles.showBtn}
            onClick={() => setShowPassword((v) => !v)}
          >
            {showPassword ? 'HIDE' : 'SHOW'}
          </button>
        </div>
        {mode === 'login' && (
          <div
            style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              fontSize: 13.5, margin: '4px 0 16px',
            }}
          >
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
              />
              Remember me
            </label>
            <a
              href="#"
              onClick={(e) => {
                e.preventDefault();
                forgotPassword();
              }}
              style={{ fontWeight: 650 }}
            >
              Forgot password?
            </a>
          </div>
        )}
        <button
          className={styles.btn}
          style={{ width: '100%', padding: '15px 20px', borderRadius: 14, fontSize: 15 }}
          disabled={busy}
        >
          {busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Sign in'}
        </button>
      </form>

      <div className={styles.orDivider}>or</div>
      <a
        href="/tools/letterpad-generator"
        className={styles.btnGhost}
        style={{ width: '100%', boxSizing: 'border-box', padding: '14px 20px', borderRadius: 14 }}
      >
        <IconPen size={16} /> Continue to free Letter Studio
      </a>

      <p style={{ textAlign: 'center', fontSize: 13.5, margin: '20px 0 0', color: 'var(--cd-muted)' }}>
        {mode === 'login' ? (
          <>
            Don&apos;t have an account?{' '}
            <a
              href="#"
              onClick={(e) => {
                e.preventDefault();
                setMode('signup');
                setError('');
              }}
              style={{ fontWeight: 700 }}
            >
              Sign up
            </a>
          </>
        ) : (
          <>
            Already have an account?{' '}
            <a
              href="#"
              onClick={(e) => {
                e.preventDefault();
                setMode('login');
                setError('');
              }}
              style={{ fontWeight: 700 }}
            >
              Sign in
            </a>
          </>
        )}
      </p>
    </section>
  );

  return (
    <main className={styles.loginShell}>
      <div className={styles.loginPanel}>
        {mode === 'signup' ? (
          <>
            {form}
            {art}
          </>
        ) : (
          <>
            {art}
            {form}
          </>
        )}
      </div>
    </main>
  );
}
