'use client';

/**
 * Dashboard shell (2026-12-13 redesign, Fernly/Toundra style):
 * calm left sidebar with menu sections + promo card, top search pill
 * and user chip. Auth pages render bare.
 */
import { useEffect, useRef, useState } from 'react';
import { Sora, Manrope } from 'next/font/google';

const sora = Sora({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-sora',
});
const manrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-manrope',
});
const fontVars = `${sora.variable} ${manrope.variable}`;
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { dashboardApi, getDashboardClient } from '@/lib/dashboard/client';
import styles from './dashboard.module.css';
import { CdLogo, CdLogoMark } from './logo';
import { ToastHost } from './ui';
import {
  IconHome, IconRocket, IconLayers, IconDatabase, IconMail, IconPen,
  IconKey, IconUsers, IconUser, IconChart, IconCrown, IconLifeBuoy,
  IconHelp, IconShieldStar, IconSearch, IconCake, IconMenu, IconX, IconLogOut, IconPlus,
} from './icons';

const NAV_GROUPS: { title: string; items: { href: string; label: string; Icon: typeof IconHome; badge?: 'support' }[] }[] = [
  {
    title: 'OVERVIEW',
    items: [{ href: '/dashboard', label: 'Dashboard', Icon: IconHome }],
  },
  {
    title: 'LETTERS',
    items: [
      { href: '/dashboard/campaigns', label: 'Create Campaign', Icon: IconRocket },
      { href: '/dashboard/templates', label: 'My Templates', Icon: IconLayers },
      { href: '/tools/letterpad-generator', label: 'Letter Studio', Icon: IconPen },
    ],
  },
  {
    title: 'PEOPLE',
    items: [
      { href: '/dashboard/databases', label: 'Databases', Icon: IconDatabase },
      { href: '/dashboard/people', label: 'Relationship Manager', Icon: IconUsers },
      { href: '/dashboard/birthdays', label: 'Birthdays', Icon: IconCake },
      { href: '/dashboard/profiles', label: 'Communication Profiles', Icon: IconMail },
    ],
  },
  {
    title: 'INSIGHTS',
    items: [{ href: '/dashboard/analytics', label: 'Analytics', Icon: IconChart }],
  },
  {
    title: 'ACCOUNT',
    items: [
      { href: '/dashboard/credentials', label: 'Credentials', Icon: IconKey },
      { href: '/dashboard/plan', label: 'User Plan', Icon: IconCrown },
      { href: '/dashboard/profile', label: 'My Profile', Icon: IconUser },
      { href: '/dashboard/support', label: 'Data Support', Icon: IconLifeBuoy, badge: 'support' },
      { href: '/dashboard/help', label: 'Help — How to', Icon: IconHelp },
      { href: '/super-admin', label: 'Super Admin', Icon: IconShieldStar },
    ],
  },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [checking, setChecking] = useState(true);
  const [search, setSearch] = useState('');
  const [supportBadge, setSupportBadge] = useState(0);
  // Small screens: sidebar becomes a slide-in drawer (see CSS ≤900px).
  const [navOpen, setNavOpen] = useState(false);
  const sidebarRef = useRef<HTMLElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const isLogin = [
    '/dashboard/login',
    '/dashboard/signup',
    '/dashboard/forgot-password',
    '/dashboard/reset-password',
    '/dashboard/auth/confirm',
  ].includes(pathname);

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
      supabase
        .from('cd_support_tickets')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'answered')
        .then(({ count }) => { if (alive) setSupportBadge(count ?? 0); });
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

  // Drawer: close on navigation (state adjusted during render, per
  // React docs), lock body scroll while open, Esc closes, and the
  // current page's link is scrolled into view when it opens.
  const [navPath, setNavPath] = useState(pathname);
  if (navPath !== pathname) {
    setNavPath(pathname);
    setNavOpen(false);
  }
  // ⌘K / Ctrl+K focuses search (the kbd hint in the pill is real now).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!navOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setNavOpen(false); };
    window.addEventListener('keydown', onKey);
    sidebarRef.current
      ?.querySelector(`.${styles.active}`)
      ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [navOpen]);

  if (isLogin) return <div className={`${styles.shell} ${fontVars}`}>{children}</div>;
  if (checking)
    return (
      <div className={`${styles.shell} ${fontVars}`} aria-busy="true" aria-label="Opening your dashboard">
        <main className={styles.main}>
          <div className={styles.skeleton} style={{ height: 30, width: 'min(320px, 70%)', marginBottom: 12 }} />
          <div className={styles.skeleton} style={{ height: 16, width: 'min(460px, 90%)', marginBottom: 26 }} />
          <div className={styles.grid}>
            {[0, 1, 2].map((i) => (
              <div key={i} className={styles.skeleton} style={{ height: 150 }} />
            ))}
          </div>
        </main>
      </div>
    );

  async function signOut() {
    sessionStorage.removeItem('cd-login-logged');
    sessionStorage.removeItem('cd-welcome-shown');
    await getDashboardClient().auth.signOut();
    router.replace('/dashboard/login');
  }

  const navLink = (n: (typeof NAV_GROUPS)[0]['items'][0]) => (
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
      {n.badge === 'support' && supportBadge > 0 && (
        <span className={styles.navBadge} title="Team replied — waiting for you">{supportBadge}</span>
      )}
    </Link>
  );

  return (
    <div className={`${styles.shell} ${fontVars}`}>
      {/* Small-screen top bar: menu button + brand + account. The sidebar
          below becomes a slide-in drawer at the same breakpoint. */}
      <header className={styles.mobileBar}>
        <button
          type="button"
          className={styles.menuBtn}
          onClick={() => setNavOpen(true)}
          aria-label="Open dashboard menu"
          aria-expanded={navOpen}
        >
          <IconMenu size={21} />
        </button>
        <Link href="/dashboard" className={styles.mobileBrand} aria-label="Swalekhani dashboard home">
          <CdLogoMark size={36} />
          <span>
            Swalekhani
            <small>CREATIVE DIRECTOR</small>
          </span>
        </Link>
        <div className={styles.spacer} />
        <Link href="/dashboard/profile" className={styles.avatar} aria-label="My profile">
          {(name || email || '?').charAt(0).toUpperCase()}
        </Link>
      </header>
      {navOpen && (
        <button
          type="button"
          className={styles.navBackdrop}
          aria-label="Close dashboard menu"
          onClick={() => setNavOpen(false)}
        />
      )}
      <div className={styles.appShell}>
        <aside
          ref={sidebarRef}
          className={`${styles.sidebar}${navOpen ? ` ${styles.sidebarOpen}` : ''}`}
          aria-label="Dashboard navigation"
        >
          <div className={styles.sideBrand}>
            <CdLogo size={48} />
            <button
              type="button"
              className={styles.drawerClose}
              onClick={() => setNavOpen(false)}
              aria-label="Close dashboard menu"
            >
              <IconX size={18} />
            </button>
          </div>
          <p className={styles.sideMotto}>Write once. Reach everyone.</p>
          <div className={styles.sideNavWrap}>
            {NAV_GROUPS.map((g) => (
              <div key={g.title}>
                <div className={styles.sideSection}>{g.title}</div>
                <nav className={styles.sideNav}>{g.items.map(navLink)}</nav>
              </div>
            ))}
          </div>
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
          <button type="button" className={styles.drawerSignOut} onClick={signOut}>
            <IconLogOut size={17} /> Sign out{name || email ? ` · ${name || email}` : ''}
          </button>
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
                ref={searchRef}
                type="search"
                enterKeyHint="search"
                autoComplete="off"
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
            >
              <IconHelp size={18} />
            </Link>
            <Link href="/dashboard/support" className={styles.topIconBtn} aria-label="Data support">
              <IconLifeBuoy size={18} />
            </Link>
            <div className={styles.topUser}>
              <span className={styles.avatar}>{(name || email || '?').charAt(0).toUpperCase()}</span>
              <span className={styles.userEmail}>{name || email}</span>
            </div>
            <button className={`${styles.btnGhost} ${styles.btnSmall} ${styles.signOutBtn}`} onClick={signOut}>
              Sign out
            </button>
          </div>
          <main key={pathname} className={`${styles.mainInner} ${styles.pageIn}`}>{children}</main>
        </div>
      </div>

      {/* Phone bottom navigation: the five jobs a user does daily,
          one thumb-tap away. Full menu stays in the drawer (More). */}
      <nav className={styles.bottomNav} aria-label="Quick navigation">
        <Link href="/dashboard" className={pathname === '/dashboard' ? styles.bottomActive : ''}>
          <IconHome size={21} />
          <span>Home</span>
        </Link>
        <Link
          href="/dashboard/databases"
          className={pathname.startsWith('/dashboard/databases') ? styles.bottomActive : ''}
        >
          <IconDatabase size={21} />
          <span>Data</span>
        </Link>
        <Link href="/dashboard/campaigns" className={styles.bottomCreate} aria-label="Create campaign">
          <span className={styles.bottomCreateBtn}>
            <IconPlus size={24} />
          </span>
          <span>Create</span>
        </Link>
        <Link
          href="/dashboard/people"
          className={pathname.startsWith('/dashboard/people') ? styles.bottomActive : ''}
        >
          <IconUsers size={21} />
          <span>People</span>
        </Link>
        <button type="button" onClick={() => setNavOpen(true)} aria-label="Open full menu">
          <span className={styles.bottomIconWrap}>
            <IconMenu size={21} />
            {supportBadge > 0 && <span className={styles.bottomBadge}>{supportBadge}</span>}
          </span>
          <span>More</span>
        </button>
      </nav>
      <ToastHost />
    </div>
  );
}
