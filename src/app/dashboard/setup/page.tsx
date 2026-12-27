'use client';

/**
 * Organisation Setup (Phase 4, 2026-12-20): one calm checklist for
 * the owner — departments, default department, letter-credit
 * balance, sender-profile lock status, team seats vs plan, and
 * links to finish setup. Tolerant before the Phase 4 migration:
 * columns that do not exist yet show an honest "after setup" note
 * instead of crashing or inventing numbers.
 */
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  effectiveLimits, formatLimit, getDashboardClient, letterBalance,
  resolveWorkspace, type CdProfile, type LetterBalance,
} from '@/lib/dashboard/client';
import styles from '../dashboard.module.css';
import {
  IconCheck, IconPlus, IconTrash, IconMail, IconDatabase, IconCrown,
  IconUsers, IconPrinter, IconLandmark,
} from '../icons';
import { toast, humanError } from '../ui';

const BASE_DEPARTMENTS = ['Loan', 'KYC', 'Customer Management', 'Recovery', 'General'];
/* Plan facts come from effectiveLimits() + letterBalance()
   (src/lib/dashboard/client.ts) — the same source as the Plan
   page, including custom_letters_per_month overrides and add-ons.
   A hard-coded copy here is how Setup said "Unlimited" while the
   Plan page said 5,000/month for the same account. */
interface SetupState {
  plan: string;
  planLabel: string;
  profileLimit: string;
  teamSeats: number;
  balance: LetterBalance | null;
  profileCount: number;
  /** Locked = already used for a campaign — the exact definition
   *  the Profiles page enforces ("Locked — in use"). The old
   *  locked_at column is never written anywhere, so counting it
   *  always showed 0. */
  lockedCount: number;
  teamCount: number | null; // null = team table not there yet
  databaseCount: number;
}

export default function SetupPage() {
  const [loading, setLoading] = useState(true);
  const [state, setState] = useState<SetupState | null>(null);
  const [loadError, setLoadError] = useState('');
  const [departments, setDepartments] = useState<string[]>(BASE_DEPARTMENTS);
  const [defaultDept, setDefaultDept] = useState('General');
  const [newDept, setNewDept] = useState('');

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('cd-departments') || 'null') as string[] | null;
      if (Array.isArray(saved) && saved.length) {
        setDepartments([...new Set([...BASE_DEPARTMENTS, ...saved])]);
      }
      const savedDefault = localStorage.getItem('cd-default-department');
      if (savedDefault) setDefaultDept(savedDefault);
    } catch { /* first visit */ }
  }, []);

  const persistDepartments = useCallback(async (list: string[], def: string) => {
    try {
      localStorage.setItem('cd-departments', JSON.stringify(list));
      localStorage.setItem('cd-default-department', def);
    } catch { /* private mode */ }
    // Best-effort mirror on the account profile note so the list is
    // not only on this device. Tolerant: before the Phase 4
    // migration plan_note may not exist — silently skip then, and
    // never overwrite a note written by Super Admin.
    try {
      const supabase = getDashboardClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const uid = sessionData.session?.user.id;
      if (!uid) return;
      const { data, error } = await supabase
        .from('cd_profiles')
        .select('plan_note')
        .eq('id', uid)
        .maybeSingle();
      if (error) return;
      const existing = String(data?.plan_note || '');
      const marker = `Departments: ${list.join(', ')} · Default: ${def}`;
      const base = existing.replace(/\s*\[Departments:[^\]]*\]\s*$/, '').trim();
      const next = base ? `${base} [${marker}]` : `[${marker}]`;
      await supabase.from('cd_profiles').update({ plan_note: next }).eq('id', uid);
    } catch { /* localStorage copy already saved */ }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const supabase = getDashboardClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const uid = sessionData.session?.user.id;
      if (!uid) throw new Error('Please log in again.');
      // Workspace owner — same account the Plan/Profiles pages read.
      const ownerId = (await resolveWorkspace().catch(() => null))?.ownerId ?? uid;

      const { data: profile } = await supabase
        .from('cd_profiles')
        .select('*')
        .eq('id', ownerId)
        .maybeSingle();
      const prof = (profile as CdProfile | null) ?? null;
      const limits = effectiveLimits(prof);
      const plan = limits.plan.id;

      // Letter balance: shared letterBalance() — included/month
      // (with custom override) + top-up − used this month
      // (print + PDF + email), clamped at 0 with overLimit shown.
      const usageRes = await supabase
        .from('cd_usage_events')
        .select('kind, count, created_at')
        .eq('user_id', ownerId)
        .in('kind', ['letters_printed', 'letters_downloaded', 'emails_sent'])
        .order('created_at', { ascending: false })
        .limit(2000);
      const balance = usageRes.error ? null : letterBalance(prof, usageRes.data ?? []);

      // Sender profiles + lock status (locked = used in a campaign,
      // exactly as the Profiles page decides it).
      const { data: commProfiles } = await supabase
        .from('cd_communication_profiles')
        .select('id')
        .eq('user_id', ownerId);
      const profileIds = new Set((commProfiles ?? []).map((x) => String(x.id)));
      const profileCount = profileIds.size;
      const { data: campaigns } = await supabase
        .from('cd_campaigns')
        .select('comm_profile_id')
        .eq('user_id', ownerId)
        .not('comm_profile_id', 'is', null)
        .limit(1000);
      const lockedCount = new Set(
        (campaigns ?? []).map((c) => String(c.comm_profile_id)).filter((id) => profileIds.has(id))
      ).size;

      // Team seats + databases.
      let teamCount: number | null = null;
      const teamRes = await supabase
        .from('cd_team_members')
        .select('id', { count: 'exact', head: true })
        .eq('owner_id', ownerId);
      if (!teamRes.error) teamCount = teamRes.count ?? 0;

      const { count: databaseCount } = await supabase
        .from('cd_databases')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', ownerId);

      setState({
        plan,
        planLabel: limits.plan.name,
        profileLimit: formatLimit(limits.branches),
        teamSeats: limits.teamUsers,
        balance,
        profileCount,
        lockedCount,
        teamCount,
        databaseCount: databaseCount ?? 0,
      });
    } catch (e) {
      setLoadError(humanError(e, 'Could not load setup details. Please try again.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  function addDepartment() {
    const name = newDept.trim().slice(0, 60);
    if (!name) return;
    if (departments.some((d) => d.toLowerCase() === name.toLowerCase())) {
      toast('That department already exists.', true);
      return;
    }
    const next = [...departments, name];
    setDepartments(next);
    setNewDept('');
    persistDepartments(next, defaultDept);
    toast(`Department “${name}” added.`);
  }

  function removeDepartment(name: string) {
    if (BASE_DEPARTMENTS.includes(name)) return;
    const next = departments.filter((d) => d !== name);
    const def = defaultDept === name ? 'General' : defaultDept;
    setDepartments(next);
    setDefaultDept(def);
    persistDepartments(next, def);
    toast(`Department “${name}” removed from this list. Existing data is untouched.`);
  }

  function chooseDefault(name: string) {
    setDefaultDept(name);
    persistDepartments(departments, name);
    toast(`Default department is now ${name}.`);
  }

  if (loading) {
    return (
      <div aria-busy="true" aria-label="Loading setup">
        <div className={styles.skeleton} style={{ height: 30, width: 'min(320px, 70%)', marginBottom: 12 }} />
        <div className={styles.skeleton} style={{ height: 180, marginBottom: 14 }} />
        <div className={styles.skeleton} style={{ height: 180 }} />
      </div>
    );
  }

  if (loadError && !state) {
    return (
      <div>
        <h1 className={styles.h1}>Setup</h1>
        <div className={styles.card}>
          <p style={{ margin: '0 0 10px' }}>{loadError}</p>
          <p className={styles.muted} style={{ margin: '0 0 14px' }}>
            Setup details could not be loaded, so no plan or counts are shown until they load.
          </p>
          <button type="button" className={styles.btn} onClick={load}>Try again</button>
        </div>
      </div>
    );
  }

  const balance = state?.balance ?? null;
  const seats = state?.teamSeats ?? 0;

  const checklist: { done: boolean; title: string; detail: string; href: string; cta: string }[] = [
    {
      done: (state?.profileCount ?? 0) > 0,
      title: 'Sender profile (letterhead)',
      detail:
        (state?.profileCount ?? 0) > 0
          ? `${state?.profileCount} profile${state?.profileCount === 1 ? '' : 's'} created · plan allows ${state?.profileLimit}`
          : 'Create your organisation letterhead — one per department.',
      href: '/dashboard/profiles',
      cta: 'Open profiles',
    },
    {
      done: (state?.databaseCount ?? 0) > 0,
      title: 'People database',
      detail:
        (state?.databaseCount ?? 0) > 0
          ? `${state?.databaseCount} database${state?.databaseCount === 1 ? '' : 's'} ready, tag each to its department.`
          : 'Import your loan customers / members from Excel or CSV.',
      href: '/dashboard/databases',
      cta: 'Open databases',
    },
    {
      done: seats > 0 && (state?.teamCount ?? 0) > 0,
      title: 'Team logins',
      detail:
        state?.teamCount == null
          ? 'Available after the Phase 4 database setup is run once.'
          : seats === 0
            ? 'Free plan is single-user. Pro includes 3 users (you + 2 team logins).'
            : `${state.teamCount} / ${seats} seats used.`,
      href: seats === 0 ? '/dashboard/plan' : '/dashboard/team',
      cta: seats === 0 ? 'See plans' : 'Manage team',
    },
    {
      done: state?.plan !== 'free',
      title: 'Plan & letter credits',
      detail:
        state?.plan === 'free'
          ? 'Free Trial: 25 letters/month, email & WhatsApp locked.'
          : `${state?.planLabel} plan active.`,
      href: '/dashboard/plan',
      cta: 'Open plan',
    },
  ];

  return (
    <div>
      <h1 className={styles.h1}>Setup</h1>
      <p className={styles.sub}>
        Your organisation in one place — departments, letter balance, profile locks and team.
        Owner can use every branch and department; team users see only what you allot.
      </p>

      {loadError && (
        <div className={styles.card} style={{ marginBottom: 16 }}>
          <p style={{ margin: '0 0 10px' }}>{loadError}</p>
          <button type="button" className={styles.btnGhost} onClick={load}>Try again</button>
        </div>
      )}

      {/* Letter balance */}
      <div className={styles.card} style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <span className={`${styles.iconBadge} ${styles.iconOrange}`}>
            <IconPrinter size={20} />
          </span>
          <div style={{ flex: '1 1 240px', minWidth: 0 }}>
            <h3 style={{ margin: '0 0 4px' }}>Letter balance</h3>
            {!balance ? (
              <p className={styles.muted} style={{ margin: 0, lineHeight: 1.6 }}>
                Letter balance could not be loaded right now — see the Plan page for the live balance.
              </p>
            ) : (
              <p className={styles.muted} style={{ margin: 0, lineHeight: 1.6 }}>
                <strong style={{ color: 'inherit', fontSize: 20 }}>
                  {balance.unlimited ? 'Unlimited print / PDF letters' : `${balance.balance.toLocaleString('en-IN')} letters left`}
                </strong>
                <br />
                {balance.unlimited
                  ? `${state?.planLabel} plan — unlimited print / PDF letters included`
                  : `${balance.included.toLocaleString('en-IN')} included/month on ${state?.planLabel}`}
                {balance.topUp ? ` + ${balance.topUp.toLocaleString('en-IN')} top-up credits` : ''}
                {' · '}
                {balance.used.toLocaleString('en-IN')} letters used this month.
                {balance.overLimit > 0
                  ? ` ${balance.overLimit.toLocaleString('en-IN')} over this month's limit — balance shows 0; new letters are blocked until next month, a letter pack, or an upgrade.`
                  : ''}
                {' '}1 letter = 1 printed, PDF or emailed letter, per person. Same balance as the Plan page.
              </p>
            )}
          </div>
          <Link href="/dashboard/plan" className={styles.btnGhost}>
            <IconCrown size={15} /> Plan &amp; top-up
          </Link>
        </div>
      </div>

      {/* Departments */}
      <div className={styles.card} style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
          <span className={`${styles.iconBadge} ${styles.iconTeal}`}>
            <IconLandmark size={20} />
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3 style={{ margin: '0 0 4px' }}>Departments</h3>
            <p className={styles.muted} style={{ margin: 0, lineHeight: 1.6 }}>
              Tag each database and sender profile to its department. Tap a department to make
              it the default for new work.
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
          {departments.map((d) => {
            const isDefault = d === defaultDept;
            return (
              <span
                key={d}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 4,
                  borderRadius: 999, padding: '4px 6px 4px 14px', minHeight: 42,
                  border: `1.5px solid ${isDefault ? '#1c2434' : 'var(--cd-border, #e9e1d2)'}`,
                  background: isDefault ? '#1c2434' : '#fff',
                  color: isDefault ? '#fff' : '#334155',
                  fontSize: 13.5, fontWeight: 700,
                }}
              >
                <button
                  type="button"
                  onClick={() => chooseDefault(d)}
                  aria-pressed={isDefault}
                  title={isDefault ? 'Default department' : `Make ${d} the default`}
                  style={{
                    background: 'none', border: 'none', cursor: 'pointer', font: 'inherit',
                    color: 'inherit', padding: '6px 2px', display: 'inline-flex',
                    alignItems: 'center', gap: 6,
                  }}
                >
                  {isDefault && <IconCheck size={14} />}
                  {d}
                  {isDefault ? ' · default' : ''}
                </button>
                {!BASE_DEPARTMENTS.includes(d) && (
                  <button
                    type="button"
                    onClick={() => removeDepartment(d)}
                    aria-label={`Remove ${d} department`}
                    style={{
                      background: 'none', border: 'none', cursor: 'pointer',
                      color: 'inherit', padding: 6, display: 'inline-flex',
                    }}
                  >
                    <IconTrash size={14} />
                  </button>
                )}
              </span>
            );
          })}
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
          <input
            className={styles.input}
            style={{ flex: '1 1 220px' }}
            value={newDept}
            onChange={(e) => setNewDept(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') addDepartment(); }}
            placeholder="Add your own department, e.g. Deposits"
            aria-label="New department name"
            maxLength={60}
          />
          <button type="button" className={styles.btn} onClick={addDepartment} disabled={!newDept.trim()}>
            <IconPlus size={16} /> Add department
          </button>
        </div>
      </div>

      {/* Profile lock + team summary */}
      <div className={styles.grid} style={{ marginBottom: 16 }}>
        <div className={styles.card}>
          <span className={`${styles.iconBadge} ${styles.iconIndigo}`} style={{ marginBottom: 10 }}>
            <IconMail size={20} />
          </span>
          <h3 style={{ margin: '0 0 6px' }}>Sender profile lock</h3>
          <p className={styles.muted} style={{ margin: '0 0 12px', lineHeight: 1.6 }}>
            {`${state?.lockedCount ?? 0} of ${state?.profileCount ?? 0} profiles locked — already used for letters (same “Locked — in use” mark as the Profiles page). A locked profile keeps its organisation, address, header/footer and designation fixed; phone, email and signatory name stay editable, locked changes need a request.`}
          </p>
          <Link href="/dashboard/profiles" className={styles.btnGhost}>Open profiles</Link>
        </div>
        <div className={styles.card}>
          <span className={`${styles.iconBadge} ${styles.iconRose}`} style={{ marginBottom: 10 }}>
            <IconUsers size={20} />
          </span>
          <h3 style={{ margin: '0 0 6px' }}>Team</h3>
          <p className={styles.muted} style={{ margin: '0 0 12px', lineHeight: 1.6 }}>
            {state?.teamCount == null
              ? 'Team logins appear after the Phase 4 database setup is run once.'
              : seats === 0
                ? 'Free plan is single-user. Pro includes 3 users (you + 2 team logins), Business 15, Multi-Branch 30.'
                : `${state.teamCount} / ${seats} seats used on ${state?.planLabel}.`}
          </p>
          <Link href={seats === 0 ? '/dashboard/plan' : '/dashboard/team'} className={styles.btnGhost}>
            {seats === 0 ? 'See plans' : 'Manage team'}
          </Link>
        </div>
      </div>

      {/* Checklist */}
      <h2 className={styles.sectionTitle}>Setup checklist</h2>
      <div style={{ display: 'grid', gap: 12 }}>
        {checklist.map((item) => (
          <div key={item.title} className={styles.card}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <span
                aria-hidden="true"
                style={{
                  width: 30, height: 30, borderRadius: '50%', flexShrink: 0,
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  background: item.done ? '#dcfce7' : '#f5f0e6',
                  color: item.done ? '#15803d' : '#a8a29e',
                  border: '1.5px solid var(--cd-border, #e9e1d2)',
                }}
              >
                {item.done ? <IconCheck size={16} /> : <IconDatabase size={15} />}
              </span>
              <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                <strong>{item.title}</strong>
                <p className={styles.muted} style={{ margin: '3px 0 0', lineHeight: 1.55, fontSize: 14 }}>
                  {item.detail}
                </p>
              </div>
              <Link href={item.href} className={styles.btnGhost}>{item.cta}</Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
