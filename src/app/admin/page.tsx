import type { Metadata } from 'next';
import AdminLogin from './AdminLogin';
import LogoutButton from './LogoutButton';
import NewsletterComposer from './NewsletterComposer';
import PushTester from './PushTester';
import { isAdminSession } from '@/lib/admin-session';
import { getAdminSecret } from '@/lib/admin-auth';
import { readStore } from '@/lib/subscriptions';
import sitemap from '../sitemap';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin dashboard',
  description: 'Swalekhani operator dashboard: subscribers, newsletter, push tests, and site health.',
  robots: { index: false, follow: false },
};

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || 'https://swalekhani.swinfosystems.tech';

/** Unsubscribe tokens are never shown in full: first 8 + last 4 chars. */
function maskToken(token: string): string {
  if (token.length <= 12) return `${token.slice(0, 4)}…`;
  return `${token.slice(0, 8)}…${token.slice(-4)}`;
}

/** Push endpoints are long URLs: show the host + a short prefix only. */
function truncateEndpoint(endpoint: string): string {
  try {
    const url = new URL(endpoint);
    const path = url.pathname + url.search;
    const shown = path.length > 28 ? `${path.slice(0, 28)}…` : path;
    return `${url.host}${shown}`;
  } catch {
    return endpoint.length > 48 ? `${endpoint.slice(0, 48)}…` : endpoint;
  }
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

type Health = {
  domainStatus: string;
  sitemapLive: string;
  sitemapCount: number;
};

async function checkHealth(): Promise<Health> {
  const entries = sitemap();
  let domainStatus = 'not checked';
  try {
    const res = await fetch(SITE_URL, {
      method: 'HEAD',
      signal: AbortSignal.timeout(8000),
    });
    domainStatus = `HTTP ${res.status}${res.ok ? ' — up' : ''}`;
  } catch {
    domainStatus = 'unreachable from this deployment';
  }
  let sitemapLive = 'not checked';
  try {
    const res = await fetch(`${SITE_URL}/sitemap.xml`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      sitemapLive = `HTTP ${res.status}`;
    } else {
      const text = await res.text();
      const liveCount = (text.match(/<url>/g) ?? []).length;
      sitemapLive = `HTTP 200 — ${liveCount} URL(s) live (source lists ${entries.length})`;
    }
  } catch {
    sitemapLive = 'unreachable from this deployment';
  }
  return { domainStatus, sitemapLive, sitemapCount: entries.length };
}

function envStatus(): { name: string; set: boolean }[] {
  return [
    { name: 'Admin secret (NEWSLETTER_ADMIN_SECRET / PUSH_TEST_ADMIN_SECRET)', set: getAdminSecret() !== undefined },
    { name: 'NEXT_PUBLIC_SUPABASE_URL', set: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) },
    { name: 'SUPABASE_SERVICE_ROLE_KEY', set: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY) },
    { name: 'SMTP_HOST', set: Boolean(process.env.SMTP_HOST) },
    { name: 'SMTP_USER', set: Boolean(process.env.SMTP_USER) },
    { name: 'SMTP_PASS', set: Boolean(process.env.SMTP_PASS) },
    { name: 'SMTP_FROM', set: Boolean(process.env.SMTP_FROM) },
    { name: 'NEXT_PUBLIC_VAPID_PUBLIC_KEY', set: Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) },
    { name: 'VAPID_PRIVATE_KEY', set: Boolean(process.env.VAPID_PRIVATE_KEY) },
    { name: 'VAPID_SUBJECT', set: Boolean(process.env.VAPID_SUBJECT) },
  ];
}

function SetBadge({ set }: { set: boolean }) {
  return set ? (
    <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800 dark:bg-green-900/40 dark:text-green-300">
      set
    </span>
  ) : (
    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
      not set
    </span>
  );
}

export default async function AdminPage() {
  const authed = await isAdminSession();
  if (!authed) {
    return <AdminLogin />;
  }

  let store: Awaited<ReturnType<typeof readStore>> | null = null;
  let storeError = '';
  try {
    store = await readStore();
  } catch (err) {
    storeError = err instanceof Error ? err.message : 'Could not read the subscriber store.';
  }

  const health = await checkHealth();
  const env = envStatus();

  const newsletter = store?.newsletter ?? [];
  const push = store?.push ?? [];
  const subscribed = newsletter.filter((r) => r.status === 'subscribed');
  const unsubscribed = newsletter.filter((r) => r.status === 'unsubscribed');

  // API-upload preview deployments leave the git env vars empty rather
  // than unset — treat an empty string as unknown, not as a blank.
  const commitSha = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || 'unknown';
  const commitMessage =
    process.env.VERCEL_GIT_COMMIT_MESSAGE?.split('\n')[0]?.slice(0, 100) || 'unknown';
  const deployEnv = process.env.VERCEL_ENV ?? 'local';
  const deployUrl = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'local';

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-slate-900 dark:text-white">
            Admin dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-white/70">
            Swalekhani — Swinfosystems LLP · {SITE_URL}
          </p>
        </div>
        <LogoutButton />
      </div>

      {storeError ? (
        <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          Subscriber store error: {storeError}
        </p>
      ) : null}

      {/* ── Counts ── */}
      <section aria-label="Counts" className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Newsletter subscribers', value: subscribed.length },
          { label: 'Unsubscribed (do-not-email)', value: unsubscribed.length },
          { label: 'Newsletter total', value: newsletter.length },
          { label: 'Push subscriptions', value: push.length },
        ].map((c) => (
          <div
            key={c.label}
            className="rounded-2xl border border-slate-900/10 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-white/5"
          >
            <p className="text-3xl font-bold text-slate-900 dark:text-white">{c.value}</p>
            <p className="mt-1 text-xs leading-snug text-slate-600 dark:text-white/70">{c.label}</p>
          </div>
        ))}
      </section>

      {/* ── Newsletter list ── */}
      <section aria-labelledby="nl-heading" className="mt-8 rounded-2xl border border-slate-900/10 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-white/5">
        <h2 id="nl-heading" className="font-heading text-lg font-semibold text-slate-900 dark:text-white">
          Newsletter subscribers
        </h2>
        {newsletter.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600 dark:text-white/70">
            No newsletter signups yet.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-900/10 text-xs uppercase tracking-wide text-slate-500 dark:border-white/10 dark:text-white/50">
                  <th className="py-2 pr-3 font-semibold">Email</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 pr-3 font-semibold">Consent date</th>
                  <th className="py-2 pr-3 font-semibold">Source</th>
                  <th className="py-2 font-semibold">Unsubscribe token (masked)</th>
                </tr>
              </thead>
              <tbody>
                {newsletter.map((r) => (
                  <tr key={r.email} className="border-b border-slate-900/5 last:border-0 dark:border-white/5">
                    <td className="py-2 pr-3 font-medium text-slate-900 dark:text-white">{r.email}</td>
                    <td className="py-2 pr-3">
                      <span
                        className={
                          r.status === 'subscribed'
                            ? 'rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800 dark:bg-green-900/40 dark:text-green-300'
                            : 'rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600 dark:bg-white/10 dark:text-white/60'
                        }
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-slate-600 dark:text-white/70">{formatDate(r.consentAt)}</td>
                    <td className="py-2 pr-3 text-slate-600 dark:text-white/70">{r.source ?? '—'}</td>
                    <td className="py-2 font-mono text-xs text-slate-600 dark:text-white/70">{maskToken(r.token)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ── Push list ── */}
      <section aria-labelledby="push-list-heading" className="mt-8 rounded-2xl border border-slate-900/10 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-white/5">
        <h2 id="push-list-heading" className="font-heading text-lg font-semibold text-slate-900 dark:text-white">
          Push subscriptions
        </h2>
        {push.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600 dark:text-white/70">
            No push subscriptions yet.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-900/10 text-xs uppercase tracking-wide text-slate-500 dark:border-white/10 dark:text-white/50">
                  <th className="py-2 pr-3 font-semibold">Subscription ID</th>
                  <th className="py-2 pr-3 font-semibold">Endpoint (truncated)</th>
                  <th className="py-2 font-semibold">Created</th>
                </tr>
              </thead>
              <tbody>
                {push.map((p) => (
                  <tr key={p.id} className="border-b border-slate-900/5 last:border-0 dark:border-white/5">
                    <td className="py-2 pr-3 font-mono text-xs font-medium text-slate-900 dark:text-white">{p.id}</td>
                    <td className="py-2 pr-3 font-mono text-xs text-slate-600 dark:text-white/70">{truncateEndpoint(p.endpoint)}</td>
                    <td className="py-2 text-slate-600 dark:text-white/70">{formatDate(p.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-slate-500 dark:text-white/50">
          Push keys (p256dh / auth) are never shown here — only the ID and a
          truncated endpoint. The full endpoint stays server-side.
        </p>
      </section>

      {/* ── Composer + push test ── */}
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <NewsletterComposer subscribedCount={subscribed.length} />
        <PushTester ids={push.map((p) => p.id)} />
      </div>

      {/* ── Site health ── */}
      <section aria-labelledby="health-heading" className="mt-8 rounded-2xl border border-slate-900/10 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-white/5">
        <h2 id="health-heading" className="font-heading text-lg font-semibold text-slate-900 dark:text-white">
          Site health
        </h2>
        <dl className="mt-4 space-y-3 text-sm">
          <div className="flex flex-wrap justify-between gap-2">
            <dt className="font-semibold text-slate-900 dark:text-white">Canonical domain</dt>
            <dd className="text-slate-600 dark:text-white/70">
              {SITE_URL} — {health.domainStatus}
            </dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <dt className="font-semibold text-slate-900 dark:text-white">Sitemap</dt>
            <dd className="text-slate-600 dark:text-white/70">
              {health.sitemapCount} URLs in source · {health.sitemapLive}
            </dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <dt className="font-semibold text-slate-900 dark:text-white">This deployment</dt>
            <dd className="text-slate-600 dark:text-white/70">
              {deployEnv} · {deployUrl}
            </dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <dt className="font-semibold text-slate-900 dark:text-white">Last commit</dt>
            <dd className="font-mono text-xs text-slate-600 dark:text-white/70">
              {commitSha} — {commitMessage}
            </dd>
          </div>
        </dl>
        <h3 className="mt-6 font-heading text-base font-semibold text-slate-900 dark:text-white">
          Environment (names + set / not set only)
        </h3>
        <ul className="mt-3 space-y-2 text-sm">
          {env.map((e) => (
            <li key={e.name} className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-slate-700 dark:text-white/80">{e.name}</span>
              <SetBadge set={e.set} />
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs leading-relaxed text-slate-500 dark:text-white/50">
          Contact: advsanket01@gmail.com · Swinfosystems LLP. Admin pages are
          excluded from the sitemap and set to noindex, nofollow.
        </p>
      </section>
    </main>
  );
}
