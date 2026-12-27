'use client';

/** Analytics (Phase 3, redesigned batch B 2026-12-16): real usage
 *  only — every number comes from cd_usage_events, cd_email_sends,
 *  cd_campaigns, cd_databases or cd_templates. No invented metrics:
 *  templates have no usage counter, so they are shown as "recently
 *  updated", never as "most used". */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { emailStatsFromCounts, getDashboardClient, resolveWorkspace, deptAllowed } from '@/lib/dashboard/client';
import styles from '../dashboard.module.css';
import { SectionScene, Mascot } from '../mascot';
import {
  IconChart, IconPrinter, IconSend, IconPaperPlane, IconUsers,
  IconDatabase, IconLayers, IconCheck, IconAlert, IconSparkles,
} from '../icons';
import { BrandLogo } from '../logo';
import { humanError, useMessageToasts } from '../ui';
import { fmtDate, fmtDateTime, relTime, statusPill, peopleLabel, humanSendError } from '../format';

interface SendRow {
  campaign_id: string | null;
  recipient_email: string;
  recipient_name: string;
  subject: string;
  status: string;
  error: string;
  created_at: string;
}
interface CampaignRow {
  id: string;
  name: string;
  status: string;
  recipient_count: number;
  created_at: string;
  updated_at: string;
}
interface DbRowLite {
  id: string;
  name: string;
  row_count: number;
  columns: unknown[];
  source: string;
  updated_at: string;
}
interface TemplateRow {
  id: string;
  name: string;
  category: string;
  lang: string;
  updated_at: string;
}

interface Stats {
  printed: number;
  downloaded: number;
  emailsSent: number;
  emailsFailed: number;
  emailsOther: number;
  emailsTotal: number;
  campaigns: CampaignRow[];
  databases: DbRowLite[];
  people: number;
  imports: number;
  templates: TemplateRow[];
  recent: { kind: string; count: number; created_at: string }[];
  emailLog: SendRow[];
  sends: SendRow[];
  last14: { day: string; date: string; sent: number; failed: number }[];
  events: { kind: string; count: number; created_at: string }[];
}

const KIND_LABEL: Record<string, string> = {
  letters_printed: 'Letters printed',
  letters_downloaded: 'Letters downloaded',
  emails_sent: 'Emails sent',
  campaign_created: 'Campaign created',
  database_imported: 'Database imported',
  template_saved: 'Template saved',
};

export default function AnalyticsPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loadError, setLoadError] = useState('');
  useMessageToasts(loadError);

  useEffect(() => {
    (async () => {
     try {
      const supabase = getDashboardClient();
      const ws = await resolveWorkspace();
      const ownerId = ws?.ownerId ?? '';
      const [eventsRes, sendsRes, sentCount, failedCount, totalCount, campsRes, dbsRes, tplRes] =
        await Promise.all([
          supabase
            .from('cd_usage_events')
            .select('kind,count,created_at')
            .eq('user_id', ownerId)
            .order('created_at', { ascending: false })
            .limit(2000),
          supabase
            .from('cd_email_sends')
            .select('campaign_id,recipient_email,recipient_name,subject,status,error,created_at')
            .eq('user_id', ownerId)
            .order('created_at', { ascending: false })
            .limit(1000),
          supabase
            .from('cd_email_sends')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', ownerId)
            .eq('status', 'sent'),
          supabase
            .from('cd_email_sends')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', ownerId)
            .eq('status', 'failed'),
          supabase
            .from('cd_email_sends')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', ownerId),
          supabase
            .from('cd_campaigns')
            .select('id,name,status,recipient_count,department,created_at,updated_at')
            .eq('user_id', ownerId)
            .order('updated_at', { ascending: false }),
          supabase
            .from('cd_databases')
            .select('id,name,row_count,columns,source,department,updated_at')
            .eq('user_id', ownerId)
            .order('row_count', { ascending: false }),
          supabase
            .from('cd_templates')
            .select('id,name,category,lang,updated_at')
            .eq('owner_id', ownerId)
            .order('updated_at', { ascending: false })
            .limit(6),
        ]);
      const firstError = [eventsRes, sendsRes, sentCount, failedCount, totalCount, campsRes, dbsRes, tplRes].find((r) => r.error)?.error;
      if (firstError) setLoadError(humanError(firstError, 'Could not load analytics. Numbers below may be incomplete — please retry.'));
      const ev = (eventsRes.data as Stats['events']) ?? [];
      const sends = (sendsRes.data as SendRow[]) ?? [];
      const sum = (kind: string) =>
        ev.filter((e) => e.kind === kind).reduce((n, e) => n + Math.max(0, Math.trunc(Number(e.count) || 0)), 0);
      const dbRows = ((dbsRes.data as (DbRowLite & { department?: string })[]) ?? []).filter((x) => deptAllowed(ws, x.department));
      setStats({
        printed: sum('letters_printed'),
        downloaded: sum('letters_downloaded'),
        // Shared definitions (client.ts): sent / failed / other /
        // total. Scope here = YOUR account, all time, exact counts.
        // Super Admin shows the same definitions for ALL accounts,
        // so its totals are bigger — that is scope, not a mismatch.
        ...(() => {
          const e = emailStatsFromCounts(
            sentCount.count ?? sends.filter((x) => x.status === 'sent').length,
            failedCount.count ?? sends.filter((x) => x.status === 'failed').length,
            totalCount.count ?? sends.length
          );
          return { emailsSent: e.sent, emailsFailed: e.failed, emailsOther: e.other, emailsTotal: e.total };
        })(),
        campaigns: ((campsRes.data as (CampaignRow & { department?: string })[]) ?? []).filter((x) => deptAllowed(ws, x.department)),
        databases: dbRows,
        people: dbRows.reduce((n, d) => n + (d.row_count || 0), 0),
        imports: sum('database_imported'),
        templates: (tplRes.data as TemplateRow[]) ?? [],
        recent: ev.slice(0, 12),
        emailLog: sends.slice(0, 30),
        sends,
        events: ev,
        last14: Array.from({ length: 14 }, (_, i) => {
          const d = new Date();
          d.setDate(d.getDate() - (13 - i));
          const key = d.toLocaleDateString('en-CA');
          const daySends = sends.filter(
            (s) => new Date(s.created_at).toLocaleDateString('en-CA') === key
          );
          return {
            day: d.toLocaleDateString('en-IN', { weekday: 'narrow' }),
            date: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
            sent: daySends.filter((s) => s.status === 'sent').length,
            failed: daySends.filter((s) => s.status === 'failed').length,
          };
        }),
      });
     } catch (err) {
      setLoadError(humanError(err, 'Could not load analytics. Please retry.'));
      setStats({
        printed: 0, downloaded: 0, emailsSent: 0, emailsFailed: 0, emailsOther: 0, emailsTotal: 0,
        campaigns: [], databases: [], people: 0, imports: 0,
        templates: [], recent: [], emailLog: [], sends: [], events: [], last14: [],
      });
     }
    })();
  }, []);

  if (!stats)
    return (
      <>
        <h1 className={styles.h1}>Analytics</h1>
        <p className={styles.sub}>Your Creative Director usage at a glance.</p>
        <div className={styles.skeleton} aria-busy="true" aria-label="Loading analytics" />
      </>
    );

  const emailStats = emailStatsFromCounts(stats.emailsSent, stats.emailsFailed, stats.emailsTotal);
  const totalEmails = emailStats.total;
  const finishedEmails = emailStats.sent + emailStats.failed;
  const successRate = emailStats.rate;
  const lettersOut = stats.printed + stats.downloaded;
  const nothingYet =
    lettersOut === 0 && totalEmails === 0 && stats.campaigns.length === 0 && stats.databases.length === 0;

  // Per-campaign email bars (real sends grouped by campaign).
  const byCampaign = new Map<string, { sent: number; failed: number; other: number }>();
  for (const s of stats.sends) {
    if (!s.campaign_id) continue;
    const cur = byCampaign.get(s.campaign_id) ?? { sent: 0, failed: 0, other: 0 };
    if (s.status === 'sent') cur.sent++;
    else if (s.status === 'failed') cur.failed++;
    else cur.other++;
    byCampaign.set(s.campaign_id, cur);
  }
  const campaignBars = stats.campaigns
    .map((c) => ({ campaign: c, ...(byCampaign.get(c.id) ?? { sent: 0, failed: 0, other: 0 }) }))
    .filter((c) => c.sent + c.failed + c.other > 0)
    .sort((a, b) => b.sent + b.failed + b.other - (a.sent + a.failed + a.other))
    .slice(0, 8);
  const campaignPeak = Math.max(1, ...campaignBars.map((c) => c.sent + c.failed + c.other));
  const dayPeak = Math.max(1, ...stats.last14.map((d) => d.sent + d.failed));

  // Insights — only statements the data actually supports.
  const insights: { icon: typeof IconCheck; text: string }[] = [];
  if (successRate !== null)
    insights.push({
      icon: successRate >= 95 ? IconCheck : IconAlert,
      text:
        successRate >= 95
          ? `Delivery is healthy: ${successRate}% of ${finishedEmails.toLocaleString('en-IN')} finished emails (your account, all time) were sent successfully.`
          : `Delivery needs a look: ${stats.emailsFailed} of ${finishedEmails.toLocaleString('en-IN')} finished emails failed (${successRate}% sent, your account, all time). Check the email log below for the errors.`,
    });
  const bestDay = [...stats.last14].sort((a, b) => b.sent - a.sent)[0];
  if (bestDay && bestDay.sent > 0)
    insights.push({
      icon: IconSend,
      text: `Busiest email day in the last 14 days: ${bestDay.date} with ${bestDay.sent} email${bestDay.sent === 1 ? '' : 's'} sent.`,
    });
  if (campaignBars.length)
    insights.push({
      icon: IconPaperPlane,
      text: `Most-emailed campaign: “${campaignBars[0].campaign.name}” (${campaignBars[0].sent} sent${campaignBars[0].failed ? `, ${campaignBars[0].failed} failed` : ''}${campaignBars[0].other ? `, ${campaignBars[0].other} other status` : ''}).`,
    });
  if (stats.databases.length)
    insights.push({
      icon: IconDatabase,
      text: `Largest database: “${stats.databases[0].name}” with ${peopleLabel(stats.databases[0].row_count)}. ${peopleLabel(stats.people)} across ${stats.databases.length} database${stats.databases.length === 1 ? '' : 's'} in total.`,
    });
  const thisMonth = stats.campaigns.filter((c) => {
    const d = new Date(c.created_at);
    const now = new Date();
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).length;
  if (stats.campaigns.length)
    insights.push({
      icon: IconChart,
      text: `${thisMonth} campaign${thisMonth === 1 ? '' : 's'} created this month, ${stats.campaigns.length} in total. Letters output so far: ${lettersOut.toLocaleString('en-IN')} (${stats.printed.toLocaleString('en-IN')} printed, ${stats.downloaded.toLocaleString('en-IN')} downloaded).`,
    });

  const pct = (part: number, whole: number) =>
    whole > 0 ? Math.max(0, Math.min(100, Math.round((part / whole) * 100))) : 0;
  const statCards = [
    {
      label: 'Letters output (print/PDF)', value: lettersOut,
      sub: `${stats.printed.toLocaleString('en-IN')} printed · ${stats.downloaded.toLocaleString('en-IN')} PDF`,
      Icon: IconPrinter, tile: styles.iconOrange,
      a: '#f26a36', b: '#ea580c',
      bar: pct(stats.printed, lettersOut),
      barLeft: lettersOut ? `${pct(stats.printed, lettersOut)}% printed` : 'No letters yet',
      barRight: lettersOut ? `${pct(stats.downloaded, lettersOut)}% PDF` : 'Print or download',
    },
    {
      label: 'Emails sent (your account)', value: stats.emailsSent,
      sub: successRate === null ? 'No finished emails yet' : `${successRate}% of finished emails sent · all time`,
      Icon: IconSend, tile: styles.iconTeal,
      a: '#0f766e', b: '#14b8a6',
      bar: successRate ?? 0,
      barLeft: totalEmails ? `${stats.emailsSent.toLocaleString('en-IN')} sent` : 'Send first campaign',
      barRight: totalEmails ? `${stats.emailsFailed.toLocaleString('en-IN')} failed${stats.emailsOther ? ` · ${stats.emailsOther} other` : ''}` : 'Own SMTP',
    },
    {
      label: 'Campaigns', value: stats.campaigns.length,
      sub: `${thisMonth} created this month`,
      Icon: IconPaperPlane, tile: styles.iconIndigo,
      a: '#6366f1', b: '#8b5cf6',
      bar: pct(thisMonth, stats.campaigns.length),
      barLeft: stats.campaigns.length ? `${pct(thisMonth, stats.campaigns.length)}% this month` : 'No campaigns yet',
      barRight: `${stats.campaigns.length} total`,
    },
    {
      label: `People · ${stats.databases.length} database${stats.databases.length === 1 ? '' : 's'}`, value: stats.people,
      sub: `${stats.imports} import${stats.imports === 1 ? '' : 's'} recorded`,
      Icon: IconUsers, tile: styles.iconRose,
      a: '#e11d63', b: '#f43f5e',
      bar: stats.databases.length
        ? pct(stats.databases[0]?.row_count ?? 0, stats.people)
        : 0,
      barLeft: stats.databases.length
        ? `Largest: ${stats.databases[0].name}`
        : 'Import a database',
      barRight: stats.databases.length
        ? peopleLabel(stats.databases[0]?.row_count ?? 0)
        : 'CSV · Excel · Sheet',
    },
  ];

  // Delivery donut geometry.
  const R = 52;
  const CIRC = 2 * Math.PI * R;
  const sentFrac = totalEmails ? stats.emailsSent / totalEmails : 0;

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 'min(280px, 100%)' }}>
        <h1 className={styles.h1}>Analytics</h1>
        <p className={styles.sub}>Your Creative Director usage at a glance — real numbers from your own account only, all time. (Super Admin shows all accounts together, so its totals are larger.)</p>
        </div>
        <SectionScene scene="analytics" />
      </div>
      {loadError && (
        <div className={styles.error} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ flex: 1 }}>{loadError}</span>
          <button type="button" className={styles.btnGhost} onClick={() => window.location.reload()}>Retry</button>
        </div>
      )}

      <div className={styles.analyticsRow}>
        {statCards.map((c) => (
          <div
            key={c.label}
            className={`${styles.card} ${styles.analyticsBox}`}
            style={{ ['--box-a' as string]: c.a, ['--box-b' as string]: c.b }}
          >
            <div className={styles.analyticsBoxTop}>
              <div className={`${styles.iconBadge} ${c.tile}`}>
                <c.Icon size={21} />
              </div>
              <div className={styles.analyticsBoxLabel}>{c.label}</div>
            </div>
            <div className={styles.analyticsBoxValue}>{c.value.toLocaleString('en-IN')}</div>
            <div className={styles.analyticsBoxSub}>{c.sub}</div>
            <div
              className={styles.analyticsBar}
              role="img"
              aria-label={`${c.barLeft}, ${c.barRight}`}
            >
              <span
                style={{
                  width: `${c.bar}%`,
                  background: `linear-gradient(90deg, ${c.a}, ${c.b})`,
                }}
              />
            </div>
            <div className={styles.analyticsBarNote}>
              <span style={{ overflowWrap: 'anywhere' }}>{c.barLeft}</span>
              <span style={{ whiteSpace: 'nowrap' }}>{c.barRight}</span>
            </div>
          </div>
        ))}
      </div>

      {nothingYet && !loadError && (
        <div className={`${styles.card} ${styles.emptyState}`} style={{ marginTop: 16 }}>
          <Mascot pose="thinking" height={120} />
          <p style={{ margin: '10px 0 14px' }}>
            Nothing to analyse yet. Import a database and send your first campaign —
            charts and insights will grow from your real activity.
          </p>
          <Link href="/dashboard/databases" className={styles.btn}>
            <IconDatabase size={16} /> Import a database
          </Link>
        </div>
      )}

      {!nothingYet && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(300px,100%),1fr))', gap: 16, marginTop: 16 }}>
            <div className={styles.card}>
              <h3 style={{ marginTop: 0 }}>
                <IconSend size={17} /> Emails — last 14 days
              </h3>
              {stats.last14.every((d) => d.sent + d.failed === 0) ? (
                <div className={styles.emptyState} style={{ padding: '14px 10px' }}>
                  <BrandLogo size={64} />
                  <p style={{ margin: '8px 0 0' }}>No emails in the last 14 days.</p>
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'flex-end', height: 130 }}>
                    {stats.last14.map((d, i) => {
                      const total = d.sent + d.failed;
                      return (
                        <div key={i} style={{ flex: 1, textAlign: 'center', minWidth: 0 }} title={`${d.date}: ${d.sent} sent, ${d.failed} failed`}>
                          <div style={{ fontSize: 11, fontWeight: 700, marginBottom: 4 }}>{total || ''}</div>
                          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', height: 84 }}>
                            {d.failed > 0 && (
                              <div style={{ height: Math.max(4, (d.failed / dayPeak) * 84), background: '#dc2626', borderRadius: '6px 6px 0 0' }} />
                            )}
                            <div
                              style={{
                                height: total ? Math.max(5, (d.sent / dayPeak) * 84) : 6,
                                borderRadius: d.failed ? '0 0 6px 6px' : 6,
                                background: total
                                  ? 'linear-gradient(180deg,#f26a36,#ea580c)'
                                  : 'repeating-linear-gradient(45deg,var(--cd-border) 0 5px,var(--cd-surface-2) 5px 10px)',
                              }}
                            />
                          </div>
                          <div className={styles.muted} style={{ fontSize: 11, marginTop: 5 }}>{d.day}</div>
                        </div>
                      );
                    })}
                  </div>
                  <p className={styles.muted} style={{ marginBottom: 0, display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                    <span><span className={styles.legendDot} style={{ background: '#ea580c' }} /> Sent</span>
                    <span><span className={styles.legendDot} style={{ background: '#dc2626' }} /> Failed</span>
                  </p>
                </>
              )}
            </div>

            <div className={styles.card}>
              <h3 style={{ marginTop: 0 }}>
                <IconCheck size={17} /> Delivery success
              </h3>
              {totalEmails === 0 ? (
                <div className={styles.emptyState} style={{ padding: '14px 10px' }}>
                  <BrandLogo size={64} />
                  <p style={{ margin: '8px 0 0' }}>No emails sent yet — delivery rate will appear here.</p>
                </div>
              ) : (
                <div className={styles.donutWrap}>
                  <svg width="132" height="132" viewBox="0 0 132 132" role="img" aria-label={`${successRate}% of emails sent successfully`}>
                    <circle cx="66" cy="66" r={R} fill="none" stroke="#fee2e2" strokeWidth="15" />
                    <circle
                      cx="66" cy="66" r={R} fill="none"
                      stroke="url(#cdDonutGrad)" strokeWidth="15" strokeLinecap="round"
                      strokeDasharray={`${sentFrac * CIRC} ${CIRC}`}
                      transform="rotate(-90 66 66)"
                    />
                    <defs>
                      <linearGradient id="cdDonutGrad" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#f26a36" />
                        <stop offset="100%" stopColor="#ea7c28" />
                      </linearGradient>
                    </defs>
                    <text x="66" y="64" textAnchor="middle" fontSize="25" fontWeight="800" fill="currentColor">
                      {successRate}%
                    </text>
                    <text x="66" y="84" textAnchor="middle" fontSize="11" fill="currentColor" opacity="0.6">
                      of finished sent
                    </text>
                  </svg>
                  <div style={{ display: 'grid', gap: 10, fontSize: 14 }}>
                    <span>
                      <span className={styles.legendDot} style={{ background: '#ea580c' }} />{' '}
                      <strong>{stats.emailsSent.toLocaleString('en-IN')}</strong> sent
                    </span>
                    <span>
                      <span className={styles.legendDot} style={{ background: '#dc2626' }} />{' '}
                      <strong>{stats.emailsFailed.toLocaleString('en-IN')}</strong> failed
                    </span>
                    {stats.emailsOther > 0 && (
                      <span>
                        <span className={styles.legendDot} style={{ background: '#94a3b8' }} />{' '}
                        <strong>{stats.emailsOther.toLocaleString('en-IN')}</strong> other status
                      </span>
                    )}
                    <span className={styles.muted}>
                      {totalEmails.toLocaleString('en-IN')} email rows in total — your account, all time.
                      Delivery % = sent ÷ (sent + failed); other-status rows are not in the %.
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(300px,100%),1fr))', gap: 16, marginTop: 16 }}>
            <div className={styles.card}>
              <h3 style={{ marginTop: 0 }}>
                <IconPaperPlane size={17} /> Emails per campaign
              </h3>
              {campaignBars.length === 0 ? (
                <div className={styles.emptyState} style={{ padding: '14px 10px' }}>
                  <BrandLogo size={64} />
                  <p style={{ margin: '8px 0 0' }}>No campaign emails yet.</p>
                </div>
              ) : (
                campaignBars.map(({ campaign, sent, failed, other }) => (
                  <div key={campaign.id} className={styles.barRow}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 13.5, marginBottom: 5 }}>
                      <span style={{ overflowWrap: 'anywhere' }}>{campaign.name}</span>
                      <strong style={{ whiteSpace: 'nowrap' }}>
                        {sent} sent{failed ? ` · ${failed} failed` : ''}{other ? ` · ${other} other` : ''}
                      </strong>
                    </div>
                    <div className={styles.barTrack} style={{ display: 'flex' }}>
                      <div
                        className={styles.barFill}
                        style={{
                          width: `${(sent / campaignPeak) * 100}%`,
                          background: 'linear-gradient(90deg,#f26a36,#ea7c28)',
                          borderRadius: failed ? '99px 0 0 99px' : 99,
                        }}
                      />
                      {failed > 0 && (
                        <div
                          className={styles.barFill}
                          style={{ width: `${(failed / campaignPeak) * 100}%`, background: '#dc2626', borderRadius: '0 99px 99px 0' }}
                        />
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className={styles.card}>
              <h3 style={{ marginTop: 0 }}>
                <IconSparkles size={17} /> Insights
              </h3>
              {insights.length === 0 ? (
                <div className={styles.emptyState} style={{ padding: '14px 10px' }}>
                  <BrandLogo size={64} />
                  <p style={{ margin: '8px 0 0' }}>Insights appear as you send letters and emails.</p>
                </div>
              ) : (
                insights.map((ins, i) => (
                  <div key={i} className={styles.insightRow}>
                    <span className={`${styles.iconBadge} ${styles.iconOrange}`} style={{ width: 36, height: 36, borderRadius: 12, marginBottom: 0, flexShrink: 0 }}>
                      <ins.icon size={17} />
                    </span>
                    <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55 }}>{ins.text}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(300px,100%),1fr))', gap: 16, marginTop: 16 }}>
            <div className={styles.card}>
              <h3 style={{ marginTop: 0 }}>
                <IconDatabase size={17} /> Top databases
              </h3>
              {stats.databases.length === 0 ? (
                <div className={styles.emptyState} style={{ padding: '14px 10px' }}>
                  <BrandLogo size={64} />
                  <p style={{ margin: '8px 0 0' }}>No databases yet.</p>
                </div>
              ) : (
                stats.databases.slice(0, 6).map((d) => (
                  <div key={d.id} className={styles.barRow}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 13.5, marginBottom: 5 }}>
                      <span style={{ overflowWrap: 'anywhere' }}>
                        {d.name}{' '}
                        <span className={`${styles.pill} ${styles.pillNeutral}`}>{d.source.toUpperCase()}</span>
                      </span>
                      <strong style={{ whiteSpace: 'nowrap' }}>{peopleLabel(d.row_count)}</strong>
                    </div>
                    <div className={styles.barTrack}>
                      <div
                        className={styles.barFill}
                        style={{
                          width: `${Math.max(3, (d.row_count / Math.max(1, stats.databases[0].row_count)) * 100)}%`,
                          background: 'linear-gradient(90deg,#0f766e,#115e59)',
                        }}
                      />
                    </div>
                    <div className={styles.muted} style={{ fontSize: 11.5, marginTop: 4 }}>
                      {Array.isArray(d.columns) ? d.columns.length : 0} columns · updated {relTime(d.updated_at)}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className={styles.card}>
              <h3 style={{ marginTop: 0 }}>
                <IconLayers size={17} /> Templates library
              </h3>
              {stats.templates.length === 0 ? (
                <div className={styles.emptyState} style={{ padding: '14px 10px' }}>
                  <BrandLogo size={64} />
                  <p style={{ margin: '8px 0 0' }}>
                    No saved templates yet — save a letter as a template in Create Campaign.
                  </p>
                </div>
              ) : (
                <>
                  {stats.templates.map((t) => (
                    <div key={t.id} className={styles.insightRow}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <strong style={{ fontSize: 14, overflowWrap: 'anywhere' }}>{t.name}</strong>
                        <div className={styles.muted} style={{ fontSize: 12 }}>
                          {t.category} · {t.lang.toUpperCase()} · updated {fmtDate(t.updated_at)}
                        </div>
                      </div>
                      <Link href="/dashboard/templates" className={`${styles.btnGhost} ${styles.btnSmall}`}>
                        Open
                      </Link>
                    </div>
                  ))}
                  <p className={styles.muted} style={{ marginBottom: 0, fontSize: 12 }}>
                    Recently updated templates. (Template usage is not tracked yet, so no
                    “most used” ranking is shown.)
                  </p>
                </>
              )}
            </div>
          </div>

          <div className={styles.card} style={{ marginTop: 16 }}>
            <h3 style={{ marginTop: 0 }}>
              <IconChart size={17} /> Recent activity
            </h3>
            {stats.recent.length === 0 ? (
              <div className={styles.emptyState} style={{ padding: '14px 10px' }}>
                <BrandLogo size={64} />
                <p style={{ margin: '8px 0 0' }}>No activity yet — create your first campaign.</p>
              </div>
            ) : (
              <div className={styles.timeline}>
                {stats.recent.map((r, i) => (
                  <div key={i} className={styles.timelineRow}>
                    <span className={styles.timelineIcon}>
                      <IconChart size={17} />
                    </span>
                    <div>
                      <strong style={{ fontSize: 14 }}>
                        {KIND_LABEL[r.kind] || r.kind}
                        {r.count > 1 ? ` × ${r.count.toLocaleString('en-IN')}` : ''}
                      </strong>
                      <div className={styles.muted} style={{ fontSize: 12.5 }}>
                        {relTime(r.created_at)} · {fmtDateTime(r.created_at)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={styles.card} style={{ marginTop: 16 }}>
            <h3 style={{ marginTop: 0 }}>
              <IconSend size={17} /> Email log — every send, saved
            </h3>
            {stats.emailLog.length === 0 ? (
              <div className={styles.emptyState} style={{ padding: '14px 10px' }}>
                <BrandLogo size={64} />
                <p style={{ margin: '8px 0 0' }}>
                  No emails sent yet. Every campaign email will be logged here with time and status.
                </p>
              </div>
            ) : (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr><th>Time</th><th>To</th><th>Subject</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {stats.emailLog.map((log, i) => (
                      <tr key={i}>
                        <td style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(log.created_at)}</td>
                        <td>{log.recipient_name ? `${log.recipient_name} <${log.recipient_email}>` : log.recipient_email}</td>
                        <td>{log.subject || '—'}</td>
                        <td>
                          <span
                            className={`${styles.pill} ${styles[statusPill(log.status)]}`}
                            title={log.error ? humanSendError(log.error) : ''}
                          >
                            {log.status === 'sent' ? 'Sent' : 'Failed'}
                          </span>
                          {log.status !== 'sent' && log.error ? (
                            <div className={styles.muted} style={{ fontSize: 11.5, whiteSpace: 'normal' }}>{humanSendError(log.error)}</div>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}
