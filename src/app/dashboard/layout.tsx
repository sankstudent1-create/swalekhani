'use client';

/**
 * Dashboard shell: auth guard + top navigation.
 * /dashboard/login renders bare (no shell, no guard loop).
 */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { getDashboardClient } from '@/lib/dashboard/client';
import styles from './dashboard.module.css';
import { IconSparkles, IconHome, IconRocket, IconDatabase, IconMail, IconPen, IconKey, IconUsers, IconUser } from './icons';

const NAV = [
  { href: '/dashboard', label: 'Home', Icon: IconHome },
  { href: '/dashboard/campaigns', label: 'Create Campaign', Icon: IconRocket },
  { href: '/dashboard/databases', label: 'Databases', Icon: IconDatabase },
  { href: '/dashboard/profiles', label: 'Communication Profiles', Icon: IconMail },
  { href: '/dashboard/credentials', label: 'Credentials', Icon: IconKey },
  { href: '/dashboard/people', label: 'People', Icon: IconUsers },
  { href: '/dashboard/profile', label: 'My Profile', Icon: IconUser },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const isLogin = pathname === '/dashboard/login';

  useEffect(() => {
    if (isLogin) {
      setChecking(false);
      return;
    }
    let alive = true;
    const supabase = getDashboardClient();
    supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return;
      if (!data.session) {
        router.replace('/dashboard/login');
        return;
      }
      setEmail(data.session.user.email ?? '');
      setChecking(false);
      // First dashboard entry this browser session: profile row + login log.
      if (!sessionStorage.getItem('cd-login-logged')) {
        sessionStorage.setItem('cd-login-logged', '1');
        const user = data.session.user;
        await supabase.from('cd_profiles').upsert(
          {
            id: user.id,
            full_name:
              (user.user_metadata?.full_name as string) ||
              (user.email ? user.email.split('@')[0] : ''),
          },
          { onConflict: 'id', ignoreDuplicates: true }
        );
        await supabase.from('cd_login_logs').insert({ user_id: user.id, event: 'login' });
      }
    });
    return () => {
      alive = false;
    };
  }, [isLogin, router]);

  if (isLogin) return <div className={styles.shell}>{children}</div>;
  if (checking)
    return (
      <div className={styles.shell}>
        <main className={styles.main}>
          <p className={styles.muted}>Opening your dashboard…</p>
        </main>
      </div>
    );

  async function signOut() {
    sessionStorage.removeItem('cd-login-logged');
    sessionStorage.removeItem('cd-welcome-shown');
    await getDashboardClient().auth.signOut();
    router.replace('/dashboard/login');
  }

  return (
    <div className={styles.shell}>
      <header className={styles.topbar}>
        <div className={styles.brand}>
          <span className={styles.brandMark}><IconSparkles size={20} /></span>
          <span>
            Swalekhani
            <small>CREATIVE DIRECTOR</small>
          </span>
        </div>
        <nav className={styles.nav}>
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={
                pathname === n.href || (n.href !== '/dashboard' && pathname.startsWith(n.href))
                  ? styles.active
                  : ''
              }
            >
              <n.Icon size={16} /> {n.label}
            </Link>
          ))}
          <Link href="/tools/letterpad-generator"><IconPen size={16} /> Letter Studio</Link>
        </nav>
        <div className={styles.spacer} />
        <div className={styles.userChip}>
          <span className={styles.avatar}>{(email || '?').charAt(0).toUpperCase()}</span>
          <span className={styles.userEmail}>{email}</span>
          <button className={`${styles.btnGhost} ${styles.btnSmall}`} onClick={signOut}>
            Sign out
          </button>
        </div>
      </header>
      <main className={styles.main}>{children}</main>
    </div>
  );
}
