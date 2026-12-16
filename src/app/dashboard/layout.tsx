'use client';

/**
 * Dashboard shell (2026-12-13 redesign, Fernly/Toundra style):
 * calm left sidebar with menu sections + promo card, top search pill
 * and user chip. /dashboard/login renders bare.
 */
import { useEffect, useState } from 'react';
import { Sora, Manrope } from 'next/font/google';

const jakarta = Sora({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-jakarta',
});
const manrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-manrope',
});
const fontVars = `${jakarta.variable} ${manrope.variable}`;
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { dashboardApi, getDashboardClient } from '@/lib/dashboard/client';
import styles from './dashboard.module.css';
import { CdLogo } from './logo';
import {
  IconSparkles, IconHome, IconRocket, IconDatabase, IconMail, IconPen,
  IconKey, IconUsers, IconUser, IconChart, IconCrown, IconLifeBuoy,
  IconSearch,
} from './icons';

const MENU = [
  { href: '/dashboard', label: 'Dashboard', Icon: IconHome },
  { href: '/dashboard/campaigns', label: 'Create Campaign', Icon: IconRocket },
  { href: '/dashboard/databases', label: 'Databases', Icon: IconDatabase },
  { href: '/dashboard/people', label: 'People', Icon: IconUsers },
  { href: '/dashboard/analytics', label: 'Analytics', Icon: IconChart },
  { href: '/dashboard/templates', label: 'My Templates', Icon: IconSparkles },
];
const GENERAL = [
  { href: '/dashboard/profiles', label: 'Communication Profiles', Icon: IconMail },
  { href: '/dashboard/credentials', label: 'Credentials', Icon: IconKey },
  { href: '/dashboard/plan', label: 'User Plan', Icon: IconCrown },
  { href: '/dashboard/support', label: 'Data Support', Icon: IconLifeBuoy },
  { href: '/dashboard/help', label: 'Help — How to', Icon: IconSparkles },
  { href: '/super-admin', label: 'Super Admin', Icon: IconCrown },
  { href: '/dashboard/profile', label: 'My Profile', Icon: IconUser },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [checking, setChecking] = useState(true);
  const [search, setSearch] = useState('');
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
      const user = data.session.user;
      setEmail(user.email ?? '');
      setName(
        (user.user_metadata?.full_name as string) ||
          (user.email ? user.email.split('@')[0] : '')
      );
      setChecking(false);
      if (!sessionStorage.getItem('cd-login-logged')) {
        sessionStorage.setItem('cd-login-logged', '1');
        await supabase.from('cd_profiles').upsert(
          {
            id: user.id,
            full_name:
              (user.user_metadata?.full_name as string) ||
              (user.email ? user.email.split('@')[0] : ''),
          },
          { onConflict: 'id', ignoreDuplicates: true }
        );
        // Server route records IP / device / location headers too
        // (Super Admin activity analysis); best-effort, never blocks UI.
        await dashboardApi('/api/dashboard/login-log', { method: 'POST' }).catch(() => {});
      }
    });
    return () => {
      alive = false;
    };
  }, [isLogin, router]);

  if (isLogin) return <div className={`${styles.shell} ${fontVars}`}>{children}</div>;
  if (checking)
    return (
      <div className={`${styles.shell} ${fontVars}`}>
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

  const navLink = (n: (typeof MENU)[0]) => (
    <Link
      key={n.href}
      href={n.href}
      className={
        pathname === n.href || (n.href !== '/dashboard' && pathname.startsWith(n.href + '/'))
          ? styles.active
          : ''
      }
    >
      <n.Icon size={18} /> {n.label}
    </Link>
  );

  return (
    <div className={`${styles.shell} ${fontVars}`}>
      <div className={styles.appShell}>
        <aside className={styles.sidebar}>
          <div className={styles.sideBrand}>
            <CdLogo size={48} />
          </div>
          <div className={styles.sideSection}>MENU</div>
          <nav className={styles.sideNav}>{MENU.map(navLink)}</nav>
          <div className={styles.sideSection}>GENERAL</div>
          <nav className={styles.sideNav}>
            {GENERAL.map(navLink)}
            <Link href="/tools/letterpad-generator">
              <IconPen size={18} /> Letter Studio
            </Link>
          </nav>
          <div className={styles.sidePromo}>
            <span
              className={styles.brandMark}
              style={{ background: 'rgba(255,255,255,.18)', boxShadow: 'none' }}
            >
              <IconPen size={18} />
            </span>
            <h4>Swalekhani Studio</h4>
            <p>Write once. Reach everyone. Letters that get answers, in 25 languages.</p>
            <Link href="/tools/letterpad-generator">Open studio</Link>
          </div>
        </aside>

        <div className={styles.contentCol}>
          <div className={styles.contentTop}>
            <form
              className={styles.searchPill}
              onSubmit={(e) => {
                e.preventDefault();
                if (search.trim())
                  router.push(`/dashboard/people?q=${encodeURIComponent(search.trim())}`);
              }}
            >
              <IconSearch size={17} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search people & databases"
                aria-label="Search people"
              />
              <kbd>⌘ K</kbd>
            </form>
            <div className={styles.spacer} />
            <Link
              href="/dashboard/help"
              className={styles.topIconBtn}
              aria-label="Help — how to do everything"
              title="Help — how to do everything"
              style={{ fontWeight: 800, fontSize: 17, fontFamily: 'var(--font-jakarta), sans-serif' }}
            >
              ?
            </Link>
            <Link href="/dashboard/support" className={styles.topIconBtn} aria-label="Data support">
              <IconLifeBuoy size={18} />
            </Link>
            <div className={styles.topUser}>
              <span className={styles.avatar}>{(name || email || '?').charAt(0).toUpperCase()}</span>
              <span className={styles.userEmail}>{name || email}</span>
            </div>
            <button className={`${styles.btnGhost} ${styles.btnSmall}`} onClick={signOut}>
              Sign out
            </button>
          </div>
          <main className={styles.mainInner}>{children}</main>
        </div>
      </div>
    </div>
  );
}
