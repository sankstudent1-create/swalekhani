'use client';

/**
 * Autopay manage card (2026-12-23, Sanket's ask): current
 * subscription status, amount, next charge date and a Cancel
 * autopay button — used on the Plan page and in Profile so the
 * user is never trapped by "already have an active autopay".
 *
 * Data: GET /api/payments/history (caller's subscription +
 * payments, scoped server-side to the signed-in user).
 * Cancel: POST /api/payments/cancel-subscription with
 * cancelAtPeriodEnd=true — Razorpay stops future charges and
 * the plan stays active until the current period ends.
 */
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { dashboardApi, planById } from '@/lib/dashboard/client';
import styles from './dashboard.module.css';
import { ConfirmDialog, humanError, toast, type ConfirmRequest } from './ui';
import { Mascot } from './mascot';
import { IconCheck, IconClock, IconCrown, IconRefresh, IconX } from './icons';
import { fmtDate } from './format';

export interface SubscriptionRow {
  razorpay_subscription_id: string;
  kind?: string | null;
  addon_type?: string | null;
  addon_qty?: number | null;
  plan_id: string | null;
  extra_branches: number | null;
  extra_users: number | null;
  amount_paise: number | null;
  amount_inr?: number;
  currency: string | null;
  status: string | null;
  current_start: string | null;
  current_end: string | null;
  charge_at: string | null;
  cancel_at_period_end: boolean | null;
  created_at: string | null;
}

export interface PaymentRow {
  id: string;
  kind: string | null;
  addon_type?: string | null;
  addon_qty?: number | null;
  plan_id: string | null;
  months: number | null;
  letter_packs: number | null;
  amount_paise: number | null;
  amount_inr?: number;
  status: string | null;
  method: string | null;
  razorpay_payment_id: string | null;
  razorpay_subscription_id: string | null;
  created_at: string | null;
}

interface HistoryResponse {
  configured: boolean;
  mode: 'test' | 'live' | 'unknown' | null;
  migrated: boolean;
  payments: PaymentRow[];
  subscription: SubscriptionRow | null;
  subscriptions?: SubscriptionRow[];
  profile?: { plan: string | null; plan_expires_at: string | null } | null;
}

const LIVE_STATUSES = ['created', 'authenticated', 'active', 'pending', 'halted', 'paused'];

const STATUS_LABEL: Record<string, string> = {
  created: 'Authorisation pending',
  authenticated: 'Autopay authorised',
  active: 'Autopay active',
  pending: 'Payment retrying',
  halted: 'Autopay paused — payment failed',
  paused: 'Autopay paused',
  cancelled: 'Autopay cancelled',
  completed: 'Autopay completed',
  expired: 'Autopay expired',
};

function statusPillClass(status: string, cancelAtPeriodEnd: boolean): string {
  if (cancelAtPeriodEnd && LIVE_STATUSES.includes(status)) return styles.pillWarning;
  if (status === 'active' || status === 'authenticated') return styles.pillSuccess;
  if (status === 'halted') return styles.pillDanger;
  if (status === 'created' || status === 'pending' || status === 'paused')
    return styles.pillWarning;
  return styles.pillNeutral;
}

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

export function SubscriptionManage({
  showHistory = false,
  showPlanLink = false,
  onChanged,
}: {
  /** Also list recent payments under the subscription summary. */
  showHistory?: boolean;
  /** Show a "Manage plan" link (Profile page). */
  showPlanLink?: boolean;
  /** Called after a successful cancel so the parent can reload. */
  onChanged?: () => void;
}) {
  const [data, setData] = useState<HistoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [cancelling, setCancelling] = useState('');
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await dashboardApi<HistoryResponse>('/api/payments/history');
      setData(res);
      setLoadError('');
    } catch (err) {
      setLoadError(humanError(err, 'Could not load your autopay details.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const sub = data?.subscription ?? null;
  const status = (sub?.status || '').toLowerCase();
  const cancelAtPeriodEnd = Boolean(sub?.cancel_at_period_end);
  const isLive = LIVE_STATUSES.includes(status);
  const canCancel = Boolean(sub) && isLive && !cancelAtPeriodEnd;
  const amountInr = sub
    ? sub.amount_inr ?? Math.round(Number(sub.amount_paise || 0) / 100)
    : 0;
  const planName = sub?.plan_id ? planById(sub.plan_id).name : 'Paid';
  const nextCharge = cancelAtPeriodEnd || !isLive ? null : sub?.charge_at || sub?.current_end;
  const periodEnd = sub?.current_end || data?.profile?.plan_expires_at || null;

  function askCancel() {
    if (!sub) return;
    setConfirm({
      title: 'Cancel autopay?',
      body:
        `Future ${inr(amountInr)}/month charges will stop. ` +
        (periodEnd
          ? `Your ${planName} plan stays active until ${fmtDate(periodEnd)} — nothing is lost today. `
          : `Your ${planName} plan stays active until the current period ends. `) +
        'You can subscribe again any time from the Plan page.',
      confirmLabel: 'Yes, cancel autopay',
      danger: true,
      onConfirm: async () => {
        setCancelling(sub.razorpay_subscription_id);
        try {
          const res = await dashboardApi<{
            ok: boolean;
            message?: string;
            currentEnd?: string | null;
          }>('/api/payments/cancel-subscription', {
            method: 'POST',
            body: JSON.stringify({
              subscriptionId: sub.razorpay_subscription_id,
              cancelAtPeriodEnd: true,
            }),
          });
          toast(
            res.message ||
              'Autopay cancelled. Your plan stays active until the current period ends.'
          );
          await load();
          onChanged?.();
        } catch (err) {
          toast(humanError(err, 'Could not cancel autopay. Please try again.'), true);
        } finally {
          setCancelling('');
        }
      },
    });
  }

  const addonSubs = (data?.subscriptions ?? []).filter(
    (r) => r.kind === 'addon'
  );

  function askCancelAddon(addon: SubscriptionRow) {
    const qty = addon.addon_qty || addon.extra_branches || addon.extra_users || 0;
    const noun = addon.addon_type === 'user' ? 'extra user' : 'extra branch';
    const amt = addon.amount_inr ?? Math.round(Number(addon.amount_paise || 0) / 100);
    setConfirm({
      title: 'Cancel this add-on autopay?',
      body:
        `Future ${inr(amt)}/month charges for ${qty} ${noun}${qty === 1 ? '' : addon.addon_type === 'user' ? 's' : 'es'} will stop. ` +
        (addon.current_end
          ? `They stay active until ${fmtDate(addon.current_end)}. `
          : 'They stay active until the current period ends. ') +
        'Your base plan is not changed.',
      confirmLabel: 'Yes, cancel add-on',
      danger: true,
      onConfirm: async () => {
        setCancelling(addon.razorpay_subscription_id);
        try {
          const res = await dashboardApi<{ message?: string }>(
            '/api/payments/cancel-subscription',
            {
              method: 'POST',
              body: JSON.stringify({
                subscriptionId: addon.razorpay_subscription_id,
                cancelAtPeriodEnd: true,
              }),
            }
          );
          toast(res.message || 'Add-on autopay cancelled.');
          await load();
          onChanged?.();
        } catch (err) {
          toast(humanError(err, 'Could not cancel this add-on.'), true);
        } finally {
          setCancelling('');
        }
      },
    });
  }

  const payments = (data?.payments ?? []).slice(0, 10);

  return (
    <div>
      {loading ? (
        <div className={styles.skeleton} style={{ height: 120 }} aria-label="Loading autopay details" />
      ) : loadError ? (
        <div className={styles.error} role="alert">
          {loadError}{' '}
          <button type="button" className={`${styles.btnGhost} ${styles.btnSmall}`} onClick={() => void load()}>
            <IconRefresh size={14} /> Retry
          </button>
        </div>
      ) : !sub ? (
        <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
          <Mascot pose="thinking" height={72} alt="" />
          <div style={{ flex: 1, minWidth: 'min(220px, 100%)' }}>
            <strong>No autopay subscription</strong>
            <p className={styles.muted} style={{ margin: '4px 0 0', fontSize: 13.5, lineHeight: 1.55 }}>
              You are not on monthly autopay. Subscribe from the Plan page, or pay once —
              either way, nothing is charged without your action.
            </p>
          </div>
          {showPlanLink && (
            <Link href="/dashboard/plan" className={styles.btn}>
              <IconCrown size={16} /> View plans
            </Link>
          )}
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <Mascot
              pose={isLive && !cancelAtPeriodEnd ? 'success' : 'notice'}
              height={76}
              alt=""
            />
            <div style={{ flex: 1, minWidth: 'min(240px, 100%)' }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <strong style={{ fontSize: 17 }}>
                  {planName} plan · {inr(amountInr)}/month
                </strong>
                <span className={`${styles.pill} ${statusPillClass(status, cancelAtPeriodEnd)}`}>
                  {cancelAtPeriodEnd && isLive
                    ? 'Cancels at period end'
                    : STATUS_LABEL[status] || status || 'Subscription'}
                </span>
                {data?.mode === 'test' && (
                  <span className={`${styles.pill} ${styles.pillNeutral}`}>Test mode</span>
                )}
              </div>
              <div
                style={{
                  display: 'grid',
                  gap: '6px 22px',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(170px, 100%), 1fr))',
                  marginTop: 12,
                  fontSize: 13.5,
                }}
              >
                <span>
                  <span className={styles.muted}>Amount</span>
                  <br />
                  <strong>{inr(amountInr)} / month</strong>
                  {sub.extra_branches || sub.extra_users ? (
                    <span className={styles.muted}>
                      {' '}
                      (incl. {sub.extra_branches || 0} extra branch
                      {(sub.extra_branches || 0) === 1 ? '' : 'es'},{' '}
                      {sub.extra_users || 0} extra user{(sub.extra_users || 0) === 1 ? '' : 's'})
                    </span>
                  ) : null}
                </span>
                <span>
                  <span className={styles.muted}>Next charge</span>
                  <br />
                  <strong>{nextCharge ? fmtDate(nextCharge) : 'No further charges'}</strong>
                </span>
                <span>
                  <span className={styles.muted}>Current period ends</span>
                  <br />
                  <strong>{periodEnd ? fmtDate(periodEnd) : '—'}</strong>
                </span>
                <span>
                  <span className={styles.muted}>Started</span>
                  <br />
                  <strong>{sub.created_at ? fmtDate(sub.created_at) : '—'}</strong>
                </span>
              </div>
              {cancelAtPeriodEnd && isLive && (
                <p
                  role="status"
                  style={{
                    display: 'flex', gap: 8, alignItems: 'flex-start',
                    margin: '12px 0 0', fontSize: 13.5, lineHeight: 1.55,
                  }}
                >
                  <IconClock size={17} />
                  <span>
                    Autopay is cancelled — no further charges. Your {planName} plan stays
                    active until <strong>{periodEnd ? fmtDate(periodEnd) : 'the period ends'}</strong>.
                    Subscribe again any time after that.
                  </span>
                </p>
              )}
              {!isLive && (
                <p className={styles.muted} role="status" style={{ margin: '12px 0 0', fontSize: 13.5, lineHeight: 1.55 }}>
                  This autopay is no longer charging you
                  {periodEnd ? (
                    <>
                      {' '}— plan access runs until <strong>{fmtDate(periodEnd)}</strong>
                    </>
                  ) : null}
                  . Subscribe again from the Plan page whenever you are ready.
                </p>
              )}
              {status === 'halted' && (
                <p role="alert" style={{ margin: '12px 0 0', fontSize: 13.5, lineHeight: 1.55, fontWeight: 700 }}>
                  The last autopay charge failed. Check your bank/UPI mandate, or cancel
                  below and subscribe again — your data stays safe either way.
                </p>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 16 }}>
            {canCancel && (
              <button
                type="button"
                className={styles.btnGhost}
                style={{ minHeight: 44 }}
                disabled={Boolean(cancelling)}
                onClick={askCancel}
              >
                <IconX size={16} /> {cancelling === sub.razorpay_subscription_id ? 'Cancelling…' : 'Cancel autopay'}
              </button>
            )}
            {showPlanLink && (
              <Link href="/dashboard/plan" className={`${styles.btn} `} style={{ minHeight: 44 }}>
                <IconCrown size={16} /> Manage plan
              </Link>
            )}
            <button
              type="button"
              className={styles.btnGhost}
              style={{ minHeight: 44 }}
              disabled={loading}
              onClick={() => void load()}
            >
              <IconRefresh size={15} /> Refresh status
            </button>
          </div>
          {canCancel && (
            <p className={styles.muted} style={{ margin: '10px 0 0', fontSize: 12.5, lineHeight: 1.55 }}>
              <IconCheck size={13} /> Cancelling stops future charges only — your plan stays
              till period end. No partial-month refund after use (see Refund Policy).
            </p>
          )}
        </>
      )}

      {!loading && !loadError && addonSubs.length > 0 && (
        <div style={{ marginTop: 20 }}>
          <h3 style={{ margin: '0 0 4px', fontFamily: 'var(--font-poppins), sans-serif', fontSize: 15.5 }}>
            Add-on autopays
          </h3>
          <p className={styles.muted} style={{ margin: '0 0 10px', fontSize: 13 }}>
            Each add-on has its own autopay. Cancel one without touching your
            base plan — it stays till its period ends.
          </p>
          <div style={{ display: 'grid', gap: 8 }}>
            {addonSubs.map((addon) => {
              const st = (addon.status || '').toLowerCase();
              const live = LIVE_STATUSES.includes(st);
              const qty = addon.addon_qty || addon.extra_branches || addon.extra_users || 0;
              const noun = addon.addon_type === 'user' ? 'extra user' : 'extra branch';
              const amt = addon.amount_inr ?? Math.round(Number(addon.amount_paise || 0) / 100);
              return (
                <div
                  key={addon.razorpay_subscription_id}
                  style={{
                    display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap',
                    padding: '10px 12px', border: '1px solid var(--cd-border)',
                    borderRadius: 14,
                  }}
                >
                  <div style={{ flex: 1, minWidth: 'min(180px, 100%)' }}>
                    <strong style={{ fontSize: 14 }}>
                      {qty} {noun}{qty === 1 ? '' : addon.addon_type === 'user' ? 's' : 'es'} · {inr(amt)}/month
                    </strong>
                    <div className={styles.muted} style={{ fontSize: 12.5 }}>
                      {addon.cancel_at_period_end && live
                        ? `Cancels ${addon.current_end ? fmtDate(addon.current_end) : 'at period end'} — no further charges`
                        : live
                          ? `Next charge ${addon.charge_at || addon.current_end ? fmtDate((addon.charge_at || addon.current_end) as string) : '—'}`
                          : `Ended${addon.current_end ? ` · access till ${fmtDate(addon.current_end)}` : ''}`}
                    </div>
                  </div>
                  <span className={`${styles.pill} ${statusPillClass(st, Boolean(addon.cancel_at_period_end))}`}>
                    {addon.cancel_at_period_end && live
                      ? 'Cancels at period end'
                      : STATUS_LABEL[st] || st || 'Subscription'}
                  </span>
                  {live && !addon.cancel_at_period_end && (
                    <button
                      type="button"
                      className={`${styles.btnGhost} ${styles.btnSmall}`}
                      style={{ minHeight: 40 }}
                      disabled={Boolean(cancelling)}
                      onClick={() => askCancelAddon(addon)}
                    >
                      <IconX size={14} />{' '}
                      {cancelling === addon.razorpay_subscription_id ? 'Cancelling…' : 'Cancel add-on'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {showHistory && !loading && !loadError && (
        <div style={{ marginTop: 20 }}>
          <h3 style={{ margin: '0 0 10px', fontFamily: 'var(--font-poppins), sans-serif', fontSize: 15.5 }}>
            Payment history
          </h3>
          {payments.length === 0 ? (
            <p className={styles.muted} style={{ margin: 0, fontSize: 13.5 }}>
              No payments yet. Your first payment will appear here with its date and amount.
            </p>
          ) : (
            <div style={{ display: 'grid', gap: 8 }}>
              {payments.map((p) => {
                const amt = p.amount_inr ?? Math.round(Number(p.amount_paise || 0) / 100);
                const label =
                  p.kind === 'letter_pack'
                    ? `Letter pack${p.letter_packs ? ` × ${p.letter_packs}` : ''}`
                    : p.kind === 'addon'
                      ? `Add-on: ${p.addon_qty || ''} extra ${p.addon_type === 'user' ? 'user' : 'branch'}${(p.addon_qty || 0) > 1 ? (p.addon_type === 'user' ? 's' : 'es') : ''}${p.razorpay_subscription_id ? ' · autopay' : p.months ? ` · ${p.months} month${p.months === 1 ? '' : 's'}` : ''}`
                      : `${p.plan_id ? planById(p.plan_id).name : 'Plan'} plan${
                        p.razorpay_subscription_id ? ' · autopay' : p.months ? ` · ${p.months} month${p.months === 1 ? '' : 's'}` : ''
                      }`;
                const st = (p.status || '').toLowerCase();
                return (
                  <div
                    key={p.id}
                    style={{
                      display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap',
                      padding: '10px 12px', border: '1px solid var(--cd-border)',
                      borderRadius: 14, background: 'var(--cd-surface-2, transparent)',
                    }}
                  >
                    <strong style={{ flex: 1, minWidth: 'min(170px, 100%)', fontSize: 14 }}>{label}</strong>
                    <span className={styles.muted} style={{ fontSize: 13 }}>
                      {p.created_at ? fmtDate(p.created_at) : '—'}
                      {p.method ? ` · ${p.method}` : ''}
                    </span>
                    <strong style={{ fontSize: 14 }}>{inr(amt)}</strong>
                    <span
                      className={`${styles.pill} ${
                        st === 'paid' || st === 'captured' || st === 'applied'
                          ? styles.pillSuccess
                          : st === 'failed'
                            ? styles.pillDanger
                            : styles.pillNeutral
                      }`}
                    >
                      {p.status || 'recorded'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
}

export default SubscriptionManage;
