'use client';

/**
 * Dashboard home: welcome card (profile + login log, auto-close 10s),
 * module tiles, usage snapshot, today's birthdays, recent campaigns.
 */
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  getDashboardClient,
  type Campaign,
  type CdProfile,
  type PeopleDatabase,
} from '@/lib/dashboard/client';
import styles from './dashboard.module.css';
import {
  IconRocket, IconDatabase, IconMail, IconChart, IconCake,
  IconX, IconArrowRight, IconUsers, IconSparkles, IconKey, IconCrown, IconLifeBuoy,
} from './icons';

interface LoginLog {
  event: string;
  created_at: string;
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
  const [countdown, setCountdown] = useState(10);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    (async () => {
      const supabase = getDashboardClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      setEmail(auth.user.email ?? '');
      const [p, l, c, d, u] = await Promise.all([
        supabase.from('cd_profiles').select('*').eq('id', auth.user.id).maybeSingle(),
        supabase
          .from('cd_login_logs')
          .select('event,created_at')
          .order('created_at', { ascending: false })
          .limit(5),
        supabase
          .from('cd_campaigns')
          .select('*')
          .order('updated_at', { ascending: false })
          .limit(5),
        supabase.from('cd_databases').select('*').order('updated_at', { ascending: false }),
        supabase.from('cd_usage_events').select('kind,count,created_at'),
      ]);
      if (p.data) setProfile(p.data as CdProfile);
      setLogs((l.data as LoginLog[]) ?? []);
      setCampaigns((c.data as Campaign[]) ?? []);
      setDatabases((d.data as PeopleDatabase[]) ?? []);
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
      if (!sessionStorage.getItem('cd-welcome-shown')) {
        sessionStorage.setItem('cd-welcome-shown', '1');
        setWelcome(true);
      }
    })();
  }, []);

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

  // Today's birthdays from any date-of-birth column.
  const today = new Date();
  const birthdays: string[] = [];
  let birthdayDbId = '';
  for (const db of databases) {
    const dobCol = db.columns.find(
      (c) => c.type === 'date' && /birth|dob/i.test(c.label)
    );
    if (!dobCol) continue;
    const nameCol = db.columns.find((c) => /name/i.test(c.label)) ?? db.columns[0];
    for (const row of db.rows) {
      const v = row[dobCol.key] || '';
      const m = v.match(/(\d{1,2})[-/](\d{1,2})/);
      const iso = v.match(/^\d{4}-(\d{2})-(\d{2})/);
      const day = iso ? parseInt(iso[2]) : m ? parseInt(m[1]) : 0;
      const month = iso ? parseInt(iso[1]) : m ? parseInt(m[2]) : 0;
      if (day === today.getDate() && month === today.getMonth() + 1) {
        birthdays.push(nameCol ? row[nameCol.key] || 'Someone' : 'Someone');
        if (!birthdayDbId) birthdayDbId = db.id;
      }
    }
  }

  // Sparkline series: letters output per day, last 14 days.
  const dayKey = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const lettersByDay = new Map<string, number>();
  for (const e of events) {
    if (e.kind === 'letters_printed' || e.kind === 'letters_downloaded' || e.kind === 'emails_sent') {
      const k = e.created_at ? dayKey(new Date(e.created_at)) : '';
      lettersByDay.set(k, (lettersByDay.get(k) ?? 0) + e.count);
    }
  }
  const last14 = Array.from({ length: 14 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (13 - i));
    return lettersByDay.get(dayKey(d)) ?? 0;
  });
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return {
      label: 'SMTWTFS'[d.getDay()],
      value: lettersByDay.get(dayKey(d)) ?? 0,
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
  const uniqueBirthdays = [...new Set(birthdays)];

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
        <div style={{ flex: 1, minWidth: 240 }}>
          <h1 className={styles.h1}>
            {greeting}, {name.split(' ')[0]}!
          </h1>
          <p className={styles.sub} style={{ marginBottom: 18 }}>
            {today.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
            {uniqueBirthdays.length > 0
              ? ` · ${uniqueBirthdays.length} birthday${uniqueBirthdays.length === 1 ? '' : 's'} today`
              : ' · Write once. Reach everyone.'}
          </p>
        </div>
        <Link href="/dashboard/campaigns" className={styles.btn} style={{ borderRadius: 999 }}>
          <IconRocket size={16} /> New Campaign
        </Link>
        <Link href="/dashboard/databases" className={styles.btnGhost} style={{ borderRadius: 999 }}>
          <IconDatabase size={16} /> Import Data
        </Link>
      </div>

      <div className={styles.statGrid}>
        <Link href="/dashboard/campaigns" className={`${styles.bigStat} ${styles.bigStatFilled}`}>
          <span className={styles.bigStatLabel}>
            Letters output
            <span className={styles.arrowCircle}><IconArrowRight size={15} /></span>
          </span>
          <div className={styles.bigStatNum}>{usage.letters.toLocaleString('en-IN')}</div>
          <span className={styles.bigStatSub}>Printed + downloaded personalised letters</span>
          <svg className={styles.spark} viewBox="0 0 260 44" preserveAspectRatio="none" aria-hidden="true">
            <polyline points={sparkPoints(last14)} fill="none" stroke="rgba(255,255,255,.9)" strokeWidth="2" />
          </svg>
        </Link>
        <Link href="/dashboard/people" className={styles.bigStat}>
          <span className={styles.bigStatLabel}>
            Total people
            <span className={styles.arrowCircle}><IconArrowRight size={15} /></span>
          </span>
          <div className={styles.bigStatNum}>{totalPeople.toLocaleString('en-IN')}</div>
          <span className={styles.bigStatSub}>Across {databases.length} database{databases.length === 1 ? '' : 's'}</span>
          <svg className={styles.spark} viewBox="0 0 260 44" preserveAspectRatio="none" aria-hidden="true">
            <polyline points={sparkPoints(last14.map((v, i) => v + i))} fill="none" stroke="#f26a36" strokeWidth="2" />
          </svg>
        </Link>
        <Link href="/dashboard/campaigns" className={styles.bigStat}>
          <span className={styles.bigStatLabel}>
            Campaigns
            <span className={styles.arrowCircle}><IconArrowRight size={15} /></span>
          </span>
          <div className={styles.bigStatNum}>{campaigns.length}</div>
          <span className={styles.bigStatSub}>Saved letter campaigns</span>
          <svg className={styles.spark} viewBox="0 0 260 44" preserveAspectRatio="none" aria-hidden="true">
            <polyline points={sparkPoints(last14.map((v) => Math.min(v, 3)))} fill="none" stroke="#ea7c28" strokeWidth="2" />
          </svg>
        </Link>
        <Link href="/dashboard/credentials" className={styles.bigStat}>
          <span className={styles.bigStatLabel}>
            Emails sent
            <span className={styles.arrowCircle}><IconArrowRight size={15} /></span>
          </span>
          <div className={styles.bigStatNum}>{usage.emails.toLocaleString('en-IN')}</div>
          <span className={styles.bigStatSub}>Through your own SMTP</span>
          <svg className={styles.spark} viewBox="0 0 260 44" preserveAspectRatio="none" aria-hidden="true">
            <polyline points={sparkPoints(last14.map((v, i) => (i % 3) + v))} fill="none" stroke="#c2410c" strokeWidth="2" />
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
          {uniqueBirthdays.length > 0 ? (
            <>
              <h3 style={{ marginTop: 14 }}>
                Birthday letters for {uniqueBirthdays.slice(0, 2).join(', ')}
                {uniqueBirthdays.length > 2 ? ` +${uniqueBirthdays.length - 2} more` : ''}
              </h3>
              <p>Today is their day — personalised birthday letters are ready to print or email.</p>
              <Link href={`/dashboard/campaigns?db=${birthdayDbId}&starter=birthday&birthday=1`}>
                Prepare birthday letters
              </Link>
            </>
          ) : (
            <>
              <h3 style={{ marginTop: 14 }}>No birthdays today</h3>
              <p>
                Add a date-of-birth column to a database and birthday reminders will appear here
                every morning, ready in one click.
              </p>
              <Link href="/dashboard/databases">Manage databases</Link>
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
            <p className={styles.muted} style={{ marginTop: 14 }}>
              No campaigns yet — loan reminders, fee reminders or birthday letters start here.
            </p>
          ) : (
            campaigns.slice(0, 5).map((c, i) => (
              <Link key={c.id} href={`/dashboard/campaigns?id=${c.id}`} className={styles.recentRow}>
                <span
                  className={styles.recentDot}
                  style={{ background: ['#f26a36', '#0f766e', '#6366f1', '#e11d63', '#ea7c28'][i % 5] }}
                >
                  <IconRocket size={16} />
                </span>
                <span style={{ minWidth: 0 }}>
                  <strong style={{ display: 'block', fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {c.name}
                  </strong>
                  <span className={styles.muted} style={{ fontSize: 12 }}>
                    {c.recipient_count} recipients · {c.status}
                  </span>
                </span>
              </Link>
            ))
          )}
        </div>
      </div>

      
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 16, marginTop: 8 }}>
        {[
          ['/illustrations/excel-to-letters.webp', 'Excel list to personal letters', 'Upload your list — every person gets their own correct letter.'],
          ['/illustrations/ai-analyse-bank.webp', 'AI analyses your customers', 'Defaulters, due dates and missing details found for you.'],
          ['/illustrations/print-email-whatsapp.webp', 'Print, email or WhatsApp', 'One letter, every channel, on your own letterhead.'],
        ].map(([src, title, sub]) => (
          <figure key={src} className={styles.card} style={{ margin: 0, padding: 12 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={title} style={{ width: '100%', borderRadius: 14, display: 'block' }} />
            <figcaption style={{ padding: '12px 6px 4px' }}>
              <strong style={{ display: 'block', fontSize: 15 }}>{title}</strong>
              <span className={styles.muted} style={{ fontSize: 13 }}>{sub}</span>
            </figcaption>
          </figure>
        ))}
      </div>

<h2 className={styles.sectionTitle} style={{ marginTop: 8 }}>Modules</h2>
      <div className={styles.grid}>
        <Link href="/dashboard/campaigns" className={`${styles.card} ${styles.tile}`}>
          <div className={`${styles.iconBadge} ${styles.iconOrange}`}><IconRocket size={24} /></div>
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
