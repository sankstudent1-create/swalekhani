'use client';

/**
 * Super Admin — manage all Swalekhani Creative Director users + the site.
 * Sidebar navigation (Overview / People / Site / Work), calm cream theme
 * matching the Creative Director dashboard, orange accent, SVG icons,
 * animated cards. Data is real (service-role API, admin-email gated).
 * Site View + Performance run a live same-origin page check in-browser.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { dashboardApi } from '@/lib/dashboard/client';

interface Row { [k: string]: unknown }
interface Data {
  profiles: Row[]; campaigns: Row[]; databases: Row[]; tickets: Row[];
  emails: Row[]; usage: Row[]; logins: Row[]; templates: Row[];
  commProfiles: Row[]; authUsers: Row[];
}

/* ── Colour tokens (single source of truth; mirrored as CSS vars) ────── */
const C = {
  bg: '#faf8f3',          // page canvas (warm cream)
  surface: '#ffffff',     // cards
  surfaceSoft: '#fbf9f4', // inset panels
  border: '#e9e1d2',      // warm hairline
  borderSoft: '#f3ecdd',
  text: '#1c2434',        // ink
  muted: '#5d6d84',       // secondary text (readable on cream + white)
  faint: '#8a97ab',       // decorative / timestamps only
  accent: '#f26a36',      // brand orange
  accentDeep: '#ea7c28',
  accentInk: '#9a3412',   // orange text on light orange
  accentSoft: '#fdeadd',
  accentRing: '#fdba9b',
  success: '#15803d', successBg: '#dcfce7', successInk: '#166534',
  warning: '#b45309', warningBg: '#fef3c7', warningInk: '#92400e',
  danger: '#dc2626', dangerBg: '#fee2e2', dangerInk: '#991b1b',
  info: '#0369a1', infoBg: '#dbeafe', infoInk: '#1e40af',
  teal: '#0f766e', tealBg: '#ccfbf1', tealInk: '#115e59',
} as const;
const ORANGE = C.accent;
const INK = C.text;
const MUTED = C.muted;
/* Fonts loaded in src/app/super-admin/layout.tsx (Sora + Manrope). */
const FONT_HEAD = "var(--font-sora), var(--font-manrope), system-ui, -apple-system, 'Segoe UI', sans-serif";
const FONT_BODY = "var(--font-manrope), system-ui, -apple-system, 'Segoe UI', sans-serif";

type Section = 'overview' | 'users' | 'approvals' | 'site' | 'performance' | 'calendar' | 'activity';

/* ── Site page catalogue (real routes: src/app + sitemap.ts) ─────────── */
interface SitePage { name: string; path: string }
interface SiteGroup { title: string; pages: SitePage[] }
const SITE_GROUPS: SiteGroup[] = [
  {
    title: 'Main',
    pages: [
      { name: 'Homepage', path: '/' },
      { name: 'About', path: '/about' },
      { name: 'Contact', path: '/contact' },
      { name: 'Settings', path: '/settings' },
    ],
  },
  {
    title: 'Studio / Tools',
    pages: [
      { name: 'Letterpad Studio', path: '/tools/letterpad-generator' },
      { name: 'Creative Director dashboard', path: '/dashboard' },
      { name: 'Dashboard login', path: '/dashboard/login' },
    ],
  },
  {
    title: 'Templates',
    pages: [
      { name: 'All templates', path: '/templates' },
      { name: 'Company letterpad', path: '/templates/company-letterpad' },
      { name: 'School letterpad', path: '/templates/school-letterpad' },
      { name: 'Doctor letterpad', path: '/templates/doctor-letterpad' },
      { name: 'Shop letterpad', path: '/templates/shop-letterpad' },
      { name: 'Advocate', path: '/templates/advocate' },
      { name: 'CA / Accountant', path: '/templates/ca-accountant' },
      { name: 'Real estate dealer', path: '/templates/real-estate-dealer' },
      { name: 'Coaching classes', path: '/templates/coaching-classes' },
      { name: 'Clinic', path: '/templates/clinic' },
      { name: 'Restaurant / Hotel', path: '/templates/restaurant-hotel' },
      { name: 'NGO / Trust', path: '/templates/ngo-trust' },
      { name: 'Contractor / Builder', path: '/templates/contractor-builder' },
      { name: 'Housing society', path: '/templates/housing-society' },
      { name: 'Freelancer', path: '/templates/freelancer' },
    ],
  },
  {
    title: 'Formats',
    pages: [
      { name: 'All formats', path: '/formats' },
      { name: 'Office order', path: '/formats/office-order' },
      { name: 'RTI application', path: '/formats/rti-application' },
      { name: 'Complaint letter', path: '/formats/complaint-letter' },
      { name: 'Leave application', path: '/formats/leave-application' },
    ],
  },
  {
    title: 'Guides',
    pages: [
      { name: 'All guides', path: '/guides' },
      { name: 'Business letter format', path: '/guides/business-letter-format' },
      { name: 'Salary certificate request', path: '/guides/salary-certificate-request-letter' },
      { name: 'Experience letter request', path: '/guides/experience-letter-request' },
      { name: 'Legal notice format', path: '/guides/legal-notice-format' },
      { name: 'Bank letter format', path: '/guides/bank-letter-format' },
      { name: 'Bonafide certificate application', path: '/guides/bonafide-certificate-application' },
    ],
  },
  {
    title: 'Legal / Info',
    pages: [
      { name: 'Privacy policy', path: '/privacy' },
      { name: 'Terms of service', path: '/terms' },
      { name: 'Cookies policy', path: '/cookies' },
      { name: 'Disclaimer', path: '/disclaimer' },
      { name: 'Offline page', path: '/offline' },
      { name: 'Unsubscribe', path: '/unsubscribe' },
    ],
  },
];
const ALL_PAGES = SITE_GROUPS.flatMap((g) => g.pages);

interface CheckResult { status: number; ms: number; ok: boolean }

/* ── Icons (inline SVG, stroke, currentColor) ─────────────────────────── */
function icon(children: React.ReactNode, size = 19) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}
const I = {
  home: icon(<><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /><path d="M9.5 21v-6h5v6" /></>),
  users: icon(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5" /><path d="M16 5.2a3.5 3.5 0 0 1 0 6" /><path d="M17.5 15.3c2 .6 3.5 2.2 4 4.7" /></>),
  badge: icon(<><path d="M12 3l2.2 1.8 2.8-.4 1 2.7 2.5 1.4-1.2 2.6 1.2 2.6-2.5 1.4-1 2.7-2.8-.4L12 21l-2.2-1.8-2.8.4-1-2.7L3.5 15.5l1.2-2.6L3.5 10.3 6 8.9l1-2.7 2.8.4z" /><path d="m9 12 2 2 4-4.5" /></>),
  globe: icon(<><circle cx="12" cy="12" r="9" /><path d="M3 12h18" /><path d="M12 3c2.7 2.6 4 5.7 4 9s-1.3 6.4-4 9c-2.7-2.6-4-5.7-4-9s1.3-6.4 4-9z" /></>),
  gauge: icon(<><path d="M4 14a8 8 0 1 1 16 0" /><path d="M12 14l4-4" /><path d="M2.5 19h19" /><circle cx="12" cy="14" r="1.4" /></>),
  calendar: icon(<><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" /><circle cx="8.5" cy="15" r="1" fill="currentColor" /><circle cx="12" cy="15" r="1" fill="currentColor" /><circle cx="15.5" cy="15" r="1" fill="currentColor" /></>),
  pulse: icon(<path d="M3 12h4l2.5-6 4 12L16 12h5" />),
  search: icon(<><circle cx="11" cy="11" r="7" /><path d="m20.5 20.5-4.6-4.6" /></>, 17),
  refresh: icon(<><path d="M20 12a8 8 0 1 1-2.3-5.6" /><path d="M20 3v4h-4" /></>, 16),
  external: icon(<><path d="M14 4h6v6" /><path d="M20 4 11 13" /><path d="M19 13.5V20a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 4 20V8a1.5 1.5 0 0 1 1.5-1.5H12" /></>, 15),
  chevron: icon(<path d="m9 5 7 7-7 7" />, 16),
  back: icon(<><path d="M19 12H5" /><path d="m11 6-6 6 6 6" /></>, 16),
  mail: icon(<><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m3.5 7 8.5 6 8.5-6" /></>),
  chart: icon(<><path d="M4 20V10M10 20V4M16 20v-8M22 20H2" /></>),
  check: icon(<path d="m4.5 12.5 5 5 10-11" />, 16),
  x: icon(<path d="M6 6l12 12M18 6 6 18" />, 15),
  login: icon(<><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" /><path d="M4 12h11" /><path d="m11 7 5 5-5 5" /></>, 18),
  send: icon(<><path d="M21 3 10.5 13.5" /><path d="M21 3 14 21l-3.5-7.5L3 10z" /></>, 18),
  ticket: icon(<><path d="M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2.5 2.5 0 0 0 0 5v1a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1a2.5 2.5 0 0 0 0-5z" /><path d="M14 6v2M14 11v2M14 16v2" /></>, 18),
  rocket: icon(<><path d="M5 15c-1.5 1.2-2 5-2 5s3.8-.5 5-2" /><path d="M14 4c3-1.5 7-1 7-1s.5 4-1 7l-8.5 8.5a2.1 2.1 0 0 1-3-3z" /><circle cx="15" cy="9" r="2" /></>, 18),
};

/* Friendly pen mascot for empty states (inline SVG, gentle float). */
function PenMascot({ size = 92 }: { size?: number }) {
  return (
    <svg className="sa-mascot" width={size} height={size} viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <ellipse cx="60" cy="106" rx="30" ry="6" fill="#fdeadd" />
      <path d="M38 84c-6 2-11 8-12 14 7-1 13-4 16-9z" fill="#fdba9b" />
      <path d="M78 30c6-8 16-12 24-10-1 9-6 17-14 21z" fill="#fdeadd" stroke="#f26a36" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M84 26c-14 4-30 20-38 38l-6 18 18-6c18-8 34-24 38-38 2-7-5-14-12-12z" fill="#fff" stroke="#1c2434" strokeWidth="3" strokeLinejoin="round" />
      <path d="M40 82l18-6-9-9z" fill="#f26a36" />
      <circle cx="66" cy="50" r="3.2" fill="#1c2434" />
      <circle cx="78" cy="42" r="3.2" fill="#1c2434" />
      <path d="M64 60c3 3 8 3 11 0" stroke="#1c2434" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="58" cy="57" r="4" fill="#fdba9b" opacity=".8" />
      <circle cx="84" cy="50" r="4" fill="#fdba9b" opacity=".8" />
      <path d="M30 98c8-4 16 3 24 0s16 3 24 0 14 2 18 0" stroke="#f26a36" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/* Animated count-up number (instant if user prefers reduced motion). */
function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(0);
  const raf = useRef(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setShown(value); return; }
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 750);
      setShown(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [value]);
  return <>{shown.toLocaleString('en-IN')}</>;
}

function fmtDate(v: unknown) {
  if (!v) return '—';
  return new Date(String(v)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
function fmtTime(v: unknown) {
  if (!v) return '—';
  return new Date(String(v)).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}
/** Full readable stamp for log rows, e.g. "16 Dec 2026, 8:41 PM". */
function fmtDateTime(v: unknown) {
  if (!v) return '—';
  const d = new Date(String(v));
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}
function relTime(v: unknown) {
  if (!v) return '';
  const then = new Date(String(v)).getTime();
  if (Number.isNaN(then)) return '';
  const mins = Math.max(0, Math.round((Date.now() - then) / 60000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.round(days / 30);
  return months < 12 ? `${months}mo ago` : `${Math.round(months / 12)}y ago`;
}
function dayLabel(v: unknown) {
  const d = new Date(String(v));
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

const SECTION_META: Record<Section, { title: string; desc: string }> = {
  overview: { title: 'Overview', desc: 'Your whole platform at a glance — users, letters, health.' },
  users: { title: 'Users', desc: 'Every Creative Director account. Search, filter by plan, change any plan.' },
  approvals: { title: 'Approvals', desc: 'Plan upgrades and support requests waiting for your sign-off.' },
  site: { title: 'Site View', desc: 'Every page of swalekhani.swinfosystems.tech — open any page, or check them all live.' },
  performance: { title: 'Performance', desc: 'Page speed and uptime from the live check, plus product numbers.' },
  calendar: { title: 'Calendar', desc: 'Emails, campaigns and tickets across all users, this month.' },
  activity: { title: 'Activity Log', desc: 'One chronological log of logins, campaigns, emails and tickets across the platform.' },
};

const STYLES = `
.sa-root{
  --sa-bg:${C.bg};--sa-surface:${C.surface};--sa-soft:${C.surfaceSoft};
  --sa-border:${C.border};--sa-border-soft:${C.borderSoft};
  --sa-text:${C.text};--sa-muted:${C.muted};--sa-faint:${C.faint};
  --sa-accent:${C.accent};--sa-accent-deep:${C.accentDeep};
  --sa-accent-ink:${C.accentInk};--sa-accent-soft:${C.accentSoft};--sa-accent-ring:${C.accentRing};
  --sa-success:${C.success};--sa-success-bg:${C.successBg};--sa-success-ink:${C.successInk};
  --sa-warning:${C.warning};--sa-warning-bg:${C.warningBg};--sa-warning-ink:${C.warningInk};
  --sa-danger:${C.danger};--sa-danger-bg:${C.dangerBg};--sa-danger-ink:${C.dangerInk};
  --sa-info:${C.info};--sa-info-bg:${C.infoBg};--sa-info-ink:${C.infoInk};
  min-height:100dvh;color:var(--sa-text);
  font-family:var(--font-manrope),system-ui,-apple-system,"Segoe UI",sans-serif;
  font-size:15px;line-height:1.5;-webkit-font-smoothing:antialiased;
  background:radial-gradient(900px 420px at 88% -10%,rgba(242,106,54,.10),transparent 60%),
  radial-gradient(700px 380px at -10% 0%,rgba(234,124,40,.07),transparent 55%),var(--sa-bg)}
.sa-root h1,.sa-root h2,.sa-root h3,.sa-brand b,.sa-num{
  font-family:var(--font-sora),var(--font-manrope),system-ui,sans-serif;letter-spacing:-.015em}
.sa-root button,.sa-root input,.sa-root select{font-family:inherit}
.sa-shell{display:grid;grid-template-columns:262px minmax(0,1fr);min-height:100dvh}
.sa-side{position:sticky;top:0;height:100dvh;overflow-y:auto;display:flex;flex-direction:column;gap:4px;
  padding:22px 16px 18px;border-right:1px solid var(--sa-border);background:rgba(255,255,255,.78);backdrop-filter:blur(8px)}
.sa-brand{display:flex;align-items:center;gap:12px;padding:2px 8px 18px;min-width:0}
.sa-brand img{flex:none;border-radius:14px;border:2px solid var(--sa-accent-ring);box-shadow:0 6px 16px rgba(242,106,54,.25)}
.sa-brand>div{min-width:0}
.sa-brand b{display:block;font-size:18px;line-height:1.2;overflow-wrap:anywhere}
.sa-brand span{display:block;font-size:10.5px;font-weight:800;letter-spacing:.18em;color:var(--sa-accent);line-height:1.5}
.sa-group{font-size:10.5px;font-weight:800;letter-spacing:.16em;color:var(--sa-faint);padding:16px 12px 6px}
.sa-nav{display:flex;align-items:center;gap:11px;width:100%;text-align:left;border:none;background:none;cursor:pointer;
  padding:10.5px 12px;border-radius:13px;font-size:14.5px;font-weight:650;color:#46566c;line-height:1.35;
  transition:background .18s ease,color .18s ease,transform .18s ease}
.sa-nav svg{flex:none}
.sa-nav:hover{background:#f6f1e7;color:var(--sa-text);transform:translateX(2px)}
.sa-nav.on{background:linear-gradient(135deg,var(--sa-accent),var(--sa-accent-deep));color:#fff;box-shadow:0 8px 20px rgba(242,106,54,.32)}
.sa-nav .sa-badge{margin-left:auto;background:var(--sa-danger);color:#fff;border-radius:999px;min-width:22px;height:22px;
  display:grid;place-items:center;font-size:12px;font-weight:800;padding:0 6px;flex:none}
.sa-nav.on .sa-badge{background:#fff;color:#c2410c}
.sa-side-foot{margin-top:auto;display:grid;gap:4px;padding-top:16px;border-top:1px solid var(--sa-border)}
.sa-side-foot a{display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:12px;color:#46566c;
  font-size:13.5px;font-weight:650;text-decoration:none;transition:background .18s ease,color .18s ease}
.sa-side-foot a:hover{background:#f6f1e7;color:var(--sa-text)}
.sa-main{padding:30px 34px 56px;min-width:0}
.sa-inner{max-width:1120px;margin:0 auto}
.sa-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px 20px;flex-wrap:wrap;margin-bottom:22px}
.sa-head>div:first-child{min-width:0;flex:1 1 280px}
.sa-head h1{margin:0;font-size:32px;line-height:1.15;overflow-wrap:anywhere}
.sa-head p{margin:6px 0 0;color:var(--sa-muted);font-size:14.5px;line-height:1.55;max-width:640px}
.sa-head-tools{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding-top:4px}
.sa-updated{color:var(--sa-muted);font-size:12.5px;font-weight:600;white-space:nowrap}
.sa-btn{display:inline-flex;align-items:center;gap:8px;border:none;cursor:pointer;border-radius:999px;
  padding:11px 19px;font-weight:800;font-size:13.5px;line-height:1.3;
  transition:transform .15s ease,box-shadow .15s ease,background .15s ease}
.sa-btn:active{transform:scale(.97)}
.sa-btn-primary{background:linear-gradient(135deg,var(--sa-accent),var(--sa-accent-deep));color:#fff;box-shadow:0 8px 20px rgba(242,106,54,.3)}
.sa-btn-primary:hover{transform:translateY(-1px);box-shadow:0 12px 26px rgba(242,106,54,.38)}
.sa-btn-ghost{background:var(--sa-surface);color:var(--sa-text);border:1px solid var(--sa-border)}
.sa-btn-ghost:hover{border-color:var(--sa-accent-ring);color:var(--sa-accent-ink)}
.sa-btn:disabled{opacity:.55;cursor:wait;transform:none}
.sa-spin{animation:sa-spin .8s linear infinite}
@keyframes sa-spin{to{transform:rotate(360deg)}}
.sa-section{animation:sa-in .38s cubic-bezier(.22,.9,.3,1) both}
@keyframes sa-in{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
.sa-card{background:var(--sa-surface);border:1px solid var(--sa-border-soft);border-radius:20px;padding:22px;
  box-shadow:0 6px 24px rgba(30,41,59,.05);transition:transform .2s ease,box-shadow .2s ease}
.sa-lift:hover{transform:translateY(-3px);box-shadow:0 16px 38px rgba(30,41,59,.11)}
.sa-grid{display:grid;gap:16px}
.sa-notice{padding:14px 18px;margin-bottom:16px;font-weight:650;border-radius:16px;animation:sa-in .3s ease both}
.sa-bar-track{background:#f6f1e7;border-radius:999px;height:9px;overflow:hidden}
.sa-bar-fill{display:block;height:100%;border-radius:999px;animation:sa-grow .9s cubic-bezier(.22,.9,.3,1) both}
@keyframes sa-grow{from{width:0}}
.sa-chip{border:1px solid var(--sa-border);background:var(--sa-surface);color:#46566c;border-radius:999px;padding:8px 16px;
  font-weight:750;font-size:13px;cursor:pointer;transition:all .15s ease}
.sa-chip:hover{border-color:var(--sa-accent-ring);color:var(--sa-accent-ink)}
.sa-chip.on{background:var(--sa-accent-soft);border-color:var(--sa-accent-ring);color:var(--sa-accent-ink)}
.sa-search{display:flex;align-items:center;gap:10px;background:var(--sa-surface);border:1px solid var(--sa-border);border-radius:14px;
  padding:0 15px;max-width:440px;flex:1;min-width:230px;color:var(--sa-faint);transition:border-color .15s ease,box-shadow .15s ease}
.sa-search:focus-within{border-color:var(--sa-accent-ring);box-shadow:0 0 0 4px rgba(242,106,54,.12);color:var(--sa-accent)}
.sa-search input{border:none;outline:none;background:none;padding:13px 0;font-size:15px;width:100%;color:var(--sa-text)}
.sa-table{width:100%;border-collapse:collapse;font-size:14px;min-width:840px}
.sa-table th{text-align:left;color:var(--sa-muted);font-size:11.5px;letter-spacing:.07em;padding:12px 14px;white-space:nowrap}
.sa-table td{padding:13px 14px;border-top:1px solid var(--sa-border-soft);vertical-align:middle}
.sa-table tbody tr{transition:background .15s ease}
.sa-table tbody tr:hover{background:#fffaf4}
.sa-select{padding:8px 10px;border-radius:10px;border:1px solid var(--sa-border);font-weight:650;background:var(--sa-surface);cursor:pointer;color:var(--sa-text)}
.sa-plan{display:inline-block;border-radius:999px;padding:4px 11px;font-weight:800;font-size:12.5px;text-transform:capitalize}
.sa-pill{display:inline-flex;align-items:center;gap:5px;border-radius:999px;padding:3px 10px;font-weight:800;font-size:12px;line-height:1.45;text-transform:capitalize;white-space:nowrap}
.sa-pill.ok{background:var(--sa-success-bg);color:var(--sa-success-ink)}
.sa-pill.bad{background:var(--sa-danger-bg);color:var(--sa-danger-ink)}
.sa-pill.wait{background:var(--sa-warning-bg);color:var(--sa-warning-ink)}
.sa-pill.info{background:var(--sa-info-bg);color:var(--sa-info-ink)}
.sa-pill.neutral{background:#f6f1e7;color:var(--sa-muted)}
.sa-page-row{display:flex;align-items:center;gap:13px;padding:11px 14px;border-radius:14px;transition:background .15s ease}
.sa-page-row:hover{background:#fffaf4}
.sa-dot{width:10px;height:10px;border-radius:50%;flex:none;background:#e2e8f0;transition:background .3s ease}
.sa-dot.ok{background:#22c55e;box-shadow:0 0 0 4px rgba(34,197,94,.16)}
.sa-dot.bad{background:var(--sa-danger);box-shadow:0 0 0 4px rgba(220,38,38,.14)}
.sa-dot.checking{background:var(--sa-accent);animation:sa-pulse 1s ease-in-out infinite}
@keyframes sa-pulse{50%{opacity:.35}}
.sa-open{display:inline-flex;align-items:center;gap:5px;color:var(--sa-accent-ink);font-weight:800;font-size:13px;text-decoration:none;
  padding:7px 12px;border-radius:999px;background:var(--sa-accent-soft);transition:background .15s ease,transform .15s ease;flex:none}
.sa-open:hover{background:var(--sa-accent-ring);transform:translateY(-1px)}
.sa-progress{height:10px;background:#f6f1e7;border-radius:999px;overflow:hidden}
.sa-progress>span{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,var(--sa-accent),var(--sa-accent-deep));
  transition:width .35s ease}
.sa-mascot{animation:sa-float 3.2s ease-in-out infinite}
@keyframes sa-float{0%,100%{transform:translateY(0) rotate(-1.5deg)}50%{transform:translateY(-8px) rotate(1.5deg)}}
.sa-empty{text-align:center;padding:38px 22px}
.sa-cal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:7px}
.sa-cal-day{min-height:78px;border-radius:14px;padding:8px;min-width:0;background:var(--sa-soft);border:1px solid var(--sa-border-soft)}
.sa-cal-chip{border-radius:7px;padding:2px 7px;font-size:11px;margin-top:5px;font-weight:700;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sa-quick{display:flex;align-items:center;gap:14px;text-align:left;width:100%;cursor:pointer;color:var(--sa-text)}
.sa-quick .sa-quick-ic{width:46px;height:46px;flex:none;border-radius:15px;display:grid;place-items:center;color:#fff}
.sa-quick .sa-quick-go{margin-left:auto;color:#c3ccd9;transition:transform .18s ease,color .18s ease;flex:none}
.sa-quick:hover .sa-quick-go{transform:translateX(4px);color:var(--sa-accent)}
.sa-bar-row{display:grid;grid-template-columns:minmax(120px,230px) 1fr 70px;gap:14px;align-items:center}
.sa-bar-row .sa-bar-name{font-size:14px;font-weight:650;min-width:0;overflow-wrap:anywhere;line-height:1.4}
.sa-log-day{font-size:12px;font-weight:800;letter-spacing:.12em;color:var(--sa-muted);text-transform:uppercase;margin:22px 4px 10px}
.sa-log-day:first-child{margin-top:2px}
.sa-log-list{background:var(--sa-surface);border:1px solid var(--sa-border-soft);border-radius:20px;padding:8px;box-shadow:0 6px 24px rgba(30,41,59,.05)}
.sa-log-row{display:flex;gap:14px;align-items:flex-start;padding:13px 12px;border-radius:14px;transition:background .15s ease}
.sa-log-row+.sa-log-row{border-top:1px solid var(--sa-border-soft)}
.sa-log-row:hover{background:#fffaf4}
.sa-log-ic{width:40px;height:40px;flex:none;border-radius:13px;display:grid;place-items:center}
.sa-log-main{flex:1;min-width:0}
.sa-log-title{font-weight:700;font-size:14.5px;line-height:1.45;overflow-wrap:anywhere}
.sa-log-sub{color:var(--sa-muted);font-size:13px;line-height:1.5;overflow-wrap:anywhere;margin-top:1px}
.sa-log-meta{flex:none;text-align:right;display:grid;justify-items:end;gap:4px}
.sa-log-time{font-size:12.5px;font-weight:650;color:var(--sa-muted);white-space:nowrap}
.sa-log-rel{font-size:12px;color:var(--sa-faint);white-space:nowrap}
@media (max-width:900px){
  .sa-shell{grid-template-columns:1fr}
  .sa-side{position:sticky;top:0;height:auto;overflow:visible;z-index:40;padding:12px 14px 10px;border-right:none;border-bottom:1px solid var(--sa-border)}
  .sa-brand{padding:0 4px 10px}
  .sa-brand img{width:34px;height:34px}
  .sa-group{display:none}
  .sa-navrow{display:flex;gap:6px;overflow-x:auto;padding:2px 2px 6px;scrollbar-width:none;-webkit-overflow-scrolling:touch}
  .sa-navrow::-webkit-scrollbar{display:none}
  .sa-nav{width:auto;flex:none;padding:9px 14px}
  .sa-nav:hover{transform:none}
  .sa-side-foot{display:flex;flex-wrap:wrap;margin-top:8px;padding-top:10px}
  .sa-side-foot a{padding:7px 10px}
  .sa-main{padding:22px 16px 48px}
  .sa-head h1{font-size:26px}
  .sa-cal-day{min-height:60px;padding:6px}
  .sa-cal-chip{font-size:10px;padding:1px 5px}
}
@media (max-width:560px){
  .sa-head{gap:10px}
  .sa-head-tools{width:100%;justify-content:space-between}
  .sa-card{padding:18px}
  .sa-bar-row{grid-template-columns:1fr 64px;grid-template-rows:auto auto}
  .sa-bar-row .sa-bar-name{grid-column:1/-1}
  .sa-log-row{gap:11px;padding:12px 8px}
  .sa-log-meta{justify-items:end}
  .sa-log-time{white-space:normal}
}
@media (prefers-reduced-motion:reduce){
  .sa-section,.sa-notice,.sa-bar-fill,.sa-mascot,.sa-spin,.sa-dot.checking{animation:none!important}
  .sa-card,.sa-nav,.sa-btn,.sa-open,.sa-quick .sa-quick-go{transition:none!important}
}
`;

export default function SuperAdminPage() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [section, setSection] = useState<Section>('overview');
  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState<'all' | 'free' | 'pro' | 'business'>('all');
  const [busy, setBusy] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [checks, setChecks] = useState<Record<string, CheckResult>>({});
  const [checking, setChecking] = useState(false);
  const [checkedCount, setCheckedCount] = useState(0);
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const [logFilter, setLogFilter] = useState<'all' | 'login' | 'campaign' | 'email' | 'ticket'>('all');
  const [logShown, setLogShown] = useState(100);

  const load = useCallback(async () => {
    try {
      const d = await dashboardApi<Data>('/api/super-admin');
      setData(d);
      setLastUpdated(new Date());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load admin data.');
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  async function act(body: Record<string, unknown>, key: string) {
    setBusy(key); setNotice(''); setError('');
    try {
      const r = await dashboardApi<{ message: string }>('/api/super-admin', {
        method: 'POST', body: JSON.stringify(body),
      });
      setNotice(r.message);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Action failed.');
    } finally { setBusy(''); }
  }

  /* Live site check: fetch every page same-origin, 6 at a time. */
  async function runSiteCheck() {
    if (checking) return;
    setChecking(true);
    setChecks({});
    setCheckedCount(0);
    const queue = [...ALL_PAGES];
    let done = 0;
    async function worker() {
      for (;;) {
        const page = queue.shift();
        if (!page) return;
        const started = performance.now();
        let result: CheckResult;
        try {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 15000);
          const res = await fetch(page.path, { method: 'GET', cache: 'no-store', signal: ctrl.signal });
          clearTimeout(timer);
          await res.text().catch(() => '');
          result = { status: res.status, ms: Math.round(performance.now() - started), ok: res.ok };
        } catch {
          result = { status: 0, ms: Math.round(performance.now() - started), ok: false };
        }
        done += 1;
        setCheckedCount(done);
        setChecks((prev) => ({ ...prev, [page.path]: result }));
      }
    }
    await Promise.all(Array.from({ length: 6 }, worker));
    setCheckedAt(new Date());
    setChecking(false);
  }

  const users = useMemo(() => {
    if (!data) return [];
    return data.authUsers.map((u) => {
      const profile = data.profiles.find((p) => p.id === u.id) || {};
      const orgs = data.commProfiles.filter((c) => c.user_id === u.id);
      return {
        id: String(u.id),
        email: String(u.email || ''),
        name: String(profile.full_name || orgs[0]?.name || ''),
        organisation: String(profile.organisation || orgs[0]?.organisation || ''),
        plan: String(profile.plan || 'free'),
        created: u.created_at,
        lastLogin: u.last_sign_in_at,
        campaigns: data.campaigns.filter((c) => c.user_id === u.id).length,
        databases: data.databases.filter((c) => c.user_id === u.id).length,
        people: data.databases.filter((c) => c.user_id === u.id)
          .reduce((a, c) => a + Number(c.row_count || 0), 0),
        emails: data.emails.filter((c) => c.user_id === u.id).length,
        templates: data.templates.filter((c) => c.owner_id === u.id).length,
      };
    }).sort((a, b) => b.emails + b.campaigns - (a.emails + a.campaigns));
  }, [data]);

  const stats = useMemo(() => {
    if (!data) return null;
    const sent = data.emails.filter((e) => e.status === 'sent').length;
    const failed = data.emails.filter((e) => e.status !== 'sent').length;
    const openTickets = data.tickets.filter((t) => t.status === 'open');
    const letters = data.usage
      .filter((u) => /letter|pdf|print/i.test(String(u.event_type)))
      .reduce((a, u) => a + Number(u.count || 1), 0);
    const health = data.emails.length
      ? Math.round((sent / data.emails.length) * 100)
      : 100;
    // last 12 months activity (emails + campaigns)
    const months: { label: string; emails: number; campaigns: number }[] = [];
    const now = new Date();
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      const inMonth = (v: unknown) => {
        const t = new Date(String(v));
        return `${t.getFullYear()}-${t.getMonth()}` === key;
      };
      months.push({
        label: d.toLocaleDateString('en-IN', { month: 'short' }),
        emails: data.emails.filter((e) => inMonth(e.created_at)).length,
        campaigns: data.campaigns.filter((c) => inMonth(c.created_at)).length,
      });
    }
    return { sent, failed, openTickets, letters, health, months };
  }, [data]);

  /* ── Unified activity log ───────────────────────────────────────────
     Merges logins, campaigns, emails and tickets into one feed,
     newest first. Deduped by type+id; user attribution via the same
     users list the rest of the panel uses; no raw IDs ever shown. */
  const logEntries = useMemo(() => {
    if (!data) return [];
    type LogKind = 'login' | 'campaign' | 'email' | 'ticket';
    interface LogEntry {
      key: string; kind: LogKind; at: string; title: string; sub: string;
      pill?: { label: string; cls: 'ok' | 'bad' | 'wait' | 'info' | 'neutral' };
    }
    const who = (userId: unknown) => {
      const u = users.find((x) => x.id === userId);
      if (!u) return { name: 'Unknown user', email: '' };
      return { name: u.organisation || u.name || u.email || 'User', email: u.email };
    };
    const entries: LogEntry[] = [];
    const seen = new Set<string>();
    const push = (e: LogEntry) => {
      if (!e.at || Number.isNaN(new Date(e.at).getTime())) return;
      if (seen.has(e.key)) return;
      seen.add(e.key);
      entries.push(e);
    };
    for (const l of data.logins) {
      const u = who(l.user_id);
      push({
        key: `login:${String(l.id)}`, kind: 'login', at: String(l.created_at),
        title: `${u.name} signed in`,
        sub: u.email && u.email !== u.name ? u.email : 'Creative Director dashboard',
      });
    }
    for (const c of data.campaigns) {
      const u = who(c.user_id);
      const status = String(c.status || '').trim();
      push({
        key: `campaign:${String(c.id)}`, kind: 'campaign',
        at: String(c.updated_at || c.created_at),
        title: `Campaign “${String(c.name || 'Untitled')}”`,
        sub: [u.name, c.subject ? `Subject: ${String(c.subject)}` : ''].filter(Boolean).join(' · '),
        pill: status ? { label: status, cls: status === 'sent' ? 'ok' : status === 'failed' ? 'bad' : 'info' } : undefined,
      });
    }
    for (const e of data.emails) {
      const u = who(e.user_id);
      const sent = e.status === 'sent';
      push({
        key: `email:${String(e.id)}`, kind: 'email', at: String(e.created_at),
        title: `Email to ${String(e.to_name || e.to_email || 'recipient')}`,
        sub: [e.subject ? String(e.subject) : '', `from ${u.name}`].filter(Boolean).join(' · '),
        pill: { label: sent ? 'sent' : String(e.status || 'failed'), cls: sent ? 'ok' : 'bad' },
      });
    }
    for (const t of data.tickets) {
      const u = who(t.user_id);
      const status = String(t.status || 'open');
      push({
        key: `ticket:${String(t.id)}`, kind: 'ticket', at: String(t.created_at),
        title: `Ticket: ${String(t.subject || 'Support request')}`,
        sub: [u.name, t.category ? String(t.category) : ''].filter(Boolean).join(' · '),
        pill: {
          label: status,
          cls: status === 'approved' ? 'ok' : status === 'rejected' ? 'bad' : status === 'open' ? 'wait' : 'neutral',
        },
      });
    }
    return entries.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  }, [data, users]);

  if (error && !data) {
    return (
      <main className="sa-root" style={{ padding: 32 }}>
        <style>{STYLES}</style>
        <div className="sa-card sa-section" style={{ maxWidth: 560, margin: '60px auto', textAlign: 'center', padding: 36 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/dashboard-logo.png" alt="Swalekhani" width={64} height={64} style={{ borderRadius: 18, border: '2px solid #fdba9b' }} />
          <h1 style={{ fontSize: 22, fontFamily: FONT_HEAD }}>Super Admin</h1>
          <p style={{ color: MUTED }}>{error}</p>
          <p style={{ color: MUTED, fontSize: 14 }}>
            Sign in to the dashboard with your admin account first, then open this page again.
          </p>
          <Link href="/dashboard/login" className="sa-btn sa-btn-primary" style={{ textDecoration: 'none' }}>
            Go to dashboard login
          </Link>
        </div>
      </main>
    );
  }
  if (!data || !stats) {
    return (
      <main className="sa-root" style={{ padding: 32, color: MUTED }}>
        <style>{STYLES}</style>
        <div style={{ display: 'grid', placeItems: 'center', minHeight: '60vh', textAlign: 'center' }}>
          <div>
            <PenMascot />
            <p style={{ fontWeight: 700 }}>Loading Super Admin…</p>
          </div>
        </div>
      </main>
    );
  }

  const today = new Date();
  const maxMonth = Math.max(1, ...stats.months.map((m) => Math.max(m.emails, m.campaigns)));
  const points = (key: 'emails' | 'campaigns') =>
    stats.months.map((m, i) => `${(i / 11) * 100},${36 - (m[key] / maxMonth) * 32}`).join(' ');
  const shownUsers = users.filter(
    (u) => (planFilter === 'all' || u.plan === planFilter) &&
      (!search || `${u.email} ${u.name} ${u.organisation} ${u.plan}`.toLowerCase().includes(search.toLowerCase()))
  );
  const calDays = Array.from({ length: 35 }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), i - today.getDay() + 1);
    const same = (v: unknown) => new Date(String(v)).toDateString() === d.toDateString();
    return {
      d,
      emails: data.emails.filter((e) => same(e.created_at)).length,
      campaigns: data.campaigns.filter((c) => same(c.created_at)).length,
      tickets: data.tickets.filter((t) => same(t.created_at)).length,
    };
  });

  const checkList = ALL_PAGES
    .map((p) => ({ ...p, result: checks[p.path] }))
    .filter((p) => p.result);
  const pagesUp = checkList.filter((p) => p.result.ok).length;
  const avgMs = checkList.length
    ? Math.round(checkList.reduce((a, p) => a + p.result.ms, 0) / checkList.length)
    : 0;
  const slowest = [...checkList].sort((a, b) => b.result.ms - a.result.ms).slice(0, 5);
  const planCounts = (['free', 'pro', 'business'] as const).map((plan) => ({
    plan, count: users.filter((u) => u.plan === plan).length,
  }));

  const navItem = (key: Section, label: string, ic: React.ReactNode, badge?: number) => (
    <button key={key} className={`sa-nav${section === key ? ' on' : ''}`} onClick={() => setSection(key)}>
      {ic}<span>{label}</span>
      {badge ? <span className="sa-badge">{badge}</span> : null}
    </button>
  );

  const checkButton = (
    <button className="sa-btn sa-btn-primary" onClick={runSiteCheck} disabled={checking}>
      <span className={checking ? 'sa-spin' : ''} style={{ display: 'inline-flex' }}>{I.refresh}</span>
      {checking ? `Checking ${checkedCount} of ${ALL_PAGES.length}…` : 'Check all pages'}
    </button>
  );

  return (
    <main className="sa-root">
      <style>{STYLES}</style>
      <div className="sa-shell">
        {/* ── Sidebar ─────────────────────────────────────────────── */}
        <aside className="sa-side">
          <div className="sa-brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/dashboard-logo.png" alt="Swalekhani" width={44} height={44} />
            <div>
              <b>Swalekhani</b>
              <span>SUPER ADMIN</span>
            </div>
          </div>
          <nav className="sa-navrow" aria-label="Super Admin sections">
            {navItem('overview', 'Overview', I.home)}
            <div className="sa-group">PEOPLE</div>
            {navItem('users', 'Users', I.users)}
            {navItem('approvals', 'Approvals', I.badge, stats.openTickets.length)}
            <div className="sa-group">SITE</div>
            {navItem('site', 'Site View', I.globe)}
            {navItem('performance', 'Performance', I.gauge)}
            <div className="sa-group">WORK</div>
            {navItem('calendar', 'Calendar', I.calendar)}
            {navItem('activity', 'Activity Log', I.pulse)}
          </nav>
          <div className="sa-side-foot">
            <Link href="/dashboard">{I.back} Back to dashboard</Link>
            <a href="/" target="_blank" rel="noreferrer">{I.external} View site</a>
          </div>
        </aside>

        {/* ── Main column ─────────────────────────────────────────── */}
        <div className="sa-main">
          <div className="sa-inner">
            <header className="sa-head">
              <div>
                <h1>{SECTION_META[section].title}</h1>
                <p>{SECTION_META[section].desc}</p>
              </div>
              <div className="sa-head-tools">
                {lastUpdated && (
                  <span className="sa-updated">
                    Updated {lastUpdated.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
                  </span>
                )}
                <button className="sa-btn sa-btn-ghost" onClick={refresh} disabled={refreshing}>
                  <span className={refreshing ? 'sa-spin' : ''} style={{ display: 'inline-flex' }}>{I.refresh}</span>
                  Refresh
                </button>
              </div>
            </header>

            {notice && <div className="sa-notice" style={{ background: C.successBg, color: C.successInk }}>{notice}</div>}
            {error && <div className="sa-notice" style={{ background: C.dangerBg, color: C.dangerInk }}>{error}</div>}

            <div key={section} className="sa-section">
            {section === 'overview' && (
              <>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 }}>
                  <p style={{ margin: 0, color: MUTED, fontSize: 15 }}>
                    Good {today.getHours() < 12 ? 'morning' : today.getHours() < 17 ? 'afternoon' : 'evening'}, Sanket ·{' '}
                    {today.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })} ·{' '}
                    <span style={{ color: ORANGE, fontWeight: 750 }}>{stats.openTickets.length} approvals waiting</span>
                  </p>
                  <button className="sa-btn sa-btn-primary" onClick={() => setSection('approvals')}>
                    Review approvals {I.chevron}
                  </button>
                </div>

                <section className="sa-card" style={{ marginTop: 20 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <div style={{ fontSize: 11.5, letterSpacing: '0.14em', color: MUTED, fontWeight: 800 }}>LETTERS SENT IN ALL</div>
                      <div style={{ fontSize: 40, fontWeight: 850, letterSpacing: '-0.03em', fontFamily: FONT_HEAD }}>
                        <CountUp value={stats.sent + stats.letters} />
                      </div>
                      <div style={{ color: MUTED, fontSize: 13.5 }}>
                        <span style={{ background: '#dcfce7', color: '#166534', borderRadius: 999, padding: '2px 8px', fontWeight: 800 }}>{stats.health}% delivered</span>{' '}
                        {stats.failed} failed · {data.campaigns.length} campaigns created
                      </div>
                    </div>
                    <span style={{ background: '#fdeadd', color: '#9a3412', borderRadius: 999, padding: '7px 14px', fontWeight: 750, fontSize: 13, height: 'fit-content' }}>12 months</span>
                  </div>
                  <svg viewBox="0 0 100 40" preserveAspectRatio="none" style={{ width: '100%', height: 190, marginTop: 14 }}>
                    <polyline points={`0,40 ${points('emails')} 100,40`} fill="rgba(242,106,54,.10)" stroke="none" />
                    <polyline points={points('emails')} fill="none" stroke={ORANGE} strokeWidth="0.7" />
                    <polyline points={points('campaigns')} fill="none" stroke="#1e40af" strokeWidth="0.55" strokeDasharray="1.6 1.2" />
                  </svg>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: MUTED, fontSize: 12 }}>
                    {stats.months.map((m, i) => <span key={i}>{m.label}</span>)}
                  </div>
                  <div style={{ marginTop: 10, fontSize: 13, color: MUTED }}>
                    <span style={{ color: ORANGE, fontWeight: 900 }}>—</span> Emails sent&nbsp;&nbsp;
                    <span style={{ color: '#1e40af', fontWeight: 900 }}>- -</span> Campaigns
                  </div>
                </section>

                <section className="sa-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', marginTop: 16 }}>
                  {([
                    ['#ffedd5', 'Total users', users.length, `${users.filter((u) => u.plan !== 'free').length} on paid plans`, 'users'],
                    ['#dbeafe', 'People in databases', data.databases.reduce((a, d) => a + Number(d.row_count || 0), 0), `${data.databases.length} databases uploaded`, 'users'],
                    ['#fef3c7', 'Campaigns', data.campaigns.length, `${data.templates.length} saved templates`, 'activity'],
                    ['#ccfbf1', 'Waiting for your OK', stats.openTickets.length, 'Support + plan requests', 'approvals'],
                  ] as const).map(([bg, label, value, sub, go]) => (
                    <div key={label} className="sa-card sa-lift" style={{ background: bg, border: 'none' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: 13.5, fontWeight: 650 }}>{label}</span>
                        <button onClick={() => setSection(go)} style={{ background: 'rgba(255,255,255,.75)', border: 'none', borderRadius: 999, padding: '6px 12px', fontWeight: 750, cursor: 'pointer', fontSize: 12.5, fontFamily: 'inherit' }}>Open →</button>
                      </div>
                      <div style={{ fontSize: 32, fontWeight: 850, margin: '14px 0 2px', fontFamily: FONT_HEAD }}>
                        <CountUp value={value} />
                      </div>
                      <div style={{ color: '#4b5563', fontSize: 13 }}>{sub}</div>
                    </div>
                  ))}
                </section>

                <section className="sa-card" style={{ marginTop: 16, display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 24 }}>
                  <div>
                    <h3 style={{ margin: '0 0 2px' }}>Platform health</h3>
                    <p style={{ margin: '0 0 16px', color: MUTED, fontSize: 13.5 }}>Email delivery across all users</p>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                      <svg width="104" height="104" viewBox="0 0 104 104">
                        <circle cx="52" cy="52" r="44" fill="none" stroke="#f6f1e7" strokeWidth="11" />
                        <circle cx="52" cy="52" r="44" fill="none" stroke={ORANGE} strokeWidth="11" strokeLinecap="round"
                          strokeDasharray={`${(stats.health / 100) * 276} 276`} transform="rotate(-90 52 52)"
                          style={{ transition: 'stroke-dasharray 1s ease' }} />
                        <text x="52" y="50" textAnchor="middle" fontSize="26" fontWeight="850" fill={INK}>{stats.health}</text>
                        <text x="52" y="68" textAnchor="middle" fontSize="11" fill={MUTED}>of 100</text>
                      </svg>
                      <div style={{ fontSize: 14, lineHeight: 2 }}>
                        Delivered <strong>{stats.sent}</strong><br />
                        Failed <strong>{stats.failed}</strong><br />
                        Open tickets <strong>{stats.openTickets.length}</strong>
                      </div>
                    </div>
                  </div>
                  <div>
                    <h3 style={{ margin: '0 0 14px' }}>Next up</h3>
                    {stats.openTickets.slice(0, 3).map((t) => (
                      <button key={String(t.id)} onClick={() => setSection('approvals')}
                        style={{ display: 'flex', width: '100%', textAlign: 'left', gap: 12, padding: '12px 4px', border: 'none', borderBottom: '1px solid #f6f1e7', background: 'none', cursor: 'pointer', alignItems: 'center', fontFamily: 'inherit', color: INK }}>
                        <span style={{ width: 38, height: 38, borderRadius: '50%', background: '#fdeadd', color: '#9a3412', display: 'grid', placeItems: 'center', fontWeight: 850 }}>!</span>
                        <span style={{ flex: 1 }}>
                          <strong style={{ display: 'block', fontSize: 14.5 }}>{String(t.subject)}</strong>
                          <span style={{ color: MUTED, fontSize: 13 }}>{String(t.category)} · {fmtTime(t.created_at)}</span>
                        </span>
                        <span style={{ color: ORANGE }}>{I.chevron}</span>
                      </button>
                    ))}
                    {stats.openTickets.length === 0 && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                        <PenMascot size={64} />
                        <p style={{ color: MUTED, margin: 0 }}>All clear. No approvals waiting.</p>
                      </div>
                    )}
                  </div>
                </section>

                <h3 style={{ margin: '26px 0 12px', fontFamily: FONT_HEAD, fontSize: 18 }}>Quick actions</h3>
                <section className="sa-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(250px,1fr))' }}>
                  {([
                    ['users', I.users, '#f26a36', 'Manage users', 'Search accounts, change plans'],
                    ['approvals', I.badge, '#0f766e', 'Review approvals', `${stats.openTickets.length} waiting for your OK`],
                    ['site', I.globe, '#0369a1', 'View the site', `${ALL_PAGES.length} pages, open or check live`],
                    ['performance', I.gauge, '#b45309', 'Site performance', 'Speed, uptime, slowest pages'],
                    ['calendar', I.calendar, '#15803d', 'Calendar', 'This month across all users'],
                    ['activity', I.pulse, '#9a3412', 'Activity log', 'Logins, campaigns, emails, tickets'],
                  ] as const).map(([go, ic, colour, title, sub]) => (
                    <button key={go} className="sa-card sa-lift sa-quick" onClick={() => setSection(go)}>
                      <span className="sa-quick-ic" style={{ background: `linear-gradient(135deg, ${colour}, ${colour}cc)` }}>{ic}</span>
                      <span>
                        <strong style={{ display: 'block', fontSize: 15 }}>{title}</strong>
                        <span style={{ color: MUTED, fontSize: 13 }}>{sub}</span>
                      </span>
                      <span className="sa-quick-go">{I.chevron}</span>
                    </button>
                  ))}
                </section>

                <section className="sa-card" style={{ marginTop: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <div>
                      <h3 style={{ margin: 0 }}>Top organisations</h3>
                      <p style={{ margin: '2px 0 0', color: MUTED, fontSize: 13.5 }}>By letters sent</p>
                    </div>
                    <button onClick={() => setSection('users')} style={{ background: 'none', border: 'none', color: ORANGE, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit' }}>All users</button>
                  </div>
                  <div style={{ marginTop: 16, display: 'grid', gap: 13 }}>
                    {users.slice(0, 6).map((u, i) => {
                      const max = Math.max(1, users[0]?.emails || 1);
                      const colours = ['#b45309', '#0369a1', '#9a3412', '#0f766e', '#15803d', '#a16207'];
                      return (
                        <div key={u.id} className="sa-bar-row">
                          <span className="sa-bar-name">
                            {u.organisation || u.name || u.email}
                          </span>
                          <span className="sa-bar-track">
                            <span className="sa-bar-fill" style={{ width: `${Math.max(4, (u.emails / max) * 100)}%`, background: colours[i % colours.length] }} />
                          </span>
                          <strong style={{ textAlign: 'right' }}>{u.emails}</strong>
                        </div>
                      );
                    })}
                    {users.length === 0 && <p style={{ color: MUTED }}>No users yet.</p>}
                  </div>
                </section>
              </>
            )}

            {section === 'users' && (
              <>
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', marginBottom: 16 }}>
                  <label className="sa-search">
                    {I.search}
                    <input value={search} onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search name, organisation, email…" aria-label="Search users" />
                  </label>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {(['all', 'free', 'pro', 'business'] as const).map((p) => (
                      <button key={p} className={`sa-chip${planFilter === p ? ' on' : ''}`}
                        onClick={() => setPlanFilter(p)} style={{ textTransform: 'capitalize' }}>
                        {p === 'all' ? `All (${users.length})` : `${p} (${users.filter((u) => u.plan === p).length})`}
                      </button>
                    ))}
                  </div>
                </div>
                <section className="sa-card" style={{ padding: 8, overflowX: 'auto' }}>
                  <table className="sa-table">
                    <thead>
                      <tr>
                        {['USER', 'PLAN', 'CAMPAIGNS', 'PEOPLE', 'EMAILS', 'JOINED', 'LAST LOGIN', 'CHANGE PLAN'].map((h) => (
                          <th key={h}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {shownUsers.map((u) => (
                        <tr key={u.id}>
                          <td>
                            <strong style={{ display: 'block' }}>{u.organisation || u.name || '—'}</strong>
                            <span style={{ color: MUTED, fontSize: 13 }}>{u.email}</span>
                          </td>
                          <td>
                            <span className="sa-plan" style={{
                              background: u.plan === 'free' ? '#f6f1e7' : '#fdeadd',
                              color: u.plan === 'free' ? MUTED : '#9a3412',
                            }}>{u.plan}</span>
                          </td>
                          <td>{u.campaigns}</td>
                          <td>{u.people.toLocaleString('en-IN')}</td>
                          <td>{u.emails}</td>
                          <td>{fmtDate(u.created)}</td>
                          <td>{fmtDate(u.lastLogin)}</td>
                          <td>
                            <select className="sa-select" value={u.plan} disabled={busy === u.id}
                              aria-label={`Change plan for ${u.email}`}
                              onChange={(e) => act({ action: 'set-plan', userId: u.id, plan: e.target.value }, u.id)}>
                              <option value="free">Free</option>
                              <option value="pro">Pro</option>
                              <option value="business">Business</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {shownUsers.length === 0 && (
                    <div className="sa-empty">
                      <PenMascot size={76} />
                      <p style={{ color: MUTED, margin: '10px 0 0' }}>No users match this search.</p>
                    </div>
                  )}
                </section>
              </>
            )}

            {section === 'approvals' && (
              <>
                <section className="sa-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', marginBottom: 16 }}>
                  {([
                    ['Waiting on you', stats.openTickets.length, 'open requests'],
                    ['Total tickets', data.tickets.length, 'all time'],
                  ] as const).map(([label, value, sub]) => (
                    <div key={label} className="sa-card sa-lift">
                      <div style={{ color: MUTED, fontSize: 13.5, fontWeight: 650 }}>{label}</div>
                      <div style={{ fontSize: 30, fontWeight: 850, margin: '8px 0 2px', fontFamily: FONT_HEAD }}>
                        <CountUp value={value} />
                      </div>
                      <div style={{ color: MUTED, fontSize: 13 }}>{sub}</div>
                    </div>
                  ))}
                  <div className="sa-card sa-lift">
                    <div style={{ color: MUTED, fontSize: 13.5, fontWeight: 650 }}>Oldest waiting</div>
                    <div style={{ fontSize: 19, fontWeight: 800, margin: '12px 0 2px' }}>
                      {stats.openTickets.length ? fmtTime(stats.openTickets[stats.openTickets.length - 1].created_at) : '—'}
                    </div>
                    <div style={{ color: MUTED, fontSize: 13 }}>
                      {stats.openTickets.length ? String(stats.openTickets[stats.openTickets.length - 1].subject) : 'all clear'}
                    </div>
                  </div>
                </section>
                {stats.openTickets.length === 0 && (
                  <section className="sa-card sa-empty" style={{ marginBottom: 16 }}>
                    <PenMascot />
                    <h3 style={{ margin: '12px 0 4px', fontFamily: FONT_HEAD }}>All clear, Sanket</h3>
                    <p style={{ color: MUTED, margin: 0 }}>Nothing is waiting for your OK right now. New plan and support requests will land here.</p>
                  </section>
                )}
                <section className="sa-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))' }}>
                  {data.tickets.map((t) => {
                    const user = users.find((u) => u.id === t.user_id);
                    const open = t.status === 'open';
                    return (
                      <article key={String(t.id)} className="sa-card sa-lift">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ background: '#ccfbf1', color: '#115e59', borderRadius: 999, padding: '4px 11px', fontWeight: 800, fontSize: 12.5, textTransform: 'capitalize' }}>{String(t.category)}</span>
                          <span style={{ color: MUTED, fontSize: 12.5 }}>{fmtTime(t.created_at)}</span>
                        </div>
                        <h3 style={{ margin: '14px 0 8px', fontSize: 17 }}>{String(t.subject)}</h3>
                        <p style={{ background: '#fbf9f4', borderRadius: 12, padding: 13, color: '#374151', fontSize: 14, lineHeight: 1.55 }}>{String(t.message)}</p>
                        <p style={{ fontSize: 13.5, color: MUTED }}>
                          <strong style={{ color: INK }}>{user?.organisation || user?.name || 'User'}</strong> · {user?.email || ''} · plan {user?.plan || 'free'}
                        </p>
                        {open ? (
                          <div style={{ display: 'flex', gap: 10 }}>
                            <button className="sa-btn sa-btn-ghost" style={{ flex: 1, justifyContent: 'center' }}
                              disabled={busy === String(t.id)}
                              onClick={() => act({ action: 'ticket-status', ticketId: t.id, status: 'rejected' }, String(t.id))}>
                              {I.x} Reject
                            </button>
                            <button className="sa-btn sa-btn-primary" style={{ flex: 1.4, justifyContent: 'center' }}
                              disabled={busy === String(t.id)}
                              onClick={() => act({ action: 'ticket-status', ticketId: t.id, status: 'approved' }, String(t.id))}>
                              {I.check} Approve
                            </button>
                          </div>
                        ) : (
                          <span className={`sa-pill ${t.status === 'approved' ? 'ok' : t.status === 'rejected' ? 'bad' : 'neutral'}`}>{String(t.status)}</span>
                        )}
                      </article>
                    );
                  })}
                  {data.tickets.length === 0 && (
                    <div className="sa-card sa-empty">
                      <PenMascot size={76} />
                      <p style={{ color: MUTED, margin: '10px 0 0' }}>No tickets yet. Plan upgrade and support requests will appear here.</p>
                    </div>
                  )}
                </section>
              </>
            )}

            {section === 'site' && (
              <>
                <section className="sa-card" style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: 240 }}>
                    <h3 style={{ margin: '0 0 4px', fontFamily: FONT_HEAD }}>
                      {ALL_PAGES.length} pages on the site
                    </h3>
                    <p style={{ margin: 0, color: MUTED, fontSize: 13.5 }}>
                      {checking
                        ? `Checking every page live from your browser — ${checkedCount} of ${ALL_PAGES.length} done.`
                        : checkedAt
                          ? `${pagesUp} of ${ALL_PAGES.length} pages up · average ${avgMs} ms · checked ${checkedAt.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`
                          : 'Open any page in a new tab, or run one live check of every page.'}
                    </p>
                    {(checking || checkedAt) && (
                      <div className="sa-progress" style={{ marginTop: 12 }}>
                        <span style={{ width: `${(checkedCount / ALL_PAGES.length) * 100}%` }} />
                      </div>
                    )}
                  </div>
                  {checkButton}
                </section>

                {SITE_GROUPS.map((group) => (
                  <section key={group.title} className="sa-card" style={{ marginBottom: 14, padding: '16px 10px 10px' }}>
                    <h3 style={{ margin: '0 14px 8px', fontSize: 13, letterSpacing: '0.1em', color: MUTED, fontWeight: 800 }}>
                      {group.title.toUpperCase()} · {group.pages.length}
                    </h3>
                    {group.pages.map((page) => {
                      const r = checks[page.path];
                      return (
                        <div key={page.path} className="sa-page-row">
                          <span className={`sa-dot${r ? (r.ok ? ' ok' : ' bad') : checking ? ' checking' : ''}`} />
                          <span style={{ flex: 1, minWidth: 0 }}>
                            <strong style={{ display: 'block', fontSize: 14.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{page.name}</strong>
                            <span style={{ color: MUTED, fontSize: 12.5 }}>{page.path}</span>
                          </span>
                          {r && (
                            <span style={{ fontSize: 13, fontWeight: 750, color: r.ok ? '#166534' : '#991b1b', whiteSpace: 'nowrap' }}>
                              {r.status === 0 ? 'No response' : r.status} · {r.ms} ms
                            </span>
                          )}
                          <a className="sa-open" href={page.path} target="_blank" rel="noreferrer">
                            Open {I.external}
                          </a>
                        </div>
                      );
                    })}
                  </section>
                ))}
              </>
            )}

            {section === 'performance' && (
              <>
                {checkList.length === 0 && !checking ? (
                  <section className="sa-card sa-empty" style={{ marginBottom: 16 }}>
                    <PenMascot />
                    <h3 style={{ margin: '12px 0 4px', fontFamily: FONT_HEAD }}>No site check yet</h3>
                    <p style={{ color: MUTED, margin: '0 0 18px' }}>
                      Run one live check and this page fills with page speed, uptime and the slowest pages.
                    </p>
                    {checkButton}
                  </section>
                ) : (
                  <>
                    <section className="sa-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', marginBottom: 16 }}>
                      <div className="sa-card sa-lift" style={{ background: pagesUp === checkList.length ? '#dcfce7' : '#fef3c7', border: 'none' }}>
                        <div style={{ fontSize: 13.5, fontWeight: 650 }}>Pages up</div>
                        <div style={{ fontSize: 34, fontWeight: 850, margin: '10px 0 2px', fontFamily: FONT_HEAD }}>
                          <CountUp value={pagesUp} /> <span style={{ fontSize: 18, color: MUTED }}>/ {ALL_PAGES.length}</span>
                        </div>
                        <div style={{ color: '#4b5563', fontSize: 13 }}>
                          {checking ? `Checking… ${checkedCount} done` : checkedAt ? `Checked ${checkedAt.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : ''}
                        </div>
                      </div>
                      <div className="sa-card sa-lift" style={{ background: '#dbeafe', border: 'none' }}>
                        <div style={{ fontSize: 13.5, fontWeight: 650 }}>Average response</div>
                        <div style={{ fontSize: 34, fontWeight: 850, margin: '10px 0 2px', fontFamily: FONT_HEAD }}>
                          <CountUp value={avgMs} /> <span style={{ fontSize: 18, color: MUTED }}>ms</span>
                        </div>
                        <div style={{ color: '#4b5563', fontSize: 13 }}>Across {checkList.length} pages checked</div>
                      </div>
                      <div className="sa-card sa-lift" style={{ background: '#ffedd5', border: 'none' }}>
                        <div style={{ fontSize: 13.5, fontWeight: 650 }}>Fastest page</div>
                        <div style={{ fontSize: 34, fontWeight: 850, margin: '10px 0 2px', fontFamily: FONT_HEAD }}>
                          {checkList.length ? Math.min(...checkList.map((p) => p.result.ms)) : 0} <span style={{ fontSize: 18, color: MUTED }}>ms</span>
                        </div>
                        <div style={{ color: '#4b5563', fontSize: 13 }}>
                          {checkList.length ? [...checkList].sort((a, b) => a.result.ms - b.result.ms)[0].path : '—'}
                        </div>
                      </div>
                      <div className="sa-card sa-lift" style={{ display: 'grid', placeItems: 'center' }}>
                        {checkButton}
                      </div>
                    </section>

                    <section className="sa-card" style={{ marginBottom: 16 }}>
                      <h3 style={{ margin: '0 0 4px' }}>Slowest pages</h3>
                      <p style={{ margin: '0 0 16px', color: MUTED, fontSize: 13.5 }}>Where a visitor waits longest — fix these first.</p>
                      <div style={{ display: 'grid', gap: 13 }}>
                        {slowest.map((p) => (
                          <div key={p.path} className="sa-bar-row">
                            <span className="sa-bar-name">
                              {p.name} <span style={{ color: MUTED, fontWeight: 500, fontSize: 12.5 }}>{p.path}</span>
                            </span>
                            <span className="sa-bar-track">
                              <span className="sa-bar-fill" style={{
                                width: `${Math.max(4, (p.result.ms / Math.max(1, slowest[0]?.result.ms || 1)) * 100)}%`,
                                background: p.result.ok ? 'linear-gradient(90deg,#f26a36,#ea7c28)' : '#dc2626',
                              }} />
                            </span>
                            <strong style={{ textAlign: 'right', color: p.result.ok ? INK : '#991b1b' }}>
                              {p.result.status === 0 ? 'down' : `${p.result.ms} ms`}
                            </strong>
                          </div>
                        ))}
                        {slowest.length === 0 && <p style={{ color: MUTED }}>Checking…</p>}
                      </div>
                    </section>
                  </>
                )}

                <section className="sa-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))' }}>
                  <div className="sa-card">
                    <h3 style={{ margin: '0 0 4px' }}>Email delivery</h3>
                    <p style={{ margin: '0 0 16px', color: MUTED, fontSize: 13.5 }}>Sent vs failed, all users</p>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                      <svg width="104" height="104" viewBox="0 0 104 104">
                        <circle cx="52" cy="52" r="44" fill="none" stroke="#f6f1e7" strokeWidth="11" />
                        <circle cx="52" cy="52" r="44" fill="none" stroke={ORANGE} strokeWidth="11" strokeLinecap="round"
                          strokeDasharray={`${(stats.health / 100) * 276} 276`} transform="rotate(-90 52 52)"
                          style={{ transition: 'stroke-dasharray 1s ease' }} />
                        <text x="52" y="50" textAnchor="middle" fontSize="24" fontWeight="850" fill={INK}>{stats.health}%</text>
                        <text x="52" y="68" textAnchor="middle" fontSize="11" fill={MUTED}>delivered</text>
                      </svg>
                      <div style={{ fontSize: 14, lineHeight: 2 }}>
                        Sent <strong>{stats.sent}</strong><br />
                        Failed <strong>{stats.failed}</strong><br />
                        Letters in all <strong>{(stats.sent + stats.letters).toLocaleString('en-IN')}</strong>
                      </div>
                    </div>
                  </div>

                  <div className="sa-card">
                    <h3 style={{ margin: '0 0 4px' }}>Users by plan</h3>
                    <p style={{ margin: '0 0 16px', color: MUTED, fontSize: 13.5 }}>{users.length} accounts in all</p>
                    <div style={{ display: 'grid', gap: 14 }}>
                      {planCounts.map(({ plan, count }, i) => (
                        <div key={plan}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 6 }}>
                            <span style={{ fontWeight: 700, textTransform: 'capitalize' }}>{plan}</span>
                            <strong>{count}</strong>
                          </div>
                          <span className="sa-bar-track" style={{ display: 'block' }}>
                            <span className="sa-bar-fill" style={{
                              width: `${users.length ? Math.max(3, (count / users.length) * 100) : 0}%`,
                              background: ['#94a3b8', '#f26a36', '#0f766e'][i],
                            }} />
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="sa-card" style={{ gridColumn: '1 / -1' }}>
                    <h3 style={{ margin: '0 0 4px' }}>Campaigns per month</h3>
                    <p style={{ margin: '0 0 18px', color: MUTED, fontSize: 13.5 }}>Last 12 months, all users</p>
                    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 130 }}>
                      {stats.months.map((m, i) => {
                        const max = Math.max(1, ...stats.months.map((x) => x.campaigns));
                        return (
                          <div key={i} style={{ flex: 1, display: 'grid', gap: 6, justifyItems: 'center', minWidth: 0 }}>
                            <strong style={{ fontSize: 12 }}>{m.campaigns || ''}</strong>
                            <span className="sa-bar-fill" style={{
                              width: '100%', maxWidth: 44, borderRadius: '8px 8px 3px 3px',
                              height: Math.max(4, (m.campaigns / max) * 88),
                              background: 'linear-gradient(180deg,#f26a36,#ea7c28)',
                              animationName: 'sa-in',
                            }} />
                            <span style={{ color: MUTED, fontSize: 11.5 }}>{m.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </section>
              </>
            )}

            {section === 'calendar' && (
              <section className="sa-card">
                <h3 style={{ margin: '0 0 16px', fontFamily: FONT_HEAD, fontSize: 19 }}>
                  {today.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
                </h3>
                <div className="sa-cal">
                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                    <div key={d} style={{ color: MUTED, fontSize: 12.5, fontWeight: 750, paddingLeft: 2 }}>{d}</div>
                  ))}
                  {calDays.map(({ d, emails, campaigns, tickets }, i) => (
                    <div key={i} className="sa-cal-day" style={{
                      background: d.toDateString() === today.toDateString() ? '#fff7ed' : undefined,
                      border: d.toDateString() === today.toDateString() ? `1.5px solid ${ORANGE}` : undefined,
                      opacity: d.getMonth() === today.getMonth() ? 1 : 0.45,
                    }}>
                      <strong style={{ fontSize: 13 }}>{d.getDate()}</strong>
                      {emails > 0 && <div className="sa-cal-chip" style={{ background: '#fdeadd', color: '#9a3412' }}>{emails} emails</div>}
                      {campaigns > 0 && <div className="sa-cal-chip" style={{ background: '#dbeafe', color: '#1e40af' }}>{campaigns} campaigns</div>}
                      {tickets > 0 && <div className="sa-cal-chip" style={{ background: C.dangerBg, color: C.dangerInk }}>{tickets} tickets</div>}
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 18, marginTop: 16, fontSize: 13, color: MUTED, flexWrap: 'wrap' }}>
                  <span><span className="sa-dot ok" style={{ display: 'inline-block', background: '#f26a36', boxShadow: 'none', marginRight: 6 }} />Emails</span>
                  <span><span className="sa-dot ok" style={{ display: 'inline-block', background: '#3b82f6', boxShadow: 'none', marginRight: 6 }} />Campaigns</span>
                  <span><span className="sa-dot bad" style={{ display: 'inline-block', boxShadow: 'none', marginRight: 6 }} />Tickets</span>
                </div>
              </section>
            )}

            {section === 'activity' && (() => {
              const kinds = [
                ['all', 'All', logEntries.length],
                ['login', 'Logins', logEntries.filter((e) => e.kind === 'login').length],
                ['campaign', 'Campaigns', logEntries.filter((e) => e.kind === 'campaign').length],
                ['email', 'Emails', logEntries.filter((e) => e.kind === 'email').length],
                ['ticket', 'Tickets', logEntries.filter((e) => e.kind === 'ticket').length],
              ] as const;
              const filtered = logFilter === 'all'
                ? logEntries
                : logEntries.filter((e) => e.kind === logFilter);
              const visible = filtered.slice(0, logShown);
              const iconFor = (kind: string) =>
                kind === 'login' ? I.login : kind === 'campaign' ? I.rocket : kind === 'email' ? I.send : I.ticket;
              const tintFor = (kind: string) =>
                kind === 'login'
                  ? { background: C.infoBg, color: C.infoInk }
                  : kind === 'campaign'
                    ? { background: C.accentSoft, color: C.accentInk }
                    : kind === 'email'
                      ? { background: C.successBg, color: C.successInk }
                      : { background: C.warningBg, color: C.warningInk };
              const groups: { day: string; rows: typeof visible }[] = [];
              for (const e of visible) {
                const day = dayLabel(e.at);
                const last = groups[groups.length - 1];
                if (last && last.day === day) last.rows.push(e);
                else groups.push({ day, rows: [e] });
              }
              return (
                <>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                    {kinds.map(([key, label, count]) => (
                      <button key={key}
                        className={`sa-chip${logFilter === key ? ' on' : ''}`}
                        onClick={() => { setLogFilter(key); setLogShown(100); }}>
                        {label} ({count})
                      </button>
                    ))}
                  </div>
                  {visible.length === 0 ? (
                    <section className="sa-card sa-empty">
                      <PenMascot size={80} />
                      <h3 style={{ margin: '12px 0 4px' }}>Nothing logged yet</h3>
                      <p style={{ color: MUTED, margin: 0 }}>
                        {logFilter === 'all'
                          ? 'Logins, campaigns, emails and tickets will appear here as they happen.'
                          : 'No entries of this type yet. Try another filter.'}
                      </p>
                    </section>
                  ) : (
                    <>
                      {groups.map((g) => (
                        <div key={g.day}>
                          <div className="sa-log-day">{g.day}</div>
                          <div className="sa-log-list">
                            {g.rows.map((e) => (
                              <div key={e.key} className="sa-log-row">
                                <span className="sa-log-ic" style={tintFor(e.kind)}>{iconFor(e.kind)}</span>
                                <span className="sa-log-main">
                                  <span className="sa-log-title" style={{ display: 'block' }}>{e.title}</span>
                                  {e.sub && <span className="sa-log-sub" style={{ display: 'block' }}>{e.sub}</span>}
                                </span>
                                <span className="sa-log-meta">
                                  {e.pill && <span className={`sa-pill ${e.pill.cls}`}>{e.pill.label}</span>}
                                  <span className="sa-log-time">{fmtDateTime(e.at)}</span>
                                  <span className="sa-log-rel">{relTime(e.at)}</span>
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                      {filtered.length > visible.length && (
                        <div style={{ textAlign: 'center', marginTop: 18 }}>
                          <button className="sa-btn sa-btn-ghost"
                            onClick={() => setLogShown((n) => n + 100)}>
                            Show more ({filtered.length - visible.length} older entries)
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </>
              );
            })()}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
