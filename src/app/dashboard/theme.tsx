'use client';

/**
 * Dashboard theme options (2026-12-22, branch redesign-themes).
 *
 * One shared picker for the Creative Director dashboard AND Super
 * Admin. The choice is stored in localStorage and applied as
 * `data-cd-theme` on <html>; the actual look lives in CSS override
 * blocks (dashboard.module.css + Super Admin STYLES) keyed off that
 * attribute. Default is "current" — the design-baseline look — so
 * nothing changes until the user picks another theme.
 *
 * NOTE: localStorage key is `swalekhani-dashboard-theme`, NOT
 * `swalekhani-theme` (that one is the site light/dark preference,
 * read by the inline script in src/app/layout.tsx, which also
 * restores data-cd-theme before first paint).
 */
import { useCallback, useEffect, useRef, useState } from 'react';

export type CdTheme = 'current' | 'apple' | 'fintech' | 'editorial';

export const CD_THEME_KEY = 'swalekhani-dashboard-theme';
const CD_THEME_EVENT = 'swalekhani-dashboard-theme-change';

export const CD_THEMES: {
  id: CdTheme;
  name: string;
  desc: string;
  /** [canvas, surface, accent] preview swatches */
  swatches: [string, string, string];
}[] = [
  {
    id: 'current',
    name: 'Current',
    desc: 'Warm cream, soft orange — today’s design',
    swatches: ['#faf8f3', '#ffffff', '#f26a36'],
  },
  {
    id: 'apple',
    name: 'A · Apple-like',
    desc: 'Frosted glass, blue accent, soft grouped cards',
    swatches: ['#f5f5f7', '#ffffff', '#0071e3'],
  },
  {
    id: 'fintech',
    name: 'B · Fintech organised',
    desc: 'Warm paper, sage & teal, structured data feel',
    swatches: ['#f2efe6', '#fffdf8', '#0f766e'],
  },
  {
    id: 'editorial',
    name: 'C · Warm editorial',
    desc: 'Paper texture, serif headings, maroon & gold seal',
    swatches: ['#faf3e7', '#fffdf7', '#8c3b2e'],
  },
];

function isCdTheme(v: string | null): v is CdTheme {
  return v === 'current' || v === 'apple' || v === 'fintech' || v === 'editorial';
}

export function readCdTheme(): CdTheme {
  try {
    const stored = localStorage.getItem(CD_THEME_KEY);
    if (isCdTheme(stored)) return stored;
  } catch {}
  return 'current';
}

export function applyCdTheme(theme: CdTheme, persist = true) {
  try {
    document.documentElement.dataset.cdTheme = theme;
    if (persist) localStorage.setItem(CD_THEME_KEY, theme);
  } catch {}
}

/** Apply the saved theme on mount (the root-layout inline script
 *  already set it before paint; this keeps SPA navigation honest). */
export function ThemeInit() {
  useEffect(() => {
    applyCdTheme(readCdTheme(), false);
  }, []);
  return null;
}

export function useCdTheme(): [CdTheme, (t: CdTheme) => void] {
  const [theme, setTheme] = useState<CdTheme>('current');

  useEffect(() => {
    setTheme(readCdTheme());
    const onEvent = (e: Event) => {
      const detail = (e as CustomEvent<CdTheme>).detail;
      if (isCdTheme(detail)) setTheme(detail);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === CD_THEME_KEY) {
        const next = isCdTheme(e.newValue) ? e.newValue : 'current';
        setTheme(next);
        applyCdTheme(next, false);
      }
    };
    window.addEventListener(CD_THEME_EVENT, onEvent);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(CD_THEME_EVENT, onEvent);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const pick = useCallback((next: CdTheme) => {
    setTheme(next);
    applyCdTheme(next);
    try {
      window.dispatchEvent(new CustomEvent<CdTheme>(CD_THEME_EVENT, { detail: next }));
    } catch {}
  }, []);

  return [theme, pick];
}

const PaletteIcon = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 21a9 9 0 1 1 9-9c0 2.2-1.8 3.5-3.6 3.5H14a2.5 2.5 0 0 0-1.9 4c.4.5.2 1.5-.1 1.5Z" />
    <circle cx="7.5" cy="10.5" r="1" fill="currentColor" stroke="none" />
    <circle cx="12" cy="7.5" r="1" fill="currentColor" stroke="none" />
    <circle cx="16.5" cy="10.5" r="1" fill="currentColor" stroke="none" />
  </svg>
);

/**
 * Theme picker: round header button opening a small panel with the
 * four options and preview swatches. One tap applies instantly.
 * Self-contained inline styles (CSS vars with fallbacks) so the same
 * component works in the dashboard (dashboard.module.css vars) and
 * Super Admin (its own --sa-* vars) without either stylesheet.
 */
export function ThemePicker({ label = false }: { label?: boolean }) {
  const [theme, pick] = useCdTheme();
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
  const activeName = CD_THEMES.find((t) => t.id === theme)?.name ?? 'Current';

  return (
    <div ref={wrapRef} style={{ position: 'relative', flexShrink: 0 }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Dashboard theme: ${activeName}. Change theme`}
        title={`Theme: ${activeName}`}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 7,
          height: 42, minWidth: 42, justifyContent: 'center',
          padding: label ? '0 14px' : 0, borderRadius: 999,
          background: surface, border: `1px solid ${border}`,
          color: muted, cursor: 'pointer', fontFamily: 'inherit',
          fontSize: 13.5, fontWeight: 700,
        }}
      >
        {PaletteIcon}
        {label ? <span>Theme</span> : null}
      </button>
      {open && (
        <div
          role="listbox"
          aria-label="Choose dashboard theme"
          style={{
            position: 'absolute', top: 'calc(100% + 10px)', right: 0, zIndex: 500,
            width: 'min(318px, calc(100vw - 24px))', boxSizing: 'border-box',
            background: surface, color: text, border: `1px solid ${border}`,
            borderRadius: 20, padding: 10,
            boxShadow: '0 24px 60px rgba(15, 23, 42, .22)',
          }}
        >
          <p style={{ margin: '4px 8px 8px', fontSize: 12, fontWeight: 800, letterSpacing: '.12em', color: muted }}>
            DASHBOARD THEME
          </p>
          {CD_THEMES.map((t) => {
            const on = t.id === theme;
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
                  padding: '10px 10px', borderRadius: 14, minHeight: 56,
                  background: on ? soft : 'transparent',
                  border: `1.5px solid ${on ? accent : 'transparent'}`,
                  color: text,
                }}
              >
                <span aria-hidden="true" style={{
                  display: 'inline-flex', flexShrink: 0, borderRadius: 999,
                  overflow: 'hidden', border: `1px solid ${border}`,
                }}>
                  {t.swatches.map((c) => (
                    <span key={c} style={{ width: 16, height: 26, background: c, display: 'block' }} />
                  ))}
                </span>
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
            Applies to dashboard + Super Admin on this device.
          </p>
        </div>
      )}
    </div>
  );
}
