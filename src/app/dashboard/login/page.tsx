'use client';

/** Creative Director login / sign up (Supabase Auth, email + password). */
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { getDashboardClient } from '@/lib/dashboard/client';
import styles from '../dashboard.module.css';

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
    <main
      className={styles.main}
      style={{ maxWidth: 460, paddingTop: 56 }}
    >
      <div style={{ textAlign: 'center', marginBottom: 22 }}>
        <span className={styles.brandMark} style={{ width: 52, height: 52, fontSize: 26, borderRadius: 16, margin: '0 auto' }}>
          ✦
        </span>
        <h1 className={styles.h1} style={{ marginTop: 14 }}>
          Creative Director
        </h1>
        <p className={styles.sub} style={{ marginBottom: 0 }}>
          Your Swalekhani dashboard — campaigns, databases and sender profiles.
          Anyone can join.
        </p>
      </div>

      <div className={styles.card}>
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
          <button className={styles.btn} style={{ width: '100%', justifyContent: 'center' }} disabled={busy}>
            {busy ? 'Please wait…' : mode === 'signup' ? 'Create my account' : 'Log in'}
          </button>
        </form>
        <p style={{ textAlign: 'center', fontSize: 13.5, margin: '16px 0 0', color: '#64748b' }}>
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
      </div>
      <p className={styles.muted} style={{ textAlign: 'center', marginTop: 16 }}>
        The letter studio stays free without login —{' '}
        <a href="/tools/letterpad-generator">open the studio</a>.
      </p>
    </main>
  );
}
