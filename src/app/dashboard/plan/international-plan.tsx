'use client';

/**
 * InternationalPlan — USD plan workflow for non-India accounts.
 * Checkout goes through Dodo Payments (Merchant of Record); the
 * server prices everything from billing_country. Activation is by
 * webhook only, so after returning from checkout we reload and the
 * plan appears once Dodo confirms.
 */
import { useCallback, useEffect, useState } from 'react';
import { dashboardApi } from '@/lib/dashboard/client';
import {
  formatUsd,
  normalizeBillingCountry,
  pricingForCountry,
  type BillingInterval,
} from '@/lib/international';
import { humanError, toast } from '../ui';
import styles from '../dashboard.module.css';

interface IntlStatus {
  configured: boolean;
  migrated: boolean;
  mode: string;
  billingCountry: string;
  subscriptions: {
    provider_subscription_id: string;
    kind: string;
    plan_id: string | null;
    addon_type: string | null;
    addon_qty: number;
    billing_interval: string;
    amount_cents: number;
    currency: string;
    status: string;
    current_end: string | null;
    cancel_at_period_end: boolean;
  }[];
}

export function InternationalPlan({
  billingCountry,
  currentPlanId,
  intendedPlanId,
  extraBranches,
  extraUsers,
}: {
  billingCountry: string;
  currentPlanId: string;
  intendedPlanId?: string;
  extraBranches: number;
  extraUsers: number;
}) {
  const country = normalizeBillingCountry(billingCountry);
  const pricing = pricingForCountry(country);
  const [status, setStatus] = useState<IntlStatus | null>(null);
  const [interval, setInterval] = useState<BillingInterval>('monthly');
  const [busy, setBusy] = useState('');
  const [addBranches, setAddBranches] = useState(0);
  const [addUsers, setAddUsers] = useState(0);

  const load = useCallback(async () => {
    try {
      const data = await dashboardApi<IntlStatus>('/api/payments/dodo/status');
      setStatus(data);
    } catch {
      setStatus(null);
    }
  }, []);

  useEffect(() => {
    load();
    // Returning from Dodo checkout: activation is by webhook and can
    // take a minute. Tell the user plainly instead of pretending.
    try {
      const q = new URLSearchParams(window.location.search);
      if (q.get('intl') === 'return') {
        toast('Checkout complete. We are confirming your payment — your plan will appear here within a minute.');
      } else if (q.get('intl') === 'cancelled') {
        toast('Checkout cancelled. Nothing was charged.', true);
      }
    } catch {}
  }, [load]);

  if (!pricing) return null;
  const ready = status?.configured && status?.migrated;

  async function checkout(body: Record<string, unknown>, key: string) {
    setBusy(key);
    try {
      const data = await dashboardApi<{ checkoutUrl: string }>(
        '/api/payments/dodo/checkout',
        { method: 'POST', body: JSON.stringify(body) }
      );
      if (!data.checkoutUrl) throw new Error('Checkout did not start. Please try again.');
      window.location.href = data.checkoutUrl;
    } catch (err) {
      toast(humanError(err, 'Checkout could not start.'), true);
      setBusy('');
    }
  }

  async function openPortal() {
    setBusy('portal');
    try {
      const data = await dashboardApi<{ portalUrl: string }>(
        '/api/payments/dodo/portal',
        { method: 'POST', body: JSON.stringify({}) }
      );
      if (!data.portalUrl) throw new Error('Portal did not open. Please try again.');
      window.location.href = data.portalUrl;
    } catch (err) {
      toast(humanError(err, 'Portal could not open.'), true);
      setBusy('');
    }
  }

  const stepper = (
    label: string,
    value: number,
    setValue: (n: number) => void,
    unitUsd: number,
    addonType: 'branch' | 'user'
  ) => (
    <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
      <strong style={{ flex: 1, minWidth: 'min(200px, 100%)', fontSize: 14 }}>
        {label} · {formatUsd(unitUsd)}/month each
      </strong>
      <button type="button" className={styles.btnGhost} aria-label={`Remove one ${addonType}`}
        disabled={value <= 0} onClick={() => setValue(Math.max(0, value - 1))}>−</button>
      <strong style={{ minWidth: 28, textAlign: 'center' }}>{value}</strong>
      <button type="button" className={styles.btnGhost} aria-label={`Add one ${addonType}`}
        disabled={value >= 100} onClick={() => setValue(Math.min(100, value + 1))}>+</button>
      <button
        type="button"
        className={styles.btn}
        disabled={!ready || value < 1 || busy !== ''}
        onClick={() => checkout({ kind: 'addon', addonType, addonQty: value, interval }, `addon-${addonType}`)}
      >
        {busy === `addon-${addonType}`
          ? 'Opening checkout…'
          : !ready
            ? 'Pilot checkout opening soon'
            : value < 1
              ? `Select ${addonType}s first`
              : `Add ${value} ${addonType}${value === 1 ? '' : 's'} — ${formatUsd(unitUsd * value * (interval === 'annual' ? 10 : 1))}/${interval === 'annual' ? 'year' : 'month'}`}
      </button>
    </div>
  );

  return (
    <>
      <div className={styles.card} style={{ marginBottom: 18 }}>
        <h2 style={{ margin: '0 0 4px', fontFamily: 'var(--font-poppins), sans-serif', fontSize: 18 }}>
          International billing ({country})
        </h2>
        <p className={styles.muted} style={{ margin: '0 0 12px', fontSize: 13.5, lineHeight: 1.6 }}>
          Prices in USD. Checkout is handled by our Merchant of Record, who is the
          legal seller for foreign orders and handles customer-side tax. Taxes
          are calculated at checkout — no surprise charges after. Annual
          billing is 10× monthly — 2 months free. Cancel anytime from the billing
          portal; access stays till the period ends.
        </p>
        {!ready && (
          <p style={{ fontSize: 14, lineHeight: 1.65, margin: '0 0 12px' }}>
            <strong>International checkout is not switched on yet.</strong> Your free
            account works now. Email{' '}
            <a href="mailto:hq@swinfosystems.tech?subject=Swalekhani%20international%20pilot">
              hq@swinfosystems.tech
            </a>{' '}
            to join the pilot and we will activate billing for your country.
          </p>
        )}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {(['monthly', 'annual'] as BillingInterval[]).map((v) => (
            <button
              key={v}
              type="button"
              className={`${styles.filterChip} ${interval === v ? styles.filterChipOn : ''}`}
              onClick={() => setInterval(v)}
              aria-pressed={interval === v}
            >
              {v === 'monthly' ? 'Monthly' : 'Annual (2 months free)'}
            </button>
          ))}
          {(status?.subscriptions?.length ?? 0) > 0 && (
            <button type="button" className={styles.btnGhost} disabled={busy !== ''} onClick={openPortal}>
              {busy === 'portal' ? 'Opening…' : 'Manage billing / cancel'}
            </button>
          )}
        </div>
        {(status?.subscriptions?.length ?? 0) > 0 && (
          <div style={{ display: 'grid', gap: 8, marginTop: 14 }}>
            {status!.subscriptions.map((s) => (
              <div key={s.provider_subscription_id} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', fontSize: 13.5 }}>
                <strong style={{ flex: 1, minWidth: 'min(180px, 100%)' }}>
                  {s.kind === 'addon'
                    ? `Extra ${s.addon_type}s ×${s.addon_qty}`
                    : `${s.plan_id ?? 'Plan'} plan`}{' '}
                  · {formatUsd(Math.round(s.amount_cents / 100))}/{s.billing_interval === 'annual' ? 'year' : 'month'}
                </strong>
                <span className={styles.muted}>
                  {s.status}
                  {s.cancel_at_period_end ? ' · cancels at period end' : ''}
                  {s.current_end ? ` · till ${new Date(s.current_end).toLocaleDateString()}` : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <p className={styles.planSwipeHint}>← Swipe to compare plans →</p>
      <div className={styles.planSwipe}>
        {pricing.plans.map((p) => {
          const isCurrent = p.planId === currentPlanId;
          const isIntended = p.planId === intendedPlanId && !isCurrent;
          const price = interval === 'annual' ? p.annualUsd : p.monthlyUsd;
          const perBranch = (p.monthlyUsd / p.branches).toFixed(2).replace(/\.00$/, '');
          return (
            <div
              key={p.planId}
              className={styles.card}
              style={
                isCurrent || isIntended
                  ? { borderColor: 'var(--cd-accent)', borderWidth: 2 }
                  : undefined
              }
            >
              <h3 style={{ margin: '0 0 4px', fontFamily: 'var(--font-outfit), sans-serif', fontSize: 19 }}>
                {p.name}{' '}
                {isCurrent && <span className={`${styles.pill} ${styles.pillSuccess}`}>Current plan</span>}
                {isIntended && <span className={`${styles.pill} ${styles.pillSuccess}`}>You chose this</span>}
                {p.planId === 'business' && !isCurrent && (
                  <span className={`${styles.pill} ${styles.pillSuccess}`}>Most popular</span>
                )}
              </h3>
              <p style={{ margin: '0 0 2px', fontFamily: 'var(--font-outfit), sans-serif', fontSize: 26, fontWeight: 800 }}>
                {formatUsd(price)}
                <span className={styles.muted} style={{ fontSize: 14, fontWeight: 600 }}>
                  {' '}/{interval === 'annual' ? 'year' : 'month'}
                </span>
              </p>
              <p className={styles.muted} style={{ margin: '0 0 6px', fontSize: 13 }}>
                {interval === 'annual'
                  ? `${formatUsd(p.monthlyUsd)}/month billed yearly`
                  : `or ${formatUsd(p.annualUsd)}/year (2 months free)`}
                {p.branches > 1 ? ` · about $${perBranch} per branch/month` : ''}
              </p>
              <p style={{ fontSize: 13.5, lineHeight: 1.8 }}>
                {p.branches} branch{p.branches === 1 ? '' : 'es'} · {p.users} users
                <br />{p.letters}
                <br />{p.emails}
                <br />All features included
              </p>
              <button
                type="button"
                className={styles.btn}
                style={{ width: '100%' }}
                disabled={!ready || busy !== ''}
                onClick={() => checkout({ kind: 'plan', planId: p.planId, interval }, p.planId)}
              >
                {busy === p.planId
                  ? 'Opening checkout…'
                  : !ready
                    ? 'Pilot checkout opening soon'
                    : isCurrent
                      ? `Renew ${p.name} — ${formatUsd(price)}`
                      : `Choose ${p.name} — ${formatUsd(price)}`}
              </button>
            </div>
          );
        })}
      </div>

      <div className={styles.card} style={{ marginTop: 18 }}>
        <h3 style={{ margin: '0 0 6px', fontFamily: 'var(--font-outfit), sans-serif', fontSize: 17 }}>
          Add-ons — extra branches &amp; users
        </h3>
        <p className={styles.muted} style={{ fontSize: 13.5, marginTop: 0, lineHeight: 1.6 }}>
          Add-ons have their own subscription, separate from your base plan — adding
          branches never re-charges your base plan.
          {extraBranches || extraUsers
            ? ` You currently have ${extraBranches} extra branch(es) and ${extraUsers} extra user(s).`
            : ''}
        </p>
        {['pro', 'business', 'multi_branch'].includes(currentPlanId) ? (
          <div style={{ display: 'grid', gap: 18 }}>
            {stepper('Add extra branches', addBranches, setAddBranches, pricing.extraBranchMonthlyUsd, 'branch')}
            {stepper('Add extra users', addUsers, setAddUsers, pricing.extraUserMonthlyUsd, 'user')}
          </div>
        ) : (
          <p style={{ fontSize: 14, lineHeight: 1.65, margin: 0 }}>
            Add-ons need a paid plan first. Choose Pro, Business or Multi-Branch
            above, then add extra branches or users here.
          </p>
        )}
      </div>
    </>
  );
}
