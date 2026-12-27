'use client';

/**
 * RazorpayCheckout — pay buttons for the Plan page (phase 15).
 *
 * The parent (plan/page.tsx) wires this in; this file only exports
 * the component + hook and never edits the page itself.
 *
 * Props:
 *   kind           'plan' (default) | 'letter_pack'
 *   planId         'pro' | 'business' | 'multi_branch' (kind=plan)
 *   planName       display name, e.g. 'Multi-Branch'
 *   monthlyInr     display-only monthly total (plan + add-ons).
 *                  The server recomputes the real amount from
 *                  planId + extraBranches + extraUsers — this
 *                  number is never trusted for charging.
 *   extraBranches  extra branches beyond the plan (₹199/mo each)
 *   extraUsers     extra users beyond the plan (₹49/mo each)
 *   months         one-time duration: 1 | 6 | 12 (default 1)
 *   letterPacks    packs to buy (kind=letter_pack, ₹199 / 500)
 *   showSubscribe  show "Subscribe monthly (autopay)" (plan only)
 *   showOneTime    show "Pay once" button
 *   subscribeLabel / oneTimeLabel  override button text
 *   disabled       disable both buttons
 *   onSuccess(result)  after server verify succeeds — reload profile
 *   onError(message)   after any failure (toast already shown)
 *
 * When Razorpay keys / the phase-15 migration are missing, the
 * component shows "online payments are not switched on yet" and
 * disables the buttons.
 *
 * Hook alternative for custom layouts:
 *   const { status, busy, payOneTime, subscribe } = useRazorpayCheckout({ onSuccess });
 *   payOneTime({ kind, planId, extraBranches, extraUsers, months, letterPacks })
 *   subscribe({ planId, extraBranches, extraUsers })
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { dashboardApi } from '@/lib/dashboard/client';
import { humanError, toast } from '../ui';
import styles from '../dashboard.module.css';

export interface RazorpayIntent {
  kind?: 'plan' | 'letter_pack' | 'addon';
  planId?: string;
  extraBranches?: number;
  extraUsers?: number;
  months?: number;
  letterPacks?: number;
  addonType?: 'branch' | 'user';
  addonQty?: number;
}

export interface RazorpayVerifyResult {
  ok: boolean;
  activated?: boolean;
  pending?: boolean;
  kind?: string;
  planId?: string | null;
  message?: string;
}

export interface PaymentsStatus {
  configured: boolean;
  webhookConfigured: boolean;
  mode: 'test' | 'live' | 'unknown' | null;
  keyId: string | null;
  migrated: boolean;
  ready: boolean;
}

interface CheckoutSuccess {
  razorpay_payment_id: string;
  razorpay_order_id?: string;
  razorpay_subscription_id?: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, handler: (response: unknown) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

let checkoutScript: Promise<boolean> | null = null;
function loadCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (!checkoutScript) {
    checkoutScript = new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve(Boolean(window.Razorpay));
      script.onerror = () => {
        checkoutScript = null;
        resolve(false);
      };
      document.body.appendChild(script);
    });
  }
  return checkoutScript;
}

export function useRazorpayCheckout(opts?: {
  onSuccess?: (result: RazorpayVerifyResult) => void;
  onError?: (message: string) => void;
}) {
  const [status, setStatus] = useState<PaymentsStatus | null>(null);
  const [busy, setBusy] = useState<'' | 'one-time' | 'subscribe'>('');
  const callbacks = useRef(opts);
  callbacks.current = opts;

  useEffect(() => {
    let cancelled = false;
    dashboardApi<PaymentsStatus>('/api/payments/status')
      .then((s) => {
        if (!cancelled) setStatus(s);
      })
      .catch(() => {
        if (!cancelled) {
          setStatus({
            configured: false,
            webhookConfigured: false,
            mode: null,
            keyId: null,
            migrated: false,
            ready: false,
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const fail = useCallback((message: string) => {
    toast(message, true);
    callbacks.current?.onError?.(message);
  }, []);

  const openCheckout = useCallback(
    async (
      mode: 'one-time' | 'subscribe',
      created: {
        keyId: string;
        orderId?: string;
        subscriptionId?: string;
        amountPaise: number;
        description: string;
        prefill?: { name?: string; email?: string; contact?: string };
      }
    ) => {
      const loaded = await loadCheckoutScript();
      if (!loaded || !window.Razorpay) {
        fail('Could not load the payment window. Check your internet and try again.');
        return;
      }
      const checkout = new window.Razorpay({
        key: created.keyId,
        ...(mode === 'one-time'
          ? { amount: created.amountPaise, currency: 'INR', order_id: created.orderId }
          : { subscription_id: created.subscriptionId }),
        name: 'Swalekhani',
        description: created.description,
        prefill: created.prefill || {},
        theme: { color: '#bc4309' },
        modal: {
          ondismiss: () => {
            setBusy('');
            toast('Payment window closed — nothing was charged.');
          },
        },
        handler: async (response: CheckoutSuccess) => {
          try {
            const result = await dashboardApi<RazorpayVerifyResult>(
              '/api/payments/verify',
              { method: 'POST', body: JSON.stringify(response) }
            );
            toast(result.message || 'Payment successful — your plan is active.');
            callbacks.current?.onSuccess?.(result);
          } catch (err) {
            fail(
              humanError(
                err,
                'Payment was taken but activation could not be confirmed. Do not pay again — contact support.'
              )
            );
          } finally {
            setBusy('');
          }
        },
      });
      checkout.on('payment.failed', (response: unknown) => {
        setBusy('');
        const description = (
          response as { error?: { description?: string } } | null
        )?.error?.description;
        fail(description || 'Payment failed. No money was taken — please try again.');
      });
      checkout.open();
    },
    [fail]
  );

  const payOneTime = useCallback(
    async (intent: RazorpayIntent) => {
      if (busy) return;
      setBusy('one-time');
      try {
        const created = await dashboardApi<{
          keyId: string;
          orderId: string;
          amountPaise: number;
          description: string;
          prefill?: { name?: string; email?: string; contact?: string };
        }>('/api/payments/create-order', {
          method: 'POST',
          body: JSON.stringify(intent),
        });
        await openCheckout('one-time', created);
      } catch (err) {
        setBusy('');
        fail(humanError(err, 'Could not start the payment. Please try again.'));
      }
    },
    [busy, fail, openCheckout]
  );

  const subscribe = useCallback(
    async (intent: RazorpayIntent) => {
      if (busy) return;
      setBusy('subscribe');
      try {
        const created = await dashboardApi<{
          keyId: string;
          subscriptionId: string;
          amountPaise: number;
          description: string;
          prefill?: { name?: string; email?: string; contact?: string };
        }>('/api/payments/create-subscription', {
          method: 'POST',
          body: JSON.stringify({ ...intent, kind: intent.kind || 'plan' }),
        });
        await openCheckout('subscribe', created);
      } catch (err) {
        setBusy('');
        fail(humanError(err, 'Could not start autopay. Please try again.'));
      }
    },
    [busy, fail, openCheckout]
  );

  return { status, busy, payOneTime, subscribe };
}

export interface RazorpayCheckoutProps extends RazorpayIntent {
  planName?: string;
  monthlyInr?: number;
  showSubscribe?: boolean;
  showOneTime?: boolean;
  subscribeLabel?: string;
  oneTimeLabel?: string;
  disabled?: boolean;
  onSuccess?: (result: RazorpayVerifyResult) => void;
  onError?: (message: string) => void;
}

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

export function RazorpayCheckout(props: RazorpayCheckoutProps) {
  const {
    kind = 'plan',
    planId,
    planName,
    monthlyInr,
    extraBranches = 0,
    extraUsers = 0,
    months = 1,
    letterPacks = 1,
    addonType,
    addonQty = 0,
    showSubscribe = kind === 'plan' || kind === 'addon',
    showOneTime = true,
    subscribeLabel,
    oneTimeLabel,
    disabled = false,
    onSuccess,
    onError,
  } = props;
  const { status, busy, payOneTime, subscribe } = useRazorpayCheckout({
    onSuccess,
    onError,
  });
  const intent: RazorpayIntent = {
    kind,
    planId,
    extraBranches,
    extraUsers,
    months,
    letterPacks,
    addonType,
    addonQty,
  };
  const ready = status?.ready === true;
  const oneTimeInr =
    kind === 'letter_pack'
      ? letterPacks * 199
      : monthlyInr
        ? monthlyInr * months
        : null;

  return (
    <div>
      {status && !ready && (
        <p className={styles.muted} style={{ fontSize: 13, margin: '0 0 10px' }}>
          Online payments are not switched on yet. Please contact Data
          Support — the Swinfosystems team will help you.
        </p>
      )}
      {status?.ready && status.mode === 'test' && (
        <p className={styles.muted} style={{ fontSize: 12.5, margin: '0 0 10px' }}>
          Test mode — use a Razorpay test card/UPI, no real money moves.
        </p>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        {showSubscribe && kind !== 'letter_pack' && (
          <button
            type="button"
            className={styles.btn}
            disabled={disabled || !ready || busy !== ''}
            onClick={() => subscribe(intent)}
          >
            {busy === 'subscribe'
              ? 'Opening payment…'
              : !status
                ? 'Checking payments…'
                : !ready
                  ? 'Payments opening soon'
                  : subscribeLabel ||
                `Subscribe monthly (autopay)${monthlyInr ? ` — ${inr(monthlyInr)}/mo` : ''}`}
          </button>
        )}
        {showOneTime && (
          <button
            type="button"
            className={showSubscribe && kind !== 'letter_pack' ? styles.btnGhost : styles.btn}
            disabled={disabled || !ready || busy !== ''}
            onClick={() => payOneTime(intent)}
          >
            {busy === 'one-time'
              ? 'Opening payment…'
              : !status
                ? 'Checking payments…'
                : !ready
                  ? 'Payments opening soon'
                  : oneTimeLabel ||
                (kind === 'letter_pack'
                  ? `Pay once — ${inr(letterPacks * 199)} (${letterPacks * 500} letters)`
                  : `Pay once${oneTimeInr ? ` — ${inr(oneTimeInr)}` : ''}${months > 1 ? ` for ${months} months` : ''}`)}
          </button>
        )}
      </div>
      {kind === 'addon' && (
        <p className={styles.muted} style={{ fontSize: 12.5, margin: '8px 0 0' }}>
          Separate add-on autopay — your base plan is not changed and you are
          never charged twice. Cancel the add-on anytime; it stays till its
          period ends.
        </p>
      )}
      {planName && kind === 'plan' && (
        <p className={styles.muted} style={{ fontSize: 12.5, margin: '8px 0 0' }}>
          {planName} plan
          {extraBranches ? ` + ${extraBranches} extra branch${extraBranches > 1 ? 'es' : ''}` : ''}
          {extraUsers ? ` + ${extraUsers} extra user${extraUsers > 1 ? 's' : ''}` : ''}
          {' · '}autopay monthly until cancelled; cancel anytime, plan stays till period end.
        </p>
      )}
    </div>
  );
}

export default RazorpayCheckout;
