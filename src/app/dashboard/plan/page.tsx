'use client';

/** User Plan (overhaul 2026-12-20): current plan, usage, structured
 *  upgrade requests with pending status + withdraw + history.
 *  A request is a ticket with category plan-upgrade:<plan>:<months>;
 *  Super Admin approves it and the plan changes immediately.
 *  No payment is taken in the app — the team confirms pricing first. */
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { getDashboardClient, CD_PLANS } from '@/lib/dashboard/client';
import { parsePlanRequest, planUpgradeCategory, PLAN_RANK } from '@/lib/dashboard/plan-request';
import styles from '../dashboard.module.css';
import { IconCrown, IconCheck, IconClock } from '../icons';
import { ConfirmDialog, toast, humanError, type ConfirmRequest } from '../ui';
import { fmtDate } from '../format';

interface RequestTicket {
  id: string;
  category: string;
  subject: string;
  status: string;
  created_at: string;
}

function UsageBar({ label, used, limit }: { label: string; used: number; limit: number }) {
  const pct = Math.min(100, limit > 0 ? Math.round((used / limit) * 100) : 0);
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 5 }}>
        <strong>{label}</strong>
        <span className={styles.muted}>
          {used.toLocaleString('en-IN')} / {limit.toLocaleString('en-IN')}
          {pct >= 90 ? ' · almost full' : ''}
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

const DURATIONS = [
  { months: 1, label: '1 month' },
  { months: 6, label: '6 months' },
  { months: 12, label: '1 year' },
];

export default function PlanPage() {
  const [planId, setPlanId] = useState<string | null>(null);
  const [usage, setUsage] = useState({ databases: 0, people: 0, emails: 0 });
  const [requests, setRequests] = useState<RequestTicket[]>([]);
  const [months, setMonths] = useState(12);
  const [busy, setBusy] = useState('');
  const [loadError, setLoadError] = useState('');
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);

  const load = useCallback(async () => {
    const supabase = getDashboardClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return;
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const [profileRes, dbsRes, emailRes, ticketsRes] = await Promise.all([
      supabase.from('cd_profiles').select('plan').eq('id', auth.user.id).maybeSingle(),
      supabase.from('cd_databases').select('row_count'),
      supabase
        .from('cd_email_sends')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'sent')
        .gte('created_at', monthStart.toISOString()),
      supabase
        .from('cd_support_tickets')
        .select('id, category, subject, status, created_at')
        .order('created_at', { ascending: false })
        .limit(50),
    ]);
    if (profileRes.error || dbsRes.error) {
      setLoadError('Could not load your plan. Check your connection and reload.');
      return;
    }
    setLoadError('');
    setPlanId(profileRes.data?.plan ?? 'free');
    const rows = (dbsRes.data as { row_count: number }[]) ?? [];
    setUsage({
      databases: rows.length,
      people: rows.reduce((n, d) => n + (d.row_count || 0), 0),
      emails: emailRes.count ?? 0,
    });
    const all = (ticketsRes.data as RequestTicket[]) ?? [];
    setRequests(all.filter((t) => parsePlanRequest(t)));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const pending = requests.find((t) => t.status === 'open' || t.status === 'answered');
  const pendingInfo = pending ? parsePlanRequest(pending) : null;
  const history = requests.filter((t) => t !== pending);

  async function requestUpgrade(planIdWanted: string, planName: string) {
    if (pending) {
      toast('You already have an upgrade request waiting. Withdraw it first to change.', true);
      return;
    }
    setBusy(planIdWanted);
    try {
      const supabase = getDashboardClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error('Please log in again.');
      const durationLabel = DURATIONS.find((d) => d.months === months)?.label ?? `${months} months`;
      const { error } = await supabase.from('cd_support_tickets').insert({
        user_id: auth.user.id,
        category: planUpgradeCategory(planIdWanted, months),
        subject: `Upgrade request: ${planName} plan (${durationLabel})`,
        message:
          `I would like to upgrade my Creative Director account (${auth.user.email}) ` +
          `to the ${planName} plan for ${durationLabel}. Please confirm pricing and payment details. ` +
          `Current usage: ${usage.databases} databases, ${usage.people} people, ${usage.emails} emails this month.`,
      });
      if (error) throw error;
      toast(`${planName} upgrade request sent. You will see the decision here and in Data Support.`);
      await load();
    } catch (err) {
      toast(humanError(err, 'Could not send the upgrade request.'), true);
    } finally {
      setBusy('');
    }
  }

  function withdraw() {
    if (!pending) return;
    setConfirm({
      title: 'Withdraw upgrade request?',
      body: 'Your pending upgrade request will be cancelled. You can request again any time.',
      confirmLabel: 'Withdraw request',
      danger: true,
      onConfirm: async () => {
        const supabase = getDashboardClient();
        const { error } = await supabase.from('cd_support_tickets').delete().eq('id', pending.id);
        if (error) {
          toast(humanError(error, 'Could not withdraw the request.'), true);
          return;
        }
        toast('Upgrade request withdrawn.');
        await load();
      },
    });
  }

  if (planId === null && !loadError) {
    return (
      <>
        <h1 className={styles.h1}>User Plan</h1>
        <div className={styles.skeleton} style={{ height: 180, marginBottom: 16 }} />
        <div className={styles.grid}>
          {[0, 1, 2].map((i) => (
            <div key={i} className={styles.skeleton} style={{ height: 260 }} />
          ))}
        </div>
      </>
    );
  }

  const current = CD_PLANS.find((p) => p.id === planId) ?? CD_PLANS[0];

  return (
    <>
      <h1 className={styles.h1}>User Plan</h1>
      <p className={styles.sub}>
        You are on the <strong>{current.name}</strong> plan. Request an upgrade below — the
        SWInfoSystems team confirms pricing with you first, approves it, and your new limits
        apply immediately. Nothing is charged automatically.
      </p>
      {loadError && (
        <div className={styles.error}>
          {loadError}{' '}
          <button type="button" className={`${styles.btnGhost} ${styles.btnSmall}`} onClick={load}>
            Retry
          </button>
        </div>
      )}

      {pending && pendingInfo && (
        <div className={styles.pendingBanner} role="status">
          <IconClock size={22} />
          <div style={{ flex: 1, minWidth: 'min(220px, 100%)' }}>
            <strong>
              {CD_PLANS.find((p) => p.id === pendingInfo.planId)?.name ?? pendingInfo.planId} upgrade
              requested{pendingInfo.months ? ` · ${pendingInfo.months} month${pendingInfo.months === 1 ? '' : 's'}` : ''}
            </strong>
            <div className={styles.statusTimeline} aria-label="Request progress">
              <div className={`${styles.statusStep} ${styles.statusStepDone}`}>
                <span className={styles.statusDot}><IconCheck size={13} /></span>
                <span>Requested</span>
              </div>
              <div className={`${styles.statusLine} ${styles.statusLineDone}`} />
              <div className={`${styles.statusStep} ${styles.statusStepNow}`}>
                <span className={styles.statusDot}>2</span>
                <span>Team review</span>
              </div>
              <div className={styles.statusLine} />
              <div className={styles.statusStep}>
                <span className={styles.statusDot}>3</span>
                <span>Plan active</span>
              </div>
            </div>
            <p className={styles.muted} style={{ margin: '6px 0 0', fontSize: 13 }}>
              Sent {fmtDate(pending.created_at)}. The team replies in Data Support — you can
              discuss pricing there before anything is approved.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Link href="/dashboard/support" className={`${styles.btn} ${styles.btnSmall}`}>
              Open conversation
            </Link>
            <button type="button" className={`${styles.btnGhost} ${styles.btnSmall}`} onClick={withdraw}>
              Withdraw
            </button>
          </div>
        </div>
      )}

      <div className={styles.card} style={{ marginBottom: 18 }}>
        <h3 style={{ marginTop: 0, fontFamily: 'var(--font-outfit), sans-serif' }}>Your usage</h3>
        <UsageBar label="Databases" used={usage.databases} limit={current.databases} />
        <UsageBar label="People stored" used={usage.people} limit={current.people} />
        <UsageBar label="Emails sent this month" used={usage.emails} limit={current.emailsPerMonth} />
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 4 }}>
          <span className={styles.muted} style={{ fontSize: 13.5, fontWeight: 700 }}>Upgrade duration:</span>
          {DURATIONS.map((d) => (
            <button
              key={d.months}
              type="button"
              className={`${styles.filterChip} ${months === d.months ? styles.filterChipOn : ''}`}
              onClick={() => setMonths(d.months)}
              aria-pressed={months === d.months}
            >
              {d.label}
            </button>
          ))}
        </div>
      </div>

      <p className={styles.planSwipeHint}>← Swipe to compare plans →</p>
      <div className={styles.planSwipe}>
        {CD_PLANS.map((p) => {
          const isCurrent = p.id === current.id;
          const isUpgrade = (PLAN_RANK[p.id] ?? 0) > (PLAN_RANK[current.id] ?? 0);
          const isPendingThis = pendingInfo?.planId === p.id;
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
                {p.name}{' '}
                {isCurrent && <span className={`${styles.pill} ${styles.pillSuccess}`}>Current plan</span>}
                {isPendingThis && <span className={`${styles.pill} ${styles.pillWarning}`}>Requested</span>}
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
              {isUpgrade && (
                <button
                  className={styles.btn}
                  disabled={busy === p.id || Boolean(pending)}
                  onClick={() => requestUpgrade(p.id, p.name)}
                >
                  {busy === p.id
                    ? 'Sending…'
                    : isPendingThis
                      ? 'Request waiting for team'
                      : pending
                        ? 'Another request is waiting'
                        : `Request ${p.name} upgrade`}
                </button>
              )}
              {!isCurrent && !isUpgrade && (
                <p className={styles.muted} style={{ fontSize: 13, margin: 0 }}>
                  Included in your {current.name} plan. To move down,{' '}
                  <Link href="/dashboard/support">ask Data Support</Link>.
                </p>
              )}
            </div>
          );
        })}
      </div>

      {history.length > 0 && (
        <>
          <h2 className={styles.sectionTitle} style={{ marginTop: 22 }}>Past upgrade requests</h2>
          <div className={styles.card} style={{ display: 'grid', gap: 10 }}>
            {history.map((t) => {
              const info = parsePlanRequest(t);
              return (
                <div
                  key={t.id}
                  style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}
                >
                  <strong style={{ flex: 1, minWidth: 'min(180px, 100%)' }}>
                    {CD_PLANS.find((p) => p.id === info?.planId)?.name ?? 'Plan'} upgrade
                    {info?.months ? ` · ${info.months} months` : ''}
                  </strong>
                  <span className={styles.muted} style={{ fontSize: 13 }}>{fmtDate(t.created_at)}</span>
                  <span
                    className={`${styles.pill} ${
                      t.status === 'approved'
                        ? styles.pillSuccess
                        : t.status === 'rejected'
                          ? styles.pillDanger
                          : styles.pillNeutral
                    }`}
                  >
                    {t.status}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}
      <p className={styles.muted} style={{ marginTop: 16 }}>
        Questions about plans? <Link href="/dashboard/support">Ask Data Support</Link>.
      </p>
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </>
  );
}
