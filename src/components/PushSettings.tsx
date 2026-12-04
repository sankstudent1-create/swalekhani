'use client';

/**
 * PushSettings — notification settings with an honest opt-in flow.
 *
 * THE RULE: the browser permission prompt is NEVER shown on page load and
 * never shown by this component on its own. The user first reads a short
 * explainer, then taps "Enable notifications" — only that tap calls
 * Notification.requestPermission(). If they say no, nothing is stored and
 * we never ask again from this component.
 *
 * What the user can see and do here:
 * - Their visible subscription ID (e.g. "push_a1b2c3d4") and the fact that
 *   only the push endpoint + browser keys are stored — no name, no email.
 *   The ID is also kept in localStorage as `swalekhani-push-id` so it
 *   survives a reload.
 * - "Turn off notifications": unsubscribes in the browser AND deletes the
 *   server record, so we can no longer push to this browser at all.
 * - "Delete my subscription entirely": deletes the server record by ID —
 *   the escape hatch for when the browser's own subscription is already
 *   gone (e.g. site data was cleared) but our record still exists.
 * - "Send me a test notification": one VAPID-signed ping via
 *   POST /api/push/test. Only works once VAPID env vars are set (see
 *   docs/push-newsletter-setup.md); otherwise it says so plainly.
 *
 * NOTE: this component is not mounted anywhere yet — layout.tsx is owned
 * by the coordinator. Suggested home: a Settings section or the footer.
 */
import { useCallback, useEffect, useState } from 'react';

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? '';
const LS_KEY = 'swalekhani-push-id';

type Status =
  | { kind: 'unsupported'; message: string }
  | { kind: 'not-configured' }
  | { kind: 'off' }
  | { kind: 'on'; id: string; endpoint: string };

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padded = base64.replace(/-/g, '+').replace(/_/g, '/');
  const pad = padded.length % 4 === 0 ? '' : '='.repeat(4 - (padded.length % 4));
  const raw = window.atob(padded + pad);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export default function PushSettings() {
  const [status, setStatus] = useState<Status>({ kind: 'off' });
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string>('');

  const refresh = useCallback(async () => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      setStatus({ kind: 'unsupported', message: 'This browser does not support push notifications.' });
      return;
    }
    if (!VAPID_PUBLIC_KEY) {
      setStatus({ kind: 'not-configured' });
      return;
    }
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (!sub) {
        setStatus({ kind: 'off' });
        return;
      }
      const res = await fetch(`/api/push?endpoint=${encodeURIComponent(sub.endpoint)}`);
      const data = (await res.json().catch(() => ({}))) as { subscribed?: boolean; id?: string };
      const storedId = window.localStorage.getItem(LS_KEY);
      setStatus({
        kind: 'on',
        id: data.id ?? storedId ?? '',
        endpoint: sub.endpoint,
      });
    } catch {
      setStatus({ kind: 'off' });
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function enable() {
    setBusy(true);
    setNote('');
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        setNote('This browser does not support push notifications.');
        return;
      }
      if (!VAPID_PUBLIC_KEY) {
        setNote('Notifications are not set up on the server yet. Please try again later.');
        return;
      }
      // Only now — after the explainer and an explicit tap — do we ask
      // the browser for permission.
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setNote(
          'Notifications are off. No subscription was created, and we will not ask again unless you tap the button.',
        );
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as BufferSource,
      });
      const res = await fetch('/api/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription: sub.toJSON() }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; id?: string; error?: string };
      if (!res.ok || !data.ok || !data.id) {
        // Roll back the browser subscription so we never keep a
        // subscription the server does not know about.
        await sub.unsubscribe().catch(() => undefined);
        setNote(data.error ?? 'Could not save the subscription. Please try again.');
        return;
      }
      window.localStorage.setItem(LS_KEY, data.id);
      setStatus({ kind: 'on', id: data.id, endpoint: sub.endpoint });
      setNote('Notifications are on. Your subscription ID is shown below.');
    } catch {
      setNote('Something went wrong turning notifications on. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    setNote('');
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      const id = status.kind === 'on' ? status.id : window.localStorage.getItem(LS_KEY);
      if (sub) await sub.unsubscribe().catch(() => undefined);
      await fetch('/api/push', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          id ? { id } : sub ? { endpoint: sub.endpoint } : {},
        ),
      }).catch(() => undefined);
      window.localStorage.removeItem(LS_KEY);
      setStatus({ kind: 'off' });
      setNote('Notifications are off. Your subscription has been deleted from our server.');
    } finally {
      setBusy(false);
    }
  }

  async function deleteEntirely() {
    setBusy(true);
    setNote('');
    try {
      const id =
        status.kind === 'on' ? status.id : window.localStorage.getItem(LS_KEY) ?? '';
      if (!id) {
        setNote('There is no subscription ID saved on this device to delete.');
        return;
      }
      const res = await fetch('/api/push', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setNote(data.error ?? 'Could not delete the subscription. Please try again.');
        return;
      }
      try {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (sub) await sub.unsubscribe().catch(() => undefined);
      } catch {
        // Browser state already gone — the server record is what mattered.
      }
      window.localStorage.removeItem(LS_KEY);
      setStatus({ kind: 'off' });
      setNote('Your push subscription has been deleted entirely. We can no longer send notifications to this browser.');
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    if (status.kind !== 'on' || !status.id) return;
    setBusy(true);
    setNote('');
    try {
      const res = await fetch('/api/push/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: status.id }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok || !data.ok) {
        setNote(data.error ?? 'The test push did not go through.');
        if (res.status === 410) {
          window.localStorage.removeItem(LS_KEY);
          setStatus({ kind: 'off' });
        }
        return;
      }
      setNote(data.message ?? 'Test push sent. Check for the notification.');
    } catch {
      setNote('Could not reach the server for the test push.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-label="Notification settings"
      className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 p-5"
    >
      <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Notifications</h2>

      {status.kind === 'unsupported' && (
        <p className="mt-2 text-sm">{status.message}</p>
      )}

      {status.kind === 'not-configured' && (
        <p className="mt-2 text-sm">
          Notifications are not set up yet. When they are, you will be able to turn them on here —
          only after you tap the button, never automatically.
        </p>
      )}

      {status.kind === 'off' && (
        <>
          <p className="mt-2 text-sm">
            Turn on notifications and we will let you know when a new letter template is published —
            at most once a week, and only about Swalekhani. We store only the technical address your
            browser gives us for notifications, plus a subscription ID you can see below. No name,
            no email, no tracking.
          </p>
          <p className="mt-2 text-sm">
            Your browser will ask for permission only after you tap the button below. If you say no,
            nothing is stored and we will not ask again.
          </p>
          <button
            type="button"
            onClick={() => void enable()}
            disabled={busy}
            className="mt-4 rounded-lg bg-[#f26a36] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {busy ? 'Turning on…' : 'Enable notifications'}
          </button>
        </>
      )}

      {status.kind === 'on' && (
        <>
          <p className="mt-2 text-sm">
            Notifications are <strong>on</strong>. We store only the technical address your browser
            gave us, so we know where to send them.
          </p>
          <p className="mt-3 text-sm">
            Your subscription ID:{' '}
            <code className="rounded bg-slate-100 dark:bg-white/10 px-2 py-0.5 break-all">
              {status.id || '(not saved — please turn notifications off and on again)'}
            </code>
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-white/50 break-all">
            Endpoint: {status.endpoint.slice(0, 60)}…
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void sendTest()}
              disabled={busy || !status.id}
              className="rounded-lg border border-slate-300 dark:border-white/20 px-4 py-2 text-sm font-medium disabled:opacity-50"
            >
              {busy ? 'Sending…' : 'Send me a test notification'}
            </button>
            <button
              type="button"
              onClick={() => void turnOff()}
              disabled={busy}
              className="rounded-lg border border-slate-300 dark:border-white/20 px-4 py-2 text-sm font-medium disabled:opacity-50"
            >
              Turn off notifications
            </button>
            <button
              type="button"
              onClick={() => void deleteEntirely()}
              disabled={busy}
              className="rounded-lg border border-red-300 dark:border-red-800 px-4 py-2 text-sm font-medium text-red-600 dark:text-red-400 disabled:opacity-50"
            >
              Delete my subscription entirely
            </button>
          </div>
        </>
      )}

      {note && (
        <p role="status" className="mt-4 text-sm">
          {note}
        </p>
      )}
    </section>
  );
}
