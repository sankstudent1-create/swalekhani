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
import { ToastHost, toast } from './ui';
import { ColorSchemePicker, LayoutInit, LayoutSwitcher, useCdLayout } from './layout-type';
import {
  IconHome, IconPaperPlane, IconLayers, IconDatabase, IconMail, IconMagicPen,
  IconKey, IconUsers, IconUser, IconChart, IconCrown, IconLifeBuoy,
  IconHelp, IconShieldStar, IconSearch, IconCake, IconMenu, IconX, IconLogOut,
  IconLandmark, IconMegaphone,
} from './icons';

const NAV_GROUPS: { title: string; items: { href: string; label: string; Icon: typeof IconHome; badge?: 'support' }[] }[] = [
  {
    title: 'OVERVIEW',
    items: [{ href: '/dashboard', label: 'Dashboard', Icon: IconHome }],
  },
  {
    title: 'LETTERS',
    items: [
      { href: '/dashboard/campaigns', label: 'Create Campaign', Icon: IconPaperPlane },
      { href: '/dashboard/templates', label: 'My Templates', Icon: IconLayers },
      { href: '/tools/letterpad-generator', label: 'Letter Studio', Icon: IconMagicPen },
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
    title: 'PUBLICITY',
    items: [
      { href: '/dashboard/notices', label: 'Public Notice', Icon: IconMegaphone },
    ],
  },
  {
    title: 'INSIGHTS',
    items: [{ href: '/dashboard/analytics', label: 'Analytics', Icon: IconChart }],
  },
  {
    title: 'ACCOUNT',
    items: [
      { href: '/dashboard/team', label: 'User Management', Icon: IconUsers },
      { href: '/dashboard/setup', label: 'Setup', Icon: IconLandmark },
      { href: '/dashboard/credentials', label: 'Credentials', Icon: IconKey },
      { href: '/dashboard/plan', label: 'User Plan', Icon: IconCrown },
      { href: '/dashboard/profile', label: 'My Profile', Icon: IconUser },
      { href: '/dashboard/support', label: 'Data Support', Icon: IconLifeBuoy, badge: 'support' },
      { href: '/dashboard/help', label: 'Help — How to', Icon: IconHelp },
      { href: '/super-admin', label: 'Super Admin', Icon: IconShieldStar },
    ],
  },
];

/**
 * Team-member scoping (Phase 4): when the signed-in user is an
 * active member of someone else's workspace, nav shows only the
 * allotted tabs and the effective owner id is stored in
 * localStorage 'cd-effective-owner' (+ full context in
 * 'cd-member-context') for pages to scope their queries. Full
 * per-page data scoping lands with the Phase 4 migration; the
 * owner is never affected. Tolerant when cd_team_members does not
 * exist yet — the query simply errors and the user is the owner.
 */
interface MemberContext {
  ownerId: string;
  ownerName: string;
  role: string;
  departments: string[];
  permissions: Record<string, boolean>;
}

const MEMBER_ROLE_LABELS: Record<string, string> = {
  department_head: 'Department Head',
  staff: 'Staff',
  viewer: 'Viewer',
};

/** Nav href -> permission key a member needs. Missing = owner-only. */
const MEMBER_NAV_PERMISSION: Record<string, string | null> = {
  '/dashboard': null, // home always visible
  '/dashboard/campaigns': 'campaigns',
  '/dashboard/templates': 'campaigns',
  '/tools/letterpad-generator': 'campaigns',
  '/dashboard/databases': 'databases',
  '/dashboard/people': 'people',
  '/dashboard/birthdays': 'people',
  '/dashboard/profiles': 'profiles',
  '/dashboard/analytics': 'analytics',
  '/dashboard/notices': 'campaigns',
  '/dashboard/support': 'support',
  '/dashboard/help': null,
  '/dashboard/profile': null,
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [checking, setChecking] = useState(true);
  const [search, setSearch] = useState('');
  const [supportBadge, setSupportBadge] = useState(0);
  // Small screens: sidebar becomes a slide-in drawer (see CSS ≤900px).
  const [navOpen, setNavOpen] = useState(false);
  const [member, setMember] = useState<MemberContext | null>(null);
  // Super Admin nav item: hidden until the server proves this user
  // is an admin (GET /api/me/is-admin). Default false = fail closed
  // for every owner, member, and while the check is in flight.
  const [isAdmin, setIsAdmin] = useState(false);
  const [layoutType] = useCdLayout();
  const sidebarRef = useRef<HTMLElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const isLogin = [
    '/dashboard/login',
    '/dashboard/signup',
    '/dashboard/forgot-password',
    '/dashboard/reset-password',
    '/dashboard/set-password',
    '/dashboard/auth/confirm',
  ].includes(pathname);

  // Welcome toast after invite set-password (flag left in
  // sessionStorage by /dashboard/set-password).
  useEffect(() => {
    if (isLogin) return;
    try {
      const msg = sessionStorage.getItem('cd-welcome-toast');
      if (msg) {
        sessionStorage.removeItem('cd-welcome-toast');
        const t = setTimeout(() => toast(msg), 600);
        return () => clearTimeout(t);
      }
    } catch {}
  }, [isLogin, pathname]);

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
        .from('cd_profiles')
        .select('photo_url, full_name')
        .eq('id', user.id)
        .maybeSingle()
        .then(({ data: own }) => {
          if (!alive) return;
          if (own?.photo_url) setPhotoUrl(String(own.photo_url));
          if (own?.full_name) setName(String(own.full_name));
        });
      // Reset first so an account switch can never inherit the
      // previous user's admin nav while the check runs.
      setIsAdmin(false);
      dashboardApi<{ isAdmin: boolean }>('/api/me/is-admin')
        .then((r) => { if (alive) setIsAdmin(r?.isAdmin === true); })
        .catch(() => { /* stays hidden — fail closed */ });
      supabase
        .from('cd_support_tickets')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'answered')
        .then(({ count }) => { if (alive) setSupportBadge(count ?? 0); });
      // Team-member check (Phase 4): tolerant if the table is not
      // there yet. Invited members are activated on first login.
      (async () => {
        try {
          const cols = 'owner_id, role, departments, permissions, status';
          const email = (user.email ?? '').trim().toLowerCase();
          const [byId, byEmail] = await Promise.all([
            supabase.from('cd_team_members').select(cols)
              .eq('user_id', user.id).neq('status', 'suspended').limit(5),
            email
              ? supabase.from('cd_team_members').select(cols)
                  .eq('email', email).neq('status', 'suspended').limit(5)
              : Promise.resolve({ data: [], error: null }),
          ]);
          const rows = [...(byId.data ?? []), ...(byEmail.data ?? [])];
          const error = byId.error && byEmail.error ? byId.error : null;
          if (!alive || error) {
            try { localStorage.setItem('cd-effective-owner', user.id); } catch {}
            return;
          }
          const mine = (rows ?? []).find((r) => r.owner_id !== user.id);
          if (!mine) {
            try {
              localStorage.setItem('cd-effective-owner', user.id);
              localStorage.removeItem('cd-member-context');
            } catch {}
            return;
          }
          if (mine.status === 'invited') {
            await dashboardApi('/api/team', {
              method: 'POST',
              body: JSON.stringify({ action: 'activate' }),
            }).catch(() => {});
          }
          let ownerName = 'your organisation';
          const { data: ownerProfile } = await supabase
            .from('cd_profiles')
            .select('full_name')
            .eq('id', mine.owner_id)
            .maybeSingle();
          if (ownerProfile?.full_name) ownerName = String(ownerProfile.full_name);
          if (!alive) return;
          const ctx: MemberContext = {
            ownerId: String(mine.owner_id),
            ownerName,
            role: String(mine.role || 'staff'),
            departments: Array.isArray(mine.departments) ? mine.departments.map(String) : [],
            permissions: (mine.permissions ?? {}) as Record<string, boolean>,
          };
          setMember(ctx);
          try {
            localStorage.setItem('cd-effective-owner', ctx.ownerId);
            localStorage.setItem('cd-member-context', JSON.stringify(ctx));
          } catch {}
        } catch {
          try { localStorage.setItem('cd-effective-owner', user.id); } catch {}
        }
      })();
      if (!sessionStorage.getItem('cd-login-logged')) {
        sessionStorage.setItem('cd-login-logged', '1');
        const profileRow = {
          id: user.id,
          full_name:
            (user.user_metadata?.full_name as string) ||
            (user.email ? user.email.split('@')[0] : ''),
        };
        const billingCountry = String(user.user_metadata?.billing_country || 'IN');
        // billing_country arrives with phase-17 SQL; retry without
        // it so profile creation never breaks before the migration.
        const { error: profileErr } = await supabase.from('cd_profiles').upsert(
          { ...profileRow, billing_country: billingCountry },
          { onConflict: 'id', ignoreDuplicates: true }
        );
        if (profileErr) {
          await supabase.from('cd_profiles').upsert(profileRow, {
            onConflict: 'id',
            ignoreDuplicates: true,
          });
        }
        // Server route records IP / device / location headers too
        // (Super Admin activity analysis); best-effort, never blocks UI.
        await dashboardApi('/api/dashboard/login-log', { method: 'POST' }).catch(() => {});
      }
      // Billing-country repair: a foreign signup whose profile was
      // created before phase-17 SQL is stuck on 'IN'. The server
      // route fixes it once, only for a Free account with no payment
      // history. Once per session; best-effort, never blocks UI.
      const metaCountry = String(user.user_metadata?.billing_country || 'IN').toUpperCase();
      if (metaCountry !== 'IN' && !sessionStorage.getItem('cd-country-repair-checked')) {
        sessionStorage.setItem('cd-country-repair-checked', '1');
        dashboardApi('/api/dashboard/billing-country-repair', { method: 'POST' }).catch(() => {});
      }
    });
    return () => {
      alive = false;
    };
  }, [isLogin, router]);

  // Profile page broadcasts photo/name changes so the header and
  // mobile-bar avatars update immediately, without a reload.
  useEffect(() => {
    const onProfile = (e: Event) => {
      const d = (e as CustomEvent).detail as { photo_url?: string; full_name?: string } | undefined;
      if (!d) return;
      if (typeof d.photo_url === 'string') setPhotoUrl(d.photo_url);
      if (d.full_name) setName(d.full_name);
    };
    window.addEventListener('cd-profile-updated', onProfile);
    return () => window.removeEventListener('cd-profile-updated', onProfile);
  }, []);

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

  // Members landing on an owner-only / not-allotted page (typed URL,
  // old bookmark) go back to their dashboard home.
  useEffect(() => {
    if (!member || isLogin) return;
    const key = MEMBER_NAV_PERMISSION[pathname];
    const allowed =
      pathname === '/dashboard' ||
      (pathname in MEMBER_NAV_PERMISSION && (key === null || member.permissions[key] === true));
    if (!allowed && pathname.startsWith('/dashboard')) router.replace('/dashboard');
  }, [member, pathname, isLogin, router]);

  if (isLogin) return <div className={`${styles.shell} ${fontVars}`}><LayoutInit />{children}</div>;
  if (checking)
    return (
      <div className={`${styles.shell} ${fontVars}`} aria-busy="true" aria-label="Opening your dashboard">
        <LayoutInit />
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
    setIsAdmin(false);
    sessionStorage.removeItem('cd-login-logged');
    sessionStorage.removeItem('cd-country-repair-checked');
    sessionStorage.removeItem('cd-welcome-shown');
    try { localStorage.removeItem('cd-effective-owner'); localStorage.removeItem('cd-member-context'); } catch {}
    await getDashboardClient().auth.signOut();
    router.replace('/dashboard/login');
  }

  const memberCan = (href: string) => {
    if (!member) return true;
    if (!(href in MEMBER_NAV_PERMISSION)) return false; // plan/team/setup/credentials/super-admin: owner-only
    const key = MEMBER_NAV_PERMISSION[href];
    return key === null || member.permissions[key] === true;
  };
  const visibleGroups = NAV_GROUPS.map((g) => ({
    ...g,
    // Super Admin only for server-proven admins. Members never see
    // it regardless: memberCan already excludes it (not in
    // MEMBER_NAV_PERMISSION), and isAdmin gates owners too.
    items: g.items.filter(
      (n) => memberCan(n.href) && (n.href !== '/super-admin' || isAdmin)
    ),
  })).filter((g) => g.items.length > 0);

  const navLink = (n: (typeof NAV_GROUPS)[0]['items'][0]) => (
    <Link
      key={n.href}
      href={n.href}
      title={n.label}
      onClick={() => setNavOpen(false)}
      className={
        pathname === n.href || (n.href !== '/dashboard' && pathname.startsWith(n.href + '/'))
          ? styles.active
          : ''
      }
    >
      <n.Icon size={18} /> <span className={styles.navLabel}>{n.label}</span>
      {n.badge === 'support' && supportBadge > 0 && (
        <span className={styles.navBadge} title="Team replied — waiting for you">{supportBadge}</span>
      )}
    </Link>
  );

  return (
    <div className={`${styles.shell} ${fontVars}`}>
      <LayoutInit />
      {/* Small-screen top bar: menu button + brand + account. The sidebar
          below becomes a slide-in drawer at the same breakpoint. */}
      <header className={styles.mobileBar}>
        <button
          type="button"
          className={styles.menuBtn}
          onClick={() => setNavOpen(true)}
          aria-label="Open dashboard menu"
          title="Menu"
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
        <ColorSchemePicker />
        <LayoutSwitcher />
        <Link href="/dashboard/profile" className={styles.avatar} aria-label="My profile — change photo" title="My profile — change photo">
          {photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photoUrl} alt="" />
          ) : (
            (name || email || '?').charAt(0).toUpperCase()
          )}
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
              title="Close menu"
            >
              <IconX size={18} />
            </button>
          </div>
          <p className={styles.sideMotto}>Write once. Reach everyone.</p>
          <div className={styles.sideNavWrap}>
            {visibleGroups.map((g) => (
              <div key={g.title}>
                <div className={styles.sideSection}>{g.title}</div>
                <nav className={styles.sideNav}>{g.items.map(navLink)}</nav>
              </div>
            ))}
          </div>
          <button type="button" className={styles.drawerSignOut} onClick={signOut}>
            <IconLogOut size={17} /> Sign out{name || email ? ` · ${name || email}` : ''}
          </button>
        </aside>

        <div className={styles.contentCol}>
          <div className={styles.contentTop}>
            {/* Focus / Floating Dock: sidebar is hidden on desktop,
                so nav opens as a drawer from this header menu. */}
            <button
              type="button"
              className={styles.focusMenuBtn}
              onClick={() => setNavOpen(true)}
              aria-label="Open dashboard menu"
              title="Menu"
              aria-expanded={navOpen}
            >
              <IconMenu size={20} />
            </button>
            <Link href="/dashboard" className={styles.focusBrand} aria-label="Swalekhani dashboard home">
              <CdLogoMark size={34} />
              <span>Swalekhani</span>
            </Link>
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
                placeholder="Search people…"
                title="Search people & databases"
                aria-label="Search people and databases"
              />
              <kbd>⌘ K</kbd>
            </form>
            <div className={styles.spacer} />
            <span className={styles.layoutSwitcherWrap}><ColorSchemePicker /></span>
            <span className={styles.layoutSwitcherWrap}><LayoutSwitcher /></span>
            <Link
              href="/dashboard/help"
              className={styles.topIconBtn}
              aria-label="Help — how to do everything"
              title="Help — how to do everything"
            >
              <IconHelp size={18} />
            </Link>
            <Link href="/dashboard/support" className={styles.topIconBtn} aria-label="Data Support — get help" title="Data Support — get help">
              <IconLifeBuoy size={18} />
            </Link>
            <Link href="/dashboard/profile" className={styles.topUser} aria-label="My profile — change photo" title="My profile — change photo" style={{ textDecoration: 'none', color: 'inherit' }}>
              <span className={styles.avatar}>
                {photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photoUrl} alt="" />
                ) : (
                  (name || email || '?').charAt(0).toUpperCase()
                )}
              </span>
              <span className={styles.userEmail}>{name || email}</span>
            </Link>
            <button className={`${styles.btnGhost} ${styles.btnSmall} ${styles.signOutBtn}`} onClick={signOut}>
              Sign out
            </button>
          </div>
          {layoutType === 'rail' && pathname === '/dashboard' && (
            <section className={styles.commandHero} aria-label="Command search">
              <h2>What do you want to do?</h2>
              <form
                className={styles.commandSearch}
                onSubmit={(e) => {
                  e.preventDefault();
                  if (search.trim())
                    router.push(`/dashboard/people?q=${encodeURIComponent(search.trim())}`);
                }}
              >
                <IconSearch size={19} />
                <input
                  type="search" enterKeyHint="search" autoComplete="off"
                  value={search} onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search people…" title="Search people & databases" aria-label="Command search people and databases"
                />
                <kbd>⌘ K</kbd>
              </form>
              <div className={styles.commandActions}>
                <Link href="/dashboard/campaigns"><IconPaperPlane size={16} /> Create Campaign</Link>
                <Link href="/tools/letterpad-generator"><IconMagicPen size={16} /> Letter Studio</Link>
                <Link href="/dashboard/databases"><IconDatabase size={16} /> Databases</Link>
                <Link href="/dashboard/support"><IconLifeBuoy size={16} /> Data Support</Link>
              </div>
            </section>
          )}
          {member && (
            <div
              role="status"
              style={{
                margin: '14px 18px 0', padding: '11px 16px', borderRadius: 14,
                background: 'var(--cd-accent-soft)', border: '1.5px solid var(--cd-accent)', color: 'var(--cd-accent-ink)',
                fontSize: 13.5, fontWeight: 700, lineHeight: 1.5,
              }}
            >
              Working in {member.ownerName} workspace ·{' '}
              {MEMBER_ROLE_LABELS[member.role] ?? member.role}
              {member.departments.includes('All')
                ? ' · All departments'
                : member.departments.length
                  ? ` · ${member.departments.join(', ')}`
                  : ' · No departments'}
            </div>
          )}
          <main key={pathname} className={`${styles.mainInner} ${styles.pageIn}`}>{children}</main>
        </div>
      </div>

      {/* Floating Dock type: desktop bottom dock (CSS shows it
          only in dock layout ≥901px; phones keep bottom nav). */}
      <nav className={styles.dockNav} aria-label="Dock navigation">
        {visibleGroups
          .flatMap((g) => g.items)
          .filter((n) =>
            ['/dashboard', '/dashboard/campaigns', '/tools/letterpad-generator',
             '/dashboard/databases', '/dashboard/people', '/dashboard/analytics',
             '/dashboard/plan', '/dashboard/support'].includes(n.href))
          .map((n) => (
            <Link
              key={n.href}
              href={n.href}
              title={n.label}
              className={
                pathname === n.href || (n.href !== '/dashboard' && pathname.startsWith(n.href + '/'))
                  ? styles.dockActive
                  : ''
              }
            >
              <n.Icon size={21} />
              <span>{n.label.replace('Create Campaign', 'Create').replace('Relationship Manager', 'People').replace('User Plan', 'Plan').replace('Data Support', 'Support').replace('Dashboard', 'Home')}</span>
              {n.badge === 'support' && supportBadge > 0 && (
                <span className={styles.navBadge}>{supportBadge}</span>
              )}
            </Link>
          ))}
        <button type="button" onClick={() => setNavOpen(true)} aria-label="Open full menu" title="More — full menu">
          <IconMenu size={21} />
          <span>More</span>
        </button>
      </nav>

      {/* Phone bottom navigation: the five jobs a user does daily,
          one thumb-tap away. Full menu stays in the drawer (More). */}
      <nav className={styles.bottomNav} aria-label="Quick navigation">
        <Link href="/dashboard" onClick={() => setNavOpen(false)} className={pathname === '/dashboard' ? styles.bottomActive : ''}>
          <IconHome size={21} />
          <span>Home</span>
        </Link>
        {memberCan('/dashboard/databases') && (
          <Link
            href="/dashboard/databases"
            onClick={() => setNavOpen(false)}
            className={pathname.startsWith('/dashboard/databases') ? styles.bottomActive : ''}
          >
            <IconDatabase size={21} />
            <span>Data</span>
          </Link>
        )}
        {memberCan('/dashboard/campaigns') && (
          <Link href="/dashboard/campaigns" onClick={() => setNavOpen(false)} className={styles.bottomCreate} aria-label="Create campaign">
            <span className={styles.bottomCreateBtn}>
              <IconPaperPlane size={23} />
            </span>
            <span>Create</span>
          </Link>
        )}
        {memberCan('/dashboard/people') && (
          <Link
            href="/dashboard/people"
            onClick={() => setNavOpen(false)}
            className={pathname.startsWith('/dashboard/people') ? styles.bottomActive : ''}
          >
            <IconUsers size={21} />
            <span>People</span>
          </Link>
        )}
        <button type="button" onClick={() => setNavOpen(true)} aria-label="Open full menu" title="More — full menu">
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
