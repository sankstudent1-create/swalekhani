'use client';

/**
 * Dashboard home: welcome card (profile + login log, auto-close 10s),
 * module tiles, usage snapshot, today's birthdays, recent campaigns.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  getDashboardClient,
  resolveWorkspace,
  deptAllowed,
  effectiveLimits,
  formatLimit,
  type Campaign,
  type CdProfile,
  type PeopleDatabase,
} from '@/lib/dashboard/client';
import { BrandLogo } from './logo';
import { Mascot } from './mascot';
import { humanError, useMessageToasts } from './ui';
import { collectBirthdays } from '@/lib/dashboard/birthdays';
import { statusPill } from './format';
import styles from './dashboard.module.css';
import {
  IconPaperPlane, IconDatabase, IconMail, IconChart, IconCake,
  IconX, IconArrowRight, IconUsers, IconSparkles, IconKey, IconCrown, IconLifeBuoy,
} from './icons';

interface LoginLog {
  event: string;
  created_at: string;
}

function CountUp({ value }: { value: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setN(value); return; }
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / 700);
      setN(Math.round(value * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{n.toLocaleString('en-IN')}</>;
}

export default function DashboardHomePage() {
  const [profile, setProfile] = useState<CdProfile | null>(null);
  const [email, setEmail] = useState('');
  const [logs, setLogs] = useState<LoginLog[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [databases, setDatabases] = useState<PeopleDatabase[]>([]);
  const [usage, setUsage] = useState({ letters: 0, campaigns: 0, imports: 0, emails: 0 });
  const [events, setEvents] = useState<{ kind: string; count: number; created_at: string }[]>([]);
  const [welcome, setWelcome] = useState(false);
  const [pendingReplies, setPendingReplies] = useState(0);
  const [templateCount, setTemplateCount] = useState(0);
  const [campaignTotal, setCampaignTotal] = useState(0);
  const [loadError, setLoadError] = useState('');
  useMessageToasts(loadError);
  const [loaded, setLoaded] = useState(false);
  const [countdown, setCountdown] = useState(10);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    setLoadError('');
    try {
      const supabase = getDashboardClient();
      const { data: auth, error: authErr } = await supabase.auth.getUser();
      if (authErr) throw authErr;
      if (!auth.user) throw new Error('Please log in again.');
      setEmail(auth.user.email ?? '');
      const ws = await resolveWorkspace();
      const ownerId = ws?.ownerId ?? auth.user.id;
      const [p, l, c, ct, d, u, tk, tp] = await Promise.all([
        supabase.from('cd_profiles').select('*').eq('id', auth.user.id).maybeSingle(),
        supabase
          .from('cd_login_logs')
          .select('event,created_at')
          .order('created_at', { ascending: false })
          .limit(5),
        supabase
          .from('cd_campaigns')
          .select('*')
          .eq('user_id', ownerId)
          .order('updated_at', { ascending: false })
          .limit(20),
        supabase.from('cd_campaigns').select('id', { count: 'exact', head: true }).eq('user_id', ownerId),
        supabase.from('cd_databases').select('*').eq('user_id', ownerId).order('updated_at', { ascending: false }),
        supabase.from('cd_usage_events').select('kind,count,created_at').eq('user_id', ownerId),
        supabase.from('cd_support_tickets').select('id', { count: 'exact', head: true }).eq('status', 'answered'),
        supabase.from('cd_templates').select('id', { count: 'exact', head: true }).eq('owner_id', ownerId),
      ]);
      const failed = [p, l, c, ct, d, u, tk, tp].find((r) => r.error);
      if (failed?.error) throw failed.error;
      setPendingReplies(tk.count ?? 0);
      setTemplateCount(tp.count ?? 0);
      setCampaignTotal(ct.count ?? 0);
      if (p.data) setProfile(p.data as CdProfile);
      setLogs((l.data as LoginLog[]) ?? []);
      setCampaigns(((c.data as Campaign[]) ?? []).filter((x) => deptAllowed(ws, x.department)).slice(0, 5));
      setDatabases(((d.data as PeopleDatabase[]) ?? []).filter((x) => deptAllowed(ws, x.department)));
      const sums = { letters: 0, campaigns: 0, imports: 0, emails: 0 };
      const ev = (u.data as { kind: string; count: number; created_at: string }[]) ?? [];
      for (const row of ev) {
        if (row.kind === 'letters_printed' || row.kind === 'letters_downloaded')
          sums.letters += row.count;
        if (row.kind === 'campaign_created') sums.campaigns += row.count;
        if (row.kind === 'database_imported') sums.imports += row.count;
        if (row.kind === 'emails_sent') sums.emails += row.count;
      }
      setUsage(sums);
      setEvents(ev);
      setLoaded(true);
      if (!sessionStorage.getItem('cd-welcome-shown')) {
        sessionStorage.setItem('cd-welcome-shown', '1');
        setWelcome(true);
      }
    } catch (err) {
      setLoadError(humanError(err, 'Could not load your dashboard. Please try again.'));
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!welcome) return;
    setCountdown(10);
    timer.current = setInterval(() => {
      setCountdown((s) => {
        if (s <= 1) {
          setWelcome(false);
          if (timer.current) clearInterval(timer.current);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [welcome]);

  const name = profile?.full_name || email.split('@')[0] || 'Director';
  const totalPeople = databases.reduce((n, d) => n + (d.row_count || 0), 0);

  const today = new Date();
  // Birthdays: shared real-data logic (DOB columns, Asia/Kolkata
  // today) — same counts as the Birthdays page.
  const birthdayEntries = collectBirthdays(databases);
  const todaysBirthdays = birthdayEntries.filter((e) => e.daysLeft === 0);
  const upcomingBirthdays = birthdayEntries.filter((e) => e.daysLeft > 0 && e.daysLeft < 7);

  // Sparkline series: real usage events per day, last 14 days —
  // one honest series per card, nothing invented.
  const dayKey = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const byDay = (kinds: string[]) => {
    const map = new Map<string, number>();
    for (const e of events) {
      if (!kinds.includes(e.kind) || !e.created_at) continue;
      const k = dayKey(new Date(e.created_at));
      map.set(k, (map.get(k) ?? 0) + e.count);
    }
    return map;
  };
  const last14Of = (map: Map<string, number>) =>
    Array.from({ length: 14 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (13 - i));
      return map.get(dayKey(d)) ?? 0;
    });
  const letters14 = last14Of(byDay(['letters_printed', 'letters_downloaded']));
  const campaigns14 = last14Of(byDay(['campaign_created']));
  const emails14 = last14Of(byDay(['emails_sent']));
  const outputByDay = byDay(['letters_printed', 'letters_downloaded', 'emails_sent']);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return {
      label: 'SMTWTFS'[d.getDay()],
      value: outputByDay.get(dayKey(d)) ?? 0,
      isToday: i === 6,
    };
  });
  const weekMax = Math.max(1, ...week.map((w) => w.value));
  const sparkPoints = (series: number[], w = 260, h = 44) => {
    const max = Math.max(1, ...series);
    return series
      .map((v, i) => `${(i / (series.length - 1)) * w},${h - 4 - (v / max) * (h - 12)}`)
      .join(' ');
  };
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  
  return (
    <>
      {welcome && (
        <section className={styles.welcome}>
          <button className={styles.closeX} onClick={() => setWelcome(false)} aria-label="Close welcome">
            <IconX />
          </button>
          <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className={styles.avatar} style={{ width: 58, height: 58, fontSize: 24 }}>
              {profile?.photo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.photo_url} alt="" />
              ) : (
                name.charAt(0).toUpperCase()
              )}
            </span>
            <div>
              <h1 className={styles.h1} style={{ margin: 0 }}>
                Welcome, {name}
              </h1>
              <p className={styles.muted} style={{ margin: '4px 0 0' }}>
                {email} · Plan: <strong>{profile?.plan ?? 'free'}</strong> ·{' '}
                {totalPeople.toLocaleString('en-IN')} people in {databases.length} database
                {databases.length === 1 ? '' : 's'}
              </p>
              {logs.length > 0 && (
                <p className={styles.muted} style={{ margin: '6px 0 0' }}>
                  Recent activity:{' '}
                  {logs
                    .map(
                      (l) =>
                        `${l.event} ${new Date(l.created_at).toLocaleString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          hour: 'numeric',
                          minute: '2-digit',
                        })}`
                    )
                    .join(' · ')}
                </p>
              )}
            </div>
          </div>
          <div className={styles.welcomeBar} style={{ width: `${countdown * 10}%` }} />
        </section>
      )}

      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 'min(240px, 100%)' }}>
          <h1 className={styles.h1}>
            {greeting}, {name.split(' ')[0]}!
          </h1>
          <p className={styles.sub} style={{ marginBottom: 18 }}>
            {today.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
            {todaysBirthdays.length > 0
              ? ` · ${todaysBirthdays.length} birthday${todaysBirthdays.length === 1 ? '' : 's'} today`
              : upcomingBirthdays.length > 0
                ? ` · ${upcomingBirthdays.length} birthday${upcomingBirthdays.length === 1 ? '' : 's'} in the next 7 days`
                : ' · Write once. Reach everyone.'}
          </p>
        </div>
        <div aria-hidden="true" style={{ flexShrink: 0 }}>
          <Mascot pose="waving" height={92} alt="" />
        </div>
        <Link href="/dashboard/campaigns" className={styles.btn} style={{ borderRadius: 999 }}>
          <IconPaperPlane size={16} /> New Campaign
        </Link>
        <Link href="/dashboard/databases" className={styles.btnGhost} style={{ borderRadius: 999 }}>
          <IconDatabase size={16} /> Import Data
        </Link>
      </div>

      {loadError && !loaded ? (
        <div className={`${styles.card} ${styles.emptyState}`}>
          <Mascot pose="thinking" height={110} />
          <p style={{ margin: '12px 0 6px', fontWeight: 650 }}>Dashboard could not load</p>
          <p className={styles.muted} style={{ margin: '0 0 16px' }}>{loadError}</p>
          <button className={styles.btn} onClick={load}>
            Try again
          </button>
        </div>
      ) : !loaded ? (
        <p className={styles.muted} style={{ padding: '18px 2px' }}>Loading your dashboard…</p>
      ) : (
        <>
      <div className={styles.statGrid}>
        <Link href="/dashboard/campaigns" className={`${styles.bigStat} ${styles.bigStatFilled}`}>
          <span className={styles.bigStatLabel}>
            Letters output
            <span className={styles.arrowCircle}><IconArrowRight size={15} /></span>
          </span>
          <div className={styles.bigStatNum}><CountUp value={usage.letters} /></div>
          <span className={styles.bigStatSub}>Printed + downloaded personalised letters</span>
          <svg className={styles.spark} viewBox="0 0 260 44" preserveAspectRatio="none" aria-hidden="true">
            <polyline points={sparkPoints(letters14)} fill="none" stroke="rgba(255,255,255,.9)" strokeWidth="2" />
          </svg>
        </Link>
        <Link href="/dashboard/people" className={styles.bigStat}>
          <span className={styles.bigStatLabel}>
            Total people
            <span className={styles.arrowCircle}><IconArrowRight size={15} /></span>
          </span>
          <div className={styles.bigStatNum}><CountUp value={totalPeople} /></div>
          <span className={styles.bigStatSub}>Across {databases.length} database{databases.length === 1 ? '' : 's'}</span>
        </Link>
        <Link href="/dashboard/campaigns" className={styles.bigStat}>
          <span className={styles.bigStatLabel}>
            Campaigns
            <span className={styles.arrowCircle}><IconArrowRight size={15} /></span>
          </span>
          <div className={styles.bigStatNum}><CountUp value={campaignTotal} /></div>
          <span className={styles.bigStatSub}>Saved letter campaigns</span>
          <svg className={styles.spark} viewBox="0 0 260 44" preserveAspectRatio="none" aria-hidden="true">
            <polyline points={sparkPoints(campaigns14)} fill="none" stroke="#ea7c28" strokeWidth="2" />
          </svg>
        </Link>
        <Link href="/dashboard/credentials" className={styles.bigStat}>
          <span className={styles.bigStatLabel}>
            Emails sent
            <span className={styles.arrowCircle}><IconArrowRight size={15} /></span>
          </span>
          <div className={styles.bigStatNum}><CountUp value={usage.emails} /></div>
          <span className={styles.bigStatSub}>Through your own SMTP</span>
          <svg className={styles.spark} viewBox="0 0 260 44" preserveAspectRatio="none" aria-hidden="true">
            <polyline points={sparkPoints(emails14)} fill="none" stroke="#c2410c" strokeWidth="2" />
          </svg>
        </Link>
      </div>

      <div className={styles.homeGrid}>
        <div className={styles.card}>
          <h3 style={{ margin: '0 0 4px', fontFamily: 'var(--font-outfit), sans-serif', fontSize: 17 }}>
            Letters this week
          </h3>
          <p className={styles.muted} style={{ margin: 0 }}>Printed, downloaded and emailed per day</p>
          <div className={styles.weekBars}>
            {week.map((w, i) => (
              <div key={i} className={styles.weekCol}>
                <div
                  className={`${styles.weekBar} ${w.value === 0 ? styles.weekBarHatch : w.isToday ? styles.weekBarSolid : styles.weekBarSoft}`}
                  style={{ height: `${Math.max(6, (w.value / weekMax) * 100)}%` }}
                  title={`${w.value} letters`}
                />
                <span className={styles.weekDay}>{w.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className={styles.reminderCard}>
          <span className={styles.badge} style={{ background: 'rgba(255,255,255,.2)', color: '#fff', alignSelf: 'flex-start' }}>
            <IconCake size={12} /> Reminders
          </span>
          {todaysBirthdays.length > 0 ? (
            <>
              <h3 style={{ marginTop: 14 }}>
                Birthday letters for {todaysBirthdays.slice(0, 2).map((e) => e.name).join(', ')}
                {todaysBirthdays.length > 2 ? ` +${todaysBirthdays.length - 2} more` : ''}
              </h3>
              <p>Today is their day — personalised birthday letters are ready to email, print or WhatsApp.</p>
              <Link href="/dashboard/birthdays?period=today">
                Prepare birthday letters
              </Link>
            </>
          ) : upcomingBirthdays.length > 0 ? (
            <>
              <h3 style={{ marginTop: 14 }}>
                {upcomingBirthdays.length} birthday{upcomingBirthdays.length === 1 ? '' : 's'} in the next 7 days
              </h3>
              <p>
                Next: {upcomingBirthdays[0].name} in {upcomingBirthdays[0].daysLeft} day{upcomingBirthdays[0].daysLeft === 1 ? '' : 's'}.
                Prepare letters early for the whole week, month or any period.
              </p>
              <Link href="/dashboard/birthdays">Open Birthdays</Link>
            </>
          ) : (
            <>
              <h3 style={{ marginTop: 14 }}>No birthdays today</h3>
              <p>
                Add a date-of-birth column to a database and birthday reminders will appear here,
                ready to email or print for any period.
              </p>
              <Link href="/dashboard/birthdays">Open Birthdays</Link>
            </>
          )}
        </div>

        <div className={styles.card}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0, fontFamily: 'var(--font-outfit), sans-serif', fontSize: 17 }}>
              Recent campaigns
            </h3>
            <Link href="/dashboard/campaigns" className={`${styles.btnGhost} ${styles.btnSmall}`} style={{ borderRadius: 999 }}>
              + New
            </Link>
          </div>
          {campaigns.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '10px 6px 2px' }}>
              <BrandLogo size={72} />
              <p className={styles.muted} style={{ margin: '8px 0 0' }}>
                No campaigns yet — loan reminders, fee reminders or birthday letters start here.
              </p>
            </div>
          ) : (
            campaigns.slice(0, 5).map((c, i) => (
              <Link key={c.id} href={`/dashboard/campaigns?id=${c.id}`} className={styles.recentRow}>
                <span
                  className={styles.recentDot}
                  style={{ background: ['#f26a36', '#0f766e', '#6366f1', '#e11d63', '#ea7c28'][i % 5] }}
                >
                  <IconPaperPlane size={16} />
                </span>
                <span style={{ minWidth: 0 }}>
                  <strong style={{ display: 'block', fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {c.name}
                  </strong>
                  <span className={styles.muted} style={{ fontSize: 12 }}>
                    {c.recipient_count} recipients · <span className={`${styles.pill} ${styles[statusPill(c.status)]}`}>{c.status}</span>
                  </span>
                </span>
              </Link>
            ))
          )}
        </div>
      </div>


      {(() => {
        const limits = effectiveLimits(profile);
        const plan = limits.plan;
        const monthStart = new Date(today.getFullYear(), today.getMonth(), 1).getTime();
        const emailsMonth = events
          .filter((e) => e.kind === 'emails_sent' && new Date(e.created_at).getTime() >= monthStart)
          .reduce((n, e) => n + e.count, 0);
        const rows = [
          { label: 'Databases', used: databases.length, limit: limits.databases },
          { label: 'People', used: totalPeople, limit: limits.people },
          { label: 'Emails this month', used: emailsMonth, limit: limits.emailsPerMonth },
        ];
        const near = rows.some((r) => r.limit > 0 && r.used / r.limit >= 0.8);
        return (
          <div className={styles.homeGrid}>
            <div className={styles.card}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <h3 style={{ margin: 0, fontSize: 17 }}>Plan usage · {plan.name}</h3>
                <Link href="/dashboard/plan" className={`${styles.btnGhost} ${styles.btnSmall}`} style={{ borderRadius: 999 }}>
                  {near ? 'Upgrade plan' : 'View plan'}
                </Link>
              </div>
              {rows.map((r) => (
                <div key={r.label} style={{ marginTop: 13 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 650 }}>
                    <span>{r.label}</span>
                    <span className={styles.muted}>{r.used.toLocaleString('en-IN')} / {r.limit === 0 ? 'Locked' : formatLimit(r.limit)}</span>
                  </div>
                  <div className={styles.usageTrack} style={{ marginTop: 6 }}>
                    <div
                      className={`${styles.usageFill} ${r.limit > 0 && r.used / r.limit >= 0.8 ? styles.usageFillHot : ''}`}
                      style={{ width: `${r.limit > 0 ? Math.min(100, (r.used / r.limit) * 100) : 0}%` }}
                    />
                  </div>
                </div>
              ))}
              {near && <p className={styles.muted} style={{ margin: '12px 0 0' }}>You are near a plan limit — upgrading keeps campaigns flowing.</p>}
            </div>
            <div className={styles.card}>
              <h3 style={{ margin: '0 0 10px', fontSize: 17 }}>Needs your attention</h3>
              {pendingReplies > 0 ? (
                <Link href="/dashboard/support" className={styles.recentRow}>
                  <span className={styles.recentDot} style={{ background: '#dc2626' }}><IconLifeBuoy size={16} /></span>
                  <span><strong style={{ display: 'block', fontSize: 14 }}>{pendingReplies} support repl{pendingReplies === 1 ? 'y' : 'ies'}</strong>
                  <span className={styles.muted} style={{ fontSize: 12 }}>Team answered — waiting for you</span></span>
                </Link>
              ) : (
                <p className={styles.muted} style={{ margin: 0 }}>All clear — no support replies waiting.</p>
              )}
              <Link href="/dashboard/templates" className={styles.recentRow}>
                <span className={styles.recentDot} style={{ background: '#f26a36' }}><IconSparkles size={16} /></span>
                <span><strong style={{ display: 'block', fontSize: 14 }}>{templateCount} saved template{templateCount === 1 ? '' : 's'}</strong>
                <span className={styles.muted} style={{ fontSize: 12 }}>Reuse a letter in one click</span></span>
              </Link>
              <Link href="/dashboard/analytics" className={styles.recentRow}>
                <span className={styles.recentDot} style={{ background: '#0f766e' }}><IconChart size={16} /></span>
                <span><strong style={{ display: 'block', fontSize: 14 }}>Recent activity</strong>
                <span className={styles.muted} style={{ fontSize: 12 }}>{logs[0] ? `Last login ${new Date(logs[0].created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}` : 'See letters, emails and logins'}</span></span>
              </Link>
            </div>
            <div className={styles.card} style={{ textAlign: 'center' }}>
              <BrandLogo size={92} />
              <h3 style={{ margin: '8px 0 4px', fontSize: 16 }}>Write once. Reach everyone.</h3>
              <p className={styles.muted} style={{ margin: '0 0 14px' }}>One letter, personalised for every person in your list.</p>
              <Link href="/dashboard/campaigns" className={styles.btn} style={{ borderRadius: 999 }}>
                <IconPaperPlane size={15} /> Start a campaign
              </Link>
            </div>
          </div>
        );
      })()}

        </>
      )}

      <h2 className={styles.sectionTitle} style={{ marginTop: 8 }}>Modules</h2>
      <div className={styles.grid}>
        <Link href="/dashboard/campaigns" className={`${styles.card} ${styles.tile}`}>
          <div className={`${styles.iconBadge} ${styles.iconOrange}`}><IconPaperPlane size={24} /></div>
          <h3>Create Campaign</h3>
          <p>Write or AI-write a letter, attach your data, filter people, print or email all personalised letters.</p>
          <span className={styles.tileGo}>Start campaign <IconArrowRight size={14} /></span>
        </Link>
        <Link href="/dashboard/databases" className={`${styles.card} ${styles.tile}`}>
          <div className={`${styles.iconBadge} ${styles.iconTeal}`}><IconDatabase size={24} /></div>
          <h3>Manage Databases</h3>
          <p>Import CSV or Excel lists of customers, members, students — columns detected automatically.</p>
          <span className={styles.tileGo}>Import people <IconArrowRight size={14} /></span>
        </Link>
        <Link href="/dashboard/profiles" className={`${styles.card} ${styles.tile}`}>
          <div className={`${styles.iconBadge} ${styles.iconIndigo}`}><IconMail size={24} /></div>
          <h3>Communication Profiles</h3>
          <p>Save sender name, designation, header, footer and signature once, reuse in every campaign.</p>
          <span className={styles.tileGo}>Manage profiles <IconArrowRight size={14} /></span>
        </Link>
        <Link href="/dashboard/credentials" className={`${styles.card} ${styles.tile}`}>
          <div className={`${styles.iconBadge} ${styles.iconRose}`}><IconKey size={24} /></div>
          <h3>Manage Credentials</h3>
          <p>Connect your own email (SMTP) once — settings auto-detect, password encrypted — then email campaigns directly.</p>
          <span className={styles.tileGo}>Connect email <IconArrowRight size={14} /></span>
        </Link>
        <Link href="/dashboard/people" className={`${styles.card} ${styles.tile}`}>
          <div className={`${styles.iconBadge} ${styles.iconTeal}`}><IconUsers size={24} /></div>
          <h3>Relationship Manager</h3>
          <p>Search every person across databases, keep notes, see their letter and email history.</p>
          <span className={styles.tileGo}>Open people <IconArrowRight size={14} /></span>
        </Link>
        <Link href="/dashboard/analytics" className={`${styles.card} ${styles.tile}`}>
          <div className={`${styles.iconBadge} ${styles.iconIndigo}`}><IconChart size={24} /></div>
          <h3>Analytics</h3>
          <p>Letters printed, emails sent, campaigns and people — your usage at a glance.</p>
          <span className={styles.tileGo}>View analytics <IconArrowRight size={14} /></span>
        </Link>
        <Link href="/dashboard/plan" className={`${styles.card} ${styles.tile}`}>
          <div className={`${styles.iconBadge} ${styles.iconOrange}`}><IconCrown size={24} /></div>
          <h3>User Plan</h3>
          <p>Your current plan, usage against limits, and Free / Pro / Business comparison.</p>
          <span className={styles.tileGo}>View plan <IconArrowRight size={14} /></span>
        </Link>
        <Link href="/dashboard/support" className={`${styles.card} ${styles.tile}`}>
          <div className={`${styles.iconBadge} ${styles.iconRose}`}><IconLifeBuoy size={24} /></div>
          <h3>Data Support</h3>
          <p>Help with imports, SMTP and campaigns — common answers plus support tickets.</p>
          <span className={styles.tileGo}>Get support <IconArrowRight size={14} /></span>
        </Link>
      </div>

    </>
  );
}
