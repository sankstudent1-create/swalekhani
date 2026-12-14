'use client';

/**
 * Super Admin — manage all Swalekhani Creative Director users.
 * Invelo-style design (his reference, 2026-12-14): light grey canvas,
 * dark pill top nav, orange accents, white rounded cards, pastel
 * stat tiles, approvals with Approve/Reject, calendar.
 * Data is real (service-role API, admin-email gated).
 */
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { dashboardApi } from '@/lib/dashboard/client';

interface Row { [k: string]: unknown }
interface Data {
  profiles: Row[]; campaigns: Row[]; databases: Row[]; tickets: Row[];
  emails: Row[]; usage: Row[]; logins: Row[]; templates: Row[];
  commProfiles: Row[]; authUsers: Row[];
}

const ORANGE = '#f25c05';
const INK = '#111827';
const MUTED = '#6b7280';
const card: React.CSSProperties = {
  background: '#fff', borderRadius: 20, padding: 22,
  boxShadow: '0 1px 3px rgba(16,24,40,.06), 0 8px 24px rgba(16,24,40,.04)',
};
const pillBtn = (active: boolean): React.CSSProperties => ({
  border: 'none', cursor: 'pointer', borderRadius: 999, padding: '8px 16px',
  fontWeight: 700, fontSize: 13.5,
  background: active ? ORANGE : 'transparent', color: active ? '#fff' : '#d1d5db',
});

function fmtDate(v: unknown) {
  if (!v) return '—';
  return new Date(String(v)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
function fmtTime(v: unknown) {
  if (!v) return '—';
  return new Date(String(v)).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

export default function SuperAdminPage() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [tab, setTab] = useState<'overview' | 'users' | 'approvals' | 'calendar' | 'activity'>('overview');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState('');

  async function load() {
    try {
      const d = await dashboardApi<Data>('/api/super-admin');
      setData(d);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load admin data.');
    }
  }
  useEffect(() => { load(); }, []);

  async function act(body: Record<string, unknown>, key: string) {
    setBusy(key); setNotice(''); setError('');
    try {
      const r = await dashboardApi<{ message: string }>('/api/super-admin', {
        method: 'POST', body: JSON.stringify(body),
      });
      setNotice(r.message);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Action failed.');
    } finally { setBusy(''); }
  }

  const users = useMemo(() => {
    if (!data) return [];
    return data.authUsers.map((u) => {
      const profile = data.profiles.find((p) => p.id === u.id) || {};
      const orgs = data.commProfiles.filter((c) => c.user_id === u.id);
      return {
        id: String(u.id),
        email: String(u.email || ''),
        name: String(profile.full_name || orgs[0]?.name || ''),
        organisation: String(profile.organisation || orgs[0]?.organisation || ''),
        plan: String(profile.plan || 'free'),
        created: u.created_at,
        lastLogin: u.last_sign_in_at,
        campaigns: data.campaigns.filter((c) => c.user_id === u.id).length,
        databases: data.databases.filter((c) => c.user_id === u.id).length,
        people: data.databases.filter((c) => c.user_id === u.id)
          .reduce((a, c) => a + Number(c.row_count || 0), 0),
        emails: data.emails.filter((c) => c.user_id === u.id).length,
        templates: data.templates.filter((c) => c.owner_id === u.id).length,
      };
    }).sort((a, b) => b.emails + b.campaigns - (a.emails + a.campaigns));
  }, [data]);

  const stats = useMemo(() => {
    if (!data) return null;
    const sent = data.emails.filter((e) => e.status === 'sent').length;
    const failed = data.emails.filter((e) => e.status !== 'sent').length;
    const openTickets = data.tickets.filter((t) => t.status === 'open');
    const letters = data.usage
      .filter((u) => /letter|pdf|print/i.test(String(u.event_type)))
      .reduce((a, u) => a + Number(u.count || 1), 0);
    const health = data.emails.length
      ? Math.round((sent / data.emails.length) * 100)
      : 100;
    // last 12 months activity (emails + campaigns)
    const months: { label: string; emails: number; campaigns: number }[] = [];
    const now = new Date();
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      const inMonth = (v: unknown) => {
        const t = new Date(String(v));
        return `${t.getFullYear()}-${t.getMonth()}` === key;
      };
      months.push({
        label: d.toLocaleDateString('en-IN', { month: 'short' }),
        emails: data.emails.filter((e) => inMonth(e.created_at)).length,
        campaigns: data.campaigns.filter((c) => inMonth(c.created_at)).length,
      });
    }
    return { sent, failed, openTickets, letters, health, months };
  }, [data]);

  if (error && !data) {
    return (
      <main style={{ minHeight: '100vh', background: '#f3f4f6', padding: 32, fontFamily: 'system-ui, sans-serif' }}>
        <div style={{ ...card, maxWidth: 560, margin: '60px auto', textAlign: 'center' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/dashboard-logo.png" alt="Swalekhani" width={64} height={64} style={{ borderRadius: 18 }} />
          <h1 style={{ fontSize: 22 }}>Super Admin</h1>
          <p style={{ color: MUTED }}>{error}</p>
          <p style={{ color: MUTED, fontSize: 14 }}>
            Sign in to the dashboard with your admin account first, then open this page again.
          </p>
          <Link href="/dashboard/login" style={{ display: 'inline-block', background: ORANGE, color: '#fff', padding: '12px 22px', borderRadius: 999, fontWeight: 700, textDecoration: 'none' }}>
            Go to dashboard login
          </Link>
        </div>
      </main>
    );
  }
  if (!data || !stats) {
    return (
      <main style={{ minHeight: '100vh', background: '#f3f4f6', padding: 32, fontFamily: 'system-ui, sans-serif', color: MUTED }}>
        Loading Super Admin…
      </main>
    );
  }

  const maxMonth = Math.max(1, ...stats.months.map((m) => Math.max(m.emails, m.campaigns)));
  const points = (key: 'emails' | 'campaigns') =>
    stats.months.map((m, i) => `${(i / 11) * 100},${36 - (m[key] / maxMonth) * 32}`).join(' ');
  const shownUsers = users.filter(
    (u) => !search || `${u.email} ${u.name} ${u.organisation} ${u.plan}`.toLowerCase().includes(search.toLowerCase())
  );
  const today = new Date();
  const calDays = Array.from({ length: 35 }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), i - today.getDay() + 1);
    const same = (v: unknown) => new Date(String(v)).toDateString() === d.toDateString();
    return {
      d,
      emails: data.emails.filter((e) => same(e.created_at)).length,
      campaigns: data.campaigns.filter((c) => same(c.created_at)).length,
      tickets: data.tickets.filter((t) => same(t.created_at)).length,
    };
  });

  return (
    <main style={{ minHeight: '100vh', background: '#f3f4f6', fontFamily: 'system-ui, -apple-system, sans-serif', color: INK, padding: '18px 18px 60px' }}>
      <div style={{ maxWidth: 1180, margin: '0 auto' }}>
        {/* Top bar — Invelo style */}
        <header style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', marginBottom: 26 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/dashboard-logo.png" alt="Swalekhani" width={40} height={40} style={{ borderRadius: 12, border: '2px solid #fdba74' }} />
            <strong style={{ fontSize: 19 }}>Swalekhani</strong>
            <span style={{ background: '#fff', borderRadius: 10, padding: '4px 10px', fontWeight: 800, fontSize: 13 }}>
              {users.length} <span style={{ color: '#22c55e' }}>●</span>
            </span>
          </span>
          <nav style={{ background: '#0b1220', borderRadius: 999, padding: 5, display: 'flex', gap: 2, margin: '0 auto', flexWrap: 'wrap' }}>
            {(
              [
                ['overview', 'Overview'], ['users', 'Users'],
                ['approvals', `Approvals${stats.openTickets.length ? ` (${stats.openTickets.length})` : ''}`],
                ['calendar', 'Calendar'], ['activity', 'Activity'],
              ] as const
            ).map(([key, label]) => (
              <button key={key} style={pillBtn(tab === key)} onClick={() => setTab(key)}>{label}</button>
            ))}
          </nav>
          <Link href="/dashboard" style={{ background: '#fff', borderRadius: 12, padding: '10px 14px', fontWeight: 700, fontSize: 13.5, color: INK, textDecoration: 'none' }}>
            My Dashboard
          </Link>
          <span style={{ width: 40, height: 40, borderRadius: '50%', background: ORANGE, color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800 }}>S</span>
        </header>

        {notice && <div style={{ ...card, padding: '14px 18px', marginBottom: 16, color: '#166534', fontWeight: 650 }}>{notice}</div>}
        {error && <div style={{ ...card, padding: '14px 18px', marginBottom: 16, color: '#b91c1c', fontWeight: 650 }}>{error}</div>}

        {tab === 'overview' && (
          <>
            <div style={{ display: 'flex', alignItems: 'end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <h1 style={{ margin: '0 0 4px', fontSize: 30, letterSpacing: '-0.02em' }}>Good {today.getHours() < 12 ? 'morning' : today.getHours() < 17 ? 'afternoon' : 'evening'}, Sanket</h1>
                <p style={{ margin: 0, color: MUTED }}>
                  {today.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })} ·{' '}
                  <span style={{ color: ORANGE, fontWeight: 700 }}>{stats.openTickets.length} approvals waiting</span> ·{' '}
                  {stats.sent} emails delivered in all
                </p>
              </div>
              <button onClick={() => setTab('approvals')} style={{ background: ORANGE, color: '#fff', border: 'none', borderRadius: 999, padding: '13px 22px', fontWeight: 800, cursor: 'pointer' }}>
                Review approvals
              </button>
            </div>

            <section style={{ ...card, marginTop: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <div style={{ fontSize: 11.5, letterSpacing: '0.14em', color: MUTED, fontWeight: 800 }}>LETTERS SENT IN ALL</div>
                  <div style={{ fontSize: 38, fontWeight: 850, letterSpacing: '-0.03em' }}>{(stats.sent + stats.letters).toLocaleString('en-IN')}</div>
                  <div style={{ color: MUTED, fontSize: 13.5 }}>
                    <span style={{ background: '#dcfce7', color: '#166534', borderRadius: 999, padding: '2px 8px', fontWeight: 800 }}>{stats.health}% delivered</span>{' '}
                    {stats.failed} failed · {data.campaigns.length} campaigns created
                  </div>
                </div>
                <span style={{ background: ORANGE, color: '#fff', borderRadius: 999, padding: '7px 14px', fontWeight: 750, fontSize: 13, height: 'fit-content' }}>12 months</span>
              </div>
              <svg viewBox="0 0 100 40" preserveAspectRatio="none" style={{ width: '100%', height: 190, marginTop: 14 }}>
                <polyline points={`0,40 ${points('emails')} 100,40`} fill="rgba(242,92,5,.10)" stroke="none" />
                <polyline points={points('emails')} fill="none" stroke={ORANGE} strokeWidth="0.7" />
                <polyline points={points('campaigns')} fill="none" stroke="#1e40af" strokeWidth="0.55" strokeDasharray="1.6 1.2" />
              </svg>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: MUTED, fontSize: 12 }}>
                {stats.months.map((m, i) => <span key={i}>{m.label}</span>)}
              </div>
              <div style={{ marginTop: 10, fontSize: 13, color: MUTED }}>
                <span style={{ color: ORANGE, fontWeight: 900 }}>—</span> Emails sent&nbsp;&nbsp;
                <span style={{ color: '#1e40af', fontWeight: 900 }}>- -</span> Campaigns
              </div>
            </section>

            <section style={{ ...card, marginTop: 18, display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 24 }}>
              <div>
                <h3 style={{ margin: '0 0 2px' }}>Platform health</h3>
                <p style={{ margin: '0 0 16px', color: MUTED, fontSize: 13.5 }}>Email delivery across all users</p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                  <svg width="104" height="104" viewBox="0 0 104 104">
                    <circle cx="52" cy="52" r="44" fill="none" stroke="#f3f4f6" strokeWidth="11" />
                    <circle cx="52" cy="52" r="44" fill="none" stroke={ORANGE} strokeWidth="11" strokeLinecap="round"
                      strokeDasharray={`${(stats.health / 100) * 276} 276`} transform="rotate(-90 52 52)" />
                    <text x="52" y="50" textAnchor="middle" fontSize="26" fontWeight="850" fill={INK}>{stats.health}</text>
                    <text x="52" y="68" textAnchor="middle" fontSize="11" fill={MUTED}>of 100</text>
                  </svg>
                  <div style={{ fontSize: 14, lineHeight: 2 }}>
                    Delivered <strong>{stats.sent}</strong><br />
                    Failed <strong>{stats.failed}</strong><br />
                    Open tickets <strong>{stats.openTickets.length}</strong>
                  </div>
                </div>
              </div>
              <div>
                <h3 style={{ margin: '0 0 14px' }}>Next up</h3>
                {stats.openTickets.slice(0, 3).map((t) => (
                  <button key={String(t.id)} onClick={() => setTab('approvals')}
                    style={{ display: 'flex', width: '100%', textAlign: 'left', gap: 12, padding: '12px 4px', border: 'none', borderBottom: '1px solid #f3f4f6', background: 'none', cursor: 'pointer', alignItems: 'center' }}>
                    <span style={{ width: 38, height: 38, borderRadius: '50%', background: '#ffedd5', display: 'grid', placeItems: 'center' }}>!</span>
                    <span style={{ flex: 1 }}>
                      <strong style={{ display: 'block', fontSize: 14.5 }}>{String(t.subject)}</strong>
                      <span style={{ color: MUTED, fontSize: 13 }}>{String(t.category)} · {fmtTime(t.created_at)}</span>
                    </span>
                    <span>→</span>
                  </button>
                ))}
                {stats.openTickets.length === 0 && <p style={{ color: MUTED }}>All clear. No approvals waiting.</p>}
              </div>
            </section>

            <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 16, marginTop: 18 }}>
              {[
                ['#ffedd5', 'Total users', users.length, `${users.filter((u) => u.plan !== 'free').length} on paid plans`, 'users'],
                ['#dbeafe', 'People in databases', data.databases.reduce((a, d) => a + Number(d.row_count || 0), 0), `${data.databases.length} databases uploaded`, 'users'],
                ['#fef3c7', 'Campaigns', data.campaigns.length, `${data.templates.length} saved templates`, 'activity'],
                ['#ccfbf1', 'Waiting for your OK', stats.openTickets.length, 'Support + plan requests', 'approvals'],
              ].map(([bg, label, value, sub, go]) => (
                <div key={String(label)} style={{ ...card, background: String(bg) }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 13.5, fontWeight: 650 }}>{label}</span>
                    <button onClick={() => setTab(go as typeof tab)} style={{ background: 'rgba(255,255,255,.75)', border: 'none', borderRadius: 999, padding: '6px 12px', fontWeight: 750, cursor: 'pointer', fontSize: 12.5 }}>Open →</button>
                  </div>
                  <div style={{ fontSize: 30, fontWeight: 850, margin: '14px 0 2px' }}>{Number(value).toLocaleString('en-IN')}</div>
                  <div style={{ color: '#4b5563', fontSize: 13 }}>{sub}</div>
                </div>
              ))}
            </section>

            <section style={{ ...card, marginTop: 18 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <div>
                  <h3 style={{ margin: 0 }}>Top organisations</h3>
                  <p style={{ margin: '2px 0 0', color: MUTED, fontSize: 13.5 }}>By letters sent</p>
                </div>
                <button onClick={() => setTab('users')} style={{ background: 'none', border: 'none', color: ORANGE, fontWeight: 800, cursor: 'pointer' }}>All users</button>
              </div>
              <div style={{ marginTop: 16, display: 'grid', gap: 13 }}>
                {users.slice(0, 6).map((u, i) => {
                  const max = Math.max(1, users[0]?.emails || 1);
                  const colours = ['#b45309', '#0369a1', '#9a3412', '#0f766e', '#15803d', '#a16207'];
                  return (
                    <div key={u.id} style={{ display: 'grid', gridTemplateColumns: 'minmax(130px,220px) 1fr 60px', gap: 14, alignItems: 'center' }}>
                      <span style={{ fontSize: 14, fontWeight: 650, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {u.organisation || u.name || u.email}
                      </span>
                      <span style={{ background: '#f3f4f6', borderRadius: 999, height: 9, overflow: 'hidden' }}>
                        <span style={{ display: 'block', height: '100%', width: `${Math.max(4, (u.emails / max) * 100)}%`, background: colours[i % colours.length], borderRadius: 999 }} />
                      </span>
                      <strong style={{ textAlign: 'right' }}>{u.emails}</strong>
                    </div>
                  );
                })}
                {users.length === 0 && <p style={{ color: MUTED }}>No users yet.</p>}
              </div>
            </section>
          </>
        )}

        {tab === 'users' && (
          <>
            <h1 style={{ margin: '0 0 4px', fontSize: 30 }}>Users</h1>
            <p style={{ margin: '0 0 18px', color: MUTED }}>Every Creative Director account. Change any plan here.</p>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, organisation, email, plan…"
              style={{ width: '100%', maxWidth: 440, padding: '13px 16px', borderRadius: 14, border: '1px solid #e5e7eb', fontSize: 15, marginBottom: 16 }} />
            <section style={{ ...card, padding: 8, overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14, minWidth: 860 }}>
                <thead>
                  <tr style={{ textAlign: 'left', color: MUTED, fontSize: 12, letterSpacing: '0.06em' }}>
                    {['USER', 'PLAN', 'CAMPAIGNS', 'PEOPLE', 'EMAILS', 'JOINED', 'LAST LOGIN', 'CHANGE PLAN'].map((h) => (
                      <th key={h} style={{ padding: '12px 14px' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {shownUsers.map((u) => (
                    <tr key={u.id} style={{ borderTop: '1px solid #f3f4f6' }}>
                      <td style={{ padding: '13px 14px' }}>
                        <strong style={{ display: 'block' }}>{u.organisation || u.name || '—'}</strong>
                        <span style={{ color: MUTED, fontSize: 13 }}>{u.email}</span>
                      </td>
                      <td style={{ padding: '13px 14px' }}>
                        <span style={{ background: u.plan === 'free' ? '#f3f4f6' : '#ffedd5', color: u.plan === 'free' ? MUTED : '#9a3412', borderRadius: 999, padding: '4px 11px', fontWeight: 800, fontSize: 12.5, textTransform: 'capitalize' }}>{u.plan}</span>
                      </td>
                      <td style={{ padding: '13px 14px' }}>{u.campaigns}</td>
                      <td style={{ padding: '13px 14px' }}>{u.people.toLocaleString('en-IN')}</td>
                      <td style={{ padding: '13px 14px' }}>{u.emails}</td>
                      <td style={{ padding: '13px 14px' }}>{fmtDate(u.created)}</td>
                      <td style={{ padding: '13px 14px' }}>{fmtDate(u.lastLogin)}</td>
                      <td style={{ padding: '13px 14px' }}>
                        <select value={u.plan} disabled={busy === u.id}
                          onChange={(e) => act({ action: 'set-plan', userId: u.id, plan: e.target.value }, u.id)}
                          style={{ padding: '8px 10px', borderRadius: 10, border: '1px solid #e5e7eb', fontWeight: 650 }}>
                          <option value="free">Free</option>
                          <option value="pro">Pro</option>
                          <option value="business">Business</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {shownUsers.length === 0 && <p style={{ color: MUTED, padding: 18 }}>No users match.</p>}
            </section>
          </>
        )}

        {tab === 'approvals' && (
          <>
            <h1 style={{ margin: '0 0 4px', fontSize: 30 }}>Approvals</h1>
            <p style={{ margin: '0 0 18px', color: MUTED }}>Plan upgrades and support requests waiting for your sign-off. Approving an upgrade changes the plan automatically.</p>
            <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 16, marginBottom: 18 }}>
              {[
                ['Waiting on you', stats.openTickets.length, 'open requests'],
                ['Total tickets', data.tickets.length, 'all time'],
                ['Oldest waiting', stats.openTickets.length ? fmtTime(stats.openTickets[stats.openTickets.length - 1].created_at) : '—', stats.openTickets.length ? String(stats.openTickets[stats.openTickets.length - 1].subject) : 'all clear'],
              ].map(([label, value, sub]) => (
                <div key={String(label)} style={card}>
                  <div style={{ color: MUTED, fontSize: 13.5, fontWeight: 650 }}>{label}</div>
                  <div style={{ fontSize: 27, fontWeight: 850, margin: '8px 0 2px' }}>{value}</div>
                  <div style={{ color: MUTED, fontSize: 13 }}>{sub}</div>
                </div>
              ))}
            </section>
            <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))', gap: 16 }}>
              {data.tickets.map((t) => {
                const user = users.find((u) => u.id === t.user_id);
                const open = t.status === 'open';
                return (
                  <article key={String(t.id)} style={card}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ background: '#ccfbf1', color: '#115e59', borderRadius: 999, padding: '4px 11px', fontWeight: 800, fontSize: 12.5, textTransform: 'capitalize' }}>{String(t.category)}</span>
                      <span style={{ color: MUTED, fontSize: 12.5 }}>{fmtTime(t.created_at)}</span>
                    </div>
                    <h3 style={{ margin: '14px 0 8px', fontSize: 17 }}>{String(t.subject)}</h3>
                    <p style={{ background: '#f9fafb', borderRadius: 12, padding: 13, color: '#374151', fontSize: 14, lineHeight: 1.55 }}>{String(t.message)}</p>
                    <p style={{ fontSize: 13.5, color: MUTED }}>
                      <strong style={{ color: INK }}>{user?.organisation || user?.name || 'User'}</strong> · {user?.email || ''} · plan {user?.plan || 'free'}
                    </p>
                    {open ? (
                      <div style={{ display: 'flex', gap: 10 }}>
                        <button disabled={busy === String(t.id)} onClick={() => act({ action: 'ticket-status', ticketId: t.id, status: 'rejected' }, String(t.id))}
                          style={{ flex: 1, padding: 12, borderRadius: 999, border: '1px solid #e5e7eb', background: '#fff', fontWeight: 750, cursor: 'pointer' }}>✕ Reject</button>
                        <button disabled={busy === String(t.id)} onClick={() => act({ action: 'ticket-status', ticketId: t.id, status: 'approved' }, String(t.id))}
                          style={{ flex: 1.4, padding: 12, borderRadius: 999, border: 'none', background: ORANGE, color: '#fff', fontWeight: 800, cursor: 'pointer' }}>✓ Approve</button>
                      </div>
                    ) : (
                      <span style={{ background: t.status === 'approved' ? '#dcfce7' : '#fee2e2', color: t.status === 'approved' ? '#166534' : '#991b1b', borderRadius: 999, padding: '5px 12px', fontWeight: 800, fontSize: 13, textTransform: 'capitalize' }}>{String(t.status)}</span>
                    )}
                  </article>
                );
              })}
              {data.tickets.length === 0 && <div style={card}><p style={{ color: MUTED, margin: 0 }}>No tickets yet. Plan upgrade and support requests will appear here.</p></div>}
            </section>
          </>
        )}

        {tab === 'calendar' && (
          <>
            <h1 style={{ margin: '0 0 4px', fontSize: 30 }}>Calendar</h1>
            <p style={{ margin: '0 0 18px', color: MUTED }}>Emails, campaigns and tickets across all users, this month.</p>
            <section style={{ ...card, overflowX: 'auto' }}>
              <h3 style={{ marginTop: 0 }}>{today.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,minmax(96px,1fr))', gap: 8, minWidth: 720 }}>
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                  <div key={d} style={{ color: MUTED, fontSize: 12.5, fontWeight: 750 }}>{d}</div>
                ))}
                {calDays.map(({ d, emails, campaigns, tickets }, i) => (
                  <div key={i} style={{
                    minHeight: 86, borderRadius: 14, padding: 9,
                    background: d.toDateString() === today.toDateString() ? '#fff7ed' : '#f9fafb',
                    border: d.toDateString() === today.toDateString() ? `1.5px solid ${ORANGE}` : '1px solid #f3f4f6',
                    opacity: d.getMonth() === today.getMonth() ? 1 : 0.45,
                  }}>
                    <strong style={{ fontSize: 13 }}>{d.getDate()}</strong>
                    {emails > 0 && <div style={{ background: '#ffedd5', borderRadius: 7, padding: '2px 7px', fontSize: 11.5, marginTop: 6, fontWeight: 700 }}>{emails} emails</div>}
                    {campaigns > 0 && <div style={{ background: '#dbeafe', borderRadius: 7, padding: '2px 7px', fontSize: 11.5, marginTop: 5, fontWeight: 700 }}>{campaigns} campaigns</div>}
                    {tickets > 0 && <div style={{ background: '#fee2e2', borderRadius: 7, padding: '2px 7px', fontSize: 11.5, marginTop: 5, fontWeight: 700 }}>{tickets} tickets</div>}
                  </div>
                ))}
              </div>
            </section>
          </>
        )}

        {tab === 'activity' && (
          <>
            <h1 style={{ margin: '0 0 4px', fontSize: 30 }}>Activity</h1>
            <p style={{ margin: '0 0 18px', color: MUTED }}>Latest emails, logins and campaigns across the platform.</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))', gap: 16 }}>
              <section style={card}>
                <h3 style={{ marginTop: 0 }}>Recent emails</h3>
                {data.emails.slice(0, 10).map((e) => (
                  <div key={String(e.id)} style={{ padding: '11px 0', borderBottom: '1px solid #f3f4f6', fontSize: 14 }}>
                    <strong>{String(e.to_name || e.to_email)}</strong>
                    <div style={{ color: MUTED, fontSize: 13 }}>{String(e.subject)} · {fmtTime(e.created_at)}</div>
                    <span style={{ background: e.status === 'sent' ? '#dcfce7' : '#fee2e2', color: e.status === 'sent' ? '#166534' : '#991b1b', borderRadius: 999, padding: '2px 9px', fontWeight: 800, fontSize: 12 }}>{String(e.status)}</span>
                  </div>
                ))}
                {data.emails.length === 0 && <p style={{ color: MUTED }}>No emails yet.</p>}
              </section>
              <section style={card}>
                <h3 style={{ marginTop: 0 }}>Recent logins</h3>
                {data.logins.slice(0, 10).map((l) => {
                  const user = users.find((u) => u.id === l.user_id);
                  return (
                    <div key={String(l.id)} style={{ padding: '11px 0', borderBottom: '1px solid #f3f4f6', fontSize: 14 }}>
                      <strong>{user?.organisation || user?.email || 'User'}</strong>
                      <div style={{ color: MUTED, fontSize: 13 }}>{fmtTime(l.created_at)}</div>
                    </div>
                  );
                })}
                {data.logins.length === 0 && <p style={{ color: MUTED }}>No logins recorded.</p>}
              </section>
              <section style={card}>
                <h3 style={{ marginTop: 0 }}>Recent campaigns</h3>
                {data.campaigns.slice(0, 10).map((c) => {
                  const user = users.find((u) => u.id === c.user_id);
                  return (
                    <div key={String(c.id)} style={{ padding: '11px 0', borderBottom: '1px solid #f3f4f6', fontSize: 14 }}>
                      <strong>{String(c.name)}</strong>
                      <div style={{ color: MUTED, fontSize: 13 }}>{user?.organisation || user?.email || ''} · {fmtTime(c.updated_at)}</div>
                    </div>
                  );
                })}
                {data.campaigns.length === 0 && <p style={{ color: MUTED }}>No campaigns yet.</p>}
              </section>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
