'use client';

/** User Plan (pricing approved 2026-12-23): Free / Pro ₹499 /
 *  Business ₹999 / Multi-Branch ₹1,999, add-ons (extra branch
 *  ₹199/month, extra user ₹49/month), ₹199/500 letter pack,
 *  paid online via Razorpay (autopay monthly until cancelled, or
 *  Pay once for 1/6/12 months), custom plan request
 *  (plan-custom:<billing>, manual review) and a print/PDF usage
 *  report. Add-on steppers add extra branches/users to the
 *  checkout total — no manual upgrade/add-on requests. Every
 *  paid plan includes all features. Existing data is never
 *  deleted when a plan limit is lower than current usage; only
 *  new work is blocked. */
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  getDashboardClient,
  CD_PLANS,
  effectiveLimits,
  letterBalance,
  formatLimit,
  isUnlimited,
  EXTRA_BRANCH_PRICE_INR,
  EXTRA_USER_PRICE_INR,
  LETTER_PACK_PRICE_INR,
  LETTER_PACK_LETTERS,
  type CdProfile,
  type LetterBalance,
} from '@/lib/dashboard/client';
import { PLAN_RANK } from '@/lib/dashboard/plan-request';
import styles from '../dashboard.module.css';
import { SectionScene } from '../mascot';
import { IconCrown, IconClock } from '../icons';
import { toast, humanError } from '../ui';
import { RazorpayCheckout } from './razorpay-checkout';
import { SubscriptionManage } from '../subscription-manage';
import { fmtDate } from '../format';

interface RequestTicket {
  id: string;
  category: string;
  subject: string;
  status: string;
  created_at: string;
}

function UsageBar({ label, used, limit, suffix }: { label: string; used: number; limit: number; suffix?: string }) {
  const pct = Math.min(100, limit > 0 ? Math.round((used / limit) * 100) : 0);
  const over = limit > 0 && used > limit;
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 13.5, marginBottom: 5 }}>
        <strong>{label}</strong>
        <span className={styles.muted}>
          {used.toLocaleString('en-IN')} / {limit > 0 ? limit.toLocaleString('en-IN') : 'Unlimited'}
          {suffix ? ` ${suffix}` : ''}
          {over ? ' · over limit — data safe, upgrade to add more' : pct >= 90 && limit > 0 ? ' · almost full' : ''}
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

function Stepper({
  label, value, onChange, hint,
}: {
  label: string; value: number; onChange: (n: number) => void; hint: string;
}) {
  const btn = {
    width: 36, height: 36, borderRadius: 10, fontSize: 18, fontWeight: 800,
    border: '1px solid var(--cd-border, #e5e7eb)', background: 'var(--cd-surface, #fff)',
    cursor: 'pointer', lineHeight: 1,
  } as const;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
      <div style={{ flex: 1, minWidth: 'min(180px, 100%)' }}>
        <strong style={{ fontSize: 14 }}>{label}</strong>
        <div className={styles.muted} style={{ fontSize: 13 }}>{hint}</div>
      </div>
      <button type="button" style={btn} aria-label={`Remove one ${label}`}
        disabled={value <= 0} onClick={() => onChange(Math.max(0, value - 1))}>−</button>
      <strong style={{ minWidth: 28, textAlign: 'center', fontSize: 16 }}>{value}</strong>
      <button type="button" style={btn} aria-label={`Add one ${label}`}
        disabled={value >= 100} onClick={() => onChange(Math.min(100, value + 1))}>+</button>
    </div>
  );
}

export default function PlanPage() {
  const [profile, setProfile] = useState<CdProfile | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [usage, setUsage] = useState({ databases: 0, people: 0, emails: 0, profiles: 0, team: 0 });
  const [balance, setBalance] = useState<LetterBalance | null>(null);
  const [requests, setRequests] = useState<RequestTicket[]>([]);
  const [months, setMonths] = useState(1);
  const [addBranches, setAddBranches] = useState(0);
  const [addUsers, setAddUsers] = useState(0);
  const [busy, setBusy] = useState('');
  const [loadError, setLoadError] = useState('');
  const [custom, setCustom] = useState({
    databases: 10,
    peopleEach: 5000,
    letters: 3000,
    months: 12,
    billing: 'postpaid' as 'prepaid' | 'postpaid' | 'contract',
    note: '',
  });

  const load = useCallback(async () => {
    const supabase = getDashboardClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return;
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const [profileRes, dbsRes, emailRes, ticketsRes, usageRes, profilesRes, teamRes] = await Promise.all([
      supabase.from('cd_profiles').select('*').eq('id', auth.user.id).maybeSingle(),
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
      supabase
        .from('cd_usage_events')
        .select('kind,count,created_at')
        .in('kind', ['letters_printed', 'letters_downloaded', 'emails_sent'])
        .order('created_at', { ascending: false })
        .limit(2000),
      supabase.from('cd_communication_profiles').select('id', { count: 'exact', head: true }),
      // Team table arrives with the phase-4 migration; tolerate absence.
      supabase.from('cd_team_members').select('id', { count: 'exact', head: true }),
    ]);
    if (profileRes.error || dbsRes.error) {
      setLoadError('Could not load your plan. Check your connection and reload.');
      setLoaded(true);
      return;
    }
    setLoadError('');
    const prof = (profileRes.data as CdProfile | null) ?? null;
    setProfile(prof);
    setBalance(letterBalance(prof, usageRes.error ? [] : (usageRes.data ?? [])));
    const rows = (dbsRes.data as { row_count: number }[]) ?? [];
    setUsage({
      databases: rows.length,
      people: rows.reduce((n, d) => n + (d.row_count || 0), 0),
      emails: emailRes.count ?? 0,
      profiles: profilesRes.count ?? 0,
      team: teamRes.error ? 0 : teamRes.count ?? 0,
    });
    const all = (ticketsRes.data as RequestTicket[]) ?? [];
    setRequests(
      all.filter((t) => t.category.startsWith('plan-'))
    );
    setLoaded(true);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const otherPending = requests.filter(
    (t) =>
      t.category.startsWith('plan-custom:') &&
      (t.status === 'open' || t.status === 'answered')
  );
  const history = requests.filter((t) => !otherPending.includes(t));

  async function sendTicket(category: string, subject: string, message: string, okToast: string, busyKey: string) {
    setBusy(busyKey);
    try {
      const supabase = getDashboardClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error('Please log in again.');
      const { error } = await supabase.from('cd_support_tickets').insert({
        user_id: auth.user.id,
        category,
        subject,
        message: `${message} Account: ${auth.user.email}. Current usage: ${usage.databases} databases, ${usage.people} people, letter balance ${balance ? (balance.unlimited ? 'Unlimited' : balance.balance) : '—'}.`,
      });
      if (error) throw error;
      toast(okToast);
      await load();
      return true;
    } catch (err) {
      toast(humanError(err, 'Could not send the request.'), true);
      return false;
    } finally {
      setBusy('');
    }
  }




  async function requestCustom() {
    const dbs = Math.max(1, Math.min(500, Math.floor(custom.databases) || 0));
    const peopleEach = Math.max(50, Math.min(200000, Math.floor(custom.peopleEach) || 0));
    const letters = Math.max(100, Math.min(500000, Math.floor(custom.letters) || 0));
    if (!dbs || !peopleEach || !letters) {
      toast('Fill databases, people each and letters per month.', true);
      return;
    }
    const billingLabel =
      custom.billing === 'postpaid'
        ? 'Postpaid (monthly bill for letters printed)'
        : custom.billing === 'contract'
          ? 'Contract (agreement + invoice)'
          : 'Prepaid';
    await sendTicket(
      `plan-custom:${custom.billing}`,
      `Custom plan request (${billingLabel}): ${dbs} databases, ${letters.toLocaleString('en-IN')} letters/month`,
      `Custom plan request — Databases: ${dbs}; People per database: ${peopleEach.toLocaleString('en-IN')}; ` +
        `Printed letters per month: ${letters.toLocaleString('en-IN')}; Duration: ${custom.months} months; ` +
        `Billing: ${billingLabel}.${custom.note.trim() ? ` Note: ${custom.note.trim()}` : ''} ` +
        'Please review and confirm price and terms.',
      'Custom plan request sent for Super Admin review. The team replies in Data Support.',
      'custom'
    );
  }


  async function printReport() {
    /* Direct-rendered A4 PDF (same renderer as Super Admin reports)
       — compact, muted, print-ready. No print-webpage popup. */
    const limits = effectiveLimits(profile);
    const current = limits.plan;
    const rows: [string, string][] = [
      ['Account', profile?.full_name || 'Creative Director account'],
      ['Plan', `${current.name}${current.priceInr ? ` — ₹${current.priceInr.toLocaleString('en-IN')}/month` : ''}`],
      ['Billing type', limits.billingType],
      ...(profile?.plan_expires_at ? [['Plan expires', fmtDate(profile.plan_expires_at)] as [string, string]] : []),
      ['Letter balance', balance?.unlimited ? 'Unlimited letters' : `${(balance?.balance ?? 0).toLocaleString('en-IN')} letters`],
      ['Letters included', balance?.unlimited ? 'Unlimited / month' : `${(balance?.included ?? 0).toLocaleString('en-IN')} / month`],
      ['Top-up credits', (balance?.topUp ?? 0).toLocaleString('en-IN')],
      ['Letters used', `${(balance?.used ?? 0).toLocaleString('en-IN')} this month`],
      ['Databases', `${usage.databases} / ${limits.databases}`],
      ['People stored', `${usage.people.toLocaleString('en-IN')} / ${limits.people.toLocaleString('en-IN')}`],
      ['Branches / sender profiles', `${usage.profiles} / ${formatLimit(limits.branches)}`],
      ['Users', `${usage.team + 1} / ${limits.users} (you + ${usage.team} team)`],
      ...(limits.extraBranches || limits.extraUsers
        ? [['Add-ons', `${limits.extraBranches} extra branch(es), ${limits.extraUsers} extra user(s)`] as [string, string]]
        : []),
      ['Emails sent this month', usage.emails.toLocaleString('en-IN')],
    ];
    try {
      const { downloadReportPdf } = await import('@/app/super-admin/report-pdf');
      await downloadReportPdf({
        title: 'Plan & usage report',
        subtitle: `${current.name} plan · ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}`,
        generatedAt: new Date().toLocaleString('en-IN', {
          weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
          hour: 'numeric', minute: '2-digit',
        }),
        meta: ['Creative Director dashboard'],
        sections: [{
          title: 'Your plan and usage',
          kpis: [
            { value: balance?.unlimited ? 'Unlimited' : `${(balance?.balance ?? 0).toLocaleString('en-IN')}`, label: 'Letter balance' },
            { value: current.name, label: 'Current plan' },
            { value: `${usage.databases} / ${limits.databases}`, label: 'Databases' },
            { value: `${usage.team + 1} / ${limits.users}`, label: 'Users (incl. you)' },
          ],
          tables: [{ heads: ['Item', 'Detail'], rows: rows.map(([k, v]) => [k, v]) }],
          notes: ['Generated from the Creative Director dashboard. Swinfosystems LLP · swalekhani.swinfosystems.tech'],
        }],
        fileName: `swalekhani-plan-report-${new Date().toISOString().slice(0, 10)}.pdf`,
      });
      toast('Plan report PDF downloaded.');
    } catch {
      toast('PDF could not be generated — try again.', true);
    }
  }

  if (!loaded) {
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

  const limits = effectiveLimits(profile);
  const current = limits.plan;
  const totalExtraBranches = limits.extraBranches + addBranches;
  const totalExtraUsers = limits.extraUsers + addUsers;
  const addonMonthlyInr =
    totalExtraBranches * EXTRA_BRANCH_PRICE_INR +
    totalExtraUsers * EXTRA_USER_PRICE_INR;
  const currentMonthlyTotalInr = current.priceInr + addonMonthlyInr;
  const lowBalance = balance !== null && !balance.unlimited && !balance.postpaid && balance.balance <= Math.max(10, balance.included * 0.1);

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 'min(280px, 100%)' }}>
        <h1 className={styles.h1}>User Plan</h1>
        <p className={styles.sub}>
          You are on the <strong>{current.name}</strong> plan
          {current.priceInr ? <> (₹{current.priceInr.toLocaleString('en-IN')}/month)</> : null}. Every
          paid plan includes all features — plans differ only in branches, users, letters and the
          email cap. 1 sender profile = 1 branch. Pay online with Razorpay below —
          autopay is monthly until you cancel (plan stays till period end), or Pay once
          for 1, 6 or 12 months. Extra branches/users are added with the steppers in
          Add-ons and included in the checkout total.
          Your data is never deleted if you are over a limit.
        </p>
        </div>
        <SectionScene scene="plan" />
      </div>
      {loadError && (
        <div className={styles.error}>
          {loadError}{' '}
          <button type="button" className={`${styles.btnGhost} ${styles.btnSmall}`} onClick={load}>
            Retry
          </button>
        </div>
      )}

      {otherPending.length > 0 && (
        <div className={styles.pendingBanner} role="status">
          <IconClock size={22} />
          <div style={{ flex: 1, minWidth: 'min(220px, 100%)' }}>
            <strong>Waiting for team review</strong>
            {otherPending.map((t) => (
              <p key={t.id} className={styles.muted} style={{ margin: '4px 0 0', fontSize: 13.5 }}>
                {t.subject} · {fmtDate(t.created_at)}
              </p>
            ))}
          </div>
          <Link href="/dashboard/support" className={`${styles.btn} ${styles.btnSmall}`}>
            Open conversation
          </Link>
        </div>
      )}

      <div className={styles.card} style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 'min(240px, 100%)' }}>
            <p className={styles.muted} style={{ margin: 0, fontSize: 13, fontWeight: 700, letterSpacing: '.06em', textTransform: 'uppercase' }}>
              Letter balance
            </p>
            <p style={{ margin: '2px 0', fontFamily: 'var(--font-outfit), sans-serif', fontSize: 44, fontWeight: 800, lineHeight: 1.05 }}>
              {balance?.unlimited ? 'Unlimited' : (balance?.balance ?? 0).toLocaleString('en-IN')}{' '}
              <span style={{ fontSize: 17, fontWeight: 700 }}>
                {balance?.unlimited ? 'print / PDF letters' : 'letters left'}
              </span>
            </p>
            <p className={styles.muted} style={{ margin: 0, fontSize: 13.5 }}>
              {balance
                ? (balance.unlimited
                    ? 'Unlimited letters included'
                    : `${balance.included.toLocaleString('en-IN')} included/month`) +
                  (balance.topUp ? ` + ${balance.topUp.toLocaleString('en-IN')} top-up` : '') +
                  ` · ${balance.used.toLocaleString('en-IN')} used this month (print + PDF + email)` +
                  (balance.postpaid ? ' · Postpaid/contract: letters are billed, printing is not blocked.' : '')
                : 'Balance unavailable right now.'}
            </p>
            {lowBalance && (
              <p style={{ margin: '8px 0 0', fontSize: 13.5, fontWeight: 700, color: 'var(--cd-danger, #b91c1c)' }}>
                Balance is low — add a ₹199 letter pack or upgrade so printing does not stop.
              </p>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <RazorpayCheckout
              kind="letter_pack"
              planName="Letter pack"
              monthlyInr={LETTER_PACK_PRICE_INR}
              letterPacks={1}
              showSubscribe={false}
              oneTimeLabel={`Add ${LETTER_PACK_LETTERS} letters · ₹${LETTER_PACK_PRICE_INR}`}
              onSuccess={() => { void load(); }}
            />
            <button type="button" className={styles.btnGhost} onClick={printReport}>
              PDF report
            </button>
          </div>
        </div>
        <div style={{ marginTop: 18 }}>
          <UsageBar label="Databases" used={usage.databases} limit={limits.databases} />
          <UsageBar label="People stored" used={usage.people} limit={limits.people} />
          <UsageBar label="Branches / sender profiles" used={usage.profiles} limit={limits.branches} />
          <UsageBar label="Users (including you)" used={usage.team + 1} limit={limits.users} />
          {limits.emailWhatsapp ? (
            <UsageBar label="Emails sent this month" used={usage.emails} limit={limits.emailsPerMonth} />
          ) : (
            <p className={styles.muted} style={{ fontSize: 13.5, margin: 0 }}>
              Email + WhatsApp are locked on the Free Trial — upgrade to Pro (₹499/month,
              2,000 emails/month) to unlock.
            </p>
          )}
        </div>
      </div>

      <div className={styles.card} style={{ marginBottom: 18 }}>
        <h2 style={{ margin: '0 0 4px', fontFamily: 'var(--font-poppins), sans-serif', fontSize: 18 }}>
          Your autopay
        </h2>
        <p className={styles.muted} style={{ margin: '0 0 16px', fontSize: 13.5, lineHeight: 1.55 }}>
          Monthly subscription status, next charge and payment history. Cancel autopay
          here any time — your plan stays active until the current period ends.
        </p>
        <SubscriptionManage showHistory onChanged={() => { void load(); }} />
      </div>

      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', margin: '0 0 12px' }}>
        <span className={styles.muted} style={{ fontSize: 13.5, fontWeight: 700 }}>Pay once duration:</span>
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
        <span className={styles.muted} style={{ fontSize: 13 }}>
          Autopay is always monthly until cancelled — duration applies to Pay once only.
        </span>
      </div>
      <p className={styles.planSwipeHint}>← Swipe to compare plans →</p>
      <div className={styles.planSwipe}>
        {CD_PLANS.map((p) => {
          const isCurrent = p.id === current.id;
          const isUpgrade = (PLAN_RANK[p.id] ?? 0) > (PLAN_RANK[current.id] ?? 0);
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
              </h3>
              <p style={{ margin: '0 0 2px', fontFamily: 'var(--font-outfit), sans-serif', fontSize: 26, fontWeight: 800 }}>
                {p.priceInr ? `₹${p.priceInr.toLocaleString('en-IN')}` : 'Free'}
                {p.priceInr ? <span className={styles.muted} style={{ fontSize: 14, fontWeight: 600 }}> /month</span> : null}
              </p>
              <p className={styles.muted} style={{ marginTop: 0 }}>{p.tagline}</p>
              <p style={{ fontSize: 13.5, lineHeight: 1.8 }}>
                {formatLimit(p.branches)} branch{p.branches === 1 ? '' : 'es'} / sender
                profile{p.branches === 1 ? '' : 's'} · {p.users} user{p.users === 1 ? '' : 's'}
                <br />
                {isUnlimited(p.lettersPerMonth)
                  ? 'Unlimited print / PDF letters'
                  : `${p.lettersPerMonth.toLocaleString('en-IN')} letters / month`}
                <br />
                {p.emailWhatsapp
                  ? `Email up to ${p.emailsPerMonth.toLocaleString('en-IN')} / month + WhatsApp`
                  : 'Email + WhatsApp locked'}
                <br />
                {p.databases} database{p.databases === 1 ? '' : 's'} · {p.peoplePerDb.toLocaleString('en-IN')} people each
              </p>
              <ul style={{ margin: '0 0 16px', paddingLeft: 18, fontSize: 13.5, lineHeight: 1.85 }}>
                {p.features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
              {p.priceInr > 0 && (isUpgrade || isCurrent) && (
                <div style={{ display: 'grid', gap: 8, marginBottom: 10 }}>
                  <RazorpayCheckout
                    planId={p.id}
                    planName={p.name}
                    monthlyInr={p.priceInr + (limits.extraBranches + addBranches) * EXTRA_BRANCH_PRICE_INR + (limits.extraUsers + addUsers) * EXTRA_USER_PRICE_INR}
                    extraBranches={limits.extraBranches + addBranches}
                    extraUsers={limits.extraUsers + addUsers}
                    months={months}
                    onSuccess={() => { void load(); }}
                  />
                </div>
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

      <div className={styles.card} style={{ marginTop: 18 }}>
        <h3 style={{ margin: '0 0 6px', fontFamily: 'var(--font-outfit), sans-serif', fontSize: 17 }}>
          Add-ons — grow without changing plan
        </h3>
        <p className={styles.muted} style={{ fontSize: 13.5, marginTop: 0 }}>
          Extra branch / sender profile <strong>₹{EXTRA_BRANCH_PRICE_INR}/month</strong> ·
          extra user <strong>₹{EXTRA_USER_PRICE_INR}/month</strong> · letter pack{' '}
          <strong>₹{LETTER_PACK_PRICE_INR} one-time for {LETTER_PACK_LETTERS} letters</strong>.
          {limits.extraBranches || limits.extraUsers
            ? ` You currently have ${limits.extraBranches} extra branch(es) and ${limits.extraUsers} extra user(s).`
            : ''}
        </p>
        <p style={{ fontSize: 13.5, lineHeight: 1.7 }}>
          Example — <strong>25 branches</strong>: Multi-Branch ₹1,999 + 15 extra branches ×
          ₹{EXTRA_BRANCH_PRICE_INR} = <strong>₹4,984/month</strong>, with unlimited print/PDF
          letters and 30 users included.
        </p>
        <div style={{ display: 'grid', gap: 14, margin: '14px 0' }}>
          <Stepper
            label={`Add extra branches · ₹${EXTRA_BRANCH_PRICE_INR}/month each`}
            value={addBranches}
            onChange={setAddBranches}
            hint={`You have ${limits.extraBranches} now — total after payment: ${totalExtraBranches} extra branch(es)`}
          />
          <Stepper
            label={`Add extra users · ₹${EXTRA_USER_PRICE_INR}/month each`}
            value={addUsers}
            onChange={setAddUsers}
            hint={`You have ${limits.extraUsers} now — total after payment: ${totalExtraUsers} extra user(s)`}
          />
        </div>
        {current.priceInr > 0 ? (
          <>
            <p style={{ fontSize: 14, lineHeight: 1.65, margin: '0 0 10px' }}>
              <strong>
                {current.name} ₹{current.priceInr.toLocaleString('en-IN')} + add-ons ₹
                {addonMonthlyInr.toLocaleString('en-IN')} = ₹
                {currentMonthlyTotalInr.toLocaleString('en-IN')}/month.
              </strong>{' '}
              Add-ons are billed together with your plan in one payment — not separately.
              Already on autopay? Cancel it in “Your autopay” above first, then subscribe
              at the new total, so you are never charged twice (plan stays till period
              end). Or Pay once for the selected duration.
            </p>
            <RazorpayCheckout
              planId={current.id}
              planName={current.name}
              monthlyInr={currentMonthlyTotalInr}
              extraBranches={totalExtraBranches}
              extraUsers={totalExtraUsers}
              months={months}
              subscribeLabel={`Subscribe with add-ons — ₹${currentMonthlyTotalInr.toLocaleString('en-IN')}/mo`}
              onSuccess={() => { void load(); setAddBranches(0); setAddUsers(0); }}
            />
          </>
        ) : (
          <p style={{ fontSize: 14, lineHeight: 1.65, margin: 0 }}>
            Add-ons need a paid plan. Choose Pro, Business or Multi-Branch above — the
            extra branches/users selected here are included in that plan&apos;s checkout
            total (add-ons ₹{addonMonthlyInr.toLocaleString('en-IN')}/month).
          </p>
        )}
        <div style={{ marginTop: 16 }}>
          <RazorpayCheckout
            kind="letter_pack"
            planName="Letter pack"
            monthlyInr={LETTER_PACK_PRICE_INR}
            letterPacks={1}
            showSubscribe={false}
            oneTimeLabel={`Buy ${LETTER_PACK_LETTERS} letters · ₹${LETTER_PACK_PRICE_INR} one-time`}
            onSuccess={() => { void load(); }}
          />
        </div>
      </div>

      <details className={styles.card} style={{ marginTop: 18 }}>
        <summary style={{ cursor: 'pointer', fontFamily: 'var(--font-outfit), sans-serif', fontWeight: 800, fontSize: 17 }}>
          Custom plan — prepaid, postpaid or contract
        </summary>
        <p className={styles.muted} style={{ fontSize: 13.5 }}>
          Tell us your size. The team reviews in Super Admin and confirms price and terms before
          anything starts. Postpaid = monthly bill for letters actually printed. Contract =
          agreement + invoice for institutions.
        </p>
        <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(min(180px, 100%), 1fr))' }}>
          <label style={{ display: 'grid', gap: 6, fontSize: 13.5, fontWeight: 700 }}>
            Databases needed
            <input
              className={styles.input}
              type="number"
              min={1}
              max={500}
              inputMode="numeric"
              value={custom.databases}
              onChange={(e) => setCustom((c) => ({ ...c, databases: Number(e.target.value) }))}
            />
          </label>
          <label style={{ display: 'grid', gap: 6, fontSize: 13.5, fontWeight: 700 }}>
            People per database
            <input
              className={styles.input}
              type="number"
              min={50}
              max={200000}
              inputMode="numeric"
              value={custom.peopleEach}
              onChange={(e) => setCustom((c) => ({ ...c, peopleEach: Number(e.target.value) }))}
            />
          </label>
          <label style={{ display: 'grid', gap: 6, fontSize: 13.5, fontWeight: 700 }}>
            Printed letters / month
            <input
              className={styles.input}
              type="number"
              min={100}
              max={500000}
              inputMode="numeric"
              value={custom.letters}
              onChange={(e) => setCustom((c) => ({ ...c, letters: Number(e.target.value) }))}
            />
          </label>
          <label style={{ display: 'grid', gap: 6, fontSize: 13.5, fontWeight: 700 }}>
            Duration
            <select
              className={styles.select}
              value={custom.months}
              onChange={(e) => setCustom((c) => ({ ...c, months: Number(e.target.value) }))}
            >
              {DURATIONS.map((d) => (
                <option key={d.months} value={d.months}>{d.label}</option>
              ))}
            </select>
          </label>
          <label style={{ display: 'grid', gap: 6, fontSize: 13.5, fontWeight: 700 }}>
            Billing type
            <select
              className={styles.select}
              value={custom.billing}
              onChange={(e) => setCustom((c) => ({ ...c, billing: e.target.value as typeof c.billing }))}
            >
              <option value="prepaid">Prepaid — pay first</option>
              <option value="postpaid">Postpaid — monthly bill</option>
              <option value="contract">Contract — agreement + invoice</option>
            </select>
          </label>
          <label style={{ display: 'grid', gap: 6, fontSize: 13.5, fontWeight: 700 }}>
            Note (optional)
            <input
              className={styles.input}
              type="text"
              maxLength={300}
              placeholder="Branches, departments, anything else"
              value={custom.note}
              onChange={(e) => setCustom((c) => ({ ...c, note: e.target.value }))}
            />
          </label>
        </div>
        <button
          type="button"
          className={styles.btn}
          style={{ marginTop: 14 }}
          disabled={busy === 'custom'}
          onClick={requestCustom}
        >
          {busy === 'custom' ? 'Sending…' : 'Request custom plan review'}
        </button>
      </details>

      {history.length > 0 && (
        <>
          <h2 className={styles.sectionTitle} style={{ marginTop: 22 }}>Past plan requests</h2>
          <div className={styles.card} style={{ display: 'grid', gap: 10 }}>
            {history.map((t) => (
              <div
                key={t.id}
                style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}
              >
                <strong style={{ flex: 1, minWidth: 'min(180px, 100%)' }}>{t.subject}</strong>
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
            ))}
          </div>
        </>
      )}
      <p className={styles.muted} style={{ marginTop: 16 }}>
        Questions about plans? <Link href="/dashboard/support">Ask Data Support</Link>.
      </p>
    </>
  );
}
