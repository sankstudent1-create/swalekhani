'use client';

/** Shared dashboard UI (overhaul 2026-12-20): toast feedback that
 *  stays visible on phones, one confirm dialog for destructive
 *  actions, and human error text instead of raw database messages. */
import { useEffect, useRef, useState } from 'react';
import styles from './dashboard.module.css';
import { Mascot } from './mascot';

type ToastItem = { id: number; text: string; error?: boolean };
let pushToast: ((t: Omit<ToastItem, 'id'>) => void) | null = null;
let toastSeq = 0;

/** Show a toast from anywhere: toast('Saved'), toast('Failed', true). */
export function toast(text: string, error = false) {
  if (pushToast) pushToast({ text, error });
}

export function ToastHost() {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => {
    pushToast = (t) => {
      const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();
      setItems((prev) => {
        // Pages often set an inline message AND toast the same event;
        // never show the same message twice.
        const dup = prev.some((x) => {
          const a = norm(x.text); const b = norm(t.text);
          return a === b || a.startsWith(b) || b.startsWith(a);
        });
        if (dup) return prev;
        const id = ++toastSeq;
        setTimeout(() => setItems((cur) => cur.filter((x) => x.id !== id)), t.error ? 7000 : 4500);
        return [...prev.slice(-2), { ...t, id }];
      });
    };
    return () => {
      pushToast = null;
    };
  }, []);
  if (!items.length) return null;
  return (
    <div className={styles.toastWrap} role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`${styles.toast} ${t.error ? styles.toastError : ''}`}
          role={t.error ? 'alert' : undefined}
          onClick={() => setItems((prev) => prev.filter((x) => x.id !== t.id))}>
          {t.error ? <Mascot pose="thinking" height={36} alt="" /> : <Mascot pose="success" height={36} alt="" />}
          <span>{t.text}</span>
        </div>
      ))}
    </div>
  );
}

/** Popup every inline error/notice: pages render messages at the top,
 *  which users miss when scrolled down — mirror them as toasts. */
export function useMessageToasts(error: string, notice = '') {
  const seen = useRef({ error: '', notice: '' });
  useEffect(() => {
    if (error && error !== seen.current.error) toast(error, true);
    seen.current.error = error;
  }, [error]);
  useEffect(() => {
    if (notice && notice !== seen.current.notice) toast(notice);
    seen.current.notice = notice;
  }, [notice]);
}

/** Loading placeholder for a dashboard page section. Render this
 *  instead of empty lists / Free-plan defaults while the first
 *  fetch is still in flight — never flash "nothing here" first. */
export function PageSkeleton({ label = 'Loading…', cards = 3 }: { label?: string; cards?: number }) {
  return (
    <div aria-busy="true" aria-label={label}>
      <div className={styles.skeleton} style={{ height: 30, width: 'min(320px, 70%)', marginBottom: 12 }} />
      <div className={styles.skeleton} style={{ height: 16, width: 'min(460px, 90%)', marginBottom: 26 }} />
      <div className={styles.grid}>
        {Array.from({ length: cards }, (_, i) => (
          <div key={i} className={styles.skeleton} style={{ height: 150 }} />
        ))}
      </div>
      <p className={styles.muted} style={{ marginTop: 14 }}>{label}</p>
    </div>
  );
}

export type ConfirmRequest = {
  title: string;
  body: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void | Promise<void>;
};

export function ConfirmDialog({
  request,
  onClose,
}: {
  request: ConfirmRequest | null;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!request) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [request, onClose]);
  if (!request) return null;
  return (
    <div className={styles.modalOverlay} onClick={onClose} role="presentation">
      <div
        className={`${styles.modalCard} ${styles.confirmSheet}`}
        role="alertdialog"
        aria-modal="true"
        aria-label={request.title}
        onClick={(e) => e.stopPropagation()}
      >
        <h3>{request.title}</h3>
        <p className={styles.muted} style={{ margin: 0, lineHeight: 1.55 }}>{request.body}</p>
        <div className={`${styles.confirmActions} ${styles.modalActions}`}>
          <button type="button" className={styles.btnGhost} onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className={request.danger ? styles.btnDanger : styles.btn}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await request.onConfirm();
                onClose();
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? 'Working…' : request.confirmLabel ?? 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Turn raw Supabase/network errors into words a user can act on:
 *  what happened + what to do next, never raw database text. */
export function humanError(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  const raw =
    err instanceof Error ? err.message
    : typeof err === 'string' ? err
    : err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message ?? '')
    : '';
  const m = raw.toLowerCase();
  if (!raw) return fallback;
  // Never surface stack traces, module names or raw IDs.
  if (m.includes('pdfkit') || m.includes('cannot find module') || m.includes('module not found'))
    return 'Something could not be prepared on the server. Please try again; if it repeats, contact Data Support.';
  if (/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(raw) || raw.includes('\n    at '))
    return fallback;
  if (m.includes('failed to fetch') || m.includes('network') || m.includes('load failed') || m.includes('timeout') || m.includes('timed out'))
    return 'No internet connection, or the server took too long. Check your network and try again.';
  if (m.includes('rate limit') || m.includes('too many'))
    return 'Too many attempts. Wait a few minutes and try again.';
  if (m.includes('invalid login credentials') || m.includes('invalid credentials'))
    return 'Email or password is incorrect. Check both and try again — or use Forgot password.';
  if (m.includes('email not confirmed'))
    return 'Your email is not confirmed yet. Open the confirmation link we sent, or resend it.';
  if (m.includes('invalid email') || m.includes('unable to validate email') || m.includes('email address is invalid'))
    return 'That email address does not look valid. Check it and try again.';
  if (m.includes('password') && (m.includes('at least') || m.includes('too short') || m.includes('weak') || m.includes('characters')))
    return 'Password is too short. Use at least 8 characters.';
  if (m.includes('jwt') || m.includes('session') || m.includes('not authenticated') || m.includes('refresh token'))
    return 'Your session has expired. Please log in again.';
  if (m.includes('duplicate') || m.includes('already exists') || m.includes('already registered') || m.includes('unique'))
    return 'This already exists. Try a different name, or open the existing one.';
  if (m.includes('limit') || m.includes('quota') || m.includes('plan'))
    return raw.length <= 200 ? raw : 'Your plan limit is reached. Open User Plan to upgrade or add letters.';
  if (m.includes('row-level security') || m.includes('permission') || m.includes('policy') || m.includes('not allowed') || m.includes('forbidden'))
    return 'You do not have permission for this. If you are a team member, ask your owner to check your department and permissions in User Management.';
  if (m.includes('smtp') || m.includes('authentication failed') || m.includes('invalid login'))
    return 'Email login failed. Check the SMTP email and app password in Manage Credentials, then test again.';
  if (m.includes('file') && (m.includes('large') || m.includes('size')))
    return 'That file is too large. Use a smaller file and try again.';
  if (m.includes('violates') || m.includes('constraint') || m.includes('column') || m.includes('relation') || m.includes('syntax') || m.includes('invalid input'))
    return fallback;
  const firstLine = raw.split('\n')[0];
  return firstLine.length <= 160 ? firstLine : fallback;
}
