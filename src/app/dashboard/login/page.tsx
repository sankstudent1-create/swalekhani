'use client';

/** Creative Director login / sign up (2026-12-13 redesign, Orbis
 *  style): curved art panel with orb artwork that flips sides
 *  between sign-in and create-account, floating icon fields,
 *  show/hide password, remember me, forgot password. */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getDashboardClient } from '@/lib/dashboard/client';
import styles from '../dashboard.module.css';
import { IconUser, IconMail, IconKey, IconCheck, IconMagicPen, IconPaperPlane, IconDatabase, IconCake, IconSend, IconGlobe } from '../icons';
import { CdLogo } from '../logo';
import { Mascot } from '../mascot';
import { friendlyAuthError } from '../auth-shell';
import { SIGNUP_COUNTRIES, normalizeBillingCountry, type BillingCountry } from '@/lib/international';
import { validateEmailAddress, INVALID_EMAIL_MESSAGE } from '@/lib/security/email';

export function AuthForm({ initialMode = 'login' }: { initialMode?: 'login' | 'signup' }) {
  const router = useRouter();
  const [mode] = useState<'login' | 'signup'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pendingEmail, setPendingEmail] = useState('');
  const [resending, setResending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [country, setCountry] = useState<BillingCountry>('IN');
  const [intendedPlan, setIntendedPlan] = useState('');

  // Country landing pages link here with ?country=AE&plan=business.
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search);
      if (q.get('country')) setCountry(normalizeBillingCountry(q.get('country')));
      const plan = q.get('plan') || '';
      if (['pro', 'business', 'multi_branch'].includes(plan)) setIntendedPlan(plan);
    } catch {}
  }, []);

  // Already signed in? Straight to the dashboard.
  useEffect(() => {
    getDashboardClient().auth.getSession().then(({ data }) => {
      if (data.session) router.replace('/dashboard');
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function resendConfirmation() {
    const rawTarget = (pendingEmail || email).trim();
    if (!rawTarget) { setError('Type your email first, then resend.'); return; }
    const target = validateEmailAddress(rawTarget);
    if (!target) { setError(INVALID_EMAIL_MESSAGE); return; }
    setResending(true); setError('');
    try {
      const { error: err } = await getDashboardClient().auth.resend({
        type: 'signup',
        email: target,
        options: { emailRedirectTo: `${window.location.origin}/dashboard/auth/confirm` },
      });
      if (err) throw err;
      setPendingEmail(target);
      setNotice(`Confirmation link sent again to ${target}. Check inbox and spam.`);
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally { setResending(false); }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const cleanEmail = validateEmailAddress(email);
    if (!cleanEmail) { setError(INVALID_EMAIL_MESSAGE); setNotice(''); return; }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const supabase = getDashboardClient();
      if (mode === 'signup') {
        const { data, error: err } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: { full_name: name.trim(), billing_country: country, intended_plan: intendedPlan || undefined },
            emailRedirectTo: `${window.location.origin}/dashboard/auth/confirm`,
          },
        });
        if (err) throw err;
        if (!data.session) {
          // Email confirmation required: show check-your-email screen.
          setPendingEmail(cleanEmail);
          return;
        }
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (err) throw err;
      }
      router.replace('/dashboard');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/email not confirmed/i.test(msg)) setPendingEmail(cleanEmail);
      setError(friendlyAuthError(err));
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
      <div style={{ margin: '16px 0 2px', maxWidth: 380 }}>
        <Mascot pose="duo" height={185} />
        <p style={{ margin: '6px 0 0', fontSize: 13, fontWeight: 650, opacity: 0.92 }}>
          Gajju, your Creative Director · Lekhu, your letter assistant
        </p>
      </div>
      <div className={styles.showcase}>
        <div className={styles.miniLetter}>
          <h5>Dear <span className={styles.merge}>John Smith</span>,</h5>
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
          <span><IconPaperPlane size={13} /> Bulk campaigns</span>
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
          ? 'It takes a minute. No card · Cancel anytime · Your data stays yours · Export anytime.'
          : 'Use your email to get back to your dashboard.'}
      </p>
      {error && <div className={styles.error}>{error}</div>}
      {notice && (
        <div className={styles.notice}>
          <IconCheck size={17} />
          <span>{notice}</span>
        </div>
      )}
      {pendingEmail && mode === 'signup' ? (
        <div>
          <div className={styles.notice}>
            <IconMail size={17} />
            <span>
              Account created for <strong>{pendingEmail}</strong>. We sent a confirmation
              link — open it to activate your account, then sign in. Check spam if it
              does not arrive in a few minutes.
            </span>
          </div>
          <button className={styles.btn} style={{ width: '100%', padding: '15px 20px', borderRadius: 14, fontSize: 15 }} onClick={resendConfirmation} disabled={resending}>
            {resending ? 'Sending…' : 'Resend confirmation email'}
          </button>
          <p style={{ textAlign: 'center', fontSize: 13.5, margin: '16px 0 0' }}>
            Already confirmed? <Link href="/dashboard/login" style={{ fontWeight: 700 }}>Sign in</Link>
          </p>
        </div>
      ) : (
      <form onSubmit={submit} noValidate>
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
        {mode === 'signup' && (
          <div style={{ marginBottom: 14 }}>
            <label
              htmlFor="signup-billing-country"
              style={{ display: 'block', fontSize: 13, fontWeight: 700, margin: '0 0 6px 2px' }}
            >
              Billing country
            </label>
            <div className={styles.floatField} style={{ marginBottom: 6 }}>
              <IconGlobe size={17} />
              <select
                id="signup-billing-country"
                value={country}
                onChange={(e) => setCountry(normalizeBillingCountry(e.target.value))}
                aria-describedby="signup-billing-country-help"
              >
                {SIGNUP_COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>{c.label}</option>
                ))}
              </select>
            </div>
            <p
              id="signup-billing-country-help"
              style={{ fontSize: 12.5, lineHeight: 1.5, margin: '0 2px', color: 'var(--cd-muted)' }}
            >
              Sets your pricing currency. Cannot be changed later — choose your
              organisation&apos;s country.
            </p>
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
            minLength={mode === 'signup' ? 8 : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={mode === 'signup' ? 'Password (8+ characters)' : 'Password'}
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
          <div style={{ textAlign: 'right', fontSize: 13.5, margin: '4px 0 16px' }}>
            <Link
              href={email.trim() ? `/dashboard/forgot-password?email=${encodeURIComponent(email.trim())}` : '/dashboard/forgot-password'}
              style={{ fontWeight: 650 }}
            >
              Forgot password?
            </Link>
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
      )}
      {pendingEmail && mode === 'login' && (
        <button className={styles.btnGhost} style={{ width: '100%', marginTop: 12, padding: '13px 20px', borderRadius: 14 }} onClick={resendConfirmation} disabled={resending}>
          {resending ? 'Sending…' : `Resend confirmation email to ${pendingEmail}`}
        </button>
      )}

      <div className={styles.orDivider}>or</div>
      <a
        href="/tools/letterpad-generator"
        className={styles.btnGhost}
        style={{ width: '100%', boxSizing: 'border-box', padding: '14px 20px', borderRadius: 14 }}
      >
        <IconMagicPen size={16} /> Continue to free Letter Studio
      </a>

      {!(pendingEmail && mode === 'signup') && (
      <p style={{ textAlign: 'center', fontSize: 13.5, margin: '20px 0 0', color: 'var(--cd-muted)' }}>
        {mode === 'login' ? (
          <>
            Don&apos;t have an account?{' '}
            <Link href="/dashboard/signup" style={{ fontWeight: 700 }}>Sign up</Link>
          </>
        ) : (
          <>
            Already have an account?{' '}
            <Link href="/dashboard/login" style={{ fontWeight: 700 }}>Sign in</Link>
          </>
        )}
      </p>
      )}
      <p style={{ textAlign: 'center', fontSize: 12.5, margin: '12px 0 0', color: 'var(--cd-muted)' }}>
        By continuing you agree to our <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.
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

export default function DashboardLoginPage() {
  return <AuthForm initialMode="login" />;
}
