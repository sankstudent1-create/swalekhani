'use client';

/** User Plan (Phase 3): current plan, usage against limits, plan
 *  comparison. Payments are not connected yet — upgrade requests go
 *  to Data Support as a ticket for the SWInfoSystems team. */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getDashboardClient, CD_PLANS } from '@/lib/dashboard/client';
import styles from '../dashboard.module.css';
import { IconCrown, IconCheck } from '../icons';

function UsageBar({ label, used, limit }: { label: string; used: number; limit: number }) {
  const pct = Math.min(100, limit > 0 ? Math.round((used / limit) * 100) : 0);
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 5 }}>
        <strong>{label}</strong>
        <span className={styles.muted}>
          {used.toLocaleString('en-IN')} / {limit.toLocaleString('en-IN')}
        </span>
      </div>
      <div className={styles.usageTrack}>
        <div
          className={`${styles.usageFill} ${pct >= 90 ? styles.usageFillHot : ''}`}
          style={{ width: `${Math.max(pct, used > 0 ? 3 : 0)}%` }}
        />
      </div>
    </div>
  );
}

export default function PlanPage() {
  const [planId, setPlanId] = useState('free');
  const [usage, setUsage] = useState({ databases: 0, people: 0, emails: 0 });
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');

  useEffect(() => {
    (async () => {
      const supabase = getDashboardClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      const monthStart = new Date();
      monthStart.setDate(1);
      monthStart.setHours(0, 0, 0, 0);
      const [{ data: profile }, { data: dbs }, { count: emailCount }] = await Promise.all([
        supabase.from('cd_profiles').select('plan').eq('id', auth.user.id).maybeSingle(),
        supabase.from('cd_databases').select('row_count'),
        supabase
          .from('cd_email_sends')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'sent')
          .gte('created_at', monthStart.toISOString()),
      ]);
      if (profile?.plan) setPlanId(profile.plan);
      const rows = (dbs as { row_count: number }[]) ?? [];
      setUsage({
        databases: rows.length,
        people: rows.reduce((n, d) => n + (d.row_count || 0), 0),
        emails: emailCount ?? 0,
      });
    })();
  }, []);

  async function requestUpgrade(planName: string) {
    setBusy(planName);
    try {
      const supabase = getDashboardClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error('Please log in again.');
      const { error } = await supabase.from('cd_support_tickets').insert({
        user_id: auth.user.id,
        category: 'plan',
        subject: `Upgrade request: ${planName} plan`,
        message: `I would like to upgrade my Creative Director account (${auth.user.email}) to the ${planName} plan. Please contact me with pricing and payment details.`,
      });
      if (error) throw error;
      setNotice(
        `Upgrade request for ${planName} sent to the SWInfoSystems team. Track it in Data Support — we will reply there.`
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not send the request.');
    } finally {
      setBusy('');
    }
  }

  const current = CD_PLANS.find((p) => p.id === planId) ?? CD_PLANS[0];

  return (
    <>
      <h1 className={styles.h1}>User Plan</h1>
      <p className={styles.sub}>
        You are on the <strong>{current.name}</strong> plan. Pricing is being finalised —
        request an upgrade and our team will contact you. Nothing is charged automatically.
      </p>
      {notice && (
        <div className={styles.notice}>
          <IconCheck size={17} />
          <span>{notice}</span>
        </div>
      )}

      <div className={styles.card} style={{ marginBottom: 18 }}>
        <h3 style={{ marginTop: 0, fontFamily: 'var(--font-outfit), sans-serif' }}>Your usage</h3>
        <UsageBar label="Databases" used={usage.databases} limit={current.databases} />
        <UsageBar label="People stored" used={usage.people} limit={current.people} />
        <UsageBar label="Emails sent this month" used={usage.emails} limit={current.emailsPerMonth} />
      </div>

      <div className={styles.grid}>
        {CD_PLANS.map((p) => {
          const isCurrent = p.id === current.id;
          return (
            <div
              key={p.id}
              className={styles.card}
              style={
                isCurrent
                  ? {
                      borderColor: 'var(--cd-accent)',
                      borderWidth: 2,
                      boxShadow: '0 14px 36px rgba(242,106,54,.18)',
                      background: 'linear-gradient(180deg, var(--cd-accent-soft, #fff7ed), transparent 55%)',
                    }
                  : undefined
              }
            >
              <div className={`${styles.iconBadge} ${isCurrent ? styles.iconOrange : styles.iconIndigo}`}>
                <IconCrown size={24} />
              </div>
              <h3 style={{ margin: '0 0 4px', fontFamily: 'var(--font-outfit), sans-serif', fontSize: 19 }}>
                {p.name} {isCurrent && <span className={`${styles.pill} ${styles.pillSuccess}`}>Current plan</span>}
              </h3>
              <p className={styles.muted} style={{ marginTop: 0 }}>{p.tagline}</p>
              <p style={{ fontSize: 13.5, lineHeight: 1.8 }}>
                {p.databases} databases · {p.people.toLocaleString('en-IN')} people
                <br />
                {p.emailsPerMonth.toLocaleString('en-IN')} emails / month
              </p>
              <ul style={{ margin: '0 0 16px', paddingLeft: 18, fontSize: 13.5, lineHeight: 1.85 }}>
                {p.features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
              {!isCurrent && (
                <button className={styles.btn} disabled={busy === p.name} onClick={() => requestUpgrade(p.name)}>
                  {busy === p.name ? 'Sending…' : `Request ${p.name} upgrade`}
                </button>
              )}
            </div>
          );
        })}
      </div>
      <p className={styles.muted} style={{ marginTop: 16 }}>
        Questions about plans? <Link href="/dashboard/support">Ask Data Support</Link>.
      </p>
    </>
  );
}
