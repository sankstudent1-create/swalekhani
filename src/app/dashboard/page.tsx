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
  const [usage, setUsage] = useState({ letters: 0, campaigns: 0, imports: 0 });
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
        supabase.from('cd_usage_events').select('kind,count'),
      ]);
      if (p.data) setProfile(p.data as CdProfile);
      setLogs((l.data as LoginLog[]) ?? []);
      setCampaigns((c.data as Campaign[]) ?? []);
      setDatabases((d.data as PeopleDatabase[]) ?? []);
      const sums = { letters: 0, campaigns: 0, imports: 0 };
      for (const row of (u.data as { kind: string; count: number }[]) ?? []) {
        if (row.kind === 'letters_printed' || row.kind === 'letters_downloaded')
          sums.letters += row.count;
        if (row.kind === 'campaign_created') sums.campaigns += row.count;
        if (row.kind === 'database_imported') sums.imports += row.count;
      }
      setUsage(sums);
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

      <h1 className={styles.h1}>Creative Director dashboard</h1>
      <p className={styles.sub}>
        Write once, personalise for everyone, print, download or email in one click.
      </p>

      {birthdays.length > 0 && (
        <div className={styles.notice}>
          <IconCake size={18} />
          <span>
            <strong>Today&apos;s birthdays:</strong> {[...new Set(birthdays)].join(', ')} — birthday letters
            are ready to prepare in one click.{' '}
            <Link
              href={`/dashboard/campaigns?db=${birthdayDbId}&starter=birthday&birthday=1`}
              style={{ fontWeight: 700 }}
            >
              Prepare birthday letters
            </Link>
          </span>
        </div>
      )}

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
        <div className={styles.card}>
          <div className={`${styles.iconBadge} ${styles.iconTeal}`}><IconChart size={24} /></div>
          <h3 style={{ margin: '0 0 10px', fontSize: 16, fontFamily: 'var(--font-outfit), sans-serif' }}>Your usage</h3>
          <div style={{ display: 'flex', gap: 22 }}>
            <span>
              <span className={styles.stat}>{usage.letters}</span>
              <br />
              <span className={styles.statLabel}>letters output</span>
            </span>
            <span>
              <span className={styles.stat}>{campaigns.length}</span>
              <br />
              <span className={styles.statLabel}>campaigns</span>
            </span>
            <span>
              <span className={styles.stat}>{totalPeople}</span>
              <br />
              <span className={styles.statLabel}>people</span>
            </span>
          </div>
        </div>
      </div>

      <h2 className={styles.sectionTitle}>Recent campaigns</h2>
      {campaigns.length === 0 ? (
        <div className={styles.card}>
          <p style={{ margin: 0 }}>
            No campaigns yet. <Link href="/dashboard/databases">Import a database</Link>, then{' '}
            <Link href="/dashboard/campaigns">create your first campaign</Link> — for example loan
            reminders, fee reminders or birthday letters.
          </p>
        </div>
      ) : (
        <div className={styles.grid}>
          {campaigns.map((c) => (
            <Link
              key={c.id}
              href={`/dashboard/campaigns?id=${c.id}`}
              className={`${styles.card} ${styles.tile}`}
            >
              <h3>{c.name}</h3>
              <p>
                {c.recipient_count} recipients · {c.status} · updated{' '}
                {new Date(c.updated_at).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                })}
              </p>
              <p style={{ marginTop: 6 }}>{c.subject || '(no subject)'}</p>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
