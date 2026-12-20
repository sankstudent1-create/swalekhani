'use client';

/** Shared dashboard UI (overhaul 2026-12-20): toast feedback that
 *  stays visible on phones, one confirm dialog for destructive
 *  actions, and human error text instead of raw database messages. */
import { useEffect, useState } from 'react';
import styles from './dashboard.module.css';
import { IconCheck, IconAlert } from './icons';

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
      const id = ++toastSeq;
      setItems((prev) => [...prev.slice(-2), { ...t, id }]);
      setTimeout(() => setItems((prev) => prev.filter((x) => x.id !== id)), 4200);
    };
    return () => {
      pushToast = null;
    };
  }, []);
  if (!items.length) return null;
  return (
    <div className={styles.toastWrap} role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`${styles.toast} ${t.error ? styles.toastError : ''}`}>
          {t.error ? <IconAlert size={17} /> : <IconCheck size={17} />}
          <span>{t.text}</span>
        </div>
      ))}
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
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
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
        <div className={styles.confirmActions}>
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

/** Turn raw Supabase/network errors into words a user can act on. */
export function humanError(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  const m = raw.toLowerCase();
  if (!raw) return fallback;
  if (m.includes('failed to fetch') || m.includes('network')) return 'No internet connection. Check your network and try again.';
  if (m.includes('jwt') || m.includes('session') || m.includes('not authenticated') || m.includes('login'))
    return 'Your session has expired. Please log in again.';
  if (m.includes('duplicate') || m.includes('already exists')) return 'This already exists. Try a different name.';
  if (m.includes('limit') || m.includes('quota')) return raw; // plan-limit messages are written for users
  if (m.includes('row-level security') || m.includes('permission') || m.includes('policy'))
    return 'You do not have permission for this action on your current plan.';
  if (m.includes('violates') || m.includes('constraint') || m.includes('column') || m.includes('relation'))
    return fallback;
  return raw.length <= 160 ? raw : fallback;
}
