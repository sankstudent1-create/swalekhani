'use client';

/**
 * Dashboard layout types (2026-12-22, branch redesign-themes).
 *
 * Replaces the old colour themes: the owner picks a full structural
 * dashboard type, not a palette. Same pages, function and data in
 * every type — only the shell changes:
 *   classic — left sidebar (design baseline)
 *   rail    — Command Hub: slim icon rail + command search hero
 *   focus   — single centred column, nav via header menu
 *   board   — work-board columns, compact sidebar
 *   split   — list rail + detail pane
 *   dock    — floating bottom dock, full-width content
 *
 * The removed Top Workspace value (`top`) migrates to Classic.
 *
 * Choice is stored in localStorage and applied as
 * `data-cd-layout` on <html>; the root-layout inline script restores
 * it before first paint. Shared by Creative Director + Super Admin.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

export type CdLayout = 'classic' | 'rail' | 'focus' | 'board' | 'split' | 'dock';

export const CD_LAYOUT_KEY = 'swalekhani-dashboard-layout';
const CD_LAYOUT_EVENT = 'swalekhani-dashboard-layout-change';
const OLD_THEME_KEY = 'swalekhani-dashboard-theme';

export const CD_LAYOUTS: { id: CdLayout; name: string; desc: string }[] = [
  { id: 'classic', name: 'Type 1 · Classic', desc: 'Left sidebar — the familiar dashboard' },
  { id: 'rail', name: 'Type 2 · Command Hub', desc: 'Slim icon rail, command search, dense cards' },
  { id: 'focus', name: 'Type 3 · Focus', desc: 'Single centred column, today first, nav in header menu' },
  { id: 'board', name: 'Type 4 · Work Board', desc: 'Board columns for work, compact sidebar' },
  { id: 'split', name: 'Type 5 · Split Workspace', desc: 'List rail beside a calm detail pane' },
  { id: 'dock', name: 'Type 6 · Floating Dock', desc: 'Bottom dock navigation, full-width content' },
];

function normalizeCdLayout(v: string | null): CdLayout {
  // Removed Top Workspace (`top`) and any unknown value fall back to Classic.
  return v === 'rail' || v === 'focus' || v === 'board' || v === 'split' || v === 'dock'
    ? v
    : 'classic';
}

export function readCdLayout(): CdLayout {
  try {
    const stored = localStorage.getItem(CD_LAYOUT_KEY);
    const layout = normalizeCdLayout(stored);
    if (stored !== layout) localStorage.setItem(CD_LAYOUT_KEY, layout);
    return layout;
  } catch {}
  return 'classic';
}

export function applyCdLayout(layout: CdLayout, persist = true) {
  try {
    document.documentElement.dataset.cdLayout = layout;
    // Old colour themes are gone — never leave their attribute/key.
    delete document.documentElement.dataset.cdTheme;
    localStorage.removeItem(OLD_THEME_KEY);
    if (persist) localStorage.setItem(CD_LAYOUT_KEY, layout);
  } catch {}
}

/** Apply the saved layout type on mount (root-layout script already
 *  set it before paint; this keeps SPA navigation honest). */
export function LayoutInit() {
  useEffect(() => {
    applyCdLayout(readCdLayout(), false);
  }, []);
  return null;
}

export function useCdLayout(): [CdLayout, (t: CdLayout) => void] {
  const [layout, setLayout] = useState<CdLayout>('classic');

  useEffect(() => {
    setLayout(readCdLayout());
    const onEvent = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      const next = normalizeCdLayout(detail);
      setLayout(next);
      if (detail !== next) applyCdLayout(next);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === CD_LAYOUT_KEY) {
        const next = normalizeCdLayout(e.newValue);
        setLayout(next);
        applyCdLayout(next, e.newValue !== next);
      }
    };
    window.addEventListener(CD_LAYOUT_EVENT, onEvent);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(CD_LAYOUT_EVENT, onEvent);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const pick = useCallback((next: CdLayout) => {
    setLayout(next);
    applyCdLayout(next);
    try {
      window.dispatchEvent(new CustomEvent<CdLayout>(CD_LAYOUT_EVENT, { detail: next }));
    } catch {}
  }, []);

  return [layout, pick];
}

const LayoutIcon = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="3" width="18" height="18" rx="3" />
    <path d="M9 3v18M9 9h12" />
  </svg>
);

/** Mini wireframe preview of each shell type. */
function Wireframe({ id, accent, soft, border }: { id: CdLayout; accent: string; soft: string; border: string }) {
  const bar = (style: React.CSSProperties) => (
    <span style={{ display: 'block', borderRadius: 3, background: soft, ...style }} />
  );
  return (
    <span aria-hidden="true" style={{
      display: 'flex', flexShrink: 0, width: 54, height: 40, borderRadius: 9,
      border: `1px solid ${border}`, overflow: 'hidden', background: '#fff',
      flexDirection: 'row',
    }}>
      {id === 'classic' && (
        <>
          <span style={{ width: 16, background: soft, borderRight: `1px solid ${border}`, padding: 4, display: 'grid', gap: 3, alignContent: 'start' }}>
            {bar({ height: 4, background: accent })}{bar({ height: 3 })}{bar({ height: 3 })}{bar({ height: 3 })}
          </span>
          <span style={{ flex: 1, padding: 5, display: 'grid', gap: 4, alignContent: 'start' }}>
            {bar({ height: 5, width: '70%' })}
            <span style={{ display: 'flex', gap: 3 }}>{bar({ height: 12, flex: 1 })}{bar({ height: 12, flex: 1 })}</span>
          </span>
        </>
      )}
      {id === 'rail' && (
        <>
          <span style={{ width: 10, background: soft, borderRight: `1px solid ${border}`, padding: '4px 2px', display: 'grid', gap: 4, alignContent: 'start', justifyItems: 'center' }}>
            {bar({ width: 5, height: 5, borderRadius: 2, background: accent })}
            {bar({ width: 5, height: 5, borderRadius: 2 })}{bar({ width: 5, height: 5, borderRadius: 2 })}{bar({ width: 5, height: 5, borderRadius: 2 })}
          </span>
          <span style={{ flex: 1, padding: 5, display: 'grid', gap: 4, alignContent: 'start' }}>
            {bar({ height: 7, borderRadius: 99, border: `1px solid ${border}`, background: '#fff' })}
            <span style={{ display: 'flex', gap: 3 }}>{bar({ height: 11, flex: 1 })}{bar({ height: 11, flex: 1 })}{bar({ height: 11, flex: 1 })}</span>
          </span>
        </>
      )}
      {id === 'focus' && (
        <span style={{ flex: 1, padding: '5px 12px', display: 'grid', gap: 4, alignContent: 'start' }}>
          {bar({ height: 6, width: '75%', background: accent })}
          {bar({ height: 4, width: '55%' })}
          {bar({ height: 13 })}
          {bar({ height: 9 })}
        </span>
      )}
      {id === 'board' && (
        <>
          <span style={{ width: 12, background: soft, borderRight: `1px solid ${border}`, padding: 4, display: 'grid', gap: 3, alignContent: 'start' }}>
            {bar({ height: 4, background: accent })}{bar({ height: 3 })}{bar({ height: 3 })}
          </span>
          <span style={{ flex: 1, padding: 4, display: 'flex', gap: 3 }}>
            {[0, 1, 2].map((i) => (
              <span key={i} style={{ flex: 1, display: 'grid', gap: 3, alignContent: 'start' }}>
                {bar({ height: 4, background: i === 0 ? accent : soft })}
                {bar({ height: 10 })}{bar({ height: 8 })}
              </span>
            ))}
          </span>
        </>
      )}
      {id === 'split' && (
        <>
          <span style={{ width: 20, background: soft, borderRight: `1px solid ${border}`, padding: 4, display: 'grid', gap: 3, alignContent: 'start' }}>
            {bar({ height: 5, background: accent })}{bar({ height: 5 })}{bar({ height: 5 })}{bar({ height: 5 })}
          </span>
          <span style={{ flex: 1, padding: 5, display: 'grid', gap: 4, alignContent: 'start' }}>
            {bar({ height: 5, width: '65%' })}{bar({ height: 14 })}{bar({ height: 4, width: '80%' })}
          </span>
        </>
      )}
      {id === 'dock' && (
        <span style={{ flex: 1, padding: 5, display: 'grid', gap: 4, alignContent: 'start', position: 'relative' }}>
          {bar({ height: 5, width: '60%' })}
          <span style={{ display: 'flex', gap: 3 }}>{bar({ height: 11, flex: 1 })}{bar({ height: 11, flex: 1 })}</span>
          <span style={{
            position: 'absolute', left: '50%', transform: 'translateX(-50%)', bottom: 3,
            display: 'flex', gap: 3, padding: '3px 6px', borderRadius: 99,
            background: soft, border: `1px solid ${border}`,
          }}>
            {bar({ width: 5, height: 5, borderRadius: 2, background: accent })}
            {bar({ width: 5, height: 5, borderRadius: 2 })}{bar({ width: 5, height: 5, borderRadius: 2 })}{bar({ width: 5, height: 5, borderRadius: 2 })}
          </span>
        </span>
      )}
    </span>
  );
}

/**
 * Layout switcher: round header button opening a panel with the
 * six dashboard types and wireframe previews. One tap applies
 * instantly. Self-contained inline styles so it works in both
 * dashboards without either stylesheet.
 */
export function LayoutSwitcher({ label = false }: { label?: boolean }) {
  const [layout, pick] = useCdLayout();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const surface = 'var(--cd-surface, var(--sa-surface, #ffffff))';
  const border = 'var(--cd-border, var(--sa-border, #e9e1d2))';
  const text = 'var(--cd-text, var(--sa-text, #1c2434))';
  const muted = 'var(--cd-muted, var(--sa-muted, #5d6d84))';
  const soft = 'var(--cd-surface-2, var(--sa-soft, #f6f1e7))';
  const accent = 'var(--cd-accent, var(--sa-accent, #f26a36))';
  const activeName = CD_LAYOUTS.find((t) => t.id === layout)?.name ?? 'Type 1 · Classic';

  return (
    <div ref={wrapRef} style={{ position: 'relative', flexShrink: 0 }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Dashboard layout: ${activeName}. Change layout type`}
        title={`Layout: ${activeName}`}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 7,
          height: 42, minWidth: 42, justifyContent: 'center',
          padding: label ? '0 14px' : 0, borderRadius: 999,
          background: surface, border: `1px solid ${border}`,
          color: muted, cursor: 'pointer', fontFamily: 'inherit',
          fontSize: 13.5, fontWeight: 700,
        }}
      >
        {LayoutIcon}
        {label ? <span>Layout</span> : null}
      </button>
      {open && (
        <div
          role="listbox"
          aria-label="Choose dashboard layout type"
          style={{
            position: 'absolute', top: 'calc(100% + 10px)', right: 0, zIndex: 500,
            width: 'min(330px, calc(100vw - 24px))', boxSizing: 'border-box', maxHeight: 'min(72dvh, 580px)', overflowY: 'auto',
            background: surface, color: text, border: `1px solid ${border}`,
            borderRadius: 20, padding: 10,
            boxShadow: '0 24px 60px rgba(15, 23, 42, .22)',
          }}
        >
          <p style={{ margin: '4px 8px 8px', fontSize: 12, fontWeight: 800, letterSpacing: '.12em', color: muted }}>
            DASHBOARD TYPE
          </p>
          {CD_LAYOUTS.map((t) => {
            const on = t.id === layout;
            return (
              <button
                key={t.id}
                type="button"
                role="option"
                aria-selected={on}
                onClick={() => { pick(t.id); setOpen(false); }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 12, width: '100%',
                  textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit',
                  padding: '10px 10px', borderRadius: 14, minHeight: 62,
                  background: on ? soft : 'transparent',
                  border: `1.5px solid ${on ? accent : 'transparent'}`,
                  color: text,
                }}
              >
                <Wireframe id={t.id} accent={accent} soft={soft} border={border} />
                <span style={{ minWidth: 0, flex: 1 }}>
                  <span style={{ display: 'block', fontSize: 14, fontWeight: 750, lineHeight: 1.3 }}>{t.name}</span>
                  <span style={{ display: 'block', fontSize: 12, color: muted, lineHeight: 1.4 }}>{t.desc}</span>
                </span>
                {on && (
                  <span aria-hidden="true" style={{ color: accent, fontWeight: 900, fontSize: 16, flexShrink: 0 }}>✓</span>
                )}
              </button>
            );
          })}
          <p style={{ margin: '8px 8px 4px', fontSize: 12, color: muted, lineHeight: 1.45 }}>
            Same pages and data — only the dashboard shape changes. Applies to dashboard + Super Admin on this device.
          </p>
        </div>
      )}
    </div>
  );
}
