'use client';

/** User Plan (Phase 4 letter-credit model, 2026-12-20): prices,
 *  big letter balance, usage, structured upgrade requests
 *  (plan-upgrade:<plan>:<months>), ₹199/500 letter pack request,
 *  custom plan request (plan-custom:<billing>) and a print/PDF
 *  usage report. No payment is taken in the app — the team
 *  confirms pricing/payment, approves in Super Admin, and limits
 *  or credits apply. Existing data is never deleted when a plan
 *  limit is lower than current usage; only new work is blocked. */
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  getDashboardClient,
  CD_PLANS,
  planById,
  effectiveLimits,
  letterBalance,
  type CdProfile,
  type LetterBalance,
} from '@/lib/dashboard/client';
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

const esc = (v: unknown) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

export default function PlanPage() {
  const [profile, setProfile] = useState<CdProfile | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [usage, setUsage] = useState({ databases: 0, people: 0, emails: 0, profiles: 0, team: 0 });
  const [balance, setBalance] = useState<LetterBalance | null>(null);
  const [requests, setRequests] = useState<RequestTicket[]>([]);
  const [months, setMonths] = useState(12);
  const [busy, setBusy] = useState('');
  const [loadError, setLoadError] = useState('');
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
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
        .in('kind', ['letters_printed', 'letters_downloaded'])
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
      all.filter(
        (t) => parsePlanRequest(t) || t.category.startsWith('plan-custom:') || t.category.startsWith('plan-pack')
      )
    );
    setLoaded(true);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const upgradeRequests = requests.filter((t) => parsePlanRequest(t));
  const pending = upgradeRequests.find((t) => t.status === 'open' || t.status === 'answered');
  const pendingInfo = pending ? parsePlanRequest(pending) : null;
  const history = requests.filter((t) => t !== pending);
  const otherPending = requests.filter(
    (t) => t !== pending && (t.status === 'open' || t.status === 'answered')
  );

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
        message: `${message} Account: ${auth.user.email}. Current usage: ${usage.databases} databases, ${usage.people} people, letter balance ${balance?.balance ?? '—'}.`,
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

  async function requestUpgrade(planIdWanted: string, planName: string, priceInr: number) {
    if (pending) {
      toast('You already have an upgrade request waiting. Withdraw it first to change.', true);
      return;
    }
    const durationLabel = DURATIONS.find((d) => d.months === months)?.label ?? `${months} months`;
    await sendTicket(
      planUpgradeCategory(planIdWanted, months),
      `Upgrade request: ${planName} plan (${durationLabel})`,
      `I would like to upgrade to the ${planName} plan (₹${priceInr}/month) for ${durationLabel}. Please confirm payment details.`,
      `${planName} upgrade request sent. You will see the decision here and in Data Support.`,
      planIdWanted
    );
  }

  async function requestPack() {
    await sendTicket(
      'plan-pack:500',
      'Letter pack request: 500 letters (₹199)',
      'I would like to buy the entry letter pack: 500 printed letters for ₹199 (12-month validity). Please confirm payment details and add the credits to my account.',
      'Letter pack request sent. Credits are added after payment confirmation.',
      'pack'
    );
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

  function printReport() {
    const limits = effectiveLimits(profile);
    const current = limits.plan;
    const rows: [string, string][] = [
      ['Account', profile?.full_name || 'Creative Director account'],
      ['Plan', `${current.name}${current.priceInr ? ` — ₹${current.priceInr.toLocaleString('en-IN')}/month` : ''}`],
      ['Billing type', limits.billingType],
      ...(profile?.plan_expires_at ? [['Plan expires', fmtDate(profile.plan_expires_at)] as [string, string]] : []),
      ['Letter balance', `${(balance?.balance ?? 0).toLocaleString('en-IN')} letters`],
      ['Letters included', `${(balance?.included ?? 0).toLocaleString('en-IN')}${current.id === 'free' ? ' (trial total)' : ' / month'}`],
      ['Top-up credits', (balance?.topUp ?? 0).toLocaleString('en-IN')],
      ['Letters used', `${(balance?.used ?? 0).toLocaleString('en-IN')}${current.id === 'free' ? ' (trial)' : ' this month'}`],
      ['Databases', `${usage.databases} / ${limits.databases}`],
      ['People stored', `${usage.people.toLocaleString('en-IN')} / ${limits.people.toLocaleString('en-IN')}`],
      ['Sender profiles', `${usage.profiles} / ${limits.senderProfiles === 0 ? 'Unlimited' : limits.senderProfiles}`],
      ['Team users', `${usage.team} / ${limits.teamUsers}`],
      ['Emails sent this month', usage.emails.toLocaleString('en-IN')],
    ];
    const win = window.open('', '_blank');
    if (!win) {
      toast('Report popup blocked — allow popups for this site, then try again.', true);
      return;
    }
    win.document.write(`<!doctype html><html><head><title>Swalekhani plan &amp; usage report</title>
<style>
  @font-face{font-family:Poppins;src:url('${window.location.origin}/fonts/Poppins-Regular.ttf');font-weight:400}
  @font-face{font-family:Poppins;src:url('${window.location.origin}/fonts/Poppins-Bold.ttf');font-weight:700}
  body{font-family:Poppins,system-ui,-apple-system,'Segoe UI',sans-serif;color:#1c2434;margin:0;padding:40px;background:#fff}
  .head{display:flex;align-items:center;gap:14px;border-bottom:3px solid #f26a36;padding-bottom:16px}
  .mark{width:64px;height:64px;border-radius:50%;background:#fffaf2;border:2px solid #fdba9b;object-fit:contain}
  h1{font-size:26px;margin:0} .tag{color:#5d6d84;font-size:13px;letter-spacing:.14em;text-transform:uppercase}
  h2{font-size:17px;margin:26px 0 10px} table{width:100%;border-collapse:collapse;font-size:14.5px}
  td{padding:9px 10px;border-bottom:1px solid #e9e1d2} td:first-child{color:#5d6d84;width:42%}
  td:last-child{font-weight:700;text-align:right}
  .foot{margin-top:30px;color:#5d6d84;font-size:12.5px;border-top:1px solid #e9e1d2;padding-top:12px}
  @page{margin:14mm 12mm 18mm}
  @media print{body{padding:18px}}
</style></head><body>
<div class="head"><img class="mark" src="${window.location.origin}/dashboard-logo.png" alt="Swalekhani logo"><div><h1>Swalekhani</h1><div class="tag">Letters that get answers</div></div></div>
<h2>Plan &amp; usage report — ${esc(new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }))}</h2>
<table>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>
<p class="foot">Generated from the Creative Director dashboard · Swinfosystems LLP · swalekhani.swinfosystems.tech</p>
<script>window.onload=function(){var done=false;function go(){if(done)return;done=true;window.print()}var img=document.querySelector('.mark');var imgReady=!img||img.complete?Promise.resolve():new Promise(function(r){img.onload=r;img.onerror=r});Promise.all([document.fonts?document.fonts.ready:Promise.resolve(),imgReady]).then(function(){setTimeout(go,150)});setTimeout(go,3000)}<\/script>
</body></html>`);
    win.document.close();
    toast('Report opened — print or save as PDF there.');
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
  const lowBalance = balance !== null && !balance.postpaid && balance.balance <= Math.max(10, balance.included * 0.1);

  return (
    <>
      <h1 className={styles.h1}>User Plan</h1>
      <p className={styles.sub}>
        You are on the <strong>{current.name}</strong> plan
        {current.priceInr ? <> (₹{current.priceInr.toLocaleString('en-IN')}/month)</> : null}. Printed
        letters use credits — 1 credit per letter. Request an upgrade, a letter pack or a custom
        plan below; the SWInfoSystems team confirms payment first, then approves. Nothing is
        charged automatically, and your data is never deleted if you are over a limit.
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
              {planById(pendingInfo.planId).name} upgrade requested
              {pendingInfo.months ? ` · ${pendingInfo.months} month${pendingInfo.months === 1 ? '' : 's'}` : ''}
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
              {(balance?.balance ?? 0).toLocaleString('en-IN')}{' '}
              <span style={{ fontSize: 17, fontWeight: 700 }}>letters left</span>
            </p>
            <p className={styles.muted} style={{ margin: 0, fontSize: 13.5 }}>
              {balance
                ? `${balance.included.toLocaleString('en-IN')} included${current.id === 'free' ? ' (trial)' : '/month'}` +
                  (balance.topUp ? ` + ${balance.topUp.toLocaleString('en-IN')} top-up` : '') +
                  ` − ${balance.used.toLocaleString('en-IN')} used${current.id === 'free' ? '' : ' this month'}` +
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
            <button type="button" className={styles.btn} disabled={busy === 'pack'} onClick={requestPack}>
              {busy === 'pack' ? 'Sending…' : 'Add 500 letters · ₹199'}
            </button>
            <button type="button" className={styles.btnGhost} onClick={printReport}>
              PDF report
            </button>
          </div>
        </div>
        <div style={{ marginTop: 18 }}>
          <UsageBar label="Databases" used={usage.databases} limit={limits.databases} />
          <UsageBar label="People stored" used={usage.people} limit={limits.people} />
          <UsageBar label="Sender profiles (departments)" used={usage.profiles} limit={limits.senderProfiles} />
          <UsageBar label="Team users" used={usage.team} limit={limits.teamUsers} />
          {current.emailWhatsapp ? (
            <UsageBar label="Emails sent this month" used={usage.emails} limit={current.emailsPerMonth} />
          ) : (
            <p className={styles.muted} style={{ fontSize: 13.5, margin: 0 }}>
              Email + WhatsApp are locked on the Free Trial — upgrade to Pro to unlock.
            </p>
          )}
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 8 }}>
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
              <p style={{ margin: '0 0 2px', fontFamily: 'var(--font-outfit), sans-serif', fontSize: 26, fontWeight: 800 }}>
                {p.priceInr ? `₹${p.priceInr.toLocaleString('en-IN')}` : 'Free'}
                {p.priceInr ? <span className={styles.muted} style={{ fontSize: 14, fontWeight: 600 }}> /month</span> : null}
              </p>
              <p className={styles.muted} style={{ marginTop: 0 }}>{p.tagline}</p>
              <p style={{ fontSize: 13.5, lineHeight: 1.8 }}>
                {p.databases} database{p.databases === 1 ? '' : 's'} · {p.peoplePerDb.toLocaleString('en-IN')} people each
                <br />
                {p.lettersPerMonth.toLocaleString('en-IN')} printed letters{p.id === 'free' ? ' free' : ' / month'}
                <br />
                {p.senderProfiles === 0 ? 'Unlimited' : p.senderProfiles} sender profile{p.senderProfiles === 1 ? '' : 's'} · {p.teamUsers} team user{p.teamUsers === 1 ? '' : 's'}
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
                  onClick={() => requestUpgrade(p.id, p.name, p.priceInr)}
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
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </>
  );
}
