'use client';

/**
 * User Management (Phase 4, 2026-12-20): the owner (Creative
 * Director) adds department heads / staff / viewers, chooses their
 * departments and permissions, and can change access anytime.
 * Invite = Supabase email verification; the member sets their own
 * password and logs in already linked to this owner account.
 * Free plan shows the upgrade lock. Tolerant before the Phase 4
 * migration runs (clear setup card, no crash).
 */
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  dashboardApi,
  getDashboardClient,
  effectiveLimits,
  EXTRA_USER_PRICE_INR,
  type CdProfile,
} from '@/lib/dashboard/client';
import styles from '../dashboard.module.css';
import { IconUsers, IconCrown, IconCheck, IconTrash, IconSend, IconPencil } from '../icons';
import { ConfirmDialog, toast, humanError, type ConfirmRequest } from '../ui';

const DEPARTMENTS = ['Loan', 'KYC', 'Customer Management', 'Recovery', 'General'];
const PERMISSIONS = [
  { key: 'campaigns', label: 'Campaigns & letters' },
  { key: 'databases', label: 'Databases' },
  { key: 'people', label: 'People / Relationship Manager' },
  { key: 'analytics', label: 'Analytics' },
  { key: 'support', label: 'Data Support' },
  { key: 'profiles', label: 'Communication Profiles' },
] as const;
type PermKey = (typeof PERMISSIONS)[number]['key'];

const ROLES = [
  { id: 'department_head', label: 'Department Head' },
  { id: 'staff', label: 'Staff' },
  { id: 'viewer', label: 'Viewer' },
] as const;

const ROLE_PRESETS: Record<string, Record<PermKey, boolean>> = {
  department_head: { campaigns: true, databases: true, people: true, analytics: true, support: true, profiles: false },
  staff: { campaigns: true, databases: true, people: true, analytics: false, support: true, profiles: false },
  viewer: { campaigns: false, databases: false, people: true, analytics: true, support: false, profiles: false },
};


interface Member {
  id: string;
  email: string;
  full_name: string;
  role: string;
  departments: string[] | null;
  permissions: Record<string, boolean> | null;
  status: string;
  invited_at: string;
  joined_at: string | null;
}

const roleLabel = (id: string) => ROLES.find((r) => r.id === id)?.label ?? id;

export default function TeamPage() {
  const [loading, setLoading] = useState(true);
  const [planName, setPlanName] = useState('Free Trial');
  const [seatLimit, setSeatLimit] = useState(0);
  const [userLimit, setUserLimit] = useState(1);
  const [members, setMembers] = useState<Member[]>([]);
  const [notReady, setNotReady] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState('');
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);

  // Add / edit form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<string>('staff');
  const [departments, setDepartments] = useState<string[]>(['Loan']);
  const [allDepartments, setAllDepartments] = useState(false);
  const [permissions, setPermissions] = useState<Record<PermKey, boolean>>(ROLE_PRESETS.staff);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const supabase = getDashboardClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const uid = sessionData.session?.user.id;
      if (!uid) throw new Error('Please log in again.');
      // select('*'): extra_users may not exist pre-migration.
      const { data: profile } = await supabase
        .from('cd_profiles')
        .select('*')
        .eq('id', uid)
        .maybeSingle();
      const limits = effectiveLimits(profile as Partial<CdProfile> | null);
      setPlanName(limits.plan.name);
      setSeatLimit(limits.teamUsers);
      setUserLimit(limits.users);
      const { data, error } = await supabase
        .from('cd_team_members')
        .select('id, email, full_name, role, departments, permissions, status, invited_at, joined_at')
        .eq('owner_id', uid)
        .order('invited_at', { ascending: true });
      if (error) {
        const m = error.message.toLowerCase();
        if (m.includes('cd_team_members') || m.includes('does not exist') || m.includes('schema cache')) {
          setNotReady(true);
          setMembers([]);
        } else {
          throw error;
        }
      } else {
        setNotReady(false);
        setMembers((data ?? []) as Member[]);
      }
    } catch (e) {
      setLoadError(humanError(e, 'Could not load your team. Please try again.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const seatsUsed = members.length;

  function resetForm() {
    setEditingId(null);
    setName('');
    setEmail('');
    setRole('staff');
    setDepartments(['Loan']);
    setAllDepartments(false);
    setPermissions(ROLE_PRESETS.staff);
  }

  function startEdit(m: Member) {
    setEditingId(m.id);
    setName(m.full_name || '');
    setEmail(m.email);
    setRole(m.role);
    const deps = m.departments ?? [];
    setAllDepartments(deps.includes('All'));
    setDepartments(deps.filter((d) => d !== 'All').length ? deps.filter((d) => d !== 'All') : ['Loan']);
    setPermissions({
      campaigns: m.permissions?.campaigns === true,
      databases: m.permissions?.databases === true,
      people: m.permissions?.people === true,
      analytics: m.permissions?.analytics === true,
      support: m.permissions?.support === true,
      profiles: m.permissions?.profiles === true,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function act(body: Record<string, unknown>, key: string) {
    setBusy(key);
    try {
      const r = await dashboardApi<{ message?: string; warning?: boolean }>('/api/team', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      toast(r.message || 'Done.', Boolean(r.warning));
      await load();
      return true;
    } catch (e) {
      toast(humanError(e, 'That did not work. Please try again.'), true);
      return false;
    } finally {
      setBusy('');
    }
  }

  async function submit() {
    const payload = {
      name: name.trim(),
      role,
      departments: allDepartments ? ['All'] : departments,
      permissions,
    };
    if (!allDepartments && departments.length === 0) {
      toast('Choose at least one department, or select All departments.', true);
      return;
    }
    if (editingId) {
      if (await act({ action: 'update', memberId: editingId, ...payload }, 'save')) resetForm();
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      toast('Enter a valid email address for the team member.', true);
      return;
    }
    const alreadyMember = members.some(
      (m) => m.email.toLowerCase() === email.trim().toLowerCase()
    );
    if (!alreadyMember && seatsUsed >= seatLimit) {
      setConfirm({
        title: 'All user seats are full',
        body:
          `Your ${planName} plan includes ${userLimit} users (you + ${seatLimit} team seat${seatLimit === 1 ? '' : 's'}) ` +
          `and all seats are used. Add an extra user for ₹${EXTRA_USER_PRICE_INR}/month or upgrade ` +
          'your plan from the Plan page. Existing members keep working — nobody is removed.',
        confirmLabel: 'See plans & add-ons',
        onConfirm: () => { window.location.href = '/dashboard/plan'; },
      });
      return;
    }
    if (await act({ action: 'invite', email: email.trim(), ...payload }, 'save')) resetForm();
  }

  const chip = (active: boolean): React.CSSProperties => ({
    minHeight: 42,
    padding: '9px 15px',
    borderRadius: 999,
    cursor: 'pointer',
    font: 'inherit',
    fontSize: 13.5,
    fontWeight: 700,
    border: `1.5px solid ${active ? '#1c2434' : 'var(--cd-border, #e9e1d2)'}`,
    background: active ? '#1c2434' : '#fff',
    color: active ? '#fff' : '#5d6d84',
  });

  if (loading) {
    return (
      <div aria-busy="true" aria-label="Loading your team">
        <div className={styles.skeleton} style={{ height: 30, width: 'min(320px, 70%)', marginBottom: 12 }} />
        <div className={styles.skeleton} style={{ height: 160, marginBottom: 14 }} />
        <div className={styles.skeleton} style={{ height: 220 }} />
      </div>
    );
  }

  if (loadError) {
    return (
      <div>
        <h1 className={styles.h1}>User Management</h1>
        <div className={styles.card}>
          <p style={{ margin: '0 0 10px' }}>{loadError}</p>
          <p className={styles.muted} style={{ margin: '0 0 14px' }}>
            Your team and plan seats could not be loaded, so nothing is shown until they load.
          </p>
          <button type="button" className={styles.btn} onClick={load}>Try again</button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h1 className={styles.h1}>User Management</h1>
      <p className={styles.sub}>
        Give each department its own login — Loan, KYC, Customer Management. They see only what
        you allot. You stay owner of everything and can change access anytime.
      </p>

      {loadError && (
        <div className={styles.card} style={{ marginBottom: 16 }}>
          <p style={{ margin: '0 0 10px' }}>{loadError}</p>
          <button type="button" className={styles.btnGhost} onClick={load}>Try again</button>
        </div>
      )}

      {notReady && (
        <div className={styles.card} style={{ marginBottom: 16 }}>
          <h3 style={{ marginTop: 0 }}>One setup step is pending</h3>
          <p className={styles.muted} style={{ lineHeight: 1.6 }}>
            Team logins need the Phase 4 database setup
            (<code>supabase/dashboard-phase4-schema.sql</code>) run once in Supabase. After that,
            this page works fully — add users, send invite emails, set departments and permissions.
            Nothing is broken; your current dashboard keeps working as before.
          </p>
        </div>
      )}

      {!notReady && seatLimit === 0 && (
        <div className={styles.card} style={{ marginBottom: 16, textAlign: 'center', padding: '34px 22px' }}>
          <span className={`${styles.iconBadge} ${styles.iconOrange}`} style={{ margin: '0 auto 12px' }}>
            <IconCrown size={22} />
          </span>
          <h3 style={{ margin: '0 0 8px' }}>Team logins are a Pro feature</h3>
          <p className={styles.muted} style={{ lineHeight: 1.6, maxWidth: 460, margin: '0 auto 16px' }}>
            On Free, only you can log in (1 user). Upgrade to Pro for 3 users with
            department-wise access, Business for 15 users, or Multi-Branch for 30.
            Extra users are ₹{EXTRA_USER_PRICE_INR}/month each.
          </p>
          <Link href="/dashboard/plan" className={styles.btn}>See plans &amp; upgrade</Link>
        </div>
      )}

      {!notReady && seatLimit > 0 && (
        <>
          <div className={styles.card} style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <h3 style={{ margin: 0 }}>
                {editingId ? 'Edit access' : 'Add a team user'}
              </h3>
              <span className={`${styles.pill} ${seatsUsed >= seatLimit ? styles.pillWarning : styles.pillNeutral}`}>
                {seatsUsed} / {seatLimit} team seats used · {userLimit} users incl. you
              </span>
            </div>
            <p className={styles.muted} style={{ lineHeight: 1.55 }}>
              {editingId
                ? 'Change role, departments or permissions — it applies from their next page load.'
                : 'They get an invite email, set their own password, and log in already linked to your account. You never share your password.'}
            </p>

            <div className={styles.grid} style={{ gap: 12 }}>
              <label className={styles.field}>
                <span className={styles.label}>Full name</span>
                <input
                  className={styles.input}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Ramesh Patil"
                  autoComplete="off"
                />
              </label>
              <label className={styles.field}>
                <span className={styles.label}>Email (their login)</span>
                <input
                  className={styles.input}
                  type="email"
                  inputMode="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  disabled={Boolean(editingId)}
                  autoComplete="off"
                />
              </label>
              <label className={styles.field}>
                <span className={styles.label}>Role</span>
                <select
                  className={styles.input}
                  value={role}
                  onChange={(e) => {
                    setRole(e.target.value);
                    if (!editingId) setPermissions(ROLE_PRESETS[e.target.value] ?? ROLE_PRESETS.staff);
                  }}
                >
                  {ROLES.map((r) => (
                    <option key={r.id} value={r.id}>{r.label}</option>
                  ))}
                </select>
              </label>
            </div>

            <p className={styles.label} style={{ margin: '16px 0 8px' }}>Departments they can work in</p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                style={chip(allDepartments)}
                aria-pressed={allDepartments}
                onClick={() => setAllDepartments((v) => !v)}
              >
                All departments
              </button>
              {DEPARTMENTS.map((d) => {
                const active = !allDepartments && departments.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    style={chip(active)}
                    aria-pressed={active}
                    onClick={() => {
                      setAllDepartments(false);
                      setDepartments((prev) =>
                        prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]
                      );
                    }}
                  >
                    {d}
                  </button>
                );
              })}
            </div>

            <p className={styles.label} style={{ margin: '16px 0 8px' }}>What they can open</p>
            <div style={{ display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fill, minmax(min(230px, 100%), 1fr))' }}>
              {PERMISSIONS.map((p) => (
                <label
                  key={p.key}
                  style={{
                    display: 'flex', gap: 10, alignItems: 'center', minHeight: 46,
                    padding: '10px 13px', borderRadius: 14, cursor: 'pointer',
                    border: '1.5px solid var(--cd-border, #e9e1d2)', background: 'var(--cd-surface)',
                    fontSize: 14, fontWeight: 600,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={permissions[p.key]}
                    onChange={(e) => setPermissions((prev) => ({ ...prev, [p.key]: e.target.checked }))}
                    style={{ width: 19, height: 19, accentColor: '#ea580c' }}
                  />
                  {p.label}
                </label>
              ))}
            </div>
            <p
              role="note"
              style={{
                margin: '10px 0 0', padding: '10px 13px', borderRadius: 14,
                fontSize: 13.5, lineHeight: 1.55,
                border: permissions.campaigns
                  ? '1.5px solid #fdba74'
                  : '1px solid var(--cd-border, #e9e1d2)',
                background: permissions.campaigns ? '#fff7ed' : '#fff',
                color: permissions.campaigns ? '#9a3412' : undefined,
                fontWeight: permissions.campaigns ? 650 : 400,
              }}
            >
              Campaigns &amp; letters automatically includes read-only access to that
              department&apos;s databases and sender profiles — tick Databases /
              Communication Profiles only if this user should also edit them.
            </p>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18 }}>
              <button
                type="button"
                className={styles.btn}
                disabled={busy === 'save' || (!editingId && seatsUsed >= seatLimit)}
                onClick={submit}
              >
                {busy === 'save'
                  ? 'Working…'
                  : editingId
                    ? 'Save access changes'
                    : seatsUsed >= seatLimit
                      ? 'All seats full'
                      : 'Send invite email'}
              </button>
              {editingId && (
                <button type="button" className={styles.btnGhost} onClick={resetForm}>
                  Cancel edit
                </button>
              )}
            </div>
          </div>

          <h2 className={styles.sectionTitle}>Your team ({members.length})</h2>
          {members.length === 0 ? (
            <div className={styles.card} style={{ textAlign: 'center', padding: '30px 20px' }}>
              <span className={`${styles.iconBadge} ${styles.iconTeal}`} style={{ margin: '0 auto 10px' }}>
                <IconUsers size={22} />
              </span>
              <p className={styles.muted} style={{ margin: 0, lineHeight: 1.6 }}>
                No team users yet. Add your Loan department head first — they will see only Loan
                work, nothing else.
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              {members.map((m) => {
                const deps = m.departments ?? [];
                const perms = PERMISSIONS.filter((p) => m.permissions?.[p.key]).map((p) => p.label);
                return (
                  <div key={m.id} className={styles.card}>
                    <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                      <span className={styles.avatar} aria-hidden="true">
                        {(m.full_name || m.email || '?').charAt(0).toUpperCase()}
                      </span>
                      <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                        <strong style={{ overflowWrap: 'anywhere' }}>{m.full_name || m.email}</strong>
                        <div className={styles.muted} style={{ fontSize: 13.5, overflowWrap: 'anywhere' }}>
                          {m.email}
                        </div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                          <span className={`${styles.pill} ${styles.pillInfo}`}>{roleLabel(m.role)}</span>
                          <span
                            className={`${styles.pill} ${
                              m.status === 'active'
                                ? styles.pillSuccess
                                : m.status === 'suspended'
                                  ? styles.pillDanger
                                  : styles.pillWarning
                            }`}
                          >
                            {m.status === 'active' ? 'Active' : m.status === 'suspended' ? 'Suspended' : 'Invite sent'}
                          </span>
                          <span className={`${styles.pill} ${styles.pillNeutral}`}>
                            {deps.includes('All') ? 'All departments' : deps.length ? deps.join(' · ') : 'No departments'}
                          </span>
                        </div>
                        <p className={styles.muted} style={{ fontSize: 13, margin: '8px 0 0', lineHeight: 1.55 }}>
                          Can open: {perms.length ? perms.join(', ') : 'nothing yet — edit to allot'}
                          {m.permissions?.campaigns
                            ? ' (Campaigns includes read-only database + sender profile access for their department)'
                            : ''}
                        </p>
                      </div>
                    </div>
                    <div className={styles.cardActions} style={{ marginTop: 14 }}>
                      <button type="button" className={styles.btnGhost} onClick={() => startEdit(m)}>
                        <IconPencil size={15} /> Edit access
                      </button>
                      {m.status !== 'active' && m.status !== 'suspended' && (
                        <button
                          type="button"
                          className={styles.btnGhost}
                          disabled={busy === `resend-${m.id}`}
                          onClick={() => act({ action: 'resend', memberId: m.id }, `resend-${m.id}`)}
                        >
                          <IconSend size={15} /> {busy === `resend-${m.id}` ? 'Sending…' : 'Resend invite'}
                        </button>
                      )}
                      {m.status === 'suspended' ? (
                        <button
                          type="button"
                          className={styles.btnGhost}
                          disabled={busy === `suspend-${m.id}`}
                          onClick={() => act({ action: 'suspend', memberId: m.id, suspend: false }, `suspend-${m.id}`)}
                        >
                          <IconCheck size={15} /> Reactivate
                        </button>
                      ) : (
                        <button
                          type="button"
                          className={styles.btnGhost}
                          disabled={busy === `suspend-${m.id}`}
                          onClick={() =>
                            setConfirm({
                              title: `Suspend ${m.full_name || m.email}?`,
                              body: 'They will immediately lose access to your workspace. Their data and your data stay safe. You can reactivate anytime.',
                              confirmLabel: 'Suspend access',
                              danger: true,
                              onConfirm: async () => { await act({ action: 'suspend', memberId: m.id, suspend: true }, `suspend-${m.id}`); },
                            })
                          }
                        >
                          Suspend
                        </button>
                      )}
                      <button
                        type="button"
                        className={styles.btnDanger}
                        disabled={busy === `remove-${m.id}`}
                        onClick={() =>
                          setConfirm({
                            title: `Remove ${m.full_name || m.email} from your team?`,
                            body: 'Their access to your workspace ends immediately and the seat becomes free. Their own Swalekhani account is not deleted.',
                            confirmLabel: 'Remove member',
                            danger: true,
                            onConfirm: async () => { await act({ action: 'remove', memberId: m.id }, `remove-${m.id}`); },
                          })
                        }
                      >
                        <IconTrash size={15} /> Remove
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
}
