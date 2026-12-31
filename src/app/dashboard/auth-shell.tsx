'use client';

/** Shared shell for dashboard auth pages (login, signup, forgot,
 *  reset, email confirmation) — same Orbis art panel as login. */
import Link from 'next/link';
import styles from './dashboard.module.css';
import { CdLogo } from './logo';
import { Mascot } from './mascot';
import { IconPaperPlane, IconDatabase, IconCake, IconSend } from './icons';

export function AuthShell({
  title,
  kicker,
  artText,
  heading,
  sub,
  children,
}: {
  title: string;
  kicker: string;
  artText: string;
  heading: string;
  sub: string;
  children: React.ReactNode;
}) {
  return (
    <main className={styles.loginShell}>
      <div className={styles.loginPanel}>
        <section className={styles.loginArt} aria-hidden="true">
          <CdLogo size={56} light />
          <h1>{title}</h1>
          <div className={styles.kicker}>{kicker}</div>
          <p>{artText}</p>
          <div style={{ margin: '18px 0 4px', maxWidth: 380 }}>
            <Mascot pose="duo" height={190} />
            <p style={{ margin: '6px 0 0', fontSize: 13, fontWeight: 650, opacity: 0.92 }}>
              Gajju, your Creative Director · Lekhu, your letter assistant
            </p>
          </div>
          <div className={styles.showcase}>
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
        <section className={styles.loginFormSide}>
          <h2>{heading}</h2>
          <p className={styles.sub} style={{ marginBottom: 24 }}>{sub}</p>
          {children}
          <p style={{ textAlign: 'center', fontSize: 13.5, margin: '22px 0 0', color: 'var(--cd-muted)' }}>
            <Link href="/dashboard/login" style={{ fontWeight: 700 }}>Sign in</Link>
            {' · '}
            <Link href="/dashboard/signup" style={{ fontWeight: 700 }}>Create account</Link>
            {' · '}
            <Link href="/dashboard/forgot-password" style={{ fontWeight: 700 }}>Forgot password</Link>
          </p>
        </section>
      </div>
    </main>
  );
}

/**
 * Friendly wording for common Supabase auth errors.
 * Never returns the raw server message: unknown errors get a generic
 * fallback so internals (and account-existence hints) never leak.
 */
export function friendlyAuthError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  if (/invalid login credentials|user not found|invalid grant/i.test(msg))
    return 'Email or password is incorrect. Check both and try again — or use Forgot password.';
  if (/email not confirmed/i.test(msg))
    return 'Your email is not confirmed yet. Open the confirmation link we sent, or resend it below.';
  if (/already registered|already exists|user already/i.test(msg))
    // Enumeration-safe: do not confirm the account exists.
    return 'We could not create an account with this email. If you already have an account, sign in or use Forgot password.';
  if (/invalid.*email|email.*invalid|unable to validate email/i.test(msg))
    return 'That email address does not look right. Check it and try again — for example name@example.com.';
  if (/password.*(at least|too short|weak)/i.test(msg))
    return 'Password is too short. Use at least 8 characters.';
  if (/rate limit|too many|over.*limit/i.test(msg))
    return 'Too many attempts. Wait a few minutes and try again.';
  if (/expired|invalid.*(token|link)|otp.*expired/i.test(msg))
    return 'This link has expired or was already used. Request a fresh one below.';
  if (/network|fetch|timeout|connection/i.test(msg))
    return 'Connection problem. Check your internet and try again.';
  return 'Something went wrong. Please try again.';
}
