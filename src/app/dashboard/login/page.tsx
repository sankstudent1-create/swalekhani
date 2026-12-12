'use client';

/** Creative Director login / sign up (Supabase Auth, email + password). */
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { getDashboardClient } from '@/lib/dashboard/client';
import styles from '../dashboard.module.css';
import { IconSparkles, IconRocket, IconDatabase, IconPrinter, IconCheck } from '../icons';

export default function DashboardLoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
          setNotice(
            'Account created. Please confirm your email from the link we sent, then log in.'
          );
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

  return (
    <main className={styles.loginWrap}>
      <section className={styles.loginHero}>
        <span className={styles.brandMark} style={{ background: 'rgba(255,255,255,.22)', boxShadow: 'none', width: 52, height: 52, borderRadius: 16 }}>
          <IconSparkles size={27} />
        </span>
        <h1>Creative Director workspace</h1>
        <p>
          Swalekhani grows up: keep your sender profiles and people databases,
          then send personalised letters to everyone in one click.
        </p>
        <div className={styles.loginFeature}>
          <span><IconRocket size={15} /></span>
          Campaigns with merge fields, filters and AI-written letters
        </div>
        <div className={styles.loginFeature}>
          <span><IconDatabase size={15} /></span>
          Import customers, members or students from CSV / Excel
        </div>
        <div className={styles.loginFeature}>
          <span><IconPrinter size={15} /></span>
          Print or download every personalised letter in one PDF
        </div>
        <div className={styles.loginFeature} style={{ marginBottom: 0 }}>
          <span><IconCheck size={15} /></span>
          Your data stays in your account only — anyone can join free
        </div>
        <div className={styles.loginStats}>
          <div><b>25</b><span>languages</span></div>
          <div><b>1 click</b><span>bulk letters</span></div>
          <div><b>Free</b><span>letter studio</span></div>
        </div>
      </section>

      <section className={`${styles.card} ${styles.loginCard}`}>
        <h2 style={{ margin: '0 0 4px', fontSize: 22, fontFamily: 'var(--font-outfit), sans-serif' }}>
          {mode === 'signup' ? 'Create your account' : 'Welcome back'}
        </h2>
        <p className={styles.sub} style={{ marginBottom: 20 }}>
          {mode === 'signup'
            ? 'Free forever for the studio. Dashboard included.'
            : 'Log in to your Creative Director dashboard.'}
        </p>
        {error && <div className={styles.error}>{error}</div>}
        {notice && <div className={styles.notice}>{notice}</div>}
        <form onSubmit={submit}>
          {mode === 'signup' && (
            <div className={styles.field}>
              <label className={styles.label}>Your name</label>
              <input
                className={styles.input}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Sanket Wanve"
                autoComplete="name"
              />
            </div>
          )}
          <div className={styles.field}>
            <label className={styles.label}>Email</label>
            <input
              className={styles.input}
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Password</label>
            <input
              className={styles.input}
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            />
          </div>
          <button className={styles.btn} style={{ width: '100%' }} disabled={busy}>
            {busy ? 'Please wait…' : mode === 'signup' ? 'Create my account' : 'Log in'}
          </button>
        </form>
        <p style={{ textAlign: 'center', fontSize: 13.5, margin: '18px 0 0', color: 'var(--cd-muted)' }}>
          {mode === 'login' ? (
            <>
              New here?{' '}
              <a href="#" onClick={(e) => { e.preventDefault(); setMode('signup'); setError(''); }}>
                Create a free account
              </a>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <a href="#" onClick={(e) => { e.preventDefault(); setMode('login'); setError(''); }}>
                Log in
              </a>
            </>
          )}
        </p>
        <p className={styles.muted} style={{ textAlign: 'center', marginTop: 14 }}>
          The letter studio stays free without login —{' '}
          <a href="/tools/letterpad-generator">open the studio</a>.
        </p>
      </section>
    </main>
  );
}
