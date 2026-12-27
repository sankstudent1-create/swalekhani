'use client';

/**
 * Super Admin — manage all Swalekhani Creative Director users + the site.
 * Sidebar navigation (Overview / People / Site / Work), calm cream theme
 * matching the Creative Director dashboard, orange accent, SVG icons,
 * animated cards. Data is real (service-role API, admin-email gated).
 * Site View + Performance run a live same-origin page check in-browser.
 * Login locations use Leaflet + OpenStreetMap (location-map.tsx),
 * loaded client-only so SSR never touches window.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import type { MapPlace } from './location-map';

const LocationMap = dynamic(() => import('./location-map'), {
  ssr: false,
  loading: () => (
    <div style={{
      height: 'min(460px, 72dvh)', display: 'grid', placeItems: 'center', borderRadius: 18,
      border: '1px solid var(--sa-border)', background: 'var(--sa-soft)', color: 'var(--sa-muted)',
      fontSize: 13.5, fontWeight: 650,
    }}>
      Loading map of India…
    </div>
  ),
});
import { CD_PLANS, dashboardApi, effectiveLimits, emailDeliveryStats, getDashboardClient, isUnlimited, peopleCapacityText } from '@/lib/dashboard/client';
import { csvCell } from '@/lib/security/csv';
import { parsePlanRequest } from '@/lib/dashboard/plan-request';
import type { ReportSection } from './report-pdf';
import { EmailComposerModal } from './email-composer';
import { MarketingSection, type MarketingUser } from './marketing';
import { ColorSchemePicker, LayoutSwitcher } from '../dashboard/layout-type';

interface Row { [k: string]: unknown }
interface Data {
  profiles: Row[]; campaigns: Row[]; databases: Row[]; tickets: Row[];
  emails: Row[]; usage: Row[]; logins: Row[]; templates: Row[];
  commProfiles: Row[]; authUsers: Row[];
  newsletter: Row[]; pushSubscriptions: Row[]; peopleNotes: Row[]; smtpMeta: Row[];
  ticketMessages?: Row[]; ticketMessagesReady?: boolean;
  ticketAttachments?: Row[]; ticketAttachmentsReady?: boolean;
  changeRequests?: Row[]; teamMembers?: Row[]; marketingSends?: Row[]; publicNotices?: Row[];
  letterLedger?: Row[]; auditLog?: Row[];
  // Payments (Razorpay): [] + ready=false until the payments
  // migration creates cd_payments / cd_subscriptions.
  payments?: Row[]; paymentsReady?: boolean;
  subscriptions?: Row[]; subscriptionsReady?: boolean;
  razorpay?: {
    configured: boolean; keyIdConfigured: boolean;
    keySecretConfigured: boolean; webhookConfigured: boolean;
    mode: 'test' | 'live' | 'unknown' | null;
  };
  alertDismissals?: Row[]; alertDismissalsReady?: boolean;
  audienceConfig?: {
    smtpConfigured: boolean; smtpMissing: string[]; smtpFrom: string;
    vapidConfigured: boolean; vapidMissing: string[];
  };
  // 11b: real table totals vs loaded caps (null = count unavailable).
  totals?: {
    profiles: number | null; tickets: number | null;
    newsletter: number | null; pushSubscriptions: number | null;
    authUsersLoaded: number;
  };
  caps?: { profiles: number; tickets: number; newsletter: number; pushSubscriptions: number; authUsers: number };
}

/* ── Colour tokens (single source of truth; mirrored as CSS vars) ────── */
const C = {
  bg: 'var(--sa-bg)',          // page canvas (warm cream)
  surface: 'var(--sa-surface)',     // cards
  surfaceSoft: 'var(--sa-soft)', // inset panels
  border: 'var(--sa-border)',      // warm hairline
  borderSoft: 'var(--sa-border-soft)',
  text: 'var(--sa-text)',        // ink
  muted: 'var(--sa-muted)',       // secondary text (readable on cream + white)
  faint: 'var(--sa-faint)',       // decorative / timestamps only
  accent: 'var(--sa-accent)',      // brand orange
  accentDeep: 'var(--sa-accent-deep)',
  accentInk: 'var(--sa-accent-ink)',   // orange text on light orange
  accentSoft: 'var(--sa-accent-soft)',
  accentRing: 'var(--sa-accent-ring)',
  success: 'var(--sa-success)', successBg: 'var(--sa-success-bg)', successInk: 'var(--sa-success-ink)',
  warning: 'var(--sa-warning)', warningBg: 'var(--sa-warning-bg)', warningInk: 'var(--sa-warning-ink)',
  danger: 'var(--sa-danger)', dangerBg: 'var(--sa-danger-bg)', dangerInk: 'var(--sa-danger-ink)',
  info: 'var(--sa-info)', infoBg: 'var(--sa-info-bg)', infoInk: 'var(--sa-info-ink)',
  teal: 'var(--sa-teal)', tealBg: 'var(--sa-teal-bg)', tealInk: 'var(--sa-teal-ink)',
} as const;
const ORANGE = C.accent;
const INK = C.text;
const MUTED = C.muted;
/* Fonts loaded in src/app/super-admin/layout.tsx (Sora + Manrope). */
const FONT_HEAD = "var(--font-sora), var(--font-manrope), system-ui, -apple-system, 'Segoe UI', sans-serif";
const FONT_BODY = "var(--font-manrope), system-ui, -apple-system, 'Segoe UI', sans-serif";

type Section = 'overview' | 'users' | 'approvals' | 'reports' | 'revenue' | 'payments' | 'audit' | 'marketing' | 'notices' | 'site' | 'performance' | 'audience' | 'calendar' | 'activity';

/* ── List pagination (11b): load-more, 25 at a time ───────────────────
   Every long list shows "Showing X of Y" over the rows actually
   loaded; capNote is the honest server-cap warning when the table
   holds more than the API loaded (totals vs caps from the payload). */
const PAGE_SIZE = 25;
function Pager({ shown, total, onMore, onAll, capNote, pageSize = PAGE_SIZE }: {
  shown: number; total: number; onMore: () => void; onAll?: () => void;
  capNote?: string; pageSize?: number;
}) {
  if (total <= pageSize && !capNote) return null;
  return (
    <div style={{ textAlign: 'center', marginTop: 16 }}>
      <p style={{ color: MUTED, fontSize: 13, margin: '0 0 8px' }} role="status">
        Showing {Math.min(shown, total).toLocaleString('en-IN')} of {total.toLocaleString('en-IN')}
        {capNote ? <> · {capNote}</> : null}
      </p>
      {shown < total && (
        <span style={{ display: 'inline-flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" className="sa-btn sa-btn-ghost" onClick={onMore}>
            Show more ({(total - shown).toLocaleString('en-IN')} remaining)
          </button>
          {onAll && (
            <button type="button" className="sa-btn sa-btn-ghost" onClick={onAll}>
              Show all {total.toLocaleString('en-IN')}
            </button>
          )}
        </span>
      )}
    </div>
  );
}

/* ── Site page catalogue (real routes: src/app + sitemap.ts) ─────────── */
interface SitePage { name: string; path: string }
interface SiteGroup { title: string; pages: SitePage[] }
const SITE_GROUPS: SiteGroup[] = [
  {
    title: 'Main',
    pages: [
      { name: 'Homepage', path: '/' },
      { name: 'Pricing', path: '/pricing' },
      { name: 'International', path: '/international' },
      { name: 'International — UAE', path: '/international/uae' },
      { name: 'International — Kenya', path: '/international/kenya' },
      { name: 'International — Philippines', path: '/international/philippines' },
      { name: 'Public notices', path: '/notices' },
      { name: 'Security', path: '/security' },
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
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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
  alert: icon(<><path d="M12 3 2.5 20h19z" /><path d="M12 9.5V14" /><circle cx="12" cy="17.2" r="0.6" fill="currentColor" /></>, 18),
  trash: icon(<><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /><path d="M10 11v6M14 11v6" /></>, 16),
  pencil: icon(<><path d="M16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1 1-4z" /></>, 15),
  download: icon(<><path d="M12 4v11M7 11l5 5 5-5" /><path d="M4 20h16" /></>, 16),
  ban: icon(<><circle cx="12" cy="12" r="9" /><path d="M5.5 5.5l13 13" /></>, 16),
  pin: icon(<><path d="M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11z" /><circle cx="12" cy="10" r="2.6" /></>, 16),
  device: icon(<><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M11 18.5h2" /></>, 16),
  shield: icon(<><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z" /><path d="m9 12 2 2 4-4.5" /></>, 18),
  database: icon(<><ellipse cx="12" cy="5.5" rx="8" ry="3" /><path d="M4 5.5v13c0 1.7 3.6 3 8 3s8-1.3 8-3v-13" /><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" /></>, 17),
  clock: icon(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></>, 16),
  eye: icon(<><path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z" /><circle cx="12" cy="12" r="3" /></>, 16),
  bell: icon(<><path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 3h-15z" /><path d="M10 21a2.2 2.2 0 0 0 4 0" /></>),
  copy: icon(<><rect x="9" y="9" width="12" height="12" rx="2.5" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>, 16),
  chat: icon(<><path d="M21 12a8 8 0 0 1-8 8H4l-1 1V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8z" /><path d="M8.5 11h7M8.5 14.5h4.5" /></>, 17),
  eyeOff: icon(<><path d="M3 3l18 18" /><path d="M10.6 6.1A9.8 9.8 0 0 1 12 6c6 0 9.5 6 9.5 6a17.6 17.6 0 0 1-3.3 3.7M6.6 6.9A16.9 16.9 0 0 0 2.5 12S6 18 12 18c1.5 0 2.9-.4 4.1-1" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></>, 16),
  moon: icon(<path d="M20 13.5A8.5 8.5 0 1 1 10.5 4a7 7 0 0 0 9.5 9.5z" />, 15),
  undo: icon(<><path d="M8 5 4 9l4 4" /><path d="M4 9h9a7 7 0 0 1 0 14h-3" /></>, 15),
  /* Super Admin mark — shield with star, used for every Super Admin entry. */
  shieldStar: icon(<><path d="M12 2.8 19 5.6v5.9c0 4.6-3 7.9-7 9.7-4-1.8-7-5.1-7-9.7V5.6z" /><path d="m12 7.6 1.35 2.75 3.05.45-2.2 2.15.5 3L12 14.5l-2.7 1.45.5-3-2.2-2.15 3.05-.45z" /></>, 19),
  megaphone: icon(<><path d="M3 11v3l4 .5V10.5z" /><path d="M7 10.5 18 5v14l-11-4.5" /><path d="M18 8.5a4 4 0 0 1 0 7" /><path d="M7 14.5V19a1.8 1.8 0 0 0 3.6 0v-3.2" /></>),
  layers: icon(<><path d="m12 3 9 4.8-9 4.8-9-4.8z" /><path d="m3.5 12.6 8.5 4.5 8.5-4.5" /><path d="m3.5 16.9 8.5 4.5 8.5-4.5" /></>, 18),
  history: icon(<><path d="M3.5 12a8.5 8.5 0 1 1 2.5 6" /><path d="M3.5 12H8M3.5 7.5V12" /><path d="M12 8v4.5l3 1.8" /></>, 18),
  arrowRight: icon(<><path d="M4 12h15" /><path d="m13.5 6 6 6-6 6" /></>, 16),
  checkCircle: icon(<><circle cx="12" cy="12" r="9" /><path d="m8.2 12.4 2.6 2.6 5-5.4" /></>, 16),
  xCircle: icon(<><circle cx="12" cy="12" r="9" /><path d="m9.2 9.2 5.6 5.6M14.8 9.2l-5.6 5.6" /></>, 16),
  inbox: icon(<><path d="M3.5 13.5 5.6 5h12.8l2.1 8.5V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19z" /><path d="M3.5 13.5H9l1.2 2h3.6l1.2-2h5.5" /></>, 18),
  crown: icon(<><path d="M3.5 8 8 11.5 12 5l4 6.5L20.5 8 19 17.5H5z" /><path d="M5.5 20.5h13" /></>, 18),
  smartphone: icon(<><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M11 18.5h2" /></>, 16),
  menu: icon(<path d="M4 7h16M4 12h16M4 17h10" />, 20),
  sparkle: icon(<><path d="M12 3l1.7 4.6L18 9.3l-4.3 1.7L12 15.6l-1.7-4.6L6 9.3l4.3-1.7z" /><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" /></>, 17),
  link: icon(<><path d="M10 14a5 5 0 0 0 7.1 0l2.4-2.4a5 5 0 0 0-7.1-7.1L11 5.9" /><path d="M14 10a5 5 0 0 0-7.1 0L4.5 12.4a5 5 0 0 0 7.1 7.1L13 18.1" /></>, 16),
  image: icon(<><rect x="3" y="5" width="18" height="14" rx="3" /><circle cx="9" cy="10" r="1.8" /><path d="m4 17 5-4 4 3 3-2.4L20 17" /></>, 16),
  list: icon(<><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" fill="currentColor" /><circle cx="4.5" cy="12" r="1" fill="currentColor" /><circle cx="4.5" cy="18" r="1" fill="currentColor" /></>, 16),
  fileText: icon(<><path d="M6 2.5h8L19 7.5v14H6z" /><path d="M13.5 2.5v5.5H19" /><path d="M9 12.5h6M9 16.5h6" /></>, 18),
  wallet: icon(<><path d="M3.5 7A2.5 2.5 0 0 1 6 4.5h12.5v3H6a2.5 2.5 0 0 0 0 5h14.5v7H6A2.5 2.5 0 0 1 3.5 17z" /><circle cx="16.5" cy="15" r="1.1" fill="currentColor" /></>, 18),
};

/* Official Swalekhani logo for empty/loading states — centred. */
function BrandLogo({ size = 92 }: { size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/logo4-icon.png"
      alt="Swalekhani"
      width={size}
      height={size}
      className="sa-brand-logo"
      style={{ display: 'block', margin: '0 auto', objectFit: 'contain', borderRadius: '22%', border: '1px solid #fde3c8', boxShadow: '0 8px 20px rgba(242,106,54,.25)', background: 'var(--sa-soft)' }}
    />
  );
}

/* Animated count-up number (instant if user prefers reduced motion). */
/** Profile photo when the user has one, initial letter otherwise. */
function Avatar({ photo, label, size = 36, round = 11 }: {
  photo?: string; label: string; size?: number; round?: number;
}) {
  const [broken, setBroken] = useState(false);
  const initial = (label.trim()[0] || 'U').toUpperCase();
  if (photo && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={photo}
        alt=""
        width={size}
        height={size}
        onError={() => setBroken(true)}
        style={{
          width: size, height: size, flex: 'none', borderRadius: round,
          objectFit: 'cover', display: 'block', background: 'var(--sa-accent-soft)',
          border: '1px solid var(--sa-border-soft, #f3ecdd)',
        }}
      />
    );
  }
  return (
    <span className="sa-avatar" style={{ width: size, height: size, borderRadius: round }} aria-hidden="true">
      {initial}
    </span>
  );
}

function CountUp({ value }: { value: number }) {
  // Final KPI number immediately — no count-up animation, so the
  // panel never shows a wrong (climbing) number.
  return <>{value.toLocaleString('en-IN')}</>;
}

/* Shared stat card: tinted icon tile, label, value, sub, hover lift. */
function StatCard({ ic, bg, color, label, value, sub, onOpen }: {
  ic: React.ReactNode; bg: string; color: string; label: string;
  value: React.ReactNode; sub?: React.ReactNode; onOpen?: () => void;
}) {
  return (
    <div className="sa-card sa-lift sa-stat">
      <div className="sa-stat-top">
        <span className="sa-stat-ic" style={{ background: bg, color }}>{ic}</span>
        {onOpen && (
          <button className="sa-stat-open" onClick={onOpen}>Open {I.arrowRight}</button>
        )}
      </div>
      <div className="sa-stat-label">{label}</div>
      <div className="sa-stat-value">{value}</div>
      {sub ? <div className="sa-stat-sub">{sub}</div> : null}
    </div>
  );
}

/* Shared section-card header: tinted icon tile + title + description. */
function CardHead({ ic, bg, color, title, desc, action }: {
  ic: React.ReactNode; bg: string; color: string; title: string;
  desc?: string; action?: React.ReactNode;
}) {
  return (
    <div className="sa-card-head">
      <span className="sa-stat-ic" style={{ background: bg, color }}>{ic}</span>
      <div style={{ minWidth: 0 }}>
        <h3>{title}</h3>
        {desc ? <p>{desc}</p> : null}
      </div>
      {action ? <div className="sa-head-action">{action}</div> : null}
    </div>
  );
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
/** "1 person" / "2 people" — never "1 people". */
function peopleLabel(n: number): string {
  const v = Number(n) || 0;
  return `${v.toLocaleString('en-IN')} ${v === 1 ? 'person' : 'people'}`;
}

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/** Humanise a stored admin event ("superadmin:notice-unpublish
 *  id=<uuid>") for display: plain action + meaningful details,
 *  never raw IDs. */
function humanAdminEvent(event: unknown): string {
  const raw = String(event ?? '').replace(/^superadmin:/, '').trim();
  if (!raw) return 'Admin action';
  const [verb, ...rest] = raw.split(/\s+/);
  const ACTIONS: Record<string, string> = {
    'notice-unpublish': 'Unpublished a public notice',
    'notice-publish': 'Published a public notice',
    'set-plan': 'Changed a user plan',
    'set-custom-plan': 'Set a custom plan',
    'grant-letters': 'Granted letter credits',
    'review-change-request': 'Reviewed a change request',
    'ticket-status': 'Changed a ticket status',
    'bulk-ticket-status': 'Changed ticket statuses in bulk',
    'ticket-reply': 'Replied to a ticket',
    'update-profile': 'Updated a user profile',
    'delete-user': 'Deleted a user',
    'reset-password': 'Reset a user password',
    'update-row': 'Edited a record',
    'delete-row': 'Deleted a record',
    'newsletter-delete': 'Removed a newsletter subscriber',
    'push-delete': 'Removed a push device',
    'ai-email': 'Drafted an email with AI',
    'marketing-send': 'Sent a marketing email',
    'suspend-user': 'Suspended a user',
    'reactivate-user': 'Reactivated a user',
  };
  const title = ACTIONS[verb]
    ?? verb.replace(/[-_]/g, ' ').replace(/^./, (c) => c.toUpperCase());
  const details: string[] = [];
  for (const part of rest) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    const key = part.slice(0, eq);
    const val = part.slice(eq + 1);
    if (!val || UUID_RE.test(val)) continue;
    if (['id', 'user', 'key', 'model', 'promptChars'].includes(key)) continue;
    if (key === 'email') details.push(val);
    else if (key === 'plan') details.push(`plan: ${val.replace(/_/g, ' ')}`);
    else if (key === 'status') details.push(`status: ${val}`);
    else if (key === 'decision') details.push(`decision: ${val}`);
    else if (key === 'letters') details.push(`${val} letters`);
    else if (key === 'count') details.push(`${val} items`);
    else if (key === 'label') details.push(`“${val}”`);
    else if (key === 'table') details.push(val.replace(/^cd_/, '').replace(/_/g, ' '));
    else if (key === 'fields') details.push(`fields: ${val.replace(/,/g, ', ')}`);
    else if (key === 'billing') details.push(`billing: ${val}`);
  }
  return details.length ? `${title} — ${details.join(' · ')}` : title;
}

/** Humanise an audit-log row: plain action + target kind/name,
 *  never the target UUID. */
function humanAuditAction(a: Row): string {
  const action = String(a.action || 'change')
    .replace(/[._]/g, ' ')
    .replace(/^./, (c) => c.toUpperCase());
  const detail = (a.detail && typeof a.detail === 'object')
    ? (a.detail as Record<string, unknown>) : {};
  const name = typeof detail.name === 'string' && detail.name ? `“${detail.name}”` : '';
  const kind = String(a.target_type || '').replace(/_/g, ' ');
  return [action, name || kind].filter(Boolean).join(' · ');
}

/** Humanise a stored send error: no stack/module/UUID text. */
function humanSendError(raw: unknown): string {
  const text = String(raw ?? '').trim();
  if (!text) return '';
  const m = text.toLowerCase();
  if (m.includes('pdfkit') || m.includes('cannot find module') || m.includes('module not found'))
    return 'letter PDF could not be prepared on the server';
  if (UUID_RE.test(text) || text.includes('\n    at ') || text.length > 120)
    return 'sending failed on the server';
  return text.split('\n')[0];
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


/* ── Pricing (single source for Super Admin labels + estimates) ─────
   Free ₹0 · Pro ₹499 · Business ₹999 · Multi-Branch ₹1,999, plus
   add-ons: extra branch/profile ₹199/mo, extra user ₹49/mo.
   All paid plans include all features; tiers differ by limits. */
/* Derived from CD_PLANS (src/lib/dashboard/client.ts) — the one
   plan source of truth. Never re-type plan limits here: a second
   copy is how "Business includes only 25 letters" happened (the
   old INCLUDED_LETTERS map stored null for unlimited, and
   `null ?? 25` silently turned Business/Multi-Branch into 25). */
const SA_PLANS = CD_PLANS.map((pl) => ({
  id: pl.id,
  name: pl.id === 'free' ? 'Free' : pl.name,
  price: pl.priceInr,
  profiles: pl.branches,
  users: pl.users,
  letters: isUnlimited(pl.lettersPerMonth)
    ? 'Unlimited print'
    : `${pl.lettersPerMonth.toLocaleString('en-IN')} letters/mo`,
  email: pl.emailsPerMonth > 0 ? `${pl.emailsPerMonth.toLocaleString('en-IN')}/mo` : '—',
}));
const ADDON_BRANCH_INR = 199;
const ADDON_USER_INR = 49;
function planLabel(plan: string): string {
  if (plan === 'custom') return 'Custom';
  return SA_PLANS.find((pl) => pl.id === plan)?.name
    ?? plan.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
}
function planPriceInr(plan: string): number | null {
  const found = SA_PLANS.find((pl) => pl.id === plan);
  return found ? found.price : null;
}
/** Included letters/month for an account, from effectiveLimits()
 *  (plan + custom_letters_per_month override). null = unlimited. */
function includedLettersFor(plan: string, customLettersPerMonth: number): number | null {
  const limits = effectiveLimits({ plan, custom_letters_per_month: customLettersPerMonth });
  return isUnlimited(limits.lettersPerMonth) ? null : limits.lettersPerMonth;
}

/** ── Approvals: one dataset, one set of definitions ─────────────
 *  waiting  = tickets open/answered + pending change requests
 *  decided  = tickets approved + rejected
 *  closed   = tickets closed without a decision
 *  finished = decided + closed (+ any unknown legacy status)
 *  Every badge/card/chip/report derives from this, so the
 *  arithmetic always adds up: waitingTickets + finished = all. */
function approvalCounts(tickets: Row[], changeRequests: Row[] | undefined) {
  const by = (status: string) => tickets.filter((t) => t.status === status).length;
  const open = by('open');
  const answered = by('answered');
  const approved = by('approved');
  const rejected = by('rejected');
  const closed = by('closed');
  const waitingTickets = open + answered;
  const decided = approved + rejected;
  const otherFinished = Math.max(0, tickets.length - waitingTickets - decided - closed);
  const finished = decided + closed + otherFinished;
  const waitingChanges = (changeRequests ?? []).filter((r) => String(r.status) === 'pending').length;
  return {
    open, answered, approved, rejected, closed, otherFinished,
    waitingTickets, decided, finished, waitingChanges,
    waitingTotal: waitingTickets + waitingChanges,
    allTickets: tickets.length,
  };
}

/** ── Audience: one set of definitions ───────────────────────────
 *  total = every newsletter row loaded; subscribed = status
 *  'subscribed' (the only rows ever mailed); unsubscribed =
 *  status 'unsubscribed'; other = any other/legacy status.
 *  Push devices are a separate channel, never added in. */
function audienceCounts(newsletter: Row[]) {
  const subscribed = newsletter.filter((n) => n.status === 'subscribed').length;
  const unsubscribed = newsletter.filter((n) => n.status === 'unsubscribed').length;
  return {
    total: newsletter.length, subscribed, unsubscribed,
    other: Math.max(0, newsletter.length - subscribed - unsubscribed),
  };
}

/* Audience rows are attacker-controlled text (a subscriber once
   arrived named "<script>alert(1)</script>"). React escapes it, so
   it can never run — but flag it plainly instead of presenting it
   as a normal name/address. UI only; the row is never auto-deleted. */
function looksSuspicious(v: unknown): boolean {
  return /<\/?[a-z][^>]*>|javascript:|\bon\w+\s*=/i.test(String(v ?? ''));
}

/* Soft plan pill colours — light tints only, never a solid block. */
function planPillStyle(plan: string): React.CSSProperties {
  const map: Record<string, { background: string; color: string; border: string }> = {
    free: { background: 'var(--sa-soft)', color: 'var(--sa-muted)', border: 'var(--sa-border)' },
    pro: { background: 'var(--sa-accent-soft)', color: 'var(--sa-accent-ink)', border: 'var(--sa-border)' },
    business: { background: 'var(--sa-teal-bg)', color: 'var(--sa-teal-ink)', border: 'var(--sa-border)' },
    multi_branch: { background: 'var(--sa-info-bg)', color: 'var(--sa-info-ink)', border: 'var(--sa-border)' },
    custom: { background: '#ede9fe', color: '#5b21b6', border: 'var(--sa-border)' },
  };
  const c = map[plan] || map.free;
  return { background: c.background, color: c.color, border: `1px solid ${c.border}`, flex: 'none' };
}

/* Email-maker preview: renders the same markdown dialect the API
   renders server-side (**bold**, *italic*, ## heading, - list,
   [text](url), [[Button]](url), ![alt](url), --- divider) as React
   nodes — no raw HTML ever reaches the DOM. */
function emailInlineNodes(text: string, keyPrefix: string): React.ReactNode[] {
  const re = /\[\[([^\]]+)\]\]\(([^)\s]+)\)|!\[([^\]]*)\]\(([^)\s]+)\)|\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*\n]+)\*/g;
  const out: React.ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  const safe = (u: string) => (/^(https?:\/\/|mailto:)/i.test(u) ? u : '');
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const key = `${keyPrefix}-${i++}`;
    if (m[1] !== undefined) {
      const href = safe(m[2]);
      out.push(href
        ? <a key={key} href={href} target="_blank" rel="noreferrer" className="sa-email-btn">{m[1]}</a>
        : <span key={key}>{m[1]}</span>);
    } else if (m[3] !== undefined) {
      const src = /^https?:\/\//i.test(m[4]) ? m[4] : '';
      out.push(src
        // eslint-disable-next-line @next/next/no-img-element
        ? <img key={key} src={src} alt={m[3]} className="sa-email-img" />
        : <span key={key}>{m[3]}</span>);
    } else if (m[5] !== undefined) {
      const href = safe(m[6]);
      out.push(href
        ? <a key={key} href={href} target="_blank" rel="noreferrer" className="sa-email-link">{m[5]}</a>
        : <span key={key}>{m[5]}</span>);
    } else if (m[7] !== undefined) {
      out.push(<strong key={key}>{m[7]}</strong>);
    } else {
      out.push(<em key={key}>{m[8]}</em>);
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function EmailPreviewBody({ body }: { body: string }) {
  const lines = body.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let para: string[] = [];
  let list: string[] = [];
  const flushPara = () => {
    if (para.length) {
      const ls = para;
      blocks.push(
        <p key={`p${blocks.length}`} className="sa-email-p">
          {ls.map((l, j) => (
            <span key={j}>{j > 0 && <br />}{emailInlineNodes(l, `p${blocks.length}-${j}`)}</span>
          ))}
        </p>
      );
    }
    para = [];
  };
  const flushList = () => {
    if (list.length) {
      const ls = list;
      blocks.push(
        <ul key={`u${blocks.length}`} className="sa-email-ul">
          {ls.map((l, j) => <li key={j}>{emailInlineNodes(l, `u${blocks.length}-${j}`)}</li>)}
        </ul>
      );
    }
    list = [];
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { flushPara(); flushList(); continue; }
    if (/^-{3,}$/.test(line)) {
      flushPara(); flushList();
      blocks.push(<hr key={`h${blocks.length}`} className="sa-email-hr" />);
    } else if (/^#{1,3}\s+/.test(line)) {
      flushPara(); flushList();
      blocks.push(
        <h4 key={`h${blocks.length}`} className="sa-email-h">
          {emailInlineNodes(line.replace(/^#{1,3}\s+/, ''), `h${blocks.length}`)}
        </h4>
      );
    } else if (/^[-*]\s+/.test(line)) {
      flushPara();
      list.push(line.replace(/^[-*]\s+/, ''));
    } else if (/^\[\[[^\]]+\]\]\([^)\s]+\)$/.test(line) || /^!\[[^\]]*\]\([^)\s]+\)$/.test(line)) {
      flushPara(); flushList();
      blocks.push(
        <p key={`c${blocks.length}`} className="sa-email-p" style={{ textAlign: 'center', margin: '18px 0' }}>
          {emailInlineNodes(line, `c${blocks.length}`)}
        </p>
      );
    } else {
      flushList();
      para.push(line);
    }
  }
  flushPara(); flushList();
  if (!blocks.length) {
    return <p className="sa-email-p" style={{ color: 'var(--sa-faint)' }}>Your email preview will appear here as you write.</p>;
  }
  return <>{blocks}</>;
}

const SECTION_META: Record<Section, { title: string; desc: string }> = {
  overview: { title: 'Overview', desc: 'Your whole platform at a glance — users, letters, health.' },
  users: { title: 'Users', desc: 'Every Creative Director account. Search, filter by plan, change any plan.' },
  approvals: { title: 'Approvals & Support', desc: 'Plan upgrades, change requests and support tickets waiting for your sign-off.' },
  reports: { title: 'Reports', desc: 'Designed PDF reports from real loaded data — Full MDR (Monthly Data Report) plus six focused reports.' },
  revenue: { title: 'Revenue', desc: 'MRR estimate, plan mix, dues and letter usage. Estimates, not receipts.' },
  payments: { title: 'Payments', desc: 'Plans & pricing, Razorpay payments and subscriptions, and gateway status.' },
  notices: { title: 'Notices & Announcements', desc: 'Customer notices, press releases, advisories, statements, circulars and announcements — moderate anything that should not be public.' },
  marketing: { title: 'Marketing', desc: 'Talk to all users at once — AI-analysed segments, offers, email and push.' },
  audit: { title: 'AI Audit', desc: 'Rule-based risk findings from usage, dues, logins and audit logs. Review manually.' },
  site: { title: 'Site View', desc: 'Every page of swalekhani.swinfosystems.tech — open any page, or check them all live.' },
  performance: { title: 'Performance', desc: 'Page speed and uptime from the live check, plus product numbers.' },
  audience: { title: 'Audience', desc: 'Newsletter subscribers and push notifications — manage and send from here.' },
  calendar: { title: 'Calendar', desc: 'Emails, campaigns and tickets across all users, this month.' },
  activity: { title: 'Activity Log', desc: 'One chronological log of logins, campaigns, emails and tickets across the platform.' },
};

const STYLES = `
.sa-root{
  --sa-bg:#faf8f3;--sa-surface:#ffffff;--sa-soft:#fbf9f4;
  --sa-border:#e9e1d2;--sa-border-soft:#f3ecdd;
  --sa-text:#1c2434;--sa-muted:#5d6d84;--sa-faint:#8a97ab;
  --sa-accent:#f26a36;--sa-accent-deep:#ea7c28;
  --sa-accent-ink:#9a3412;--sa-accent-soft:#fdeadd;--sa-accent-ring:#fdba9b;--sa-sidebar:#ffffff;--sa-teal:#0f766e;--sa-teal-bg:#ccfbf1;--sa-teal-ink:#115e59;
  --sa-success:#15803d;--sa-success-bg:#dcfce7;--sa-success-ink:#166534;
  --sa-warning:#b45309;--sa-warning-bg:#fef3c7;--sa-warning-ink:#92400e;
  --sa-danger:#dc2626;--sa-danger-bg:#fee2e2;--sa-danger-ink:#991b1b;
  --sa-info:#0369a1;--sa-info-bg:#dbeafe;--sa-info-ink:#1e40af;
  min-height:100dvh;color:var(--sa-text);
  font-family:var(--font-manrope),system-ui,-apple-system,"Segoe UI",sans-serif;
  font-size:15px;line-height:1.5;-webkit-font-smoothing:antialiased;
  background:radial-gradient(900px 420px at 88% -10%,color-mix(in srgb,var(--sa-accent) 12%,transparent),transparent 60%),
  radial-gradient(700px 380px at -10% 0%,color-mix(in srgb,var(--sa-accent-deep) 9%,transparent),transparent 55%),var(--sa-bg)}
.sa-root h1,.sa-root h2,.sa-root h3,.sa-brand b,.sa-num{
  font-family:var(--font-sora),var(--font-manrope),system-ui,sans-serif;letter-spacing:-.015em}
.sa-root button,.sa-root input,.sa-root select{font-family:inherit}
.sa-shell{display:grid;grid-template-columns:262px minmax(0,1fr);min-height:100dvh}
.sa-side{position:sticky;top:0;height:100dvh;overflow-y:auto;display:flex;flex-direction:column;gap:4px;
  padding:22px 16px 18px;border-right:1px solid var(--sa-border);background:color-mix(in srgb,var(--sa-sidebar,#ffffff) 82%,transparent);backdrop-filter:blur(8px)}
@font-face{font-family:'PoppinsSA';src:url('/fonts/Poppins-SemiBold.ttf');font-weight:600;font-display:swap}
@font-face{font-family:'PoppinsSA';src:url('/fonts/Poppins-Bold.ttf');font-weight:700;font-display:swap}
.sa-wordmark{font-family:'PoppinsSA',var(--font-sora),sans-serif!important;font-weight:700;letter-spacing:-.02em;color:var(--sa-text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sa-wordmark-pill{display:inline-flex;align-items:center;gap:5px;margin-top:3px;padding:2.5px 9px;border-radius:999px;
  background:var(--sa-accent-soft);border:1px solid var(--sa-accent-ring);color:var(--sa-accent-ink);
  font-size:9.5px;font-weight:800;letter-spacing:.22em;line-height:1.5;white-space:nowrap}
.sa-brand{display:flex;align-items:center;gap:12px;padding:2px 8px 18px;min-width:0}
.sa-brand img{flex:none;border-radius:50%;border:2px solid var(--sa-accent-ring);background:#fffaf2;box-shadow:0 6px 16px color-mix(in srgb,var(--sa-accent) 25%,transparent)}
.sa-brand>div{min-width:0}
.sa-brand b{display:block;font-size:21px;line-height:1.15}
.sa-brand span{display:block;font-size:10.5px;font-weight:800;letter-spacing:.18em;color:var(--sa-accent);line-height:1.5}
.sa-group{font-size:10.5px;font-weight:800;letter-spacing:.16em;color:var(--sa-faint);padding:16px 12px 6px}
.sa-nav{display:flex;align-items:center;gap:11px;width:100%;text-align:left;border:none;background:none;cursor:pointer;
  padding:10.5px 12px;border-radius:13px;font-size:14.5px;font-weight:650;color:#46566c;line-height:1.35;
  transition:background .18s ease,color .18s ease,transform .18s ease}
.sa-nav svg{flex:none}
.sa-nav:hover{background:var(--sa-soft);color:var(--sa-text);transform:translateX(2px)}
.sa-nav.on{background:linear-gradient(135deg,var(--sa-accent),var(--sa-accent-deep));color:#fff;box-shadow:0 8px 20px color-mix(in srgb,var(--sa-accent) 32%,transparent)}
.sa-nav .sa-badge{margin-left:auto;background:var(--sa-danger);color:#fff;border-radius:999px;min-width:22px;height:22px;
  display:grid;place-items:center;font-size:12px;font-weight:800;padding:0 6px;flex:none}
.sa-nav.on .sa-badge{background:#fff;color:#c2410c}
.sa-side-foot{margin-top:auto;display:grid;gap:4px;padding-top:16px;border-top:1px solid var(--sa-border)}
.sa-side-foot a{display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:12px;color:#46566c;
  font-size:13.5px;font-weight:650;text-decoration:none;transition:background .18s ease,color .18s ease}
.sa-side-foot a:hover{background:var(--sa-soft);color:var(--sa-text)}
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
.sa-btn-primary{background:linear-gradient(135deg,var(--sa-accent),var(--sa-accent-deep));color:#fff;box-shadow:0 8px 20px color-mix(in srgb,var(--sa-accent) 30%,transparent)}
.sa-btn-primary:hover{transform:translateY(-1px);box-shadow:0 12px 26px color-mix(in srgb,var(--sa-accent) 38%,transparent)}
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
.sa-bar-track{background:var(--sa-soft);border-radius:999px;height:9px;overflow:hidden}
.sa-bar-fill{display:block;height:100%;border-radius:999px;animation:sa-grow .9s cubic-bezier(.22,.9,.3,1) both}
@keyframes sa-grow{from{width:0}}
.sa-chip{border:1px solid var(--sa-border);background:var(--sa-surface);color:#46566c;border-radius:999px;padding:8px 16px;
  font-weight:750;font-size:13px;cursor:pointer;transition:all .15s ease}
.sa-chip:hover{border-color:var(--sa-accent-ring);color:var(--sa-accent-ink)}
.sa-chip.on{background:var(--sa-accent-soft);border-color:var(--sa-accent-ring);color:var(--sa-accent-ink)}
.sa-search{display:flex;align-items:center;gap:10px;background:var(--sa-surface);border:1px solid var(--sa-border);border-radius:14px;
  padding:0 15px;max-width:440px;flex:1;min-width:230px;color:var(--sa-faint);transition:border-color .15s ease,box-shadow .15s ease}
.sa-search:focus-within{border-color:var(--sa-accent-ring);box-shadow:0 0 0 4px color-mix(in srgb,var(--sa-accent) 12%,transparent);color:var(--sa-accent)}
.sa-search input{border:none;outline:none;background:none;padding:13px 0;font-size:15px;width:100%;color:var(--sa-text)}
.sa-table{width:100%;border-collapse:collapse;font-size:14px;min-width:840px;color:var(--sa-text)}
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
.sa-pill.neutral{background:var(--sa-soft);color:var(--sa-muted)}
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
.sa-progress{height:10px;background:var(--sa-soft);border-radius:999px;overflow:hidden}
.sa-progress>span{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,var(--sa-accent),var(--sa-accent-deep));
  transition:width .35s ease}
.sa-brand-logo{animation:sa-float 3.2s ease-in-out infinite}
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
.sa-alert{display:flex;gap:13px;align-items:flex-start;padding:15px 17px;border-radius:16px;border:1px solid;margin-bottom:10px;animation:sa-in .35s ease both}
.sa-alert.high{background:var(--sa-danger-bg);border-color:#fecaca;color:var(--sa-danger-ink)}
.sa-alert.medium{background:var(--sa-warning-bg);border-color:#fde68a;color:var(--sa-warning-ink)}
.sa-alert.info{background:var(--sa-info-bg);border-color:#bfdbfe;color:var(--sa-info-ink)}
.sa-alert button{margin-left:auto;flex:none;background:rgba(255,255,255,.75);border:none;border-radius:999px;padding:7px 13px;font-weight:800;font-size:12.5px;cursor:pointer;font-family:inherit;color:inherit}
.sa-alert .sa-alert-actions{margin-left:auto;flex:none;display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.sa-alert .sa-alert-actions button{margin-left:0;display:inline-flex;align-items:center;gap:5px}
.sa-alert .sa-alert-actions button:hover{background:#fff}
.sa-critical-box{margin-top:18px;border:1px solid #fecaca;background:linear-gradient(135deg,#fff5f5,#fff);border-radius:16px;padding:14px 17px;animation:sa-in .35s ease both}
.sa-allclear{margin-top:18px;border:1px solid #bbf7d0;background:#f0fdf4;color:var(--sa-success-ink);border-radius:16px;padding:11px 17px;font-size:13.5px;font-weight:650;display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.sa-thread{display:grid;gap:9px;max-height:380px;overflow-y:auto;padding:14px;background:var(--sa-soft);border:1px solid var(--sa-border-soft);border-radius:16px}
.sa-bubble{max-width:82%;padding:10px 13px;border-radius:16px;font-size:14px;line-height:1.55;overflow-wrap:anywhere;animation:sa-in .25s ease both}
.sa-bubble.admin{justify-self:end;background:linear-gradient(135deg,var(--sa-accent),var(--sa-accent-deep));color:#fff;border-bottom-right-radius:5px}
.sa-bubble.user{justify-self:start;background:#fff;border:1px solid var(--sa-border);border-bottom-left-radius:5px}
.sa-bubble small{display:block;margin-top:5px;font-size:11px;opacity:.75;font-weight:650}
.sa-unread{display:inline-grid;place-items:center;min-width:20px;height:20px;padding:0 6px;border-radius:999px;background:var(--sa-danger);color:#fff;font-size:11.5px;font-weight:800}
.sa-map-dot{cursor:pointer;transition:opacity .15s ease}
.sa-map-dot:hover{opacity:.75}
.sa-overlay{position:fixed;inset:0;background:rgba(28,36,52,.45);backdrop-filter:blur(3px);z-index:80;animation:sa-fade .2s ease both}
@keyframes sa-fade{from{opacity:0}}
.sa-drawer{position:fixed;top:0;right:0;height:100dvh;width:min(560px,96vw);background:var(--sa-bg);z-index:90;overflow-y:auto;
  box-shadow:-24px 0 60px rgba(28,36,52,.25);padding:24px 24px 44px;animation:sa-slide .32s cubic-bezier(.22,.9,.3,1) both}
@keyframes sa-slide{from{transform:translateX(60px);opacity:0}}
.sa-modal{position:fixed;inset:0;z-index:100;display:grid;place-items:center;padding:18px}
.sa-modal-card{background:var(--sa-surface);border-radius:22px;padding:26px;width:min(460px,100%);box-shadow:0 30px 80px rgba(28,36,52,.35);animation:sa-in .3s ease both}
.sa-field{display:grid;gap:6px;font-size:13px;font-weight:700;color:var(--sa-muted)}
.sa-input{border:1px solid var(--sa-border);border-radius:12px;padding:11px 13px;font-size:14.5px;background:var(--sa-surface);color:var(--sa-text);font-family:inherit;width:100%;box-sizing:border-box}
.sa-input:focus{outline:none;border-color:var(--sa-accent-ring);box-shadow:0 0 0 4px color-mix(in srgb,var(--sa-accent) 12%,transparent)}
.sa-textarea{border:1px solid var(--sa-border);border-radius:12px;padding:11px 13px;font-size:14.5px;background:var(--sa-surface);color:var(--sa-text);font-family:inherit;width:100%;box-sizing:border-box;min-height:130px;resize:vertical;line-height:1.55}
.sa-textarea:focus{outline:none;border-color:var(--sa-accent-ring);box-shadow:0 0 0 4px color-mix(in srgb,var(--sa-accent) 12%,transparent)}
.sa-config{display:flex;gap:10px;align-items:flex-start;border-radius:14px;padding:13px 15px;font-size:13.5px;line-height:1.55}
.sa-config svg{flex:none;margin-top:1px}
.sa-kv{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr));gap:12px}
.sa-kv>div{background:var(--sa-soft);border:1px solid var(--sa-border-soft);border-radius:14px;padding:12px 14px}
.sa-kv span{display:block;font-size:11.5px;font-weight:800;letter-spacing:.08em;color:var(--sa-muted);text-transform:uppercase}
.sa-kv strong{display:block;font-size:15px;margin-top:3px;overflow-wrap:anywhere}
.sa-mini-row{display:flex;align-items:center;gap:10px;padding:10px 4px;border-top:1px solid var(--sa-border-soft);font-size:14px}
.sa-report-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(215px,100%),1fr));gap:12px}
.sa-report-btn{display:flex;gap:12px;align-items:flex-start;text-align:left;background:var(--sa-soft);border:1px solid var(--sa-border-soft);border-radius:16px;padding:15px;cursor:pointer;font-family:inherit;color:var(--sa-text);min-height:64px;transition:border-color .15s ease,transform .15s ease}
.sa-report-btn:hover{border-color:var(--sa-accent-ring);transform:translateY(-1px)}
.sa-report-btn strong{display:block;font-size:14.5px}
.sa-report-btn span{display:block;color:var(--sa-muted);font-size:12.5px;line-height:1.45;margin-top:2px}
.sa-logs{border:1px solid var(--sa-border);background:#fffdf8;border-radius:16px;padding:14px;margin:0 0 12px}
.sa-logs h4{margin:14px 0 7px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--sa-muted)}
.sa-logs h4:first-child{margin-top:0}
.sa-log-row{display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-top:1px solid var(--sa-border-soft);font-size:13px}
.sa-log-row:first-of-type{border-top:none}
.sa-log-row span{color:var(--sa-muted);min-width:0;overflow-wrap:anywhere}
.sa-log-row strong{text-align:right;overflow-wrap:anywhere}
.sa-icon-btn{display:inline-grid;place-items:center;width:34px;height:34px;border-radius:10px;border:1px solid var(--sa-border);background:var(--sa-surface);cursor:pointer;color:var(--sa-muted);transition:all .15s ease;flex:none}
.sa-icon-btn:hover{color:var(--sa-danger);border-color:#fecaca;background:#fff5f5}
.sa-icon-btn.safe:hover{color:var(--sa-accent-ink);border-color:var(--sa-accent-ring);background:var(--sa-accent-soft)}
.sa-danger-btn{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:8px 14px;border-radius:11px;border:1px solid #fecaca;background:#fff5f5;color:var(--sa-danger-ink,#991b1b);cursor:pointer;font-family:inherit;font-size:13px;font-weight:750;flex:none}
.sa-danger-btn:hover{background:#fee2e2}
.sa-danger-btn:disabled{opacity:.55;cursor:not-allowed}
.sa-danger-zone{margin-top:22px;border:1.5px solid #fecaca;background:#fff7f5;border-radius:18px;padding:16px}
.sa-danger-zone h3{margin:0 0 6px;font-size:15px;color:#991b1b}
.sa-danger-zone p{margin:0 0 14px;color:var(--sa-muted);font-size:13px;line-height:1.55}
.sa-danger-actions{display:grid;gap:10px}
.sa-danger-actions .sa-btn{justify-content:flex-start}
.sa-counts{display:block;font-size:11px;color:var(--sa-muted);margin-top:4px;line-height:1.35}
.sa-cal2{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:7px}
.sa-cal2-day{min-height:86px;border-radius:14px;padding:8px;min-width:0;background:var(--sa-soft);border:1px solid var(--sa-border-soft);cursor:pointer;text-align:left;font-family:inherit;color:var(--sa-text);transition:transform .15s ease,border-color .15s ease}
.sa-cal2-day:hover{transform:translateY(-2px);border-color:var(--sa-accent-ring)}
.sa-cal2-day.sel{border:2px solid var(--sa-accent);background:#fff7ed}
.sa-dots{display:flex;gap:4px;flex-wrap:wrap;margin-top:7px}
.sa-dots i{width:8px;height:8px;border-radius:50%;display:block}
.sa-counts{font-size:11px;color:var(--sa-muted);font-weight:700;margin-top:5px;line-height:1.5;overflow-wrap:anywhere}
.sa-gsearch{position:relative;flex:1;min-width:220px;max-width:430px}
.sa-gresults{position:absolute;top:calc(100% + 8px);left:0;right:0;background:var(--sa-surface);border:1px solid var(--sa-border);border-radius:16px;box-shadow:0 24px 60px rgba(28,36,52,.18);padding:8px;z-index:60;max-height:380px;overflow-y:auto}
.sa-gresults button{display:flex;width:100%;gap:10px;align-items:center;text-align:left;border:none;background:none;padding:10px;border-radius:11px;cursor:pointer;font-family:inherit;color:var(--sa-text);font-size:14px}
.sa-gresults button:hover{background:#fffaf4}
@media (max-width:640px){.sa-cal2-day{min-height:64px;padding:6px}.sa-counts{display:none}.sa-drawer{padding:18px 16px 40px}}

/* ── Shared card pattern: tinted icon tile + title + value + sub ────── */
.sa-stat{display:flex;flex-direction:column;gap:2px;text-align:left;width:100%}
.sa-stat-top{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}
.sa-stat-ic{width:44px;height:44px;flex:none;border-radius:14px;display:grid;place-items:center}
.sa-stat-label{color:var(--sa-muted);font-size:13px;font-weight:750;line-height:1.35;margin-top:12px}
.sa-stat-value{font-size:32px;font-weight:800;line-height:1.12;font-family:var(--font-sora),var(--font-manrope),sans-serif;letter-spacing:-.02em}
.sa-stat-sub{color:var(--sa-muted);font-size:13px;line-height:1.5;overflow-wrap:anywhere}
.sa-stat-open{display:inline-flex;align-items:center;gap:4px;background:var(--sa-soft);border:1px solid var(--sa-border-soft);
  border-radius:999px;padding:6px 11px;font-weight:800;font-size:12px;color:var(--sa-accent-ink);cursor:pointer;font-family:inherit;
  transition:background .15s ease,border-color .15s ease}
.sa-stat-open:hover{background:var(--sa-accent-soft);border-color:var(--sa-accent-ring)}
.sa-card-head{display:flex;align-items:flex-start;gap:13px;margin-bottom:16px}
.sa-card-head .sa-stat-ic{width:42px;height:42px;border-radius:13px}
.sa-card-head h2,.sa-card-head h3{margin:1px 0 2px;font-size:18px;line-height:1.3}
.sa-card-head p{margin:0;color:var(--sa-muted);font-size:13.5px;line-height:1.55}
.sa-card-head .sa-head-action{margin-left:auto;flex:none}
/* Tables: sticky header inside a scroll wrap */
.sa-table-wrap{overflow:auto;max-height:560px;border-radius:14px;border:1px solid var(--sa-border-soft)}
.sa-table thead th{position:sticky;top:0;z-index:2;background:#fbf7ee;box-shadow:inset 0 -1px 0 var(--sa-border-soft)}
.sa-table tbody tr:last-child td{border-bottom:none}
.sa-avatar{width:36px;height:36px;flex:none;border-radius:11px;display:grid;place-items:center;color:#fff;font-weight:800;font-size:14px;
  background:linear-gradient(135deg,var(--sa-accent),var(--sa-accent-deep))}
/* Audience tabs */
.sa-tabs{display:flex;gap:6px;flex-wrap:wrap;background:var(--sa-surface);border:1px solid var(--sa-border-soft);
  border-radius:18px;padding:6px;box-shadow:0 6px 24px rgba(30,41,59,.05)}
.sa-tab{flex:1 1 220px;display:flex;align-items:center;gap:12px;border:none;background:none;cursor:pointer;text-align:left;
  padding:12px 16px;border-radius:13px;font-family:inherit;color:var(--sa-muted);transition:background .18s ease,color .18s ease}
.sa-tab .sa-tab-ic{width:40px;height:40px;flex:none;border-radius:12px;display:grid;place-items:center;background:var(--sa-soft);color:var(--sa-muted);transition:all .18s ease}
.sa-tab b{display:block;font-size:14.5px;color:var(--sa-text);line-height:1.3}
.sa-tab span{display:block;font-size:12.5px;line-height:1.4}
.sa-tab:hover{background:#fffaf4}
.sa-tab.on{background:linear-gradient(135deg,#fff3e8,#fdeadd);color:var(--sa-accent-ink);box-shadow:inset 0 0 0 1px var(--sa-accent-ring)}
.sa-tab.on .sa-tab-ic{background:linear-gradient(135deg,var(--sa-accent),var(--sa-accent-deep));color:#fff;box-shadow:0 6px 16px color-mix(in srgb,var(--sa-accent) 35%,transparent)}
/* Config banners (ready / not configured) */
.sa-config{border:1px solid}
.sa-config.ok{background:var(--sa-success-bg);color:var(--sa-success-ink);border-color:#bbf7d0}
.sa-config.warn{background:var(--sa-warning-bg);color:var(--sa-warning-ink);border-color:#fde68a}
.sa-config .sa-config-ic{width:34px;height:34px;flex:none;border-radius:11px;display:grid;place-items:center;background:rgba(255,255,255,.72)}
.sa-config b{display:block;font-size:14px;margin-bottom:1px}
/* Compose panels */
.sa-compose{border-top:3px solid var(--sa-accent-ring)}
.sa-field-hint{font-size:12.5px;color:var(--sa-faint);font-weight:600;line-height:1.5}
.sa-recipient-strip{display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:var(--sa-soft);
  border:1px dashed var(--sa-accent-ring);border-radius:14px;padding:11px 14px;font-size:13.5px;color:var(--sa-muted)}
.sa-recipient-strip strong{color:var(--sa-accent-ink)}
/* Approvals */
.sa-bulkbar{position:sticky;top:14px;z-index:30;display:flex;align-items:center;gap:12px;flex-wrap:wrap;
  background:linear-gradient(135deg,#fff7ed,#fdeadd);border:1px solid var(--sa-accent-ring);border-radius:18px;
  padding:14px 18px;margin-bottom:16px;box-shadow:0 14px 34px rgba(154,52,18,.16);animation:sa-in .3s ease both}
.sa-bulkbar .sa-bulk-count{width:38px;height:38px;flex:none;border-radius:12px;display:grid;place-items:center;color:#fff;
  background:linear-gradient(135deg,var(--sa-accent),var(--sa-accent-deep));font-weight:850;font-size:16px}
.sa-plan-flow{display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:var(--sa-soft);
  border:1px solid var(--sa-border-soft);border-radius:14px;padding:11px 14px;margin-top:13px}
.sa-plan-flow .sa-plan-step{display:grid;gap:3px;justify-items:start}
.sa-plan-flow .sa-plan-step small{font-size:10.5px;font-weight:800;letter-spacing:.1em;color:var(--sa-faint);text-transform:uppercase}
.sa-plan-flow .sa-plan-arrow{color:var(--sa-accent);display:inline-flex;flex:none}
.sa-plan-flow .sa-plan-note{margin-left:auto;color:var(--sa-muted);font-weight:650;font-size:12.5px}
.sa-thread-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:13.5px;font-weight:750}
.sa-thread-head .sa-avatar{width:32px;height:32px;border-radius:10px;font-size:13px}
.sa-bubble-row{display:flex;gap:9px;align-items:flex-end}
.sa-bubble-row.admin{justify-content:flex-end}
.sa-bubble-row .sa-avatar{width:30px;height:30px;border-radius:50%;font-size:12px}
.sa-bubble-row.admin .sa-avatar{background:linear-gradient(135deg,#0f766e,#115e59)}
.sa-reply{display:flex;gap:10px;align-items:flex-end;background:var(--sa-surface);border:1px solid var(--sa-border);
  border-radius:16px;padding:10px;transition:border-color .15s ease,box-shadow .15s ease}
.sa-reply:focus-within{border-color:var(--sa-accent-ring);box-shadow:0 0 0 4px color-mix(in srgb,var(--sa-accent) 12%,transparent)}
.sa-reply textarea{border:none!important;box-shadow:none!important;min-height:46px!important;padding:8px 6px!important;background:none!important}
.sa-kv>div{transition:transform .16s ease,border-color .16s ease}
.sa-kv>div:hover{transform:translateY(-2px);border-color:var(--sa-accent-ring)}
.sa-root :focus-visible{outline:2px solid var(--sa-accent);outline-offset:2px;border-radius:8px}
/* Approval cards: compact, details collapsed by default */
.sa-approval-card{font-family:var(--font-poppins),var(--font-manrope),sans-serif;border-top:3px solid var(--sa-accent-ring);display:flex;flex-direction:column}
.sa-approval-card h3{font-family:var(--font-poppins),sans-serif;overflow-wrap:anywhere}
.sa-approval-msg{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.sa-approval-msg.open{-webkit-line-clamp:unset}
.sa-approval-actions{margin-top:auto;padding-top:4px}
.sa-approval-actions .sa-btn{min-height:44px}
@media (max-width:560px){.sa-approval-actions{flex-direction:column}.sa-approval-actions .sa-btn{width:100%}}
/* Leaflet map (location-map.tsx) */
.sa-leaflet{font-family:var(--font-manrope),system-ui,sans-serif}
.sa-leaflet .leaflet-control-zoom{border:1px solid var(--sa-border)!important;border-radius:12px!important;overflow:hidden;box-shadow:0 8px 22px rgba(30,41,59,.16)!important}
.sa-leaflet .leaflet-control-zoom a{color:var(--sa-accent-ink)!important;background:#fff!important;border:none!important;width:34px!important;height:34px!important;line-height:34px!important}
.sa-leaflet .leaflet-control-attribution{background:rgba(255,255,255,.88)!important;color:var(--sa-muted)!important;font-size:10.5px!important;padding:2px 7px}
.sa-leaflet .leaflet-control-attribution a{color:var(--sa-accent-ink)!important}
.sa-leaflet .leaflet-popup-content-wrapper{border-radius:16px;box-shadow:0 18px 44px rgba(28,36,52,.24)}
.sa-leaflet .leaflet-popup-content{margin:14px 16px;font-family:var(--font-manrope),system-ui,sans-serif}
.sa-map-popup{display:grid;gap:3px;color:var(--sa-text)}
.sa-map-popup strong{font-family:var(--font-sora),var(--font-manrope),sans-serif;font-size:15px;overflow-wrap:anywhere}
.sa-map-popup span{font-size:13px;color:var(--sa-accent-ink);font-weight:700}
.sa-map-popup small{font-size:12px;color:var(--sa-muted);overflow-wrap:anywhere;line-height:1.5}
@media (max-width:560px){.sa-bulkbar{top:8px}.sa-tab{flex-basis:100%}}
@media (prefers-reduced-motion:reduce){
  .sa-section,.sa-notice,.sa-bar-fill,.sa-brand-logo,.sa-spin,.sa-dot.checking,.sa-bulkbar,.sa-bubble{animation:none!important}
  .sa-card,.sa-nav,.sa-btn,.sa-open,.sa-quick .sa-quick-go,.sa-tab,.sa-kv>div,.sa-stat-open{transition:none!important}
  .sa-lift:hover,.sa-kv>div:hover{transform:none!important}
}

/* ── Small-screen adaptation (2026-12-20) ──────────────────────────
   Phones/tablets: sidebar becomes a slide-in drawer behind a sticky
   top bar, grids/tables scroll inside their cards (never the page),
   inputs are 16px so iOS does not zoom, tap targets ≥44px, sticky
   bars respect safe areas. Desktop is unchanged. */
.sa-root{overflow-x:clip;-webkit-tap-highlight-color:transparent}
.sa-root button,.sa-root a,.sa-root input,.sa-root select,.sa-root textarea{touch-action:manipulation}
.sa-root img{max-width:100%}
.sa-mobilebar,.sa-nav-backdrop,.sa-drawer-close{display:none}
.sa-bar-row-compact{grid-template-columns:minmax(110px,200px) 1fr 44px}
.sa-search{min-width:min(230px,100%)}
.sa-gsearch{min-width:min(220px,100%)}
.sa-table-wrap{-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;max-width:100%}
.sa-thread,.sa-gresults,.sa-drawer{-webkit-overflow-scrolling:touch;overscroll-behavior:contain}
@media (max-width:900px){
  .sa-mobilebar{position:sticky;top:0;z-index:60;display:flex;align-items:center;gap:10px;
    padding:calc(8px + env(safe-area-inset-top)) calc(12px + env(safe-area-inset-right)) 8px calc(12px + env(safe-area-inset-left));
    background:color-mix(in srgb,var(--sa-surface) 92%,transparent);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);
    border-bottom:1px solid var(--sa-border)}
  .sa-mobilebar img{border-radius:50%;border:2px solid var(--sa-accent-ring);background:#fffaf2;flex:none}
  .sa-menu-btn{width:44px;height:44px;flex:none;display:grid;place-items:center;cursor:pointer;
    background:var(--sa-surface);color:var(--sa-text);border:1px solid var(--sa-border);border-radius:13px}
  .sa-menu-btn:active{background:var(--sa-soft)}
  .sa-mobilebar-title{min-width:0;line-height:1.15}
  .sa-mobilebar-title b{display:block;font-size:17px}.sa-mobilebar-title .sa-wordmark-pill{margin-top:1px;padding:1px 7px;font-size:8px}
  .sa-mobilebar-title{min-width:0;flex:0 1 auto}
  .sa-mobilebar-section{margin-left:auto;flex:none;font-size:12px;font-weight:800;color:var(--sa-accent-ink);
    background:var(--sa-accent-soft);border:1px solid var(--sa-accent-ring);border-radius:999px;padding:6px 11px}
  .sa-nav-backdrop{display:block;position:fixed;inset:0;z-index:70;border:none;cursor:pointer;
    background:rgba(28,36,52,.45);backdrop-filter:blur(3px);animation:sa-fade .2s ease both}
  .sa-side{position:fixed;top:0;left:0;z-index:80;width:min(304px,87vw);height:100dvh;
    overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;
    padding:calc(16px + env(safe-area-inset-top)) 16px calc(16px + env(safe-area-inset-bottom));
    background:var(--sa-bg);border-right:1px solid var(--sa-border);border-bottom:none;
    border-radius:0 26px 26px 0;box-shadow:24px 0 60px rgba(28,36,52,.22);
    transform:translateX(-105%);visibility:hidden;
    transition:transform .28s cubic-bezier(.22,.9,.3,1),visibility 0s linear .28s}
  .sa-side.open{transform:none;visibility:visible;transition:transform .28s cubic-bezier(.22,.9,.3,1)}
  .sa-brand{padding:2px 4px 14px}
  .sa-brand img{width:42px;height:42px}
  .sa-drawer-close{display:grid;place-items:center;margin-left:auto;width:42px;height:42px;flex:none;
    background:var(--sa-surface);color:var(--sa-muted);border:1px solid var(--sa-border);
    border-radius:50%;cursor:pointer}
  .sa-group{display:block}
  .sa-navrow{display:block;overflow:visible;padding:0}
  .sa-nav{width:100%;padding:12px;min-height:46px}
  .sa-nav:hover{transform:none}
  .sa-side-foot{display:grid;margin-top:auto;padding-top:14px}
  .sa-side-foot a{padding:12px;min-height:46px;box-sizing:border-box}
  .sa-main{padding:20px calc(14px + env(safe-area-inset-right)) calc(48px + env(safe-area-inset-bottom)) calc(14px + env(safe-area-inset-left))}
  .sa-head h1{font-size:25px}
  .sa-head-tools{width:100%}
  .sa-gsearch{flex:1 1 100%;max-width:none}
  .sa-search{max-width:none}
  .sa-search input,.sa-input,.sa-textarea,.sa-select,.sa-reply textarea{font-size:16px}
  .sa-btn{min-height:46px;justify-content:center}
  .sa-chip{min-height:42px}
  .sa-icon-btn{width:40px;height:40px}
  .sa-open{min-height:38px}
  .sa-card{overflow-wrap:anywhere}
  .sa-bulkbar{top:calc(70px + env(safe-area-inset-top))}
  .sa-drawer{width:min(560px,100vw);padding:20px calc(16px + env(safe-area-inset-right)) calc(40px + env(safe-area-inset-bottom)) calc(16px + env(safe-area-inset-left))}
  .sa-modal{padding:0;place-items:end stretch}
  .sa-modal-card{width:100%;max-height:calc(100dvh - 28px);overflow-y:auto;
    border-radius:24px 24px 0 0;padding:24px 20px calc(20px + env(safe-area-inset-bottom))}
  .sa-alert{flex-wrap:wrap}
  .sa-alert-actions{margin-left:0}
  .sa-thread{max-height:55dvh}
  .sa-bubble{max-width:92%}
  .sa-reply{flex-wrap:wrap}
  .sa-reply .sa-btn{flex:1 1 auto}
}
@media (max-width:640px){
  .sa-main{padding-top:16px}
  .sa-head h1{font-size:23px}
  .sa-card{padding:17px 15px;border-radius:18px}
  .sa-stat-value{font-size:27px}
  .sa-grid{gap:12px}
  .sa-cal,.sa-cal2{gap:4px}
  .sa-cal-day,.sa-cal2-day{min-height:56px;padding:5px;border-radius:11px}
  .sa-table th,.sa-table td{padding:11px 10px}
  .sa-bar-row-compact{grid-template-columns:1fr 44px;grid-template-rows:auto auto}
  .sa-bar-row-compact .sa-bar-name{grid-column:1/-1}
  .sa-log-meta{justify-items:start;text-align:left}
  .sa-log-row{flex-wrap:wrap}
  .sa-card-head{flex-wrap:wrap}
  .sa-card-head .sa-head-action{margin-left:0}
  .sa-head-tools .sa-btn{flex:1 1 auto}
  .sa-updated{flex-basis:100%}
}
@media (max-width:359px){
  .sa-mobilebar-section{display:none}
  .sa-stat-ic{width:40px;height:40px}
  .sa-btn{padding-left:15px;padding-right:15px}
}
@media (prefers-reduced-motion:reduce){
  .sa-side,.sa-nav-backdrop{transition:none!important;animation:none!important}
}
/* iPhone 12 mini / compact phones (375px): fluid type, compact bar,
   truncation guards, no iOS text auto-inflation. */
.sa-root{-webkit-text-size-adjust:100%;text-size-adjust:100%}
.sa-mobilebar-title{flex:1 1 auto;overflow:hidden}
.sa-mobilebar-title b,.sa-mobilebar-title span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media (max-width:900px){
  .sa-head h1{font-size:clamp(22px,6vw,25px);line-height:1.18}
  .sa-head p{font-size:clamp(13.5px,3.8vw,14.5px)}
  .sa-stat-value{font-size:clamp(24px,7vw,27px)}
}
@media (max-width:430px){
  .sa-mobilebar{gap:8px;padding-left:calc(10px + env(safe-area-inset-left));padding-right:calc(10px + env(safe-area-inset-right))}
  .sa-menu-btn{width:42px;height:42px;border-radius:12px}
  .sa-mobilebar img{width:34px;height:34px}
  .sa-mobilebar-title b{font-size:15px}
  .sa-mobilebar-section{font-size:11.5px;padding:5px 10px}
  .sa-main{padding-left:calc(10px + env(safe-area-inset-left));padding-right:calc(10px + env(safe-area-inset-right))}
  .sa-card{padding:16px 14px}
  .sa-btn{min-height:44px;padding:10px 16px}
  .sa-search{padding:0 13px}
  .sa-search input{padding:11px 0}
}

/* ── Overhaul: toasts, conversation popup, user cards, calendar ── */
.sa-inner{max-width:1400px}
.sa-toasts{position:fixed;left:50%;transform:translateX(-50%);
  bottom:calc(18px + env(safe-area-inset-bottom));z-index:200;
  display:flex;flex-direction:column;align-items:center;gap:8px;
  width:min(460px,calc(100vw - 24px));pointer-events:none}
.sa-toast{pointer-events:auto;width:100%;padding:13px 16px;border-radius:16px;
  background:#1c2434;color:#fff;font-size:14px;font-weight:650;line-height:1.45;
  box-shadow:0 16px 40px rgba(15,23,42,.32);display:flex;gap:10px;align-items:flex-start;
  animation:sa-in .25s ease both}
.sa-toast.err{background:#7f1d1d}
.sa-toast svg{flex:none;margin-top:1px}
.sa-convo-overlay{position:fixed;inset:0;z-index:120;background:rgba(28,36,52,.48);
  backdrop-filter:blur(3px);display:grid;place-items:center;padding:20px;animation:sa-fade .2s ease both}
.sa-convo{background:var(--sa-bg);border-radius:24px;width:min(680px,100%);
  max-height:min(88dvh,900px);display:flex;flex-direction:column;overflow:hidden;
  box-shadow:0 34px 90px rgba(15,23,42,.4);animation:sa-in .28s cubic-bezier(.22,.9,.3,1) both}
.sa-convo-head{display:flex;gap:12px;align-items:flex-start;padding:18px 20px 14px;
  border-bottom:1px solid var(--sa-border-soft);background:var(--sa-surface)}
.sa-convo-body{overflow-y:auto;padding:16px 20px;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}
.sa-convo-foot{padding:14px 20px calc(14px + env(safe-area-inset-bottom));
  border-top:1px solid var(--sa-border-soft);background:var(--sa-surface)}
@media (max-width:640px){
  .sa-convo-overlay{padding:0;place-items:end stretch}
  .sa-convo{width:100%;max-height:94dvh;border-radius:24px 24px 0 0}
  .sa-convo-head{padding:16px 16px 12px}
  .sa-convo-body{padding:14px 14px}
  .sa-convo-foot{padding:12px 14px calc(12px + env(safe-area-inset-bottom))}
}
.sa-user-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(340px,100%),1fr));gap:14px}
.sa-user-card{background:var(--sa-surface);border:1px solid var(--sa-border-soft);border-radius:20px;
  padding:18px;display:flex;flex-direction:column;gap:13px;cursor:pointer;text-align:left;
  font-family:inherit;color:var(--sa-text);transition:transform .15s ease,box-shadow .15s ease,border-color .15s ease}
.sa-user-card:hover{transform:translateY(-2px);border-color:var(--sa-accent-ring);box-shadow:0 14px 34px rgba(28,36,52,.09)}
.sa-user-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.sa-user-stats div{background:var(--sa-soft);border-radius:12px;padding:8px 6px;text-align:center}
.sa-user-stats b{display:block;font-size:15px;line-height:1.25}
.sa-user-stats span{font-size:10.5px;font-weight:750;letter-spacing:.05em;color:var(--sa-muted);text-transform:uppercase}
.sa-user-actions{display:flex;gap:8px;flex-wrap:wrap}
.sa-user-actions .sa-btn{padding:9px 14px;min-height:42px;text-decoration:none}
.sa-aud-grid{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,.85fr);gap:16px;align-items:start}
@media (max-width:1020px){.sa-aud-grid{grid-template-columns:minmax(0,1fr)}}
.sa-sub-row{display:flex;gap:12px;align-items:center;padding:12px 4px;border-top:1px solid var(--sa-border-soft);flex-wrap:wrap}
.sa-sub-row:first-of-type{border-top:none}
@media (max-width:640px){
  .sa-cal2{gap:3px}
  .sa-cal2-day{min-height:52px;padding:4px 3px;border-radius:10px;text-align:center}
  .sa-cal2-day strong{font-size:12.5px!important}
  .sa-cal2-day .sa-dots{justify-content:center}
  .sa-cal-nav{min-height:46px;padding:10px 16px}
}
@media (min-width:901px){
  .sa-cal2-day{min-height:104px}
}

/* ── Calm-light pass: users / search / audience / email maker ───── */
.sa-avatar{background:#fdeadd;color:var(--sa-accent-ink);border:1px solid var(--sa-accent-ring)}
.sa-btn-outline{background:var(--sa-surface);color:var(--sa-accent-ink);
  border:1.5px solid var(--sa-accent-ring);box-shadow:none}
.sa-btn-outline:hover{background:#fff7ed;border-color:var(--sa-accent)}
.sa-user-card{background:linear-gradient(180deg,#ffffff,#fffdf8);box-shadow:0 4px 18px rgba(30,41,59,.04)}
.sa-user-stats div{background:#fbf7ee;border:1px solid var(--sa-border-soft)}
/* Collapsed search: one round icon button until tapped */
.sa-search-toggle{width:46px;height:46px;flex:none;display:grid;place-items:center;cursor:pointer;
  background:var(--sa-surface);color:var(--sa-muted);border:1px solid var(--sa-border);border-radius:50%;
  transition:color .15s ease,border-color .15s ease,background .15s ease}
.sa-search-toggle:hover,.sa-search-toggle.on{color:var(--sa-accent-ink);border-color:var(--sa-accent-ring);background:#fff7ed}
.sa-search-toggle.has-dot{position:relative}
.sa-search-toggle.has-dot::after{content:"";position:absolute;top:9px;right:9px;width:8px;height:8px;
  border-radius:50%;background:var(--sa-accent);border:2px solid #fff}
.sa-gsearch-bar{display:flex;align-items:center;gap:8px;flex:1 1 300px;min-width:min(300px,100%);max-width:520px;
  animation:sa-in .22s ease both}
.sa-gsearch-bar .sa-search{flex:1;max-width:none}
.sa-search-close{width:42px;height:42px;flex:none;display:grid;place-items:center;cursor:pointer;
  background:var(--sa-surface);color:var(--sa-muted);border:1px solid var(--sa-border);border-radius:50%}
.sa-search-close:hover{color:var(--sa-accent-ink);border-color:var(--sa-accent-ring)}
.sa-inline-search{display:flex;align-items:center;gap:8px;flex:1 1 240px;min-width:min(240px,100%);animation:sa-in .22s ease both}
.sa-inline-search .sa-search{flex:1;max-width:none}
/* Drawer: light header + grouped sections */
.sa-drawer-head{background:linear-gradient(135deg,#fff7ed,#ffffff);border:1px solid var(--sa-border-soft);
  border-radius:20px;padding:18px;margin-bottom:16px}
.sa-drawer-sec{background:var(--sa-surface);border:1px solid var(--sa-border-soft);border-radius:20px;
  padding:6px 18px 18px;margin-bottom:14px;box-shadow:0 4px 18px rgba(30,41,59,.04)}
.sa-sec-label{font-size:11px;font-weight:850;letter-spacing:.16em;text-transform:uppercase;
  color:var(--sa-accent-ink);padding:14px 0 2px;display:flex;align-items:center;gap:8px}
.sa-sec-label::after{content:"";flex:1;border-top:1px solid var(--sa-border-soft)}
.sa-action-group{display:grid;gap:8px;margin-top:10px}
.sa-action-group-label{font-size:11.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--sa-faint)}
/* Audience: two clearly separate channels */
.sa-tab.on .sa-tab-ic{background:#ffffff;color:var(--sa-accent-ink);box-shadow:inset 0 0 0 1px var(--sa-accent-ring)}
.sa-aud-banner{display:flex;gap:13px;align-items:flex-start;border-radius:18px;padding:16px 18px;
  border:1px solid var(--sa-border-soft);margin-bottom:16px}
.sa-aud-banner.newsletter{background:linear-gradient(135deg,#fff7ed,#ffffff)}
.sa-aud-banner.push{background:linear-gradient(135deg,#eff6ff,#ffffff)}
.sa-aud-banner h3{margin:1px 0 2px;font-size:17px}
.sa-aud-banner p{margin:0;color:var(--sa-muted);font-size:13.5px;line-height:1.55}
.sa-sub-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr));gap:12px;margin-top:6px}
.sa-sub-card{background:linear-gradient(180deg,#ffffff,#fffdf8);border:1px solid var(--sa-border-soft);
  border-radius:17px;padding:15px;display:flex;gap:12px;align-items:flex-start;min-width:0;
  transition:transform .15s ease,box-shadow .15s ease,border-color .15s ease}
.sa-sub-card:hover{transform:translateY(-2px);border-color:var(--sa-accent-ring);box-shadow:0 12px 28px rgba(28,36,52,.08)}
.sa-sub-card .sa-sub-main{flex:1;min-width:0}
.sa-sub-card strong{display:block;overflow-wrap:anywhere;font-size:14px;line-height:1.4}
.sa-sub-card .sa-sub-meta{color:var(--sa-muted);font-size:12.5px;line-height:1.5;overflow-wrap:anywhere}
.sa-sub-card .sa-sub-foot{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px}
/* Email maker */
.sa-email-grid{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr);gap:18px;align-items:start}
@media (max-width:1020px){.sa-email-grid{grid-template-columns:minmax(0,1fr)}}
.sa-ai-box{background:linear-gradient(135deg,#fff7ed,#ffffff);border:1px solid var(--sa-accent-ring);
  border-radius:16px;padding:14px;display:grid;gap:10px}
.sa-ai-row{display:flex;gap:9px;flex-wrap:wrap}
.sa-ai-row .sa-input{flex:1 1 220px;width:auto}
.sa-toolbar{display:flex;gap:6px;flex-wrap:wrap;background:#fbf7ee;border:1px solid var(--sa-border-soft);
  border-radius:13px;padding:7px}
.sa-tool-btn{display:inline-flex;align-items:center;gap:6px;border:1px solid transparent;background:none;cursor:pointer;
  padding:8px 11px;border-radius:9px;font-family:inherit;font-size:13px;font-weight:750;color:#46566c;min-height:40px;
  transition:background .14s ease,color .14s ease,border-color .14s ease}
.sa-tool-btn:hover{background:#ffffff;color:var(--sa-accent-ink);border-color:var(--sa-border)}
.sa-email-preview{background:#faf8f3;border:1px solid var(--sa-border-soft);border-radius:18px;padding:20px 14px}
.sa-email-sheet{background:#ffffff;border:1px solid #e9e1d2;border-radius:10px;padding:26px 24px;
  max-width:560px;margin:0 auto;font-size:14.5px;line-height:1.68;color:#1c1917;overflow-wrap:anywhere}
.sa-email-brand{text-align:center}
.sa-email-brand img{border-radius:50%;border:2px solid #fdba74;background:#fffaf2;object-fit:contain}
.sa-email-brand b{display:block;font-size:19px;color:#7c2d12;margin-top:5px;font-family:var(--font-sora),sans-serif}
.sa-email-brand span{display:block;color:#57534e;font-size:11px;letter-spacing:.14em;text-transform:uppercase}
.sa-email-rule{border-top:2.2px solid #ea580c;margin-top:13px}
.sa-email-rule2{border-top:.7px solid #fdba74;margin:2.5px 0 16px}
.sa-email-subject{font-size:18px;margin:0 0 14px;line-height:1.35}
.sa-email-p{margin:0 0 14px}
.sa-email-h{font-size:17px;margin:20px 0 10px;color:#7c2d12}
.sa-email-ul{margin:0 0 14px;padding-left:22px}
.sa-email-ul li{margin:0 0 6px}
.sa-email-hr{border:none;border-top:1px solid #e9e1d2;margin:20px 0}
.sa-email-link{color:#ea580c;font-weight:700}
.sa-email-btn{display:inline-block;background:#ea580c;color:#fff!important;font-weight:800;text-decoration:none;
  padding:11px 22px;border-radius:999px}
.sa-email-img{max-width:100%;height:auto;border-radius:8px}
.sa-email-foot{margin-top:32px;padding-top:12px;border-top:1px solid #e7e5e4;text-align:center;
  color:#78716c;font-size:11.5px;line-height:1.6}
@media (max-width:640px){
  .sa-drawer-sec{padding:4px 14px 16px}
  .sa-email-sheet{padding:20px 16px}
  .sa-gsearch-bar{flex-basis:100%;max-width:none}
}

/* ── Reports / Revenue / AI Audit pages ─────────────────────────── */
.sa-hero{background:linear-gradient(135deg,#fff7ed,#ffffff 72%);border:1px solid var(--sa-border-soft);
  border-radius:22px;padding:24px;box-shadow:0 6px 24px rgba(30,41,59,.05);margin-bottom:16px}
.sa-hero-row{display:flex;gap:18px;align-items:center;flex-wrap:wrap}
.sa-hero img{border-radius:50%;border:2px solid var(--sa-accent-ring);background:#fffaf2;flex:none;object-fit:contain}
.sa-hero h2{margin:0 0 4px;font-size:23px;line-height:1.25}
.sa-hero p{margin:0;color:var(--sa-muted);font-size:14px;line-height:1.6;max-width:640px}
.sa-meta-chips{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}
.sa-meta-chips span{background:#ffffff;border:1px solid var(--sa-border);border-radius:999px;
  padding:6px 13px;font-size:12.5px;font-weight:700;color:var(--sa-muted)}
.sa-meta-chips strong{color:var(--sa-text)}
.sa-report-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr));gap:14px}
.sa-report-card{background:linear-gradient(180deg,#ffffff,#fffdf8);border:1px solid var(--sa-border-soft);
  border-radius:20px;padding:20px;display:flex;flex-direction:column;gap:10px;
  box-shadow:0 4px 18px rgba(30,41,59,.04);transition:transform .15s ease,box-shadow .15s ease,border-color .15s ease}
.sa-report-card:hover{transform:translateY(-2px);border-color:var(--sa-accent-ring);box-shadow:0 14px 34px rgba(28,36,52,.09)}
.sa-report-card.featured{grid-column:1/-1;background:linear-gradient(135deg,#fff7ed,#ffffff 75%);border-color:var(--sa-accent-ring)}
.sa-report-card h3{margin:2px 0 0;font-size:17px;line-height:1.3}
.sa-report-card p{margin:0;color:var(--sa-muted);font-size:13.5px;line-height:1.55}
.sa-report-card .sa-includes{font-size:12.5px;color:var(--sa-muted);background:var(--sa-soft);
  border:1px solid var(--sa-border-soft);border-radius:12px;padding:9px 12px;line-height:1.55}
.sa-report-card .sa-btn{margin-top:auto;align-self:flex-start}
.sa-donut-wrap{display:flex;gap:22px;align-items:center;flex-wrap:wrap}
.sa-donut{position:relative;width:168px;height:168px;flex:none;border-radius:50%;
  box-shadow:inset 0 0 0 1px rgba(28,36,52,.06),0 10px 26px rgba(30,41,59,.10)}
.sa-donut::after{content:"";position:absolute;inset:26px;border-radius:50%;background:#ffffff;
  box-shadow:inset 0 0 0 1px var(--sa-border-soft)}
.sa-donut-centre{position:absolute;inset:0;z-index:1;display:grid;place-content:center;text-align:center;padding:34px}
.sa-donut-centre b{display:block;font-size:21px;line-height:1.15;font-family:var(--font-sora),var(--font-manrope),sans-serif;overflow-wrap:anywhere}
.sa-donut-centre span{display:block;font-size:11px;font-weight:750;letter-spacing:.06em;color:var(--sa-muted);text-transform:uppercase;margin-top:2px}
.sa-legend{display:grid;gap:9px;flex:1 1 220px;min-width:min(220px,100%)}
.sa-legend-row{display:flex;align-items:center;gap:10px;font-size:14px}
.sa-legend-row i{width:13px;height:13px;flex:none;border-radius:4px;display:block}
.sa-legend-row span{color:var(--sa-muted)}
.sa-legend-row strong{margin-left:auto;white-space:nowrap}
.sa-insight{display:flex;gap:13px;align-items:flex-start;padding:14px 16px;border-radius:16px;
  border:1px solid var(--sa-border-soft);background:var(--sa-soft)}
.sa-insight+.sa-insight{margin-top:10px}
.sa-insight .sa-stat-ic{width:38px;height:38px;border-radius:12px}
.sa-insight strong{display:block;font-size:14.5px;line-height:1.4;overflow-wrap:anywhere}
.sa-insight p{margin:2px 0 0;color:var(--sa-muted);font-size:13.5px;line-height:1.55;overflow-wrap:anywhere}
.sa-risk-meter{height:14px;border-radius:999px;background:var(--sa-soft);overflow:hidden}
.sa-risk-meter>span{display:block;height:100%;border-radius:999px;transition:width .6s ease}
.sa-sev-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:20px 0 10px}
.sa-sev-head:first-of-type{margin-top:4px}
.sa-sev-head h3{margin:0;font-size:16px}
.sa-finding{border:1px solid var(--sa-border-soft);border-radius:16px;padding:15px 17px;background:var(--sa-soft)}
.sa-finding+.sa-finding{margin-top:10px}
.sa-finding p{margin:7px 0 4px;font-size:13.5px;color:#374151;line-height:1.55;overflow-wrap:anywhere}
.sa-finding .sa-finding-action{margin:0;font-size:13px;color:var(--sa-muted)}
.sa-check-row{display:flex;gap:12px;align-items:flex-start;padding:12px 14px;border-radius:14px;
  border:1px solid var(--sa-border-soft);background:var(--sa-soft);cursor:pointer;font-size:14px;line-height:1.5}
.sa-check-row+.sa-check-row{margin-top:9px}
.sa-check-row input{width:20px;height:20px;flex:none;margin-top:1px;accent-color:var(--sa-accent);cursor:pointer}
.sa-check-row.done span{text-decoration:line-through;color:var(--sa-muted)}
.sa-audit-log-row{display:flex;gap:12px;align-items:flex-start;padding:11px 4px;border-top:1px solid var(--sa-border-soft);font-size:13.5px}
.sa-audit-log-row:first-of-type{border-top:none}
@media (max-width:640px){
  .sa-hero{padding:19px 16px}
  .sa-hero h2{font-size:20px}
  .sa-donut{width:148px;height:148px;margin:0 auto}
  .sa-donut-wrap{justify-content:center}
  .sa-report-card .sa-btn{align-self:stretch;justify-content:center}
}

/* ── Dashboard layout types (2026-12-22) ─────────────────────────
   Shared header switcher: src/app/dashboard/layout-type.tsx.
   classic = sidebar baseline; rail = Command Hub (slim icon
   rail). Structural rules desktop-only (≥901px); phones keep the
   drawer + mobile bar in every type. */
.sa-layout-slot{margin-left:auto;flex:none;display:flex;gap:8px}
@media (min-width:901px){
  /* Type 3 · Command Hub */
  html[data-cd-layout="rail"] .sa-shell{grid-template-columns:88px minmax(0,1fr)}
  html[data-cd-layout="rail"] .sa-side{padding:18px 8px 14px;align-items:center}
  html[data-cd-layout="rail"] .sa-brand{padding:0 0 12px;justify-content:center}
  html[data-cd-layout="rail"] .sa-brand>div{display:none}
  html[data-cd-layout="rail"] .sa-navrow{width:100%;display:grid;gap:4px}
  html[data-cd-layout="rail"] .sa-group{display:none}
  html[data-cd-layout="rail"] .sa-nav{
    position:relative;flex-direction:column;gap:4px;padding:9px 2px;
    border-radius:16px;text-align:center;font-size:9.5px;font-weight:750;line-height:1.15}
  html[data-cd-layout="rail"] .sa-nav:hover{transform:none}
  html[data-cd-layout="rail"] .sa-nav .sa-badge{
    position:absolute;top:4px;right:4px;margin:0;min-width:19px;height:19px;font-size:10.5px}
  html[data-cd-layout="rail"] .sa-side-foot{width:100%;justify-items:center}
  html[data-cd-layout="rail"] .sa-side-foot a{
    flex-direction:column;gap:3px;padding:9px 2px;font-size:9.5px;text-align:center}
  html[data-cd-layout="rail"] .sa-main{padding:26px 30px 56px}
  html[data-cd-layout="rail"] .sa-inner{max-width:1380px}
  html[data-cd-layout="rail"] .sa-card{padding:18px;border-radius:16px}
  html[data-cd-layout="rail"] .sa-grid{gap:12px}
}
@media (max-width:900px){
  /* Phone: switcher lives in the mobile bar only — hide the
     head-tools copy so it never shows twice. */
  .sa-layout-slot{display:none}
}
@media (max-width:640px){
  /* Room for the layout switcher in the phone top bar. */
  .sa-mobilebar-section{display:none}
}

/* Types 2, 4, 5: Floating Dock / Focus / Split Workspace */
.sa-focus-menu,.sa-dock{display:none}
@media (min-width:901px){
  html[data-cd-layout="focus"] .sa-shell,
  html[data-cd-layout="dock"] .sa-shell{grid-template-columns:minmax(0,1fr)}
  html[data-cd-layout="focus"] .sa-side,
  html[data-cd-layout="dock"] .sa-side{display:none}
  html[data-cd-layout="focus"] .sa-side.open,
  html[data-cd-layout="dock"] .sa-side.open{
    display:flex;position:fixed;z-index:90;left:16px;top:16px;height:calc(100dvh - 32px);
    width:min(308px,calc(100vw - 32px));border:1px solid var(--sa-border);
    border-radius:24px;box-shadow:0 24px 60px rgba(15,23,42,.22)}
  html[data-cd-layout="focus"] .sa-nav-backdrop,
  html[data-cd-layout="dock"] .sa-nav-backdrop{
    display:block;position:fixed;inset:0;z-index:80;border:none;cursor:pointer;
    background:rgba(28,36,52,.38);backdrop-filter:blur(2px)}
  html[data-cd-layout="focus"] .sa-drawer-close,
  html[data-cd-layout="dock"] .sa-drawer-close{
    display:grid;place-items:center;margin-left:auto;width:38px;height:38px;flex:none;
    border-radius:50%;border:1px solid var(--sa-border);background:var(--sa-soft);
    color:var(--sa-muted);cursor:pointer}
  html[data-cd-layout="focus"] .sa-focus-menu,
  html[data-cd-layout="dock"] .sa-focus-menu{
    display:grid;place-items:center;width:44px;height:44px;flex:none;border-radius:50%;
    border:1px solid var(--sa-border);background:var(--sa-surface);
    color:var(--sa-muted);cursor:pointer}
  /* Focus */
  html[data-cd-layout="focus"] .sa-inner{max-width:900px}
  html[data-cd-layout="focus"] .sa-head h1{font-size:40px;letter-spacing:-.025em}
  html[data-cd-layout="focus"] .sa-card{border-radius:26px;padding:26px}
  /* Split Workspace */
  html[data-cd-layout="split"] .sa-shell{grid-template-columns:320px minmax(0,1fr)}
  html[data-cd-layout="split"] .sa-side{background:var(--sa-soft);padding:24px 14px 18px}
  html[data-cd-layout="split"] .sa-nav{border-radius:12px;padding:12px;border-bottom:1px solid var(--sa-border)}
  html[data-cd-layout="split"] .sa-main{background:var(--sa-surface)}
  html[data-cd-layout="split"] .sa-inner{max-width:1020px}
  html[data-cd-layout="split"] .sa-card{border-radius:18px;box-shadow:none}
  /* Floating Dock */
  html[data-cd-layout="dock"] .sa-main{padding-bottom:130px}
  html[data-cd-layout="dock"] .sa-inner{max-width:1420px}
  html[data-cd-layout="dock"] .sa-dock{
    display:flex;align-items:stretch;gap:4px;position:fixed;z-index:70;
    left:50%;transform:translateX(-50%);bottom:calc(18px + env(safe-area-inset-bottom));
    max-width:calc(100vw - 32px);overflow-x:auto;scrollbar-width:none;
    padding:8px;border-radius:26px;border:1px solid var(--sa-border);
    background:color-mix(in srgb,var(--sa-surface) 92%,transparent);backdrop-filter:blur(14px);
    box-shadow:0 24px 60px rgba(15,23,42,.22)}
  html[data-cd-layout="dock"] .sa-dock button{
    display:flex;flex-direction:column;align-items:center;gap:3px;min-width:72px;
    padding:9px 10px;border-radius:18px;border:none;background:transparent;
    color:var(--sa-muted);cursor:pointer;font:inherit;font-size:11px;font-weight:750;
    transition:all .15s ease}
  html[data-cd-layout="dock"] .sa-dock button:hover{background:var(--sa-soft);color:var(--sa-text);transform:translateY(-2px)}
  html[data-cd-layout="dock"] .sa-dock button.on{background:var(--sa-accent-soft);color:var(--sa-accent-ink)}
}

/* Colour schemes: palette picker recolours both dashboards.
   Saffron Cream = defaults above. */
html[data-color-scheme="emerald"] .sa-root{--sa-bg:#f3f7f0;--sa-surface:#fdfffc;--sa-soft:#e8f3e9;--sa-sidebar:#eef6ee;--sa-border:#d3e4d2;--sa-border-soft:#e2efe1;--sa-text:#1a2b21;--sa-muted:#5b7263;--sa-faint:#8aa892;--sa-accent:#0f8a5f;--sa-accent-deep:#0b6e4f;--sa-accent-ink:#14532d;--sa-accent-soft:#dcf2e4;--sa-accent-ring:#a9dcc0}
html[data-color-scheme="royal"] .sa-root{--sa-bg:#f2f6fd;--sa-surface:#ffffff;--sa-soft:#e8effc;--sa-sidebar:#eaf1fd;--sa-border:#cfdef5;--sa-border-soft:#e0ebfb;--sa-text:#16233c;--sa-muted:#5a6d8c;--sa-faint:#8ba0bf;--sa-accent:#2563eb;--sa-accent-deep:#1d4ed8;--sa-accent-ink:#1e40af;--sa-accent-soft:#dbeafe;--sa-accent-ring:#b3cdf8}
html[data-color-scheme="maroon"] .sa-root{--sa-bg:#faf3e7;--sa-surface:#fffdf7;--sa-soft:#f3e9d7;--sa-sidebar:#f7ecd9;--sa-border:#e6d3ba;--sa-border-soft:#efe0cb;--sa-text:#38251f;--sa-muted:#7d6455;--sa-faint:#ab9180;--sa-accent:#8c3b2e;--sa-accent-deep:#a97c2f;--sa-accent-ink:#5f241a;--sa-accent-soft:#f3e0d3;--sa-accent-ring:#dfb99b}
html[data-color-scheme="slate"] .sa-root{--sa-bg:#f1f5f5;--sa-surface:#ffffff;--sa-soft:#e6eeee;--sa-sidebar:#e8f0f0;--sa-border:#cbdcdc;--sa-border-soft:#dde8e8;--sa-text:#1e293b;--sa-muted:#5b6b7a;--sa-faint:#8ca0ad;--sa-accent:#0f766e;--sa-accent-deep:#115e59;--sa-accent-ink:#134e4a;--sa-accent-soft:#d7ecea;--sa-accent-ring:#a5d3cf}
html[data-color-scheme="rose"] .sa-root{--sa-bg:#fdf3f5;--sa-surface:#fffcfd;--sa-soft:#f8e7ec;--sa-sidebar:#fbeef2;--sa-border:#eccdd6;--sa-border-soft:#f5dde4;--sa-text:#36202a;--sa-muted:#7d5a68;--sa-faint:#ad8b99;--sa-accent:#be3455;--sa-accent-deep:#8e2a4e;--sa-accent-ink:#6d1f3c;--sa-accent-soft:#fbe0e8;--sa-accent-ring:#efaec2}

/* Dark mode (2026-12-27): calm deep teal/slate, soft accents.
   Every sa-* surface reads --sa-* vars, so this one block themes
   sidebar, header, cards, tables, drawer, modals, inputs, chips. */
html.dark .sa-root{
  --sa-bg:#0d1517;--sa-surface:#152022;--sa-soft:#1b2a2c;
  --sa-border:#26383a;--sa-border-soft:#1f3033;--sa-sidebar:#111c1e;
  --sa-text:#e8f1f0;--sa-muted:#a7bcba;--sa-faint:#7d9492;
  --sa-accent:#f47a45;--sa-accent-deep:#ea7c28;--sa-accent-ink:#fdba9b;
  --sa-accent-soft:rgba(242,106,54,.16);--sa-accent-ring:rgba(253,186,155,.55);
  --sa-success:#4ade80;--sa-success-bg:rgba(22,163,74,.16);--sa-success-ink:#86efac;
  --sa-warning:#fbbf24;--sa-warning-bg:rgba(217,119,6,.16);--sa-warning-ink:#fcd34d;
  --sa-danger:#f87171;--sa-danger-bg:rgba(220,38,38,.16);--sa-danger-ink:#fca5a5;
  --sa-info:#38bdf8;--sa-info-bg:rgba(2,132,199,.18);--sa-info-ink:#7dd3fc;
  --sa-teal:#2dd4bf;--sa-teal-bg:rgba(13,148,136,.2);--sa-teal-ink:#5eead4;
  color-scheme:dark}
html.dark .sa-nav,html.dark .sa-side-foot a,html.dark .sa-chip{color:var(--sa-muted)}
html.dark .sa-table tbody tr:hover,html.dark .sa-page-row:hover,
html.dark .sa-log-row:hover,html.dark .sa-gresults button:hover{background:var(--sa-soft)}
html.dark .sa-table thead th{background:var(--sa-soft)}
html.dark .sa-card,html.dark .sa-log-list{box-shadow:0 6px 24px rgba(0,0,0,.35)}
html.dark .sa-lift:hover{box-shadow:0 16px 38px rgba(0,0,0,.5)}
html.dark .sa-bubble.user{background:var(--sa-surface)}
html.dark .sa-alert button{background:rgba(255,255,255,.12)}
html.dark .sa-alert .sa-alert-actions button:hover{background:rgba(255,255,255,.22)}
html.dark .sa-alert.high{border-color:rgba(248,113,113,.45)}
html.dark .sa-alert.medium{border-color:rgba(251,191,36,.45)}
html.dark .sa-alert.info{border-color:rgba(56,189,248,.45)}
html.dark .sa-critical-box{background:linear-gradient(135deg,rgba(220,38,38,.14),var(--sa-surface));border-color:rgba(248,113,113,.45)}
html.dark .sa-allclear{background:rgba(22,163,74,.14);border-color:rgba(74,222,128,.45)}
html.dark .sa-logs{background:var(--sa-soft)}
html.dark .sa-icon-btn:hover{background:rgba(220,38,38,.16);border-color:rgba(248,113,113,.45)}
html.dark .sa-danger-btn{background:rgba(220,38,38,.14);border-color:rgba(248,113,113,.45)}
html.dark .sa-danger-btn:hover{background:rgba(220,38,38,.24)}
html.dark .sa-danger-zone{background:rgba(220,38,38,.1);border-color:rgba(248,113,113,.45)}
html.dark .sa-danger-zone h3{color:#fca5a5}
html.dark .sa-cal2-day.sel{background:var(--sa-accent-soft)}
html.dark .sa-dot{background:#334155}
html.dark .sa-quick .sa-quick-go{color:var(--sa-faint)}
html.dark .sa-root input,html.dark .sa-root select,html.dark .sa-root textarea{color-scheme:dark}
html.dark .sa-root ::placeholder{color:var(--sa-faint)}
html.dark .sa-toast{background:#22393c;color:#e8f1f0}
html.dark .sa-toast.err{background:#5f1d1d}
`;

export default function SuperAdminPage() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  // undefined = still checking, null = no session on this browser.
  const [signedInEmail, setSignedInEmail] = useState<string | null | undefined>(undefined);
  const [toasts, setToasts] = useState<{ id: number; text: string; error?: boolean }[]>([]);
  const toastSeq = useRef(0);
  const showToast = useCallback((text: string, error = false) => {
    const id = ++toastSeq.current;
    setToasts((prev) => [...prev.slice(-2), { id, text, error }]);
    setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 4500);
  }, []);
  const [section, setSectionState] = useState<Section>('overview');
  const [unknownSection, setUnknownSection] = useState('');
  const setSection = useCallback((next: Section) => {
    setUnknownSection('');
    setSectionState(next);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('section', next);
      window.history.replaceState(null, '', url.toString());
    } catch {}
  }, []);
  useEffect(() => {
    try {
      const fromUrl = new URL(window.location.href).searchParams.get('section');
      if (!fromUrl) return;
      const valid: Section[] = ['overview', 'users', 'approvals', 'reports', 'revenue', 'payments', 'audit', 'marketing', 'notices', 'site', 'performance', 'audience', 'calendar', 'activity'];
      // Friendly aliases people actually type/share.
      const aliases: Record<string, Section> = {
        'ai-audit': 'audit', ai_audit: 'audit', support: 'approvals',
        'site-view': 'site', siteview: 'site', 'activity-log': 'activity',
      };
      const key = fromUrl.trim().toLowerCase();
      if (valid.includes(key as Section)) {
        setSectionState(key as Section);
      } else if (aliases[key]) {
        setSectionState(aliases[key]);
        if (key === 'support') setApprovalFilter('support');
      } else {
        // Never silently pretend: say the section was not found.
        setUnknownSection(fromUrl);
        setSectionState('overview');
      }
    } catch {}
  }, []);
  const [approvalFilter, setApprovalFilter] = useState<'all' | 'plan' | 'custom' | 'changes' | 'support'>('all');
  const [approvalPriority, setApprovalPriority] = useState<'all' | 'low' | 'normal' | 'high' | 'urgent'>('all');
  const [approvalUrgentFirst, setApprovalUrgentFirst] = useState(false);
  const [openLogs, setOpenLogs] = useState<Set<string>>(new Set());
  const [changeNotes, setChangeNotes] = useState<Record<string, string>>({});
  const [approvalQuery, setApprovalQuery] = useState('');
  const [approvalStatus, setApprovalStatus] =
    useState<'waiting' | 'open' | 'answered' | 'decided' | 'all'>('waiting');
  const [changesShown, setChangesShown] = useState(10);
  const [expandedApprovals, setExpandedApprovals] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState<'all' | 'free' | 'pro' | 'business' | 'multi_branch' | 'custom'>('all');
  const [busy, setBusy] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [checks, setChecks] = useState<Record<string, CheckResult>>({});
  const [checking, setChecking] = useState(false);
  const [checkedCount, setCheckedCount] = useState(0);
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const [logFilter, setLogFilter] = useState<'all' | 'login' | 'campaign' | 'email' | 'ticket'>('all');
  const [logShown, setLogShown] = useState(PAGE_SIZE);
  // 11b load-more counts; every search/filter change resets its list.
  const [usersShown, setUsersShown] = useState(PAGE_SIZE);
  const [ticketsShown, setTicketsShown] = useState(10);
  const [decidedShown, setDecidedShown] = useState(10);
  const [subsShown, setSubsShown] = useState(PAGE_SIZE);
  const [pushShown, setPushShown] = useState(PAGE_SIZE);
  const [paymentsShown, setPaymentsShown] = useState(PAGE_SIZE);
  const [subscriptionsShown, setSubscriptionsShown] = useState(PAGE_SIZE);
  const [paymentsRefreshing, setPaymentsRefreshing] = useState(false);
  const [logQuery, setLogQuery] = useState('');
  const [activityTab, setActivityTab] = useState<'log' | 'ips'>('log');
  const [drawerUserId, setDrawerUserId] = useState<string | null>(null);
  const [emailUser, setEmailUser] = useState<{ id: string; email: string; name: string } | null>(null);
  const [confirm, setConfirm] = useState<null | {
    title: string; body: string; confirmLabel: string; danger?: boolean;
    // Broadcast gate: the exact recipient/device count must be typed
    // before the confirm button enables (no one-tap mass send).
    typeCount?: number; typeLabel?: string;
    run: () => Promise<unknown> | unknown;
  }>(null);
  const [confirmTyped, setConfirmTyped] = useState('');
  const [selectedTickets, setSelectedTickets] = useState<Set<string>>(new Set());
  const [calCursor, setCalCursor] = useState(() => {
    const n = new Date();
    return { y: n.getFullYear(), m: n.getMonth() };
  });
  const [selectedDay, setSelectedDay] = useState<string>(() => new Date().toDateString());
  const [globalQuery, setGlobalQuery] = useState('');
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const globalSearchRef = useRef<HTMLInputElement>(null);
  const [nlSearchOpen, setNlSearchOpen] = useState(false);
  const [pushSearch, setPushSearch] = useState('');
  const [pushSearchOpen, setPushSearchOpen] = useState(false);
  const [nlAiPrompt, setNlAiPrompt] = useState('');
  const [nlAiBusy, setNlAiBusy] = useState(false);
  const nlBodyRef = useRef<HTMLTextAreaElement>(null);
  const [audienceTab, setAudienceTab] = useState<'newsletter' | 'push'>('newsletter');
  const [nlSearch, setNlSearch] = useState('');
  const [nlSubject, setNlSubject] = useState('');
  const [nlBody, setNlBody] = useState('');
  const [nlOnly, setNlOnly] = useState('');
  const [pushTitle, setPushTitle] = useState('');
  const [pushBody, setPushBody] = useState('');
  const [pushUrl, setPushUrl] = useState('/');
  const [openThreadId, setOpenThreadId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [alertsExpanded, setAlertsExpanded] = useState(false);
  const [auditChecks, setAuditChecks] = useState<Set<string>>(new Set());
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('sa-audit-checks') || '[]') as unknown;
      if (Array.isArray(saved)) setAuditChecks(new Set(saved.filter((x) => typeof x === 'string')));
    } catch { /* first visit / private mode */ }
  }, []);
  const toggleAuditCheck = useCallback((action: string) => {
    setAuditChecks((prev) => {
      const next = new Set(prev);
      if (next.has(action)) next.delete(action);
      else next.add(action);
      try { localStorage.setItem('sa-audit-checks', JSON.stringify([...next])); } catch { /* private mode */ }
      return next;
    });
  }, []);
  const [showDismissed, setShowDismissed] = useState(false);
  // Small screens: sidebar becomes a slide-in drawer (see STYLES ≤900px).
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    if (!globalSearchOpen) return;
    globalSearchRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setGlobalSearchOpen(false); setGlobalQuery(''); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [globalSearchOpen]);

  // Switching section starts at the top (the old nav strip left the
  // page scrolled halfway down the previous section on phones).
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [section]);
  useEffect(() => {
    if (!navOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setNavOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [navOpen]);
  useEffect(() => {
    if (!openThreadId) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpenThreadId(null); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [openThreadId]);

  const load = useCallback(async (silent = false): Promise<boolean> => {
    try {
      const d = await dashboardApi<Data>('/api/super-admin');
      setData(d);
      setError('');
      setLastUpdated(new Date());
      return true;
    } catch (e) {
      if (silent) return false; // keep showing current data; caller retries/toasts
      setError(e instanceof Error ? e.message : 'Could not load admin data.');
      // Show who this browser is actually signed in as, so a wrong
      // account / stale session is obvious instead of guesswork.
      try {
        const { data: sessionData } = await getDashboardClient().auth.getSession();
        setSignedInEmail(sessionData.session?.user?.email ?? null);
      } catch {
        setSignedInEmail(null);
      }
      return false;
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function refresh() {
    setRefreshing(true);
    const ok = await load(Boolean(data));
    setRefreshing(false);
    if (data) showToast(ok ? 'Panel refreshed.' : 'Refresh failed — showing last loaded data.', !ok);
  }
  /** Payments-only refresh (lists + Razorpay status) without
   *  reloading the whole panel. Pre-migration it returns empty
   *  lists with ready=false — shown as a clear setup state. */
  async function refreshPayments() {
    setPaymentsRefreshing(true);
    try {
      const r = await dashboardApi<{
        message: string; payments?: Row[]; paymentsReady?: boolean;
        subscriptions?: Row[]; subscriptionsReady?: boolean;
        razorpay?: Data['razorpay'];
      }>('/api/super-admin', {
        method: 'POST', body: JSON.stringify({ action: 'payments-overview' }),
      });
      setData((prev) => prev ? {
        ...prev,
        payments: r.payments ?? prev.payments,
        paymentsReady: r.paymentsReady ?? prev.paymentsReady,
        subscriptions: r.subscriptions ?? prev.subscriptions,
        subscriptionsReady: r.subscriptionsReady ?? prev.subscriptionsReady,
        razorpay: r.razorpay ?? prev.razorpay,
      } : prev);
      showToast(r.message);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Payments refresh failed.', true);
    } finally { setPaymentsRefreshing(false); }
  }
  const silentReload = useCallback(() => {
    // Background refresh after an action: never blocks, never wipes
    // data, retries once quietly before telling the admin.
    void (async () => {
      if (await load(true)) return;
      await new Promise((r) => setTimeout(r, 1600));
      if (!(await load(true))) showToast('Saved, but refresh failed — showing last loaded data.', true);
    })();
  }, [load, showToast]);

  /** Optimistic local update so close/reject/reply feel instant;
   *  the server call runs after, background reload reconciles. */
  function applyOptimistic(body: Record<string, unknown>) {
    setData((prev) => {
      if (!prev) return prev;
      const nowIso = new Date().toISOString();
      const action = String(body.action || '');
      if (action === 'ticket-status' || action === 'bulk-ticket-status') {
        const ids = new Set(
          action === 'ticket-status' ? [String(body.ticketId)] : (body.ticketIds as unknown[]).map(String)
        );
        const status = String(body.status);
        const tickets = prev.tickets.map((t) =>
          ids.has(String(t.id)) ? { ...t, status, updated_at: nowIso } : t
        );
        let profiles = prev.profiles;
        if (status === 'approved') {
          for (const t of prev.tickets.filter((x) => ids.has(String(x.id)))) {
            const req = parsePlanRequest(t);
            if (req) {
              profiles = profiles.map((pr) =>
                pr.id === t.user_id ? { ...pr, plan: req.planId } : pr
              );
            }
          }
        }
        return { ...prev, tickets, profiles };
      }
      if (action === 'ticket-reply') {
        const ticket = prev.tickets.find((t) => String(t.id) === String(body.ticketId));
        const msg: Row = {
          id: `temp-${Date.now()}`, ticket_id: body.ticketId,
          user_id: ticket?.user_id ?? '', sender_type: 'admin',
          sender_email: '', body: String(body.text || ''), created_at: nowIso,
        };
        return {
          ...prev,
          ticketMessages: [...(prev.ticketMessages ?? []), msg],
          tickets: prev.tickets.map((t) =>
            String(t.id) === String(body.ticketId)
              ? {
                  ...t, admin_reply: String(body.text || ''), updated_at: nowIso,
                  status: ['open', 'answered'].includes(String(t.status)) ? 'answered' : t.status,
                }
              : t
          ),
        };
      }
      if (action === 'set-plan') {
        return {
          ...prev,
          profiles: prev.profiles.map((pr) =>
            pr.id === body.userId ? { ...pr, plan: String(body.plan) } : pr
          ),
        };
      }
      if (action === 'set-user-addons') {
        return {
          ...prev,
          profiles: prev.profiles.map((pr) =>
            pr.id === body.userId
              ? { ...pr, extra_branches: Number(body.extraBranches || 0), extra_users: Number(body.extraUsers || 0) }
              : pr
          ),
        };
      }
      if (action === 'cancel-subscription') {
        return {
          ...prev,
          subscriptions: (prev.subscriptions ?? []).map((sub) =>
            String(sub.id) === String(body.subscriptionId) ||
            String(sub.razorpay_subscription_id || '') === String(body.subscriptionId)
              ? { ...sub, status: 'cancelled', cancel_at_period_end: true }
              : sub
          ),
        };
      }
      if (action === 'suspend-user' || action === 'reactivate-user') {
        return {
          ...prev,
          authUsers: prev.authUsers.map((u) =>
            u.id === body.userId
              ? { ...u, banned_until: action === 'suspend-user' ? new Date(Date.now() + 86400000 * 365).toISOString() : null }
              : u
          ),
        };
      }
      if (action === 'update-profile' && body.fields) {
        return {
          ...prev,
          profiles: prev.profiles.map((pr) =>
            pr.id === body.userId ? { ...pr, ...(body.fields as Row) } : pr
          ),
        };
      }
      if (action === 'delete-row') {
        const map: Record<string, keyof Data> = {
          cd_databases: 'databases', cd_campaigns: 'campaigns',
          cd_support_tickets: 'tickets', cd_templates: 'templates',
          cd_communication_profiles: 'commProfiles',
        };
        const field = map[String(body.table)];
        if (!field) return prev;
        const next = {
          ...prev,
          [field]: (prev[field] as Row[]).filter((r) => String(r.id) !== String(body.id)),
        } as Data;
        if (field === 'tickets') {
          next.ticketMessages = (prev.ticketMessages ?? []).filter(
            (m) => String(m.ticket_id) !== String(body.id)
          );
        }
        return next;
      }
      if (action === 'review-change-request') {
        return {
          ...prev,
          changeRequests: (prev.changeRequests ?? []).map((r) =>
            String(r.id) === String(body.requestId)
              ? { ...r, status: String(body.decision || 'approved'), review_note: String(body.note || ''), reviewed_at: nowIso }
              : r
          ),
        };
      }
      if (action === 'grant-letters') {
        return {
          ...prev,
          profiles: prev.profiles.map((pr) =>
            pr.id === body.userId
              ? { ...pr, letter_credits: Math.max(0, Number(pr.letter_credits || 0) + Number(body.letters || 0)) }
              : pr
          ),
        };
      }
      if (action === 'set-custom-plan') {
        return {
          ...prev,
          profiles: prev.profiles.map((pr) =>
            pr.id === body.userId
              ? {
                  ...pr, plan: 'custom', billing_type: String(body.billingType || 'prepaid'),
                  custom_databases: Number(body.customDatabases || 0) || null,
                  custom_people_per_db: Number(body.customPeoplePerDb || 0) || null,
                  custom_letters_per_month: Number(body.customLettersPerMonth || 0) || null,
                  letter_rate_paise: Number(body.letterRatePaise || 0) || null,
                  plan_expires_at: body.planExpiresAt ? String(body.planExpiresAt) : null,
                  payment_due_date: body.paymentDueDate ? String(body.paymentDueDate) : null,
                  plan_note: String(body.planNote || ''),
                }
              : pr
          ),
        };
      }
      if (action === 'delete-user') {
        // Remove the account from view instantly; the background
        // reload reconciles every linked list (and restores the
        // account if the server reports a partial failure).
        return {
          ...prev,
          authUsers: prev.authUsers.filter((u) => u.id !== body.userId),
          profiles: prev.profiles.filter((pr) => pr.id !== body.userId),
        };
      }
      if (action === 'newsletter-delete') {
        return { ...prev, newsletter: prev.newsletter.filter((n) => String(n.email) !== String(body.email)) };
      }
      if (action === 'push-delete') {
        return {
          ...prev,
          pushSubscriptions: prev.pushSubscriptions.filter((x) => String(x.id) !== String(body.id)),
        };
      }
      return prev;
    });
  }

  async function act(body: Record<string, unknown>, key: string): Promise<boolean> {
    setBusy(key);
    const snapshot = data;
    applyOptimistic(body);
    try {
      const r = await dashboardApi<{ message: string; ok?: boolean }>('/api/super-admin', {
        method: 'POST', body: JSON.stringify(body),
      });
      if (r.ok === false) {
        // A partial delete-user really did remove rows — restoring
        // the snapshot would lie. Reload the truth instead.
        if (body.action === 'delete-user') silentReload();
        else setData(snapshot);
        showToast(r.message, true);
        return false;
      }
      showToast(r.message);
      silentReload();
      return true;
    } catch (e) {
      setData(snapshot);
      showToast(e instanceof Error ? e.message : 'Action failed. Nothing was changed.', true);
      return false;
    } finally { setBusy(''); }
  }

  function askConfirm(title: string, body: string, confirmLabel: string, danger: boolean,
    run: () => Promise<unknown> | unknown,
    opts?: { typeCount: number; typeLabel: string }) {
    setConfirmTyped('');
    setConfirm({ title, body, confirmLabel, danger, run, ...opts });
  }
  function askDelete(table: string, id: unknown, label: string, extra = '') {
    askConfirm(
      `Delete this ${label}?`,
      `“${label}” will be permanently deleted.${extra} This cannot be undone.`,
      'Delete permanently', true,
      () => act({ action: 'delete-row', table, id: String(id), label }, `del-${String(id)}`)
    );
  }
  function exportUsersCsv() {
    const head = 'email,name,organisation,plan,extra_branches,extra_users,suspended,campaigns,databases,people,emails_sent,emails_failed,templates,joined,last_login';
    const lines = users.map((u) => [
      u.email, u.name, u.organisation, u.plan, u.extraBranches, u.extraUsers, u.suspended ? 'yes' : 'no',
      u.campaigns, u.databases, u.people, u.sent, u.failed, u.templates,
      u.created ? String(u.created).slice(0, 10) : '',
      u.lastLogin ? String(u.lastLogin).slice(0, 10) : '',
    ].map(csvCell).join(','));
    const blob = new Blob([[head, ...lines].join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'swalekhani-users.csv';
    a.click();
    URL.revokeObjectURL(a.href);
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
      const myEmails = data.emails.filter((c) => c.user_id === u.id);
      const bannedUntil = u.banned_until ? new Date(String(u.banned_until)).getTime() : 0;
      return {
        id: String(u.id),
        email: String(u.email || ''),
        // Account identity first. A sender-profile organisation (e.g. a
        // client letterhead created under this account) is only a
        // secondary label — never the account's name. This was the
        // "Sarthi sent most" bug: the admin account was labelled by
        // one of its sender profiles instead of admin@swt.com.
        name: String(profile.full_name || ''),
        organisation: String(profile.organisation || ''),
        senderOrgs: orgs.map((o) => String(o.organisation || o.name || '')).filter(Boolean),
        plan: String(profile.plan || 'free'),
        photo: String(profile.photo_url || ''),
        letterCredits: Number(profile.letter_credits || 0),
        billingType: String(profile.billing_type || 'prepaid'),
        customDatabases: Number(profile.custom_databases || 0),
        customPeoplePerDb: Number(profile.custom_people_per_db || 0),
        customLettersPerMonth: Number(profile.custom_letters_per_month || 0),
        letterRatePaise: Number(profile.letter_rate_paise || 0),
        planExpiresAt: profile.plan_expires_at ?? null,
        paymentDueDate: profile.payment_due_date ?? null,
        planNote: String(profile.plan_note || ''),
        extraBranches: Math.max(0, Number(profile.extra_branches || 0) || 0),
        extraUsers: Math.max(0, Number(profile.extra_users || 0) || 0),
        teamCount: (data.teamMembers ?? []).filter((m) => m.owner_id === u.id).length,
        created: u.created_at,
        lastLogin: u.last_sign_in_at,
        provider: String(u.provider || 'email'),
        suspended: bannedUntil > Date.now(),
        profile: {
          full_name: String(profile.full_name || ''),
          organisation: String(profile.organisation || ''),
          phone: String(profile.phone || ''),
          role_title: String(profile.role_title || ''),
          city: String(profile.city || ''),
        },
        campaigns: data.campaigns.filter((c) => c.user_id === u.id).length,
        databases: data.databases.filter((c) => c.user_id === u.id).length,
        people: data.databases.filter((c) => c.user_id === u.id)
          .reduce((a, c) => a + Number(c.row_count || 0), 0),
        emails: myEmails.length,
        sent: emailDeliveryStats(myEmails).sent,
        failed: emailDeliveryStats(myEmails).failed,
        emailOther: emailDeliveryStats(myEmails).other,
        templates: data.templates.filter((c) => c.owner_id === u.id).length,
        tickets: data.tickets.filter((t) => t.user_id === u.id).length,
        logins: data.logins.filter((l) => l.user_id === u.id && l.event === 'login').length,
      };
    }).sort((a, b) =>
      new Date(String(b.lastLogin || 0)).getTime() - new Date(String(a.lastLogin || 0)).getTime() ||
      b.sent - a.sent || b.campaigns - a.campaigns);
  }, [data]);

  const stats = useMemo(() => {
    if (!data) return null;
    // Shared definitions (client.ts): sent/failed/other/total +
    // delivery rate over finished attempts. Scope here = ALL
    // accounts, newest 1,000 email rows loaded — labelled in UI.
    const email = emailDeliveryStats(data.emails);
    const { sent, failed } = email;
    const openTickets = data.tickets.filter((t) => t.status === 'open' || t.status === 'answered');
    const approvals = approvalCounts(data.tickets, data.changeRequests);
    const audience = audienceCounts(data.newsletter);
    // Letters = printed + PDF-downloaded usage events, all time
    // (loaded rows). Emailed letters are counted in `sent`, so
    // printed/PDF + emailed = total letter outputs, no double count
    // of the same output event.
    const letters = data.usage
      .filter((u) => u.event_type === 'letters_printed' || u.event_type === 'letters_downloaded')
      .reduce((a, u) => a + Math.max(0, Number(u.count) || 0), 0);
    const health = email.rate ?? 100;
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
    return { sent, failed, emailOther: email.other, emailTotal: email.total, openTickets, approvals, audience, letters, health, months };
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
      meta?: string; userEmail: string; ip: string;
      pill?: { label: string; cls: 'ok' | 'bad' | 'wait' | 'info' | 'neutral' };
    }
    const who = (userId: unknown) => {
      const u = users.find((x) => x.id === userId);
      if (!u) return { name: 'Unknown user', email: '' };
      return { name: u.email || u.name || 'User', email: u.email };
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
      const event = String(l.event || 'login');
      const ip = String(l.ip_address || '');
      const place = [l.city, l.region, l.country].filter(Boolean).join(', ');
      const deviceInfo = [l.device, l.browser, l.os].filter(Boolean).join(' · ');
      const meta = ip || place || deviceInfo
        ? `IP ${ip || '—'} · ${place || 'Location —'} · ${deviceInfo || 'Device —'}`
        : 'IP — · Location — · Device — (before activity logging)';
      if (event.startsWith('superadmin:')) {
        push({
          key: `login:${String(l.id)}`, kind: 'login', at: String(l.created_at),
          title: `Super Admin action by ${u.email || u.name}`,
          sub: humanAdminEvent(event),
          meta, userEmail: u.email, ip,
          pill: { label: 'admin', cls: 'info' },
        });
      } else {
        push({
          key: `login:${String(l.id)}`, kind: 'login', at: String(l.created_at),
          title: `${u.email || u.name} signed in`,
          sub: 'Creative Director dashboard',
          meta, userEmail: u.email, ip,
        });
      }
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
        userEmail: u.email, ip: '',
      });
    }
    for (const e of data.emails) {
      const u = who(e.user_id);
      const sent = e.status === 'sent';
      push({
        key: `email:${String(e.id)}`, kind: 'email', at: String(e.created_at),
        title: `Email to ${String(e.to_name || e.to_email || 'recipient')}`,
        sub: [e.subject ? String(e.subject) : '', `from ${u.name}`].filter(Boolean).join(' · '),
        pill: {
          label: sent ? 'sent' : String(e.status || 'failed'),
          cls: sent ? 'ok' : e.status === 'failed' ? 'bad' : 'info',
        },
        userEmail: u.email, ip: '',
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
        userEmail: u.email, ip: '',
      });
    }
    return entries.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  }, [data, users]);

  /* ── Alerts: recomputed on every data load / refresh ─────────────── */
  const allAlerts = useMemo(() => {
    if (!data) return [];
    type Alert = { key: string; count: number; severity: 'critical' | 'normal'; level: 'high' | 'medium' | 'info'; title: string; detail: string; go: Section };
    const out: Alert[] = [];
    const emailOf = (id: unknown) => users.find((u) => u.id === id)?.email || 'unknown account';
    const now = Date.now();

    // Same IP used by multiple accounts (multi-account signal)
    const byIp = new Map<string, Set<string>>();
    for (const l of data.logins) {
      const ip = String(l.ip_address || '');
      if (!ip) continue;
      if (!byIp.has(ip)) byIp.set(ip, new Set());
      byIp.get(ip)!.add(String(l.user_id));
    }
    for (const [ip, accounts] of byIp) {
      if (accounts.size >= 2) {
        out.push({
          key: `multi-ip:${ip}`, count: accounts.size, severity: 'critical',
          level: 'high',
          title: `Same IP used by ${accounts.size} accounts`,
          detail: `${ip} — ${[...accounts].map(emailOf).join(', ')}`,
          go: 'activity',
        });
      }
    }
    // Login bursts: 5+ logins by one account within an hour
    const loginsByUser = new Map<string, number[]>();
    for (const l of data.logins) {
      if (l.event !== 'login') continue;
      const t = new Date(String(l.created_at)).getTime();
      if (Number.isNaN(t)) continue;
      const arr = loginsByUser.get(String(l.user_id)) || [];
      arr.push(t);
      loginsByUser.set(String(l.user_id), arr);
    }
    for (const [uid, times] of loginsByUser) {
      times.sort((a, b) => a - b);
      let burst = 0;
      for (let i = 0; i < times.length; i++) {
        let j = i;
        while (j < times.length && times[j] - times[i] <= 3600000) j++;
        burst = Math.max(burst, j - i);
      }
      if (burst >= 5) {
        out.push({
          key: `login-burst:${uid}`, count: burst, severity: 'normal',
          level: 'medium',
          title: `Login burst: ${emailOf(uid)}`,
          detail: `${burst} logins within one hour. Check the Activity Log for IPs and devices.`,
          go: 'activity',
        });
      }
    }
    // Failed-email spike
    const failed24 = data.emails.filter(
      (e) => e.status === 'failed' && now - new Date(String(e.created_at)).getTime() < 86400000
    ).length;
    const week = data.emails.filter((e) => now - new Date(String(e.created_at)).getTime() < 7 * 86400000);
    const weekFailed = week.filter((e) => e.status === 'failed').length;
    if (failed24 >= 5) {
      out.push({
        key: 'failed-spike-24h', count: failed24, severity: 'critical',
        level: 'high', title: 'Failed emails spiking',
        detail: `${failed24} emails failed in the last 24 hours. Check SMTP credentials of the senders.`,
        go: 'activity',
      });
    } else if (week.length >= 10 && weekFailed / week.length > 0.3) {
      out.push({
        key: 'failed-rate-week', count: weekFailed, severity: 'normal',
        level: 'medium', title: 'High email failure rate',
        detail: `${weekFailed} of ${week.length} emails failed this week (${Math.round((weekFailed / week.length) * 100)}%).`,
        go: 'performance',
      });
    }
    // Approvals ageing
    const old = data.tickets.filter(
      (t) => t.status === 'open' && now - new Date(String(t.created_at)).getTime() > 2 * 86400000
    );
    if (old.length) {
      out.push({
        key: 'approvals-ageing', count: old.length, severity: 'critical',
        level: 'medium',
        title: `${old.length} approval${old.length > 1 ? 's' : ''} waiting over 2 days`,
        detail: `Oldest: “${String(old[old.length - 1].subject)}” from ${emailOf(old[old.length - 1].user_id)}.`,
        go: 'approvals',
      });
    }
    // Plan limits (this calendar month)
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
    for (const u of users) {
      const plan = CD_PLANS.find((pl) => pl.id === u.plan) || CD_PLANS[0];
      const sentThisMonth = data.emails.filter(
        (e) => e.user_id === u.id && e.status === 'sent' &&
          new Date(String(e.created_at)).getTime() >= monthStart
      ).length;
      const over: string[] = [];
      if (sentThisMonth > plan.emailsPerMonth) over.push(`${sentThisMonth}/${plan.emailsPerMonth} emails this month`);
      if (u.databases > plan.databases) over.push(`${u.databases}/${plan.databases} databases`);
      if (u.people > plan.people) over.push(`${u.people.toLocaleString('en-IN')}/${plan.people.toLocaleString('en-IN')} people`);
      if (over.length) {
        out.push({
          key: `plan-limit:${u.id}`, count: over.length, severity: 'normal',
          level: 'info',
          title: `${u.email} is over the ${plan.name} plan limit`,
          detail: over.join(' · ') + '. Upgrade candidate.',
          go: 'users',
        });
      }
    }
    const rank = { high: 0, medium: 1, info: 2 } as const;
    return out.sort((a, b) => rank[a.level] - rank[b.level]);
  }, [data, users]);

  /* Dismissal filtering: dismissed alerts stay hidden unless the
     problem count at least doubles vs the snapshot taken when
     dismissed; snoozed alerts return after 7 days. */
  const { alerts, criticalAlerts, dismissedAlerts } = useMemo(() => {
    const dismissals = new Map(
      (data?.alertDismissals ?? []).map((d) => [String(d.alert_key), d])
    );
    const visible: typeof allAlerts = [];
    const hidden: { alert: (typeof allAlerts)[number]; mode: string; until: unknown }[] = [];
    for (const a of allAlerts) {
      const d = dismissals.get(a.key);
      if (!d) { visible.push(a); continue; }
      const snapshot = Number(d.count_snapshot || 0);
      const worsened = snapshot > 0 && a.count >= snapshot * 2;
      const snoozeOver = d.mode === 'snoozed' &&
        (!d.snooze_until || new Date(String(d.snooze_until)).getTime() <= Date.now());
      if (worsened || snoozeOver) visible.push(a);
      else hidden.push({ alert: a, mode: String(d.mode || 'dismissed'), until: d.snooze_until });
    }
    return {
      alerts: visible,
      criticalAlerts: visible.filter((a) => a.severity === 'critical'),
      dismissedAlerts: hidden,
    };
  }, [allAlerts, data]);

  /* Ticket conversation messages grouped by ticket, oldest first. */
  const messagesByTicket = useMemo(() => {
    const m = new Map<string, Row[]>();
    for (const msg of data?.ticketMessages ?? []) {
      const k = String(msg.ticket_id);
      const arr = m.get(k) || [];
      arr.push(msg);
      m.set(k, arr);
    }
    return m;
  }, [data]);

  /* ── IP & device analysis (rows captured since activity logging) ─── */
  const ipAnalysis = useMemo(() => {
    if (!data) return null;
    const rows = data.logins.filter((l) => String(l.ip_address || ''));
    const emailOf = (id: unknown) => users.find((u) => u.id === id)?.email || 'unknown';
    const ipMap = new Map<string, { ip: string; count: number; accounts: Set<string>; places: Set<string>; last: string }>();
    const countBy = (key: (l: Row) => string) => {
      const m = new Map<string, number>();
      for (const l of rows) {
        const k = key(l);
        if (k) m.set(k, (m.get(k) || 0) + 1);
      }
      return [...m.entries()].map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count);
    };
    for (const l of rows) {
      const ip = String(l.ip_address);
      const entry = ipMap.get(ip) || { ip, count: 0, accounts: new Set(), places: new Set(), last: '' };
      entry.count += 1;
      entry.accounts.add(emailOf(l.user_id));
      const place = [l.city, l.country].filter(Boolean).join(', ');
      if (place) entry.places.add(place);
      if (String(l.created_at) > entry.last) entry.last = String(l.created_at);
      ipMap.set(ip, entry);
    }
    return {
      captured: rows.length,
      total: data.logins.length,
      topIps: [...ipMap.values()]
        .map((e) => ({ ...e, accounts: [...e.accounts], places: [...e.places] }))
        .sort((a, b) => b.count - a.count),
      locations: countBy((l) => [l.city, l.region, l.country].filter(Boolean).join(', ')),
      devices: countBy((l) => String(l.device || '')),
      browsers: countBy((l) => String(l.browser || '')),
      osList: countBy((l) => String(l.os || '')),
    };
  }, [data, users]);


  /* ── Phase 4: AI Audit (rule-based findings) + Revenue ─────────────
     Plain-English findings from loaded data; admin reviews manually.
     Labelled AI Audit per spec; rules are transparent, nothing faked. */
  const phase4 = useMemo(() => {
    if (!data) return null;
    const now = Date.now();
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
    const prevStart = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1).getTime();
    const day = 86400000;
    const isLetter = (u: Row) => u.event_type === 'letters_printed' || u.event_type === 'letters_downloaded';
    const lettersFor = (uid: string, from: number, to = Infinity) => data.usage
      .filter((u) => u.user_id === uid && isLetter(u))
      .filter((u) => { const t = new Date(String(u.created_at)).getTime(); return t >= from && t < to; })
      .reduce((a, u) => a + Math.max(0, Number(u.count) || 0), 0);
    type Finding = {
      key: string; severity: 'high' | 'medium' | 'low'; title: string;
      detail: string; action: string; userId?: string;
    };
    const findings: Finding[] = [];

    for (const u of users) {
      const used = lettersFor(u.id, monthStart);
      const prev = lettersFor(u.id, prevStart, monthStart);
      const cap = includedLettersFor(u.plan, u.customLettersPerMonth);
      // Enforcement counts print + PDF + emailed letters this month
      // (lettersUsedThisMonth, server.ts) — the audit uses the same.
      const usedAll = used + data.usage
        .filter((x) => x.user_id === u.id && x.event_type === 'emails_sent' &&
          new Date(String(x.created_at)).getTime() >= monthStart)
        .reduce((a, x) => a + Math.max(0, Number(x.count) || 0), 0);
      if (cap !== null && cap > 0 && usedAll > cap + u.letterCredits) {
        findings.push({
          key: `letters-over:${u.id}`, severity: 'high', userId: u.id,
          title: `${u.email} used beyond plan letters`,
          detail: `${usedAll.toLocaleString('en-IN')} letters this month (print/PDF/email) vs ${cap.toLocaleString('en-IN')} included + ${u.letterCredits.toLocaleString('en-IN')} top-up on ${planLabel(u.plan)} plan — ${(usedAll - cap - u.letterCredits).toLocaleString('en-IN')} over the limit.`,
          action: 'Check usage, then grant/sell a letter pack or move them to a bigger plan.',
        });
      } else if (used >= 50 && prev > 0 && used >= prev * 3) {
        findings.push({
          key: `letters-spike:${u.id}`, severity: 'medium', userId: u.id,
          title: `Letter usage spike: ${u.email}`,
          detail: `${used.toLocaleString('en-IN')} printed/PDF letters this month vs ${prev.toLocaleString('en-IN')} last month (3x+).`,
          action: 'Normal in notice season — verify it matches their work, watch credit balance.',
        });
      }
      if (u.plan === 'free' && (u.databases > 1 || u.people > 50)) {
        findings.push({
          key: `free-over:${u.id}`, severity: 'medium', userId: u.id,
          title: `Free user over trial limits: ${u.email}`,
          detail: `${u.databases} database(s), ${u.people.toLocaleString('en-IN')} people — Free trial is 1 database / 50 people.`,
          action: 'Upgrade candidate. Data stays safe; new additions should block until upgrade.',
        });
      }
      const last = u.lastLogin ? new Date(String(u.lastLogin)).getTime() : 0;
      if (u.plan !== 'free' && (!last || now - last > 30 * day) && used === 0) {
        findings.push({
          key: `dormant-paid:${u.id}`, severity: 'medium', userId: u.id,
          title: `Paid user dormant: ${u.email}`,
          detail: `${planLabel(u.plan)} plan, no login in 30+ days and no letters this month. Churn risk.`,
          action: 'Call/WhatsApp them — check if staff changed or work stopped.',
        });
      }
      if ((u.billingType === 'postpaid' || u.billingType === 'contract') && u.paymentDueDate) {
        const due = new Date(String(u.paymentDueDate)).getTime();
        if (!Number.isNaN(due) && due < now) {
          findings.push({
            key: `due-overdue:${u.id}`, severity: 'high', userId: u.id,
            title: `Payment overdue: ${u.email}`,
            detail: `${u.billingType} plan payment was due ${fmtDate(u.paymentDueDate)}.`,
            action: 'Send bill/reminder. If unpaid long, pause to Free limits (data stays safe).',
          });
        }
      }
      if (u.planExpiresAt) {
        const exp = new Date(String(u.planExpiresAt)).getTime();
        if (!Number.isNaN(exp) && exp < now && u.plan !== 'free') {
          findings.push({
            key: `plan-expired:${u.id}`, severity: 'high', userId: u.id,
            title: `Plan expired but still active: ${u.email}`,
            detail: `${planLabel(u.plan)} plan expired ${fmtDate(u.planExpiresAt)}.`,
            action: 'Renew, or move account back to Free limits.',
          });
        }
      }
      const ips = new Set(data.logins
        .filter((l) => l.user_id === u.id && l.ip_address && now - new Date(String(l.created_at)).getTime() < 30 * day)
        .map((l) => String(l.ip_address)));
      if (ips.size >= 5) {
        findings.push({
          key: `ip-variety:${u.id}`, severity: 'medium', userId: u.id,
          title: `Many login locations: ${u.email}`,
          detail: `${ips.size} different IPs in 30 days. Could be team sharing one login.`,
          action: 'Suggest team logins (department heads) instead of password sharing.',
        });
      }
    }

    // Repeated profile edits from audit log (30 days)
    const editsByOwner = new Map<string, number>();
    for (const a of data.auditLog ?? []) {
      if (now - new Date(String(a.created_at)).getTime() > 30 * day) continue;
      if (!/profile|comm|letterhead|address/i.test(`${String(a.action)} ${String(a.target_type)}`)) continue;
      const k = String(a.owner_id);
      editsByOwner.set(k, (editsByOwner.get(k) || 0) + 1);
    }
    for (const [ownerId, n] of editsByOwner) {
      if (n >= 5) {
        const u = users.find((x) => x.id === ownerId);
        findings.push({
          key: `profile-edits:${ownerId}`, severity: 'medium', userId: ownerId,
          title: `Repeated profile edits: ${u?.email || 'unknown account'}`,
          detail: `${n} sender-profile/address edits in 30 days. Locked profiles should need change requests.`,
          action: 'Review audit log; check departments are not overwriting each other.',
        });
      }
    }
    // Outward-number gaps/duplicates if the data carries them
    const outward = new Map<string, number[]>();
    for (const c of data.campaigns) {
      const raw = c.outward_no ?? c.outward_number ?? c.outward_next;
      const n = Number(raw);
      if (!raw || Number.isNaN(n)) continue;
      const k = `${String(c.user_id)}:${String(c.comm_profile_id || '')}`;
      outward.set(k, [...(outward.get(k) || []), n]);
    }
    for (const [k, nums] of outward) {
      const sorted = [...nums].sort((a, b) => a - b);
      const dupes = sorted.filter((n, i) => i > 0 && n === sorted[i - 1]).length;
      const gaps = sorted.length > 1 ? (sorted[sorted.length - 1] - sorted[0] + 1) - new Set(sorted).size : 0;
      if (dupes > 0 || gaps > 0) {
        const uid = k.split(':')[0];
        const u = users.find((x) => x.id === uid);
        findings.push({
          key: `outward:${k}`, severity: dupes ? 'high' : 'low', userId: uid,
          title: `Outward number ${dupes ? 'duplicates' : 'gaps'}: ${u?.email || 'unknown account'}`,
          detail: `${dupes} duplicate(s), ${gaps} gap(s) in outward sequence.`,
          action: 'Check campaign register; duplicates can cause office-record mismatch.',
        });
      }
    }
    const rank = { high: 0, medium: 1, low: 2 } as const;
    findings.sort((a, b) => rank[a.severity] - rank[b.severity]);

    // Revenue estimate (manual approval model — estimate, not receipts)
    const counts = {
      free: users.filter((u) => u.plan === 'free').length,
      pro: users.filter((u) => u.plan === 'pro').length,
      business: users.filter((u) => u.plan === 'business').length,
      multi_branch: users.filter((u) => u.plan === 'multi_branch').length,
      custom: users.filter((u) => u.plan === 'custom').length,
    };
    const addonMrr = users.reduce((a, u) =>
      a + u.extraBranches * ADDON_BRANCH_INR + u.extraUsers * ADDON_USER_INR, 0);
    const customMrr = users.filter((u) => u.plan === 'custom').reduce((a, u) => {
      const letters = u.customLettersPerMonth || lettersFor(u.id, monthStart);
      return a + (u.letterRatePaise / 100) * letters;
    }, 0);
    const mrr = counts.pro * 499 + counts.business * 999 + counts.multi_branch * 1999 + addonMrr + customMrr;
    const lettersMonth = users.reduce((a, u) => a + lettersFor(u.id, monthStart), 0);
    const dues = users
      .filter((u) => u.billingType === 'postpaid' || u.billingType === 'contract')
      .map((u) => ({
        user: u,
        letters: lettersFor(u.id, monthStart),
        amount: (u.letterRatePaise / 100) * lettersFor(u.id, monthStart),
        overdue: Boolean(u.paymentDueDate && new Date(String(u.paymentDueDate)).getTime() < now),
      }));
    const active = users.filter((u) => {
      const last = u.lastLogin ? new Date(String(u.lastLogin)).getTime() : 0;
      return (last && now - last < 30 * day) || lettersFor(u.id, now - 30 * day) > 0;
    }).length;
    /* Shared derivations for the Revenue / AI Audit pages + PDFs.
       Same lettersFor() definition as the findings above — printed +
       downloaded only, clamped at zero per event. */
    const lettersPrevMonth = users.reduce((a, u) => a + lettersFor(u.id, prevStart, monthStart), 0);
    const topLetterUsers = users
      .map((u) => ({ user: u, letters: lettersFor(u.id, monthStart), prev: lettersFor(u.id, prevStart, monthStart) }))
      .filter((x) => x.letters > 0)
      .sort((a, b) => b.letters - a.letters)
      .slice(0, 10);
    const paidUsers = users.filter((u) => u.plan !== 'free').length;
    const joinedBetween = (from: number, to = Infinity) => users.filter((u) => {
      const t = new Date(String(u.created)).getTime();
      return !Number.isNaN(t) && t >= from && t < to;
    }).length;
    const newUsersMonth = joinedBetween(monthStart);
    const newUsersPrev = joinedBetween(prevStart, monthStart);
    const duesTotal = dues.reduce((a, d) => a + d.amount, 0);
    const overdueDues = dues.filter((d) => d.overdue);
    const overdueAmount = overdueDues.reduce((a, d) => a + d.amount, 0);
    const topShare = lettersMonth > 0 && topLetterUsers.length
      ? Math.round((topLetterUsers[0].letters / lettersMonth) * 100) : 0;
    const top3Share = lettersMonth > 0
      ? Math.round((topLetterUsers.slice(0, 3).reduce((a, x) => a + x.letters, 0) / lettersMonth) * 100) : 0;
    const dormantPaid = users.filter((u) => u.plan !== 'free' &&
      (!u.lastLogin || now - new Date(String(u.lastLogin)).getTime() > 30 * day)).length;
    type Insight = { tone: 'good' | 'watch' | 'act'; title: string; detail: string };
    const insights: Insight[] = [];
    if (lettersPrevMonth > 0) {
      const pct = Math.round(((lettersMonth - lettersPrevMonth) / lettersPrevMonth) * 100);
      insights.push({
        tone: pct >= 0 ? 'good' : 'watch',
        title: pct >= 0
          ? `Letter volume is up ${pct}% on last month`
          : `Letter volume is down ${Math.abs(pct)}% on last month`,
        detail: `${lettersMonth.toLocaleString('en-IN')} letters so far this month vs ${lettersPrevMonth.toLocaleString('en-IN')} in the whole of last month.`,
      });
    } else if (lettersMonth > 0) {
      insights.push({
        tone: 'good', title: 'First letter volume on record',
        detail: `${lettersMonth.toLocaleString('en-IN')} printed/PDF letters this month and none last month — usage is starting.`,
      });
    }
    if (newUsersMonth > 0 || newUsersPrev > 0) {
      insights.push({
        tone: newUsersMonth >= newUsersPrev ? 'good' : 'watch',
        title: `${newUsersMonth} new account${newUsersMonth === 1 ? '' : 's'} joined this month`,
        detail: `Last month ${newUsersPrev} joined. ${paidUsers} of ${users.length} accounts are on a paid or custom plan${users.length ? ` (${Math.round((paidUsers / users.length) * 100)}% conversion)` : ''}.`,
      });
    }
    if (overdueDues.length > 0) {
      insights.push({
        tone: 'act',
        title: `${overdueDues.length} payment${overdueDues.length === 1 ? ' is' : 's are'} overdue — about ₹${Math.round(overdueAmount).toLocaleString('en-IN')}`,
        detail: 'Postpaid/contract dues past their due date (estimate from letters printed). Send bills before the month closes.',
      });
    } else if (dues.length > 0) {
      insights.push({
        tone: 'good', title: 'No overdue dues',
        detail: `${dues.length} postpaid/contract customer${dues.length === 1 ? '' : 's'}, about ₹${Math.round(duesTotal).toLocaleString('en-IN')} estimated this month, none past due.`,
      });
    }
    if (dormantPaid > 0) {
      insights.push({
        tone: 'watch',
        title: `${dormantPaid} paid user${dormantPaid === 1 ? ' has' : 's have'} not logged in for 30+ days`,
        detail: 'Dormant paid accounts are the top churn risk — a call or WhatsApp usually tells you if staff changed or work stopped.',
      });
    }
    if (top3Share >= 60 && topLetterUsers.length >= 3) {
      insights.push({
        tone: 'watch',
        title: `Top 3 accounts print ${top3Share}% of all letters`,
        detail: `Revenue leans on a few heavy users (top account alone: ${topShare}%). Keeping them happy matters more than adding free signups.`,
      });
    } else if (lettersMonth > 0 && topLetterUsers.length >= 3) {
      insights.push({
        tone: 'good', title: 'Letter usage is spread across accounts',
        detail: `The top 3 accounts print ${top3Share}% of letters — no single customer carries the platform.`,
      });
    }
    if (counts.free > 0 && paidUsers === 0) {
      insights.push({
        tone: 'watch', title: 'Everyone is still on Free',
        detail: `${counts.free} free account${counts.free === 1 ? '' : 's'} and no paid plan yet. The upgrade candidates are in the AI Audit findings.`,
      });
    }
    if (insights.length === 0) {
      insights.push({
        tone: 'watch', title: 'Not enough activity yet for insights',
        detail: 'Once letters, signups and dues appear, plain-English insights will show here automatically.',
      });
    }
    const severityCounts = {
      high: findings.filter((f) => f.severity === 'high').length,
      medium: findings.filter((f) => f.severity === 'medium').length,
      low: findings.filter((f) => f.severity === 'low').length,
    };
    /* Transparent score: starts at 100, −18 high, −8 medium, −3 low. */
    const riskScore = findings.length === 0 ? 100
      : Math.max(5, 100 - severityCounts.high * 18 - severityCounts.medium * 8 - severityCounts.low * 3);
    const riskLabel = riskScore >= 85 ? 'Low risk' : riskScore >= 60 ? 'Watch' : riskScore >= 35 ? 'Needs attention' : 'High risk';
    const riskByUser = new Map<string, { userId: string; email: string; score: number; count: number; worst: 'high' | 'medium' | 'low'; top: string }>();
    for (const f of findings) {
      if (!f.userId) continue;
      const u = users.find((x) => x.id === f.userId);
      const entry = riskByUser.get(f.userId) || {
        userId: f.userId, email: u?.email || 'unknown account', score: 0, count: 0,
        worst: f.severity, top: f.title,
      };
      entry.score += f.severity === 'high' ? 18 : f.severity === 'medium' ? 8 : 3;
      entry.count += 1;
      if (rank[f.severity] < rank[entry.worst]) { entry.worst = f.severity; entry.top = f.title; }
      riskByUser.set(f.userId, entry);
    }
    const userRisk = [...riskByUser.values()].sort((a, b) => b.score - a.score);
    const actionMap = new Map<string, { action: string; severity: 'high' | 'medium' | 'low'; count: number }>();
    for (const f of findings) {
      const entry = actionMap.get(f.action) || { action: f.action, severity: f.severity, count: 0 };
      entry.count += 1;
      if (rank[f.severity] < rank[entry.severity]) entry.severity = f.severity;
      actionMap.set(f.action, entry);
    }
    const recommendedActions = [...actionMap.values()]
      .sort((a, b) => rank[a.severity] - rank[b.severity] || b.count - a.count);
    return {
      findings, counts, mrr, customMrr, addonMrr, lettersMonth, dues,
      active, dormant: users.length - active,
      pendingChanges: (data.changeRequests ?? []).filter((r) => String(r.status) === 'pending').length,
      lettersPrevMonth, topLetterUsers, paidUsers, newUsersMonth, newUsersPrev,
      duesTotal, overdueDues, overdueAmount, topShare, top3Share, dormantPaid,
      insights, severityCounts, riskScore, riskLabel, userRisk, recommendedActions,
    };
  }, [data, users]);

  /* ── Report Centre ──────────────────────────────────────────────────
     Designed print/PDF reports, every number from loaded live data.
     Estimates (revenue) are labelled estimates; empty = "No data yet". */

  /* Shared AI email draft for composer + marketing (existing
     admin-gated ai-email action; honest toast on failure). */
  const aiEmailDraftFor = useCallback(async (
    prompt: string, subject: string, body: string
  ): Promise<{ subject: string; body: string } | null> => {
    try {
      const r = await dashboardApi<{ ok?: boolean; message: string; subject?: string; body?: string }>(
        '/api/super-admin',
        { method: 'POST', body: JSON.stringify({ action: 'ai-email', prompt, subject, text: body }) });
      if (r.ok === false || !r.subject || !r.body) { showToast(r.message, true); return null; }
      showToast(r.message);
      return { subject: r.subject, body: r.body };
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'AI draft failed. Nothing was inserted.', true);
      return null;
    }
  }, [showToast]);

  /* Marketing segment inputs: letters this month / all time and
     remaining balance per user, from the same usage definition as
     phase4 (printed + downloaded, clamped). */
  const marketingUsers = useMemo<MarketingUser[]>(() => {
    if (!data) return [];
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
    return users.map((u) => {
      const rows = data.usage.filter((x) => x.user_id === u.id &&
        (x.event_type === 'letters_printed' || x.event_type === 'letters_downloaded'));
      const sum = (from: number) => rows
        .filter((x) => new Date(String(x.created_at)).getTime() >= from)
        .reduce((a, x) => a + Math.max(0, Number(x.count) || 0), 0);
      const lettersMonth = sum(monthStart);
      const lettersAllTime = sum(0);
      const cap = includedLettersFor(u.plan, u.customLettersPerMonth);
      const emailedMonth = data.usage
        .filter((x) => x.user_id === u.id && x.event_type === 'emails_sent' &&
          new Date(String(x.created_at)).getTime() >= monthStart)
        .reduce((a, x) => a + Math.max(0, Number(x.count) || 0), 0);
      // Unlimited-print plans: large balance so "low balance" segments skip them.
      // Capped balance never goes below 0 — over-limit shows as 0 left.
      const letterBalance = cap === null ? 999999
        : Math.max(0, cap + u.letterCredits - lettersMonth - emailedMonth);
      return {
        id: u.id, email: u.email, name: u.name, organisation: u.organisation,
        plan: u.plan, suspended: u.suspended, created: u.created, lastLogin: u.lastLogin,
        campaigns: u.campaigns, databases: u.databases, people: u.people,
        letterCredits: u.letterCredits, billingType: u.billingType,
        paymentDueDate: u.paymentDueDate, lettersMonth, lettersAllTime,
        letterBalance,
      };
    });
  }, [data, users]);

  type ReportKind = 'full' | 'revenue' | 'audit' | 'users' | 'requests' | 'activity' | 'audience';
  async function printReport(kind: ReportKind) {
    if (!phase4 || !data || !stats) return;
    /* Direct-rendered PDF (report-pdf.tsx, @react-pdf/renderer) —
       A4, compact type, muted palette. Same data as the old print
       page; only the rendering changed. */
    const num = (n: number) => Math.round(n).toLocaleString('en-IN');
    const inr = (n: number) => '₹' + num(n);
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const monthLabel = now.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    const isLetter = (u: Row) => u.event_type === 'letters_printed' || u.event_type === 'letters_downloaded';
    const lettersFor = (uid: string, from = 0) => data.usage
      .filter((u) => u.user_id === uid && isLetter(u) && new Date(String(u.created_at)).getTime() >= from)
      .reduce((a, u) => a + Math.max(0, Number(u.count) || 0), 0);
    const emailOf = (uid: unknown) => users.find((u) => u.id === uid)?.email || 'unknown account';
    type Sec = ReportSection;
    const kpis = (items: [string, string][]) => items.map(([value, label]) => ({ value, label }));
    const shareBars = (items: [string, number][], suffix = ''): ReportSection['bars'] => {
      const max = Math.max(1, ...items.map(([, v]) => v));
      const total = items.reduce((a, [, v]) => a + Math.max(0, v), 0);
      return items.map(([label, value]) => ({
        label: total > 0 ? `${label} · ${Math.round((Math.max(0, value) / total) * 100)}%` : label,
        value, max, suffix,
      }));
    };

    const revenueSec = (): Sec => {
      const topLetters = users
        .map((u) => ({ u, letters: lettersFor(u.id, monthStart) }))
        .filter((x) => x.letters > 0)
        .sort((a, b) => b.letters - a.letters)
        .slice(0, 15);
      const ledger = (data.letterLedger ?? []).slice(0, 20);
      return {
        title: 'Revenue',
        desc: `Estimate from plan prices and letter rates for ${monthLabel} — confirm against payments actually received. Not receipts.`,
        kpis: kpis([
          [inr(phase4.mrr), 'Estimated MRR'],
          [num(phase4.lettersMonth), `Printed/PDF letters in ${monthLabel}`],
          [num(phase4.dues.length), 'Postpaid / contract customers'],
          [inr(phase4.dues.reduce((a, d) => a + d.amount, 0)), 'Estimated dues this month'],
        ]),
        barsTitle: 'Plan mix — where the estimated MRR comes from',
        bars: shareBars([
          ['Pro (₹499/mo)', phase4.counts.pro * 499],
          ['Business (₹999/mo)', phase4.counts.business * 999],
          ['Multi-Branch (₹1,999/mo)', phase4.counts.multi_branch * 1999],
          ['Add-ons (extra branch ₹199 · extra user ₹49)', phase4.addonMrr],
          ['Custom / postpaid / contract', phase4.customMrr],
        ]),
        tables: [
          {
            title: 'Plans', heads: ['Plan', 'Users', 'Monthly value (estimate)'],
            rows: [
              ['Free', num(phase4.counts.free), '₹0'],
              ['Pro (₹499/mo)', num(phase4.counts.pro), inr(phase4.counts.pro * 499)],
              ['Business (₹999/mo)', num(phase4.counts.business), inr(phase4.counts.business * 999)],
              ['Multi-Branch (₹1,999/mo)', num(phase4.counts.multi_branch), inr(phase4.counts.multi_branch * 1999)],
              ['Add-ons (extra branch ₹199/mo · extra user ₹49/mo)', num(users.filter((u) => u.extraBranches > 0 || u.extraUsers > 0).length), inr(phase4.addonMrr)],
              ['Custom / postpaid / contract', num(phase4.counts.custom), inr(phase4.customMrr)],
              ['Estimated MRR', num(users.length), inr(phase4.mrr)],
            ],
          },
          {
            title: 'Insights (rule-based, from the same numbers)',
            heads: ['Signal', 'Insight', 'Detail'],
            rows: phase4.insights.map((x) => [
              x.tone === 'good' ? 'Good' : x.tone === 'act' ? 'Act now' : 'Watch', x.title, x.detail,
            ]),
            empty: 'No insights yet.',
          },
          {
            title: 'Postpaid / contract dues (this month, estimate)',
            heads: ['Customer', 'Billing', 'Letters', 'Amount', 'Due date'],
            rows: phase4.dues.map((d) => [d.user.email, d.user.billingType, num(d.letters), inr(d.amount),
              `${d.user.paymentDueDate ? fmtDate(d.user.paymentDueDate) : '—'}${d.overdue ? ' · OVERDUE' : ''}`]),
            empty: 'No postpaid / contract customers yet.',
          },
          {
            title: 'Top letter usage this month', heads: ['Customer', 'Letters'],
            rows: topLetters.map((x) => [x.u.email, num(x.letters)]),
            empty: 'No letters printed this month yet.',
          },
          {
            title: 'Recent letter-credit ledger',
            heads: ['Date', 'Customer', 'Kind', 'Letters', 'Amount', 'Note'],
            rows: ledger.map((l) => [fmtDate(l.created_at), emailOf(l.owner_id), String(l.kind ?? ''),
              num(Number(l.letters || 0)), inr(Number(l.amount_paise || 0) / 100), String(l.note || '—')]),
            empty: 'No letter packs or grants recorded yet.',
          },
        ],
      };
    };

    const auditSec = (): Sec => {
      const sev = (s: string) => phase4.findings.filter((f) => f.severity === s).length;
      const auditRows = (data.auditLog ?? []).slice(0, 30);
      return {
        title: 'AI Audit',
        desc: 'Rule-based findings from live usage, dues, logins and audit logs. Review each manually before acting.',
        kpis: kpis([
          [`${num(phase4.riskScore)} / 100`, `Risk score — ${phase4.riskLabel}`],
          [num(phase4.findings.length), 'Total findings'],
          [num(sev('high')), 'High severity'],
          [num(sev('medium') + sev('low')), 'Medium + low severity'],
        ]),
        barsTitle: 'Findings by severity',
        bars: shareBars([['High', sev('high')], ['Medium', sev('medium')], ['Low', sev('low')]]),
        notes: ['Risk score starts at 100 and loses 18 per high finding, 8 per medium, 3 per low (floor 5). It is a sorting aid, not a verdict — review each finding manually.'],
        tables: [
          {
            title: 'Findings & suggested actions',
            heads: ['Severity', 'Finding', 'Detail', 'Suggested action'],
            rows: phase4.findings.map((f) => [f.severity, f.title, f.detail, f.action]),
            empty: 'No findings. Usage, dues and logins all look normal.',
          },
          {
            title: 'User risk table (highest first)',
            heads: ['Account', 'Risk points', 'Findings', 'Worst severity', 'Top issue'],
            rows: phase4.userRisk.map((r) => [r.email, num(r.score), num(r.count), r.worst, r.top]),
            empty: 'No account carries a finding right now.',
          },
          {
            title: 'Recommended actions checklist',
            heads: ['Action', 'Findings', 'Severity'],
            rows: phase4.recommendedActions.map((a) => [a.action, num(a.count), a.severity]),
            empty: 'Nothing to do — no findings, no actions.',
          },
          {
            title: 'Recent audit log (who changed what)',
            heads: ['When', 'Account', 'Actor', 'Action', 'Target'],
            rows: auditRows.map((a) => [fmtDateTime(a.created_at), emailOf(a.owner_id),
              String(a.actor_email || '—'), humanAuditAction(a),
              String(a.target_type || '').replace(/_/g, ' ') || '—']),
            empty: 'No audit entries recorded yet.',
          },
        ],
      };
    };

    const usersSec = (): Sec => {
      const shown = users.slice(0, 100);
      const dormant = users.filter((u) => u.plan !== 'free' &&
        (!u.lastLogin || Date.now() - new Date(String(u.lastLogin)).getTime() > 30 * 86400000));
      return {
        title: 'Users',
        desc: `Every Creative Director account loaded in Super Admin (${num(users.length)}). Accounts are never merged.`,
        kpis: kpis([
          [num(users.length), 'Total users'],
          [`${num(phase4.active)} / ${num(users.length)}`, 'Active in last 30 days'],
          [num(phase4.dormant), 'Dormant (30 days)'],
          [num((data.teamMembers ?? []).length), 'Team members (all owners)'],
        ]),
        barsTitle: 'Users by plan',
        bars: shareBars([
          ['Free', phase4.counts.free], ['Pro', phase4.counts.pro],
          ['Business', phase4.counts.business], ['Multi-Branch', phase4.counts.multi_branch],
          ['Custom', phase4.counts.custom],
        ], ' users'),
        tables: [
          {
            title: `All users${users.length > shown.length ? ` (showing ${shown.length} of ${num(users.length)})` : ''}`,
            heads: ['User', 'Plan', 'Databases / People', 'Campaigns', 'Printed/PDF letters (month)', 'Emails sent / failed', 'Team', 'Last login'],
            rows: shown.map((u) => [
              `${u.email}${u.name || u.organisation ? ` (${[u.name, u.organisation].filter(Boolean).join(' · ')})` : ''}${u.suspended ? ' · suspended' : ''}`,
              planLabel(u.plan), `${num(u.databases)} / ${num(u.people)}`, num(u.campaigns),
              num(lettersFor(u.id, monthStart)), `${num(u.sent)} / ${num(u.failed)}`,
              num(u.teamCount), u.lastLogin ? fmtDate(u.lastLogin) : 'never',
            ]),
            empty: 'No users yet.',
          },
          {
            title: 'Paid users dormant 30+ days (churn risk)',
            heads: ['User', 'Plan', 'Last login'],
            rows: dormant.map((u) => [u.email, u.plan, u.lastLogin ? fmtDate(u.lastLogin) : 'never']),
            empty: 'No dormant paid users.',
          },
        ],
      };
    };

    const requestsSec = (): Sec => {
      const counts = approvalCounts(data.tickets, data.changeRequests);
      const pending = data.tickets.filter((t) => t.status === 'open' || t.status === 'answered');
      const decided = data.tickets.filter((t) => t.status !== 'open' && t.status !== 'answered')
        .sort((a, b) => new Date(String(b.updated_at || b.created_at)).getTime() -
          new Date(String(a.updated_at || a.created_at)).getTime());
      const changes = data.changeRequests ?? [];
      const pendingChanges = changes.filter((r) => String(r.status) === 'pending');
      return {
        title: 'Requests & Approvals',
        desc: 'Plan upgrades, custom plans, change requests and support — what is waiting and what was decided.',
        kpis: kpis([
          [num(counts.waitingTotal), `Waiting in all (${num(counts.waitingTickets)} tickets + ${num(counts.waitingChanges)} changes)`],
          [num(counts.decided), `Decided (${num(counts.approved)} approved + ${num(counts.rejected)} rejected)`],
          [num(counts.closed), 'Closed without decision'],
          [num(counts.finished), 'Finished in all'],
        ]),
        tables: [
          {
            title: 'Waiting tickets (oldest first)',
            heads: ['Asked', 'User', 'Category', 'Subject', 'Status'],
            rows: [...pending]
              .sort((a, b) => new Date(String(a.created_at)).getTime() - new Date(String(b.created_at)).getTime())
              .map((t) => [fmtDate(t.created_at), emailOf(t.user_id),
                String(t.category || '').replace(/-/g, ' '), String(t.subject ?? ''), String(t.status)]),
            empty: 'Nothing waiting. All clear.',
          },
          {
            title: 'Pending change requests',
            heads: ['Asked', 'Account', 'Requested by', 'Field', 'Current → Requested', 'Reason'],
            rows: pendingChanges.map((r) => [fmtDate(r.created_at), emailOf(r.owner_id),
              String(r.requested_by_email || '—'), String(r.field).replace(/_/g, ' '),
              `${String(r.old_value || '—')} → ${String(r.new_value || '—')}`, String(r.reason || '—')]),
            empty: 'No pending change requests.',
          },
          {
            title: 'Recent decisions',
            heads: ['Asked', 'User', 'Subject', 'Decision'],
            rows: decided.slice(0, 30).map((t) => [fmtDate(t.created_at), emailOf(t.user_id),
              String(t.subject ?? ''), String(t.status)]),
            empty: 'No decisions recorded yet.',
          },
        ],
      };
    };

    const activitySec = (): Sec => {
      const loginRows = data.logins.filter((l) => String(l.event || 'login') === 'login');
      const ips = new Set(loginRows.map((l) => String(l.ip_address || '')).filter(Boolean));
      const countBars = (items: { label: string; count: number }[] | undefined) =>
        (items ?? []).slice(0, 10).map((x) => ({
          label: x.label || '—', value: x.count, max: items?.[0]?.count || 1,
        }));
      return {
        title: 'Activity & Logins',
        desc: 'Sign-ins, campaigns, emails and tickets across the platform, from loaded logs.',
        kpis: kpis([
          [num(loginRows.length), 'Logins (loaded)'],
          [num(ips.size), 'Different IPs'],
          [num(stats.letters), 'Printed/PDF letters, all time (loaded)'],
          [`${num(stats.health)}%`, `Email delivery, all accounts (${num(stats.sent)} sent / ${num(stats.failed)} failed)`],
        ]),
        barsTitle: 'Last 12 months — emails & campaigns',
        bars: stats.months.map((m) => ({
          label: `${m.label} (${num(m.emails)} emails · ${num(m.campaigns)} campaigns)`,
          value: m.emails + m.campaigns,
          max: Math.max(1, ...stats.months.map((x) => x.emails + x.campaigns)),
        })),
        tables: [
          {
            title: 'Top login IPs',
            heads: ['IP', 'Logins', 'Accounts', 'Places', 'Last seen'],
            rows: (ipAnalysis?.topIps ?? []).slice(0, 15).map((x) => [x.ip, num(x.count),
              x.accounts.join(', ') || '—', x.places.join(' · ') || '—', fmtDate(x.last)]),
            empty: 'No login IP data captured yet.',
          },
          {
            title: 'Login locations', heads: ['Place', 'Logins'],
            rows: countBars(ipAnalysis?.locations).map((b) => [b.label, num(b.value)]),
            empty: 'No location data yet.',
          },
          {
            title: 'Devices', heads: ['Device', 'Logins'],
            rows: countBars(ipAnalysis?.devices).map((b) => [b.label, num(b.value)]),
            empty: 'No device data yet.',
          },
          {
            title: 'Recent activity',
            heads: ['When', 'Event', 'Detail', 'User'],
            rows: logEntries.slice(0, 50).map((e) => [fmtDateTime(e.at), e.title, e.sub, e.userEmail || '—']),
            empty: 'No activity recorded yet.',
          },
        ],
      };
    };

    const audienceSec = (): Sec => {
      const subs = data.newsletter;
      const aud = audienceCounts(subs);
      const bySource = new Map<string, number>();
      for (const s of subs) bySource.set(String(s.source || 'unknown'), (bySource.get(String(s.source || 'unknown')) || 0) + 1);
      const hosts = new Map<string, number>();
      for (const p of data.pushSubscriptions) {
        const h = String(p.endpoint_host || 'unknown');
        hosts.set(h, (hosts.get(h) || 0) + 1);
      }
      const cfg = data.audienceConfig;
      return {
        title: 'Audience',
        desc: 'Newsletter subscribers and push devices. Sending readiness is shown honestly.',
        kpis: kpis([
          [num(aud.total), 'Newsletter rows in total'],
          [num(aud.subscribed), 'Subscribed (mailed)'],
          [num(aud.unsubscribed), `Unsubscribed${aud.other ? ` (+${num(aud.other)} other status)` : ''}`],
          [num(data.pushSubscriptions.length), 'Push devices (separate)'],
          [cfg?.smtpConfigured ? 'Ready' : 'Not set', 'Newsletter sending (SMTP)'],
        ]),
        barsTitle: 'Subscribers by source',
        bars: bySource.size
          ? [...bySource.entries()].sort((a, b) => b[1] - a[1])
              .map(([label, value]) => ({ label, value, max: Math.max(...bySource.values()) }))
          : [],
        tables: [
          {
            title: 'Sending readiness',
            heads: ['Channel', 'Status', 'Detail'],
            rows: [
              ['Newsletter email', cfg?.smtpConfigured ? 'configured' : 'not configured',
                cfg?.smtpConfigured ? `From ${cfg.smtpFrom || 'configured sender'}` : `Missing: ${(cfg?.smtpMissing ?? []).join(', ') || 'SMTP settings'}`],
              ['Push notifications', cfg?.vapidConfigured ? 'configured' : 'not configured',
                cfg?.vapidConfigured ? 'VAPID keys present' : `Missing: ${(cfg?.vapidMissing ?? []).join(', ') || 'VAPID keys'}`],
            ],
          },
          {
            title: 'Recent subscribers',
            heads: ['Email', 'Status', 'Source', 'Joined'],
            rows: subs.slice(0, 30).map((s) => [String(s.email ?? ''), String(s.status),
              String(s.source || '—'), s.created_at ? fmtDate(s.created_at) : '—']),
            empty: 'No subscribers yet.',
          },
          {
            title: 'Push devices by service',
            heads: ['Service', 'Devices'],
            rows: hosts.size
              ? [...hosts.entries()].sort((a, b) => b[1] - a[1]).map(([h, v]) => [h, num(v)])
              : [],
            empty: 'No push devices yet.',
          },
        ],
      };
    };

    const TITLES: Record<ReportKind, [string, string]> = {
      full: ['Full MDR — Monthly Data Report', `All sections separate, real data only · ${monthLabel}`],
      revenue: ['Revenue Report', `Plans, dues and letter usage · ${monthLabel} · estimate`],
      audit: ['AI Audit Report', 'Findings, suggested actions and audit log'],
      users: ['Users Report', 'Accounts, plans, usage and churn risk'],
      requests: ['Requests & Approvals Report', 'Waiting requests and recent decisions'],
      activity: ['Activity & Logins Report', 'Logins, IPs, locations, devices and recent events'],
      audience: ['Audience Report', 'Newsletter, push devices and sending readiness'],
    };
    const [title, subtitle] = TITLES[kind];
    const sections =
      kind === 'full'
        ? [revenueSec(), auditSec(), usersSec(), requestsSec(), activitySec(), audienceSec()]
        : kind === 'revenue' ? [revenueSec()]
        : kind === 'audit' ? [auditSec()]
        : kind === 'users' ? [usersSec()]
        : kind === 'requests' ? [requestsSec()]
        : kind === 'activity' ? [activitySec()]
        : [audienceSec()];
    const stamp = now.toLocaleString('en-IN', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
      hour: 'numeric', minute: '2-digit',
    });
    try {
      const { downloadReportPdf } = await import('./report-pdf');
      await downloadReportPdf({
        title,
        subtitle,
        generatedAt: stamp,
        meta: [
          `Generated by ${signedInEmail || 'Super Admin'}`,
          'Data: loaded Super Admin records (caps below)',
          'Estimates labelled as estimates',
        ],
        sections: [...sections, {
          title: 'About this report',
          notes: [
            'Every number in this report comes from records loaded in Super Admin at generation time. Revenue and dues are estimates from plan prices and letter rates — confirm against payments actually received.',
            'Record caps in the loaded data: 500 user profiles, 300 tickets, 300 campaigns, 300 databases, 1,000 usage events, 1,000 email sends, 500 login records, 500 subscribers — totals beyond these caps are undercounted, so treat big totals as minimums. Empty sections mean no such data exists yet.',
          ],
        }],
        fileName: `swalekhani-${kind}-report-${now.toISOString().slice(0, 10)}.pdf`,
      });
      showToast(`${title} PDF downloaded.`);
    } catch {
      showToast('PDF could not be generated — try again. Nothing was changed.', true);
    }
  }

  if (error && !data) {
    const notAdmin = error.includes('is not an admin account');
    const unconfirmed = error.includes('is not confirmed yet');
    const nextStep = notAdmin
      ? 'Sign out of this account, then sign in with your admin account and open this page again.'
      : unconfirmed
        ? 'Open the confirmation email for this admin address and confirm it, then sign in again.'
        : signedInEmail
          ? 'Your session may have expired. Sign in again with your admin account, then open this page again.'
          : 'Sign in to the dashboard with your admin account first, then open this page again.';
    return (
      <main className="sa-root" style={{ padding: 32 }}>
        <style>{STYLES}</style>
        <div className="sa-card sa-section" style={{ maxWidth: 560, margin: '60px auto', textAlign: 'center', padding: 36 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo4-icon.png" alt="Swalekhani" width={72} height={72} style={{ display: 'block', margin: '0 auto', objectFit: 'contain', borderRadius: '22%', border: '1px solid #fde3c8', background: 'var(--sa-soft)', boxShadow: '0 8px 20px rgba(242,106,54,.25)' }} />
          <h1 style={{ fontSize: 22, fontFamily: FONT_HEAD }}>Super Admin</h1>
          <p style={{ color: MUTED }}>{error}</p>
          <p style={{ color: MUTED, fontSize: 14 }}>
            {signedInEmail === undefined
              ? 'Checking who is signed in on this browser…'
              : signedInEmail
                ? <>Signed in on this browser as <strong>{signedInEmail}</strong>.</>
                : 'Not signed in on this browser.'}
          </p>
          <p style={{ color: MUTED, fontSize: 14 }}>{nextStep}</p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link href="/dashboard/login" className="sa-btn sa-btn-primary" style={{ textDecoration: 'none' }}>
              Go to dashboard login
            </Link>
            {signedInEmail && (
              <button
                type="button"
                className="sa-btn"
                onClick={async () => {
                  try { await getDashboardClient().auth.signOut(); } catch { /* go to login anyway */ }
                  window.location.href = '/dashboard/login';
                }}
              >
                Sign out and switch account
              </button>
            )}
            <button type="button" className="sa-btn" onClick={() => { setError(''); load(); }}>
              Try again
            </button>
          </div>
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
            <BrandLogo />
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
      (!search || `${u.email} ${u.name} ${u.organisation} ${u.senderOrgs.join(' ')} ${u.plan}`.toLowerCase().includes(search.toLowerCase()))
  );
  const checkList = ALL_PAGES
    .map((p) => ({ ...p, result: checks[p.path] }))
    .filter((p) => p.result);
  const pagesUp = checkList.filter((p) => p.result.ok).length;
  const avgMs = checkList.length
    ? Math.round(checkList.reduce((a, p) => a + p.result.ms, 0) / checkList.length)
    : 0;
  const slowest = [...checkList].sort((a, b) => b.result.ms - a.result.ms).slice(0, 5);
  const planCounts = (['free', 'pro', 'business', 'multi_branch', 'custom'] as const).map((plan) => ({
    plan, count: users.filter((u) => u.plan === plan).length,
  }));

  const navItem = (key: Section, label: string, ic: React.ReactNode, badge?: number) => (
    <button key={key} className={`sa-nav${section === key ? ' on' : ''}`} title={label}
      aria-current={section === key ? 'page' : undefined}
      onClick={() => { setSection(key); setNavOpen(false); }}>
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
        {/* Small-screen top bar; the sidebar below is its drawer. */}
        <header className="sa-mobilebar">
          <button type="button" className="sa-menu-btn" onClick={() => setNavOpen(true)}
            aria-label="Open Super Admin menu" aria-expanded={navOpen}>
            {I.menu}
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo4-icon.png" alt="" width={36} height={36} />
          <div className="sa-mobilebar-title">
            <b className="sa-wordmark">Swalekhani</b>
            <span className="sa-wordmark-pill">SUPER ADMIN</span>
          </div>
          <span className="sa-mobilebar-section">{SECTION_META[section].title}</span>
          <ColorSchemePicker />
          <LayoutSwitcher />
        </header>
        {navOpen && (
          <button type="button" className="sa-nav-backdrop" aria-label="Close Super Admin menu"
            onClick={() => setNavOpen(false)} />
        )}
        {/* ── Sidebar ─────────────────────────────────────────────── */}
        <aside className={`sa-side${navOpen ? ' open' : ''}`} aria-label="Super Admin navigation">
          <div className="sa-brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo4-icon.png" alt="Swalekhani" width={44} height={44} />
            <div>
              <b className="sa-wordmark">Swalekhani</b>
              <span className="sa-wordmark-pill">
                {I.shieldStar} SUPER ADMIN
              </span>
            </div>
            <button type="button" className="sa-drawer-close" onClick={() => setNavOpen(false)}
              aria-label="Close Super Admin menu">
              {I.x}
            </button>
          </div>
          <nav className="sa-navrow" aria-label="Super Admin sections">
            {navItem('overview', 'Overview', I.home)}
            <div className="sa-group">PEOPLE</div>
            {navItem('users', 'Users', I.users)}
            {navItem('approvals', 'Approvals & Support', I.badge, stats.approvals.waitingTotal)}
            <div className="sa-group">INSIGHTS</div>
            {navItem('reports', 'Reports', I.fileText)}
            {navItem('revenue', 'Revenue', I.wallet, phase4?.overdueDues.length ?? 0)}
            {navItem('payments', 'Payments', I.crown)}
            {navItem('audit', 'AI Audit', I.shieldStar, phase4?.findings.length ?? 0)}
            <div className="sa-group">GROWTH</div>
            {navItem('marketing', 'Marketing', I.megaphone)}
            {navItem('notices', 'Public Notices', I.megaphone, (data.publicNotices ?? []).filter((n) => n.status === 'published').length)}
            <div className="sa-group">SITE</div>
            {navItem('site', 'Site View', I.globe)}
            {navItem('performance', 'Performance', I.gauge)}
            {navItem('audience', 'Audience', I.megaphone)}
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
                <button type="button" className="sa-focus-menu" onClick={() => setNavOpen(true)}
                  aria-label="Open Super Admin menu" aria-expanded={navOpen}>
                  {I.menu}
                </button>
                {!globalSearchOpen ? (
                  <button type="button" className="sa-search-toggle"
                    aria-label="Open global search" aria-expanded={false}
                    title="Search users, campaigns, tickets"
                    onClick={() => setGlobalSearchOpen(true)}>
                    {I.search}
                  </button>
                ) : (
                  <div className="sa-gsearch-bar">
                    <div className="sa-gsearch" style={{ flex: 1, maxWidth: 'none' }}>
                      <label className="sa-search" style={{ maxWidth: 'none' }}>
                        {I.search}
                        <input ref={globalSearchRef} value={globalQuery}
                          onChange={(e) => setGlobalQuery(e.target.value)}
                          placeholder="Search…" title="Search users, campaigns, tickets" aria-label="Global search — users, campaigns, tickets" />
                      </label>
                  {globalQuery.trim().length >= 2 && (() => {
                    const q = globalQuery.trim().toLowerCase();
                    const uHits = users.filter((u) =>
                      `${u.email} ${u.name} ${u.organisation} ${u.senderOrgs.join(' ')}`.toLowerCase().includes(q)).slice(0, 5);
                    const cHits = data.campaigns.filter((c) =>
                      `${String(c.name)} ${String(c.subject)}`.toLowerCase().includes(q)).slice(0, 4);
                    const tHits = data.tickets.filter((t) =>
                      `${String(t.subject)} ${String(t.category)}`.toLowerCase().includes(q)).slice(0, 4);
                    const nHits = data.newsletter.filter((n) =>
                      String(n.email).toLowerCase().includes(q)).slice(0, 3);
                    const none = !uHits.length && !cHits.length && !tHits.length && !nHits.length;
                    return (
                      <div className="sa-gresults">
                        {none && <p style={{ margin: 8, color: MUTED, fontSize: 13.5 }}>Nothing matches “{globalQuery}”.</p>}
                        {uHits.map((u) => (
                          <button key={u.id} onClick={() => { setGlobalQuery(''); setGlobalSearchOpen(false); setSection('users'); setDrawerUserId(u.id); }}>
                            <Avatar photo={u.photo} label={u.name || u.email} size={34} round={11} />
                            <span><strong>{u.email}</strong><br />
                            <span style={{ color: MUTED, fontSize: 12.5 }}>{u.name || u.organisation || 'User'} · {planLabel(u.plan)} plan</span></span>
                          </button>
                        ))}
                        {cHits.map((c) => (
                          <button key={String(c.id)} onClick={() => { setGlobalQuery(''); setGlobalSearchOpen(false); setSection('activity'); }}>
                            <span style={{ color: ORANGE }}>{I.rocket}</span>
                            <span><strong>{String(c.name)}</strong><br />
                            <span style={{ color: MUTED, fontSize: 12.5 }}>Campaign · {users.find((u) => u.id === c.user_id)?.email || ''}</span></span>
                          </button>
                        ))}
                        {tHits.map((t) => (
                          <button key={String(t.id)} onClick={() => { setGlobalQuery(''); setGlobalSearchOpen(false); setSection('approvals'); }}>
                            <span style={{ color: ORANGE }}>{I.ticket}</span>
                            <span><strong>{String(t.subject)}</strong><br />
                            <span style={{ color: MUTED, fontSize: 12.5 }}>Ticket · {String(t.status)}</span></span>
                          </button>
                        ))}
                        {nHits.map((n, i) => (
                          <button key={i} onClick={() => { setGlobalQuery(''); setGlobalSearchOpen(false); setSection('audience'); setAudienceTab('newsletter'); setNlSearch(String(n.email)); setSubsShown(PAGE_SIZE); }}>
                            <span style={{ color: ORANGE }}>{I.mail}</span>
                            <span><strong>{String(n.email)}</strong><br />
                            <span style={{ color: MUTED, fontSize: 12.5 }}>Newsletter · {String(n.status)}</span></span>
                          </button>
                        ))}
                      </div>
                    );
                      })()}
                    </div>
                    <button type="button" className="sa-search-close"
                      aria-label="Close global search"
                      onClick={() => { setGlobalSearchOpen(false); setGlobalQuery(''); }}>
                      {I.x}
                    </button>
                  </div>
                )}
                {lastUpdated && (
                  <span className="sa-updated">
                    Updated {lastUpdated.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
                  </span>
                )}
                <button className="sa-btn sa-btn-ghost" onClick={refresh} disabled={refreshing}>
                  <span className={refreshing ? 'sa-spin' : ''} style={{ display: 'inline-flex' }}>{I.refresh}</span>
                  Refresh
                </button>
                {/* Last in the tools row + margin-left:auto (.sa-layout-slot):
                    stays at the right edge even when the row wraps on a
                    phone, so the switcher's right-aligned panel
                    always opens inside the viewport. */}
                <div className="sa-layout-slot">
                  <ColorSchemePicker />
                  <LayoutSwitcher />
                </div>
              </div>
            </header>

            {error && data && (
              <div className="sa-notice" style={{ background: C.dangerBg, color: C.dangerInk }}>
                {error}{' '}
                <button type="button" className="sa-btn sa-btn-ghost" style={{ padding: '6px 12px' }}
                  onClick={() => { setError(''); refresh(); }}>
                  Retry
                </button>
              </div>
            )}

            {unknownSection && (
              <div className="sa-notice" role="alert" style={{ background: C.warningBg, color: C.warningInk, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{ flex: 1 }}>
                  Section not found: “{unknownSection}”. Showing Overview instead — pick a section from the menu.
                  (Support lives under Approvals &amp; Support; AI Audit is section=audit.)
                </span>
                <button type="button" className="sa-btn sa-btn-ghost" style={{ padding: '6px 12px' }}
                  onClick={() => setUnknownSection('')}>
                  Dismiss
                </button>
              </div>
            )}
            <div key={section} className="sa-section">
            {section === 'overview' && (
              <>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 }}>
                  <p style={{ margin: 0, color: MUTED, fontSize: 15 }}>
                    Good {today.getHours() < 12 ? 'morning' : today.getHours() < 17 ? 'afternoon' : 'evening'} ·{' '}
                    {today.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })} ·{' '}
                    <span style={{ color: ORANGE, fontWeight: 750 }}>
                      {stats.approvals.waitingTotal} waiting for you
                      {' '}({stats.approvals.waitingTickets} ticket{stats.approvals.waitingTickets === 1 ? '' : 's'}
                      {' + '}{stats.approvals.waitingChanges} change request{stats.approvals.waitingChanges === 1 ? '' : 's'})
                    </span>
                  </p>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 12 }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/mascots/gajju-01-waving.webp" alt="Gajju, your Creative Director" style={{ height: 74, width: 'auto', objectFit: 'contain' }} />
                    <button className="sa-btn sa-btn-primary" onClick={() => setSection('approvals')}>
                      Review approvals &amp; support {I.chevron}
                    </button>
                  </span>
                </div>

                {criticalAlerts.length > 0 ? (
                  <div className="sa-critical-box" role="alert">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <span style={{ color: C.dangerInk, display: 'inline-flex' }}>{I.alert}</span>
                      <strong style={{ color: C.dangerInk, fontSize: 14.5 }}>
                        {criticalAlerts.length} serious alert{criticalAlerts.length > 1 ? 's' : ''} need attention
                      </strong>
                      <button className="sa-btn sa-btn-ghost" style={{ marginLeft: 'auto', padding: '7px 14px', fontSize: 12.5 }}
                        onClick={() => { setSection('activity'); setAlertsExpanded(true); }}>
                        See all alerts ({alerts.length})
                      </button>
                    </div>
                    <ul style={{ margin: '8px 0 0', paddingLeft: 20, fontSize: 13.5, lineHeight: 1.65, color: '#7f1d1d' }}>
                      {criticalAlerts.slice(0, 3).map((a) => (
                        <li key={a.key}><strong>{a.title}</strong></li>
                      ))}
                      {criticalAlerts.length > 3 && (
                        <li>+{criticalAlerts.length - 3} more serious alerts in the Activity Log.</li>
                      )}
                    </ul>
                  </div>
                ) : (
                  <div className="sa-allclear">
                    <span style={{ display: 'inline-flex' }}>{I.check}</span>
                    <span>No serious alerts. Everything important is calm.</span>
                    {alerts.length > 0 && (
                      <button onClick={() => { setSection('activity'); setAlertsExpanded(true); }}
                        style={{ marginLeft: 'auto', background: 'none', border: 'none', color: C.successInk, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13 }}>
                        {alerts.length} minor alert{alerts.length > 1 ? 's' : ''} in Activity Log →
                      </button>
                    )}
                  </div>
                )}

                <section className="sa-card" style={{ marginTop: 20 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                        <span className="sa-stat-ic" style={{ background: C.accentSoft, color: C.accentInk, width: 42, height: 42 }}>{I.send}</span>
                        <div style={{ fontSize: 11.5, letterSpacing: '0.14em', color: MUTED, fontWeight: 800 }}>LETTER OUTPUTS IN ALL (LOADED)</div>
                      </div>
                      <div style={{ fontSize: 40, fontWeight: 850, letterSpacing: '-0.03em', fontFamily: FONT_HEAD }}>
                        <CountUp value={stats.sent + stats.letters} />
                      </div>
                      <div style={{ color: MUTED, fontSize: 13.5, lineHeight: 1.7 }}>
                        {stats.letters.toLocaleString('en-IN')} printed/PDF + {stats.sent.toLocaleString('en-IN')} emailed
                        {' = '}{(stats.letters + stats.sent).toLocaleString('en-IN')} outputs, all accounts (loaded rows).
                        <br />
                        <span style={{ background: 'var(--sa-success-bg)', color: 'var(--sa-success-ink)', borderRadius: 999, padding: '2px 8px', fontWeight: 800 }}>{stats.health}% email delivery</span>{' '}
                        {stats.sent} sent · {stats.failed} failed
                        {stats.emailOther > 0 ? ` · ${stats.emailOther} other status` : ''}
                        {' '}({stats.emailTotal} email rows) · {data.campaigns.length} campaigns created
                      </div>
                    </div>
                    <span style={{ background: 'var(--sa-accent-soft)', color: 'var(--sa-accent-ink)', borderRadius: 999, padding: '7px 14px', fontWeight: 750, fontSize: 13, height: 'fit-content' }}>12 months</span>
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
                    <span style={{ color: 'var(--sa-info-ink)', fontWeight: 900 }}>- -</span> Campaigns
                  </div>
                </section>

                <section className="sa-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(240px,100%),1fr))', marginTop: 16 }}>
                  <StatCard ic={I.users} bg="var(--sa-accent-soft)" color={C.accentInk} label="Total users"
                    value={<CountUp value={users.length} />}
                    sub={`${users.filter((u) => u.plan !== 'free').length} on paid plans`}
                    onOpen={() => setSection('users')} />
                  <StatCard ic={I.database} bg={C.infoBg} color={C.infoInk} label="People in databases"
                    value={<CountUp value={data.databases.reduce((a, d) => a + Number(d.row_count || 0), 0)} />}
                    sub={`${data.databases.length} databases uploaded`}
                    onOpen={() => setSection('users')} />
                  <StatCard ic={I.rocket} bg={C.warningBg} color={C.warningInk} label="Campaigns"
                    value={<CountUp value={data.campaigns.length} />}
                    sub={`${data.templates.length} saved templates`}
                    onOpen={() => setSection('activity')} />
                  <StatCard ic={I.badge} bg={C.tealBg} color={C.tealInk} label="Waiting for your OK"
                    value={<CountUp value={stats.approvals.waitingTotal} />}
                    sub={`${stats.approvals.waitingTickets} support/plan ticket(s) + ${stats.approvals.waitingChanges} change request(s)`}
                    onOpen={() => setSection('approvals')} />
                </section>

                <section className="sa-card" style={{ marginTop: 16, display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(260px,100%),1fr))', gap: 24 }}>
                  <div>
                    <CardHead ic={I.pulse} bg={C.accentSoft} color={C.accentInk}
                      title="Platform health" desc="Email delivery, all accounts (loaded rows). Rate = sent ÷ (sent + failed)." />
                    <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                      <svg width="104" height="104" viewBox="0 0 104 104">
                        <circle cx="52" cy="52" r="44" fill="none" stroke="var(--sa-soft)" strokeWidth="11" />
                        <circle cx="52" cy="52" r="44" fill="none" stroke={ORANGE} strokeWidth="11" strokeLinecap="round"
                          strokeDasharray={`${(stats.health / 100) * 276} 276`} transform="rotate(-90 52 52)"
                          style={{ transition: 'stroke-dasharray 1s ease' }} />
                        <text x="52" y="50" textAnchor="middle" fontSize="26" fontWeight="850" fill={INK}>{stats.health}</text>
                        <text x="52" y="68" textAnchor="middle" fontSize="11" fill={MUTED}>of 100</text>
                      </svg>
                      <div style={{ fontSize: 14, lineHeight: 2 }}>
                        Sent <strong>{stats.sent}</strong><br />
                        Failed <strong>{stats.failed}</strong><br />
                        {stats.emailOther > 0 && <>Other status <strong>{stats.emailOther}</strong><br /></>}
                        Waiting for you <strong>{stats.approvals.waitingTotal}</strong>
                      </div>
                    </div>
                  </div>
                  <div>
                    <CardHead ic={I.inbox} bg={C.tealBg} color={C.tealInk}
                      title="Next up" desc="Waiting tickets, oldest last in this list — change requests are in Approvals & Support" />
                    {stats.openTickets.slice(0, 3).map((t) => (
                      <button key={String(t.id)} onClick={() => setSection('approvals')}
                        style={{ display: 'flex', width: '100%', textAlign: 'left', gap: 12, padding: '12px 4px', border: 'none', borderBottom: '1px solid var(--sa-border-soft)', background: 'none', cursor: 'pointer', alignItems: 'center', fontFamily: 'inherit', color: INK }}>
                        <span style={{ width: 38, height: 38, flex: 'none', borderRadius: 12, background: 'var(--sa-accent-soft)', color: 'var(--sa-accent-ink)', display: 'grid', placeItems: 'center' }}>{I.ticket}</span>
                        <span style={{ flex: 1 }}>
                          <strong style={{ display: 'block', fontSize: 14.5 }}>{String(t.subject)}</strong>
                          <span style={{ color: MUTED, fontSize: 13 }}>{String(t.category)} · {fmtTime(t.created_at)}</span>
                        </span>
                        <span style={{ color: ORANGE }}>{I.chevron}</span>
                      </button>
                    ))}
                    {stats.openTickets.length === 0 && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                        <BrandLogo size={64} />
                        <p style={{ color: MUTED, margin: 0 }}>No tickets waiting.{stats.approvals.waitingChanges > 0 ? ` ${stats.approvals.waitingChanges} change request(s) still waiting in Approvals & Support.` : ' All clear.'}</p>
                      </div>
                    )}
                  </div>
                </section>


                {phase4 && (
                  <section className="sa-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(290px,100%),1fr))', marginTop: 16 }}>
                    <div className="sa-card sa-lift">
                      <CardHead ic={I.fileText} bg={C.accentSoft} color={C.accentInk}
                        title="Reports"
                        desc="Full MDR (Monthly Data Report) + 6 focused PDF reports, real data only." />
                      <div className="sa-stat-value" style={{ fontSize: 27 }}>7 reports</div>
                      <p className="sa-stat-sub" style={{ margin: '4px 0 14px' }}>
                        Revenue, AI Audit, Users, Requests, Activity and Audience — estimates labelled.
                      </p>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button className="sa-btn sa-btn-outline" style={{ padding: '9px 16px' }}
                          onClick={() => setSection('reports')}>
                          Open Reports {I.arrowRight}
                        </button>
                        <button className="sa-btn sa-btn-ghost" style={{ padding: '9px 16px' }}
                          onClick={() => printReport('full')}>
                          {I.download} Full MDR PDF
                        </button>
                      </div>
                    </div>
                    <div className="sa-card sa-lift">
                      <CardHead ic={I.wallet} bg={C.successBg} color={C.successInk}
                        title="Revenue"
                        desc="Estimate from plan prices + letter rates — not receipts." />
                      <div className="sa-stat-value" style={{ fontSize: 27 }}>
                        ₹{Math.round(phase4.mrr).toLocaleString('en-IN')}
                        <span style={{ fontSize: 14, color: MUTED, fontWeight: 700 }}> est. MRR</span>
                      </div>
                      <p className="sa-stat-sub" style={{ margin: '4px 0 14px' }}>
                        {phase4.lettersMonth.toLocaleString('en-IN')} printed/PDF letters this month ·{' '}
                        {phase4.overdueDues.length > 0
                          ? <span style={{ color: C.dangerInk, fontWeight: 750 }}>{phase4.overdueDues.length} overdue due{phase4.overdueDues.length === 1 ? '' : 's'}</span>
                          : 'no overdue dues'}
                      </p>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button className="sa-btn sa-btn-outline" style={{ padding: '9px 16px' }}
                          onClick={() => setSection('revenue')}>
                          Open Revenue {I.arrowRight}
                        </button>
                        <button className="sa-btn sa-btn-ghost" style={{ padding: '9px 16px' }}
                          onClick={() => printReport('revenue')}>
                          {I.download} Revenue PDF
                        </button>
                      </div>
                    </div>
                    <div className="sa-card sa-lift">
                      <CardHead ic={I.shieldStar} bg={C.warningBg} color={C.warningInk}
                        title="AI Audit"
                        desc="Usage spikes, dues, dormant paid users, login variety." />
                      <div className="sa-stat-value" style={{ fontSize: 27 }}>
                        {phase4.riskScore} / 100
                        <span style={{ fontSize: 14, color: MUTED, fontWeight: 700 }}> risk score</span>
                      </div>
                      <p className="sa-stat-sub" style={{ margin: '4px 0 14px' }}>
                        {phase4.findings.length} finding{phase4.findings.length === 1 ? '' : 's'} ·{' '}
                        {phase4.severityCounts.high} high · {phase4.riskLabel.toLowerCase()}
                      </p>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button className="sa-btn sa-btn-outline" style={{ padding: '9px 16px' }}
                          onClick={() => setSection('audit')}>
                          Open AI Audit {I.arrowRight}
                        </button>
                        <button className="sa-btn sa-btn-ghost" style={{ padding: '9px 16px' }}
                          onClick={() => printReport('audit')}>
                          {I.download} Audit PDF
                        </button>
                      </div>
                    </div>
                  </section>
                )}

                <h3 style={{ margin: '26px 0 12px', fontFamily: FONT_HEAD, fontSize: 18 }}>Quick actions</h3>
                <section className="sa-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(250px,100%),1fr))' }}>
                  {([
                    ['users', I.users, '#f26a36', 'Manage users', 'Search accounts, change plans'],
                    ['approvals', I.badge, '#0f766e', 'Approvals & Support', `${stats.approvals.waitingTotal} waiting (${stats.approvals.waitingTickets} tickets + ${stats.approvals.waitingChanges} changes)`],
                    ['reports', I.fileText, '#9a3412', 'Reports', 'Full MDR (Monthly Data Report) + 6 PDF reports'],
                    ['revenue', I.wallet, '#15803d', 'Revenue', 'MRR estimate, plan mix, dues'],
                    ['payments', I.crown, '#2563eb', 'Payments', 'Plans, Razorpay payments, subscriptions'],
                    ['audit', I.shieldStar, '#b45309', 'AI Audit', 'Risk findings and actions'],
                    ['site', I.globe, '#0369a1', 'View the site', `${ALL_PAGES.length} pages, open or check live`],
                    ['performance', I.gauge, '#b45309', 'Site performance', 'Speed, uptime, slowest pages'],
                    ['audience', I.megaphone, '#0369a1', 'Audience', 'Newsletter + push subscribers'],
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
                  <CardHead ic={I.send} bg={C.accentSoft} color={C.accentInk}
                    title="Top sending accounts"
                    desc="Ranked by emails actually sent, per login account — accounts are never merged."
                    action={(
                      <button className="sa-stat-open" onClick={() => setSection('users')}>
                        All users {I.arrowRight}
                      </button>
                    )} />
                  <div style={{ marginTop: 16, display: 'grid', gap: 13 }}>
                    {users.filter((u) => u.sent > 0).slice(0, 6).map((u, i) => {
                      const max = Math.max(1, users.find((x) => x.sent > 0)?.sent || 1);
                      const colours = ['#b45309', '#0369a1', '#9a3412', '#0f766e', '#15803d', '#a16207'];
                      return (
                        <div key={u.id} className="sa-bar-row">
                          <span className="sa-bar-name">
                            <strong style={{ display: 'block' }}>{u.email}</strong>
                            <span style={{ color: MUTED, fontSize: 12.5, fontWeight: 550 }}>
                              {[u.name, u.organisation].filter(Boolean).join(' · ') || 'No name set'}
                              {u.senderOrgs.length > 0 && ` · sender profiles: ${u.senderOrgs.slice(0, 3).join(', ')}`}
                            </span>
                          </span>
                          <span className="sa-bar-track">
                            <span className="sa-bar-fill" style={{ width: `${Math.max(4, (u.sent / max) * 100)}%`, background: colours[i % colours.length] }} />
                          </span>
                          <span style={{ textAlign: 'right' }}>
                            <strong>{u.sent} sent</strong>
                            <span style={{ display: 'block', color: MUTED, fontSize: 12 }}>
                              {u.campaigns} campaigns{u.failed ? ` · ${u.failed} failed` : ''}
                            </span>
                          </span>
                        </div>
                      );
                    })}
                    {users.every((u) => u.sent === 0) && (
                      <p style={{ color: MUTED }}>No emails sent by any account yet.</p>
                    )}
                  </div>
                </section>

                <section className="sa-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(280px,100%),1fr))', marginTop: 16 }}>
                  <div className="sa-card">
                    <CardHead ic={I.megaphone} bg={C.infoBg} color={C.infoInk}
                      title="Site audience" desc="Linked from the public site, same database"
                      action={(
                        <button className="sa-stat-open" onClick={() => setSection('audience')}>
                          Open {I.arrowRight}
                        </button>
                      )} />
                    <div style={{ display: 'grid', gap: 8, fontSize: 14.5 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Newsletter — subscribed (mailed)</span>
                        <strong>{stats.audience.subscribed}
                          <span style={{ color: MUTED, fontWeight: 600 }}> / {stats.audience.total} total rows</span></strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Newsletter — unsubscribed{stats.audience.other > 0 ? ` · ${stats.audience.other} other status` : ''}</span>
                        <strong>{stats.audience.unsubscribed}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Push devices (separate channel)</span><strong>{data.pushSubscriptions.length}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Relationship notes</span><strong>{data.peopleNotes.length}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>SMTP credentials saved</span><strong>{data.smtpMeta.length}</strong>
                      </div>
                    </div>
                    {data.newsletter.length > 0 && (
                      <div style={{ marginTop: 12 }}>
                        <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: '.08em', color: MUTED }}>LATEST SUBSCRIBERS</div>
                        {data.newsletter.slice(0, 5).map((n, i) => (
                          <div key={i} className="sa-mini-row">
                            <span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{String(n.email)}</span>
                            <span className={`sa-pill ${n.status === 'subscribed' ? 'ok' : 'neutral'}`}>{String(n.status)}</span>
                            <span style={{ color: MUTED, fontSize: 12.5 }}>{fmtDate(n.created_at)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {data.newsletter.length === 0 && data.pushSubscriptions.length === 0 && (
                      <p style={{ color: MUTED, fontSize: 13.5, margin: '12px 0 0' }}>
                        No newsletter or push subscribers recorded yet.
                      </p>
                    )}
                  </div>
                  <div className="sa-card">
                    <CardHead ic={I.shieldStar} bg={C.tealBg} color={C.tealInk}
                      title="System health" desc="Recomputed on every refresh" />
                    <div style={{ display: 'grid', gap: 8, fontSize: 14.5 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Active alerts</span>
                        <strong style={{ color: alerts.length ? C.dangerInk : C.successInk }}>{alerts.length}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Email delivery (all accounts)</span><strong>{stats.health}%</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Waiting for your OK</span><strong>{stats.approvals.waitingTotal}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Suspended accounts</span><strong>{users.filter((u) => u.suspended).length}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Logins with IP/device captured</span>
                        <strong>{ipAnalysis ? `${ipAnalysis.captured} / ${ipAnalysis.total}` : '—'}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Site pages</span>
                        <strong>{checkedAt ? `${pagesUp}/${ALL_PAGES.length} up` : 'not checked yet'}</strong>
                      </div>
                    </div>
                    <button className="sa-btn sa-btn-ghost" style={{ marginTop: 14 }} onClick={() => setSection('activity')}>
                      {I.shield} Open Activity Log &amp; alerts
                    </button>
                  </div>
                </section>
              </>
            )}

            {section === 'reports' && phase4 && (
              <>
                <section className="sa-hero">
                  <div className="sa-hero-row">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/logo4-icon.png" alt="Swalekhani" width={68} height={68} />
                    <div style={{ flex: '1 1 280px', minWidth: 0 }}>
                      <h2>Report Centre — PDF reports</h2>
                      <p>
                        Neatly designed reports from the real data loaded in Super Admin.
                        MDR means Monthly Data Report — the full monthly record in one PDF.
                        Each opens a print window — save as PDF from there. Revenue and dues
                        are labelled estimates, never receipts.
                      </p>
                    </div>
                    <button className="sa-btn sa-btn-primary" onClick={() => printReport('full')}>
                      {I.download} Full MDR (Monthly Data Report) PDF
                    </button>
                  </div>
                  <div className="sa-meta-chips">
                    <span><strong>7</strong> report types</span>
                    <span><strong>{users.length}</strong> accounts loaded</span>
                    <span>Estimates <strong>labelled</strong></span>
                    <span>Empty section = <strong>no data yet</strong></span>
                  </div>
                </section>

                <section className="sa-report-cards">
                  {([
                    ['full', I.chart, C.accentSoft, C.accentInk, 'Full MDR — Monthly Data Report',
                      'Every section separate in one PDF: revenue, audit, users, requests, activity, audience.',
                      'Best for a monthly record. Each section starts on its own page.', true],
                    ['revenue', I.crown, C.successBg, C.successInk, 'Revenue Report',
                      'Plans, MRR estimate, plan-mix chart, dues, top letter usage and the credit ledger.',
                      'Includes rule-based insights from the same numbers.', false],
                    ['audit', I.shieldStar, C.warningBg, C.warningInk, 'AI Audit Report',
                      'Risk score, findings by severity, user risk table, action checklist and audit log.',
                      'Review each finding manually before acting.', false],
                    ['users', I.users, C.infoBg, C.infoInk, 'Users Report',
                      'Accounts, plans, databases, letters, team size and dormant paid users.',
                      'Accounts are listed separately — never merged.', false],
                    ['requests', I.badge, C.tealBg, C.tealInk, 'Requests & Approvals',
                      'Waiting tickets, pending change requests and recent decisions.',
                      'Oldest waiting first, so nothing is forgotten.', false],
                    ['activity', I.pulse, '#ede9fe', '#5b21b6', 'Activity & Logins',
                      'Logins, IPs, locations, devices, 12-month activity and recent events.',
                      'Only captured login data is shown — gaps stay honest.', false],
                    ['audience', I.megaphone, C.infoBg, C.infoInk, 'Audience Report',
                      'Newsletter subscribers, push devices and sending readiness.',
                      'SMTP / VAPID status shown exactly as configured.', false],
                  ] as const).map(([kind, ic, bg, color, label, desc, includes, featured]) => (
                    <article key={kind} className={`sa-report-card${featured ? ' featured' : ''}`}>
                      <span className="sa-stat-ic" style={{ background: bg, color }}>{ic}</span>
                      <h3>{label}</h3>
                      <p>{desc}</p>
                      <div className="sa-includes">{includes}</div>
                      <button type="button" className={featured ? 'sa-btn sa-btn-primary' : 'sa-btn sa-btn-outline'}
                        onClick={() => printReport(kind)} aria-label={`Generate ${label} PDF`}>
                        {I.download} Generate PDF
                      </button>
                    </article>
                  ))}
                </section>

                <section className="sa-card" style={{ marginTop: 16 }}>
                  <CardHead ic={I.shield} bg={C.tealBg} color={C.tealInk}
                    title="How to read these reports"
                    desc="Same numbers as the Revenue and AI Audit pages — one source, no separate maths." />
                  <div style={{ display: 'grid', gap: 8, fontSize: 14, lineHeight: 1.6, color: 'var(--sa-text)' }}>
                    <p style={{ margin: 0 }}>
                      <strong>Real data only.</strong> Every number comes from records loaded in Super Admin
                      at generation time, with the generated date, time and your email printed on the cover.
                    </p>
                    <p style={{ margin: 0 }}>
                      <strong>Estimates stay estimates.</strong> MRR and dues come from plan prices and letter
                      rates — confirm against payments actually received.
                    </p>
                    <p style={{ margin: 0 }}>
                      <strong>Loaded-record caps.</strong> 500 profiles, 300 tickets, 300 campaigns, 300 databases,
                      1,000 usage events, 1,000 email sends, 500 logins, 500 subscribers. Totals beyond a cap
                      are undercounted, so treat big totals as minimums. This note is printed in every PDF too.
                    </p>
                  </div>
                </section>
              </>
            )}

            {section === 'revenue' && phase4 && (() => {
              const mix: [string, number, number, string][] = [
                ['Pro · ₹499/mo', phase4.counts.pro, phase4.counts.pro * 499, '#f26a36'],
                ['Business · ₹999/mo', phase4.counts.business, phase4.counts.business * 999, '#0f766e'],
                ['Multi-Branch · ₹1,999/mo', phase4.counts.multi_branch, phase4.counts.multi_branch * 1999, '#2563eb'],
                ['Add-ons · extra branch ₹199 · extra user ₹49',
                  users.filter((u) => u.extraBranches > 0 || u.extraUsers > 0).length, phase4.addonMrr, '#b45309'],
                ['Custom / postpaid / contract', phase4.counts.custom, phase4.customMrr, '#7c6aae'],
                ['Free · ₹0', phase4.counts.free, 0, '#cbbfa5'],
              ];
              const mixTotal = mix.reduce((a, [, , v]) => a + Math.max(0, v), 0);
              let mixAcc = 0;
              const mixStops = mixTotal > 0
                ? mix.filter(([, , v]) => v > 0).map(([, , v, colour]) => {
                    const from = (mixAcc / mixTotal) * 360;
                    mixAcc += Math.max(0, v);
                    return `${colour} ${from.toFixed(1)}deg ${((mixAcc / mixTotal) * 360).toFixed(1)}deg`;
                  }).join(',')
                : '#f3ecdd 0deg 360deg';
              const lettersDelta = phase4.lettersPrevMonth > 0
                ? Math.round(((phase4.lettersMonth - phase4.lettersPrevMonth) / phase4.lettersPrevMonth) * 100)
                : null;
              const ledger = (data.letterLedger ?? []).slice(0, 20);
              return (
                <>
                  <section className="sa-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(230px,100%),1fr))', marginBottom: 16 }}>
                    <StatCard ic={I.wallet} bg={C.successBg} color={C.successInk} label="Estimated MRR"
                      value={`₹${Math.round(phase4.mrr).toLocaleString('en-IN')}`}
                      sub="Plan prices + add-ons + letter rates. Estimate, not receipts." />
                    <StatCard ic={I.send} bg={C.accentSoft} color={C.accentInk} label="Printed/PDF letters this month"
                      value={<CountUp value={phase4.lettersMonth} />}
                      sub={(lettersDelta === null
                        ? `${phase4.lettersPrevMonth.toLocaleString('en-IN')} last month`
                        : `${lettersDelta >= 0 ? 'Up' : 'Down'} ${Math.abs(lettersDelta)}% vs last month (${phase4.lettersPrevMonth.toLocaleString('en-IN')})`)
                        + ' · printed/PDF only, emailed letters counted in email stats'} />
                    <StatCard ic={I.clock} bg={phase4.overdueDues.length ? C.dangerBg : C.tealBg}
                      color={phase4.overdueDues.length ? C.dangerInk : C.tealInk} label="Dues this month (estimate)"
                      value={`₹${Math.round(phase4.duesTotal).toLocaleString('en-IN')}`}
                      sub={phase4.overdueDues.length
                        ? `${phase4.overdueDues.length} overdue · ₹${Math.round(phase4.overdueAmount).toLocaleString('en-IN')}`
                        : `${phase4.dues.length} postpaid / contract customer${phase4.dues.length === 1 ? '' : 's'}, none overdue`} />
                    <StatCard ic={I.crown} bg={C.warningBg} color={C.warningInk} label="Paid / custom accounts"
                      value={<CountUp value={phase4.paidUsers} />}
                      sub={`${phase4.active} active · ${phase4.dormant} dormant (30 days)`} />
                  </section>

                  <section className="sa-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(330px,100%),1fr))', alignItems: 'start' }}>
                    <div className="sa-card">
                      <CardHead ic={I.chart} bg={C.successBg} color={C.successInk}
                        title="Plan mix"
                        desc="Where the estimated MRR comes from, and how many accounts sit on each plan."
                        action={(
                          <button className="sa-btn sa-btn-ghost" style={{ padding: '8px 14px' }}
                            onClick={() => printReport('revenue')}>
                            {I.download} Revenue PDF
                          </button>
                        )} />
                      <div className="sa-donut-wrap">
                        <div className="sa-donut" role="img"
                          aria-label={`Plan mix donut. Estimated MRR ₹${Math.round(phase4.mrr).toLocaleString('en-IN')}`}
                          style={{ background: `conic-gradient(${mixStops})` }}>
                          <div className="sa-donut-centre">
                            <b>₹{Math.round(phase4.mrr).toLocaleString('en-IN')}</b>
                            <span>Estimated MRR</span>
                          </div>
                        </div>
                        <div className="sa-legend">
                          {mix.map(([label, count, value, colour]) => (
                            <div key={label} className="sa-legend-row">
                              <i style={{ background: colour }} />
                              <span>{label} · {count} user{count === 1 ? '' : 's'}</span>
                              <strong>₹{Math.round(value).toLocaleString('en-IN')}</strong>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div style={{ display: 'grid', gap: 12, marginTop: 20 }}>
                        {mix.map(([label, count, , colour]) => (
                          <div key={label} className="sa-bar-row">
                            <span className="sa-bar-name">{label}</span>
                            <span className="sa-bar-track">
                              <span className="sa-bar-fill"
                                style={{ width: `${users.length ? Math.max(count ? 4 : 0, (count / users.length) * 100) : 0}%`, background: colour }} />
                            </span>
                            <strong style={{ textAlign: 'right' }}>{count} users</strong>
                          </div>
                        ))}
                      </div>
                      {phase4.mrr === 0 && (
                        <p style={{ color: MUTED, fontSize: 13.5, margin: '14px 0 0' }}>
                          No paid or custom plan value yet — the donut fills in as soon as a plan is approved.
                        </p>
                      )}
                    </div>

                    <div className="sa-card">
                      <CardHead ic={I.sparkle} bg={C.accentSoft} color={C.accentInk}
                        title="AI insights"
                        desc="Plain-English, rule-based — growth, dormancy, dues and concentration from the numbers on this page." />
                      <div>
                        {phase4.insights.map((x) => (
                          <div key={x.title} className="sa-insight">
                            <span className="sa-stat-ic" style={{
                              background: x.tone === 'good' ? C.successBg : x.tone === 'act' ? C.dangerBg : C.warningBg,
                              color: x.tone === 'good' ? C.successInk : x.tone === 'act' ? C.dangerInk : C.warningInk,
                            }}>
                              {x.tone === 'good' ? I.checkCircle : x.tone === 'act' ? I.alert : I.eye}
                            </span>
                            <div style={{ minWidth: 0 }}>
                              <strong>{x.title}</strong>
                              <p>{x.detail}</p>
                            </div>
                            <span className={`sa-pill ${x.tone === 'good' ? 'ok' : x.tone === 'act' ? 'bad' : 'wait'}`}
                              style={{ marginLeft: 'auto', flex: 'none' }}>
                              {x.tone === 'good' ? 'good' : x.tone === 'act' ? 'act now' : 'watch'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>

                  <section className="sa-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(330px,100%),1fr))', marginTop: 16, alignItems: 'start' }}>
                    <div className="sa-card">
                      <CardHead ic={I.clock} bg={C.warningBg} color={C.warningInk}
                        title="Postpaid / contract dues"
                        desc="This month's estimate from letters printed × letter rate. Tap a customer to open them." />
                      {phase4.dues.length === 0 ? (
                        <p style={{ color: MUTED, fontSize: 14, margin: 0 }}>
                          No postpaid / contract customers yet. Set one from a user drawer → Custom plan.
                        </p>
                      ) : phase4.dues.map((d) => (
                        <button key={d.user.id} onClick={() => setDrawerUserId(d.user.id)}
                          style={{ display: 'flex', width: '100%', textAlign: 'left', gap: 10, padding: '12px 2px', border: 'none', borderBottom: '1px solid var(--sa-border-soft)', background: 'none', cursor: 'pointer', alignItems: 'center', fontFamily: 'inherit', color: INK, flexWrap: 'wrap' }}>
                          <span style={{ flex: '1 1 180px', minWidth: 0 }}>
                            <strong style={{ display: 'block', overflowWrap: 'anywhere', fontSize: 14 }}>{d.user.email}</strong>
                            <span style={{ color: MUTED, fontSize: 12.5 }}>
                              {d.user.billingType} · {d.letters.toLocaleString('en-IN')} letters
                              {d.user.paymentDueDate ? ` · due ${fmtDate(d.user.paymentDueDate)}` : ' · no due date set'}
                            </span>
                          </span>
                          <strong>₹{Math.round(d.amount).toLocaleString('en-IN')}</strong>
                          {d.overdue
                            ? <span className="sa-pill bad">overdue</span>
                            : <span className="sa-pill ok">on time</span>}
                        </button>
                      ))}
                    </div>

                    <div className="sa-card">
                      <CardHead ic={I.send} bg={C.infoBg} color={C.infoInk}
                        title="Top letter users this month"
                        desc="Printed + downloaded letters, per account — accounts are never merged." />
                      {phase4.topLetterUsers.length === 0 ? (
                        <p style={{ color: MUTED, fontSize: 14, margin: 0 }}>No letters printed this month yet.</p>
                      ) : (
                        <div style={{ display: 'grid', gap: 13 }}>
                          {phase4.topLetterUsers.map((x, i) => {
                            const colours = ['#b45309', '#0369a1', '#9a3412', '#0f766e', '#15803d', '#7c6aae'];
                            return (
                              <button key={x.user.id} onClick={() => setDrawerUserId(x.user.id)}
                                className="sa-bar-row"
                                style={{ border: 'none', background: 'none', cursor: 'pointer', fontFamily: 'inherit', color: INK, textAlign: 'left', padding: 0, width: '100%' }}>
                                <span className="sa-bar-name">
                                  <strong style={{ display: 'block', overflowWrap: 'anywhere' }}>{x.user.email}</strong>
                                  <span style={{ color: MUTED, fontSize: 12.5, fontWeight: 550 }}>
                                    {planLabel(x.user.plan)} plan · {x.prev.toLocaleString('en-IN')} last month
                                  </span>
                                </span>
                                <span className="sa-bar-track">
                                  <span className="sa-bar-fill"
                                    style={{ width: `${Math.max(4, (x.letters / phase4.topLetterUsers[0].letters) * 100)}%`, background: colours[i % colours.length] }} />
                                </span>
                                <strong style={{ textAlign: 'right' }}>{x.letters.toLocaleString('en-IN')}</strong>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </section>

                  <section className="sa-card" style={{ marginTop: 16 }}>
                    <CardHead ic={I.list} bg={C.tealBg} color={C.tealInk}
                      title="Letter-credit ledger"
                      desc="Recent packs, grants and adjustments recorded for customers."
                      action={(
                        <button className="sa-btn sa-btn-ghost" style={{ padding: '8px 14px' }}
                          onClick={() => printReport('revenue')}>
                          {I.download} Revenue PDF
                        </button>
                      )} />
                    {ledger.length === 0 ? (
                      <p style={{ color: MUTED, fontSize: 14, margin: 0 }}>
                        No letter packs or grants recorded yet.
                      </p>
                    ) : (
                      <div className="sa-table-wrap">
                        <table className="sa-table" style={{ minWidth: 680 }}>
                          <thead>
                            <tr><th>Date</th><th>Customer</th><th>Kind</th><th>Letters</th><th>Amount</th><th>Note</th></tr>
                          </thead>
                          <tbody>
                            {ledger.map((l, i) => (
                              <tr key={String(l.id ?? i)}>
                                <td style={{ whiteSpace: 'nowrap' }}>{fmtDate(l.created_at)}</td>
                                <td style={{ overflowWrap: 'anywhere' }}>
                                  {users.find((u) => u.id === l.owner_id)?.email || 'unknown account'}
                                </td>
                                <td><span className="sa-pill neutral">{String(l.kind || '—').replace(/_/g, ' ')}</span></td>
                                <td>{Number(l.letters || 0).toLocaleString('en-IN')}</td>
                                <td>₹{Math.round(Number(l.amount_paise || 0) / 100).toLocaleString('en-IN')}</td>
                                <td style={{ overflowWrap: 'anywhere' }}>{String(l.note || '—')}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                </>
              );
            })()}

            {section === 'payments' && phase4 && (() => {
              const payments = data.payments ?? [];
              const subscriptions = data.subscriptions ?? [];
              const paymentsReady = data.paymentsReady === true;
              const subscriptionsReady = data.subscriptionsReady === true;
              const rzp = data.razorpay;
              /* Flexible row readers: the payments tables are new, so
                 accept the common column spellings instead of
                 assuming one exact schema. */
              const amountInr = (r: Row): number | null => {
                if (r.amount_paise != null) return Number(r.amount_paise) / 100;
                if (r.amount_inr != null) return Number(r.amount_inr);
                if (r.amount_rupees != null) return Number(r.amount_rupees);
                if (r.amount != null) {
                  const n = Number(r.amount);
                  if (!Number.isFinite(n)) return null;
                  // Bare amount: known plan/add-on prices ×100 are paise.
                  if ([4900, 19900, 49900, 99900, 199900].includes(n) || n >= 10000) return n / 100;
                  return n;
                }
                return null;
              };
              const inrText = (r: Row) => {
                const n = amountInr(r);
                return n === null || !Number.isFinite(n)
                  ? '—' : `₹${Math.round(n).toLocaleString('en-IN')}`;
              };
              const rowEmail = (r: Row) => {
                const direct = String(r.email || r.customer_email || r.user_email || '');
                if (direct) return direct;
                const uid = String(r.user_id || r.owner_id || '');
                return users.find((u) => u.id === uid)?.email || 'unknown account';
              };
              const rowPlan = (r: Row) => planLabel(String(r.plan || r.plan_id || '—'));
              const statusPill = (status: string) => {
                const st = status.toLowerCase();
                if (['paid', 'captured', 'success', 'successful', 'active', 'authenticated'].includes(st)) return 'ok';
                if (['failed', 'cancelled', 'canceled', 'halted', 'expired', 'refunded'].includes(st)) return 'bad';
                if (['pending', 'created', 'processing', 'paused'].includes(st)) return 'wait';
                return 'neutral';
              };
              const isCollected = (r: Row) =>
                ['paid', 'captured', 'success', 'successful'].includes(String(r.status || '').toLowerCase());
              /* Test-payment detection. cd_payments has NO test-mode
                 column (phase15 schema), so: (1) honour an explicit
                 marker if a row ever carries one (is_test / test_mode
                 / mode / environment, incl. inside notes); else
                 (2) heuristic — amount below the cheapest real item
                 (extra user ₹49) cannot be a real purchase, e.g. the
                 ₹1 test payment. A test payment at a real price
                 (e.g. ₹499) with no marker is indistinguishable from
                 a real one and is NOT guessed at — the UI says so. */
              const testMark = (r: Row): 'marked' | 'likely' | null => {
                const notes = (r.notes && typeof r.notes === 'object')
                  ? (r.notes as Record<string, unknown>) : {};
                const flag = r.is_test ?? r.test_mode ?? notes.is_test ?? notes.test_mode;
                const mode = String(r.mode ?? r.environment ?? notes.mode ?? notes.environment ?? '').toLowerCase();
                if (flag === true || flag === 'true' || mode === 'test' || mode === 'test_mode') return 'marked';
                const amt = amountInr(r);
                if (amt !== null && amt > 0 && amt < ADDON_USER_INR) return 'likely';
                return null;
              };
              const isTestPayment = (r: Row) => testMark(r) !== null;
              const collectedRows = payments.filter((r) => isCollected(r) && !isTestPayment(r));
              const testRows = payments.filter(isTestPayment);
              const testCollected = testRows.filter(isCollected)
                .reduce((a, r) => a + (amountInr(r) || 0), 0);
              const collected = collectedRows
                .reduce((a, r) => a + (amountInr(r) || 0), 0);
              const activeSubs = subscriptions.filter((r) =>
                ['active', 'authenticated'].includes(String(r.status || '').toLowerCase()));
              const nextCharge = (r: Row) =>
                r.current_period_end ?? r.next_charge_at ?? r.charge_at ?? r.current_end ?? r.end_at ?? null;
              const planUserCount = (id: string) => users.filter((u) => u.plan === id).length;
              return (
                <>
                  {(!paymentsReady || !subscriptionsReady) && (
                    <div className="sa-notice" role="status"
                      style={{ background: C.warningBg, color: C.warningInk }}>
                      Payments tables are not set up yet — run the payments migration in Supabase
                      (cd_payments / cd_subscriptions), then press Refresh payments.
                      Pricing below is live information; payment and subscription lists will fill in after that.
                    </div>
                  )}

                  <section className="sa-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(230px,100%),1fr))', marginBottom: 16 }}>
                    <StatCard ic={I.wallet} bg={C.successBg} color={C.successInk} label="Collected — real payments only"
                      value={`₹${Math.round(collected).toLocaleString('en-IN')}`}
                      sub={paymentsReady
                        ? `${collectedRows.length} successful real payment(s) of ${payments.length} loaded${testRows.length ? ` · ${testRows.length} test payment(s) excluded (₹${Math.round(testCollected).toLocaleString('en-IN')})` : ''}`
                        : 'Payments table not set up yet'} />
                    <StatCard ic={I.refresh} bg={C.tealBg} color={C.tealInk} label="Active subscriptions"
                      value={<CountUp value={activeSubs.length} />}
                      sub={subscriptionsReady
                        ? `${subscriptions.length} subscription${subscriptions.length === 1 ? '' : 's'} loaded`
                        : 'Subscriptions table not set up yet'} />
                    <StatCard ic={I.crown} bg={C.warningBg} color={C.warningInk} label="Estimated MRR"
                      value={`₹${Math.round(phase4.mrr).toLocaleString('en-IN')}`}
                      sub="Plan prices + add-ons + letter rates. Estimate, not receipts." />
                    <StatCard ic={I.shield} bg={rzp?.configured ? C.successBg : C.warningBg}
                      color={rzp?.configured ? C.successInk : C.warningInk} label="Razorpay"
                      value={rzp?.configured
                        ? (rzp.mode === 'live' ? 'Live mode' : rzp.mode === 'test' ? 'Test mode' : 'Configured')
                        : 'Not configured'}
                      sub={rzp?.configured
                        ? 'Keys are set on the server. Secret is never shown here.'
                        : 'Add Razorpay keys in Vercel to start collecting.'} />
                  </section>

                  <section className="sa-card" style={{ marginBottom: 16 }}>
                    <CardHead ic={I.crown} bg={C.accentSoft} color={C.accentInk}
                      title="Plans & Pricing"
                      desc="Every paid plan includes all features — tiers differ only by branch profiles, users, letters and email. Add-ons: extra branch/profile ₹199/month · extra user ₹49/month."
                      action={(
                        <button className="sa-btn sa-btn-ghost" style={{ padding: '8px 14px' }}
                          onClick={refreshPayments} disabled={paymentsRefreshing}>
                          <span className={paymentsRefreshing ? 'sa-spin' : ''} style={{ display: 'inline-flex' }}>{I.refresh}</span>
                          Refresh payments
                        </button>
                      )} />
                    <div className="sa-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(220px,100%),1fr))' }}>
                      {SA_PLANS.map((pl) => (
                        <div key={pl.id} style={{
                          border: '1px solid var(--sa-border-soft)', borderRadius: 16,
                          padding: '16px 18px', background: 'var(--sa-soft)',
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <strong style={{ fontFamily: FONT_HEAD, fontSize: 16 }}>{pl.name}</strong>
                            <span className="sa-plan" style={planPillStyle(pl.id)}>
                              {planUserCount(pl.id)} user{planUserCount(pl.id) === 1 ? '' : 's'}
                            </span>
                          </div>
                          <p style={{ margin: '8px 0 2px', fontSize: 24, fontWeight: 850, fontFamily: FONT_HEAD }}>
                            ₹{pl.price.toLocaleString('en-IN')}
                            <span style={{ fontSize: 13, color: MUTED, fontWeight: 700 }}>/month</span>
                          </p>
                          <ul style={{ margin: '8px 0 0', paddingLeft: 18, color: MUTED, fontSize: 13.5, lineHeight: 1.7 }}>
                            <li>{pl.profiles} branch profile{pl.profiles === 1 ? '' : 's'}</li>
                            <li>{pl.users} user{pl.users === 1 ? '' : 's'}</li>
                            <li>{pl.letters}</li>
                            <li>Email {pl.email}</li>
                            {pl.price > 0 && <li>All features included</li>}
                          </ul>
                        </div>
                      ))}
                    </div>
                    <div style={{
                      marginTop: 16, borderRadius: 16, padding: '14px 18px',
                      background: C.infoBg, color: C.infoInk, fontSize: 14, lineHeight: 1.65,
                    }}>
                      <strong>Example — a 25-branch society:</strong> Multi-Branch ₹1,999/month
                      (10 branch profiles included) + 15 extra branches × ₹199 = ₹2,985
                      {' '}→ <strong>₹4,984/month</strong> in total, within the 30 included users.
                      Extra users beyond the plan are ₹49/month each.
                    </div>
                  </section>

                  <section className="sa-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(330px,100%),1fr))', alignItems: 'start', marginBottom: 16 }}>
                    <div className="sa-card">
                      <CardHead ic={I.shield} bg={rzp?.configured ? C.successBg : C.warningBg}
                        color={rzp?.configured ? C.successInk : C.warningInk}
                        title="Razorpay configuration"
                        desc="Server-side status only — the secret key is never sent to this page." />
                      <div style={{ display: 'grid', gap: 10, fontSize: 14 }}>
                        {([
                          ['Key ID', rzp?.keyIdConfigured],
                          ['Key secret', rzp?.keySecretConfigured],
                          ['Webhook secret', rzp?.webhookConfigured],
                        ] as [string, boolean | undefined][]).map(([label, ok]) => (
                          <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                            <span style={{ flex: '1 1 140px', fontWeight: 700 }}>{label}</span>
                            <span className={`sa-pill ${ok ? 'ok' : 'wait'}`}>{ok ? 'configured' : 'missing'}</span>
                          </div>
                        ))}
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                          <span style={{ flex: '1 1 140px', fontWeight: 700 }}>Mode</span>
                          <span className={`sa-pill ${rzp?.mode === 'live' ? 'ok' : rzp?.mode === 'test' ? 'info' : 'neutral'}`}>
                            {rzp?.mode === 'live' ? 'live' : rzp?.mode === 'test' ? 'test' : 'not set'}
                          </span>
                        </div>
                        {!rzp?.configured && (
                          <p style={{ color: MUTED, margin: 0, lineHeight: 1.6 }}>
                            Add the Razorpay key ID and secret in Vercel environment variables,
                            then redeploy. Test keys (rzp_test_…) are safest first.
                          </p>
                        )}
                        <a className="sa-btn sa-btn-ghost" href="https://dashboard.razorpay.com"
                          target="_blank" rel="noreferrer"
                          style={{ textDecoration: 'none', justifySelf: 'start' }}>
                          {I.external} Open Razorpay Dashboard
                        </a>
                      </div>
                    </div>

                    <div className="sa-card">
                      <CardHead ic={I.users} bg={C.tealBg} color={C.tealInk}
                        title="Add-ons in use"
                        desc="Extra branches (₹199/month) and extra users (₹49/month) set on accounts — estimated add-on MRR." />
                      {users.filter((u) => u.extraBranches > 0 || u.extraUsers > 0).length === 0 ? (
                        <p style={{ color: MUTED, fontSize: 14, margin: 0 }}>
                          No account has add-ons yet. Set them from a user drawer → Plan &amp; add-ons.
                        </p>
                      ) : (
                        <>
                          {users.filter((u) => u.extraBranches > 0 || u.extraUsers > 0).slice(0, 10).map((u) => (
                            <button key={u.id} onClick={() => setDrawerUserId(u.id)}
                              style={{ display: 'flex', width: '100%', textAlign: 'left', gap: 10, padding: '11px 2px', border: 'none', borderBottom: '1px solid var(--sa-border-soft)', background: 'none', cursor: 'pointer', alignItems: 'center', fontFamily: 'inherit', color: INK, flexWrap: 'wrap' }}>
                              <span style={{ flex: '1 1 180px', minWidth: 0 }}>
                                <strong style={{ display: 'block', overflowWrap: 'anywhere', fontSize: 14 }}>{u.email}</strong>
                                <span style={{ color: MUTED, fontSize: 12.5 }}>
                                  {planLabel(u.plan)} · +{u.extraBranches} branch{u.extraBranches === 1 ? '' : 'es'} · +{u.extraUsers} user{u.extraUsers === 1 ? '' : 's'}
                                </span>
                              </span>
                              <strong>₹{(u.extraBranches * ADDON_BRANCH_INR + u.extraUsers * ADDON_USER_INR).toLocaleString('en-IN')}/mo</strong>
                            </button>
                          ))}
                          <p style={{ color: MUTED, fontSize: 13.5, margin: '12px 0 0' }}>
                            Estimated add-on MRR: <strong style={{ color: INK }}>₹{Math.round(phase4.addonMrr).toLocaleString('en-IN')}</strong>
                          </p>
                        </>
                      )}
                    </div>
                  </section>

                  <section className="sa-card" style={{ marginBottom: 16 }}>
                    <CardHead ic={I.wallet} bg={C.successBg} color={C.successInk}
                      title={`Payments${payments.length ? ` · ${payments.length}` : ''}`}
                      desc="Razorpay payments recorded for Swalekhani accounts, newest first. Test payments are labelled and excluded from Collected above. Detection: explicit test marker if present, else amount below ₹49 (cheapest real item, e.g. ₹1 test) — a test payment at a real price with no marker cannot be told apart from a real payment, so it is never guessed." />
                    {!paymentsReady ? (
                      <p style={{ color: MUTED, fontSize: 14, margin: 0 }}>
                        Not set up yet — the cd_payments table does not exist. Run the payments
                        migration in Supabase and payments will appear here automatically.
                      </p>
                    ) : payments.length === 0 ? (
                      <p style={{ color: MUTED, fontSize: 14, margin: 0 }}>
                        No payments recorded yet. The first successful Razorpay payment will land here.
                      </p>
                    ) : (
                      <>
                        <div className="sa-table-wrap">
                          <table className="sa-table" style={{ minWidth: 760 }}>
                            <thead>
                              <tr><th>Date</th><th>Customer</th><th>Plan</th><th>Amount</th><th>Status</th><th>Method</th><th>Payment ID</th></tr>
                            </thead>
                            <tbody>
                              {payments.slice(0, paymentsShown).map((r, i) => (
                                <tr key={String(r.id ?? i)}>
                                  <td style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(r.paid_at ?? r.created_at)}</td>
                                  <td style={{ overflowWrap: 'anywhere' }}>{rowEmail(r)}</td>
                                  <td>{rowPlan(r)}</td>
                                  <td><strong>{inrText(r)}</strong>
                                    {testMark(r) && (
                                      <span className="sa-pill info" style={{ marginLeft: 6 }}
                                        title={testMark(r) === 'marked' ? 'Marked as a test payment in the record' : 'Likely test: amount is below the cheapest real item (₹49)'}>
                                        {testMark(r) === 'marked' ? 'Test' : 'Likely test'}
                                      </span>
                                    )}
                                  </td>
                                  <td><span className={`sa-pill ${statusPill(String(r.status || ''))}`}>{String(r.status || '—').replace(/_/g, ' ')}</span></td>
                                  <td>{String(r.method || r.payment_method || '—')}</td>
                                  <td style={{ overflowWrap: 'anywhere', color: MUTED, fontSize: 12.5 }}>
                                    {String(r.razorpay_payment_id || r.payment_id || r.razorpay_id || '—')}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <Pager shown={paymentsShown} total={payments.length}
                          onMore={() => setPaymentsShown((n) => n + PAGE_SIZE)} />
                      </>
                    )}
                  </section>

                  <section className="sa-card">
                    <CardHead ic={I.refresh} bg={C.infoBg} color={C.infoInk}
                      title={`Subscriptions${subscriptions.length ? ` · ${subscriptions.length}` : ''}`}
                      desc="Recurring Razorpay subscriptions. Cancelling honours the period already paid for." />
                    {!subscriptionsReady ? (
                      <p style={{ color: MUTED, fontSize: 14, margin: 0 }}>
                        Not set up yet — the cd_subscriptions table does not exist. Run the payments
                        migration in Supabase and subscriptions will appear here automatically.
                      </p>
                    ) : subscriptions.length === 0 ? (
                      <p style={{ color: MUTED, fontSize: 14, margin: 0 }}>
                        No subscriptions yet. When a customer subscribes to a paid plan, it will appear here.
                      </p>
                    ) : (
                      <>
                        <div className="sa-table-wrap">
                          <table className="sa-table" style={{ minWidth: 820 }}>
                            <thead>
                              <tr><th>Customer</th><th>Plan</th><th>Amount</th><th>Status</th><th>Next charge / period end</th><th>Subscription ID</th><th>Action</th></tr>
                            </thead>
                            <tbody>
                              {subscriptions.slice(0, subscriptionsShown).map((r, i) => {
                                const status = String(r.status || '');
                                const cancellable = !['cancelled', 'canceled', 'completed', 'expired']
                                  .includes(status.toLowerCase());
                                const subId = String(r.id || r.razorpay_subscription_id || '');
                                return (
                                  <tr key={String(r.id ?? i)}>
                                    <td style={{ overflowWrap: 'anywhere' }}>{rowEmail(r)}</td>
                                    <td>{rowPlan(r)}
                                      {(Number(r.extra_branches || 0) > 0 || Number(r.extra_users || 0) > 0) && (
                                        <span style={{ display: 'block', color: MUTED, fontSize: 12 }}>
                                          +{Number(r.extra_branches || 0)} branches · +{Number(r.extra_users || 0)} users
                                        </span>
                                      )}
                                    </td>
                                    <td><strong>{inrText(r)}</strong></td>
                                    <td>
                                      <span className={`sa-pill ${statusPill(status)}`}>{status.replace(/_/g, ' ') || '—'}</span>
                                      {Boolean(r.cancel_at_period_end ?? r.cancel_at_cycle_end) && cancellable && (
                                        <span className="sa-pill wait" style={{ marginLeft: 6 }}>cancels at period end</span>
                                      )}
                                    </td>
                                    <td style={{ whiteSpace: 'nowrap' }}>{fmtDate(nextCharge(r))}</td>
                                    <td style={{ overflowWrap: 'anywhere', color: MUTED, fontSize: 12.5 }}>
                                      {String(r.razorpay_subscription_id || r.subscription_id || '—')}
                                    </td>
                                    <td>
                                      {cancellable && subId ? (
                                        <button type="button" className="sa-btn sa-btn-ghost"
                                          style={{ padding: '7px 13px', fontSize: 12.5, color: C.dangerInk, borderColor: '#fecaca' }}
                                          disabled={busy === `cancel-sub-${subId}`}
                                          onClick={() => askConfirm('Cancel this subscription?',
                                            `${rowEmail(r)} (${rowPlan(r)}) will keep access until the end of the current paid period, then the subscription stops. This is sent to Razorpay.`,
                                            'Cancel subscription', true,
                                            () => act({ action: 'cancel-subscription', subscriptionId: subId }, `cancel-sub-${subId}`))}>
                                          Cancel
                                        </button>
                                      ) : (
                                        <span style={{ color: MUTED, fontSize: 12.5 }}>—</span>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                        <Pager shown={subscriptionsShown} total={subscriptions.length}
                          onMore={() => setSubscriptionsShown((n) => n + PAGE_SIZE)} />
                      </>
                    )}
                  </section>
                </>
              );
            })()}

            {section === 'audit' && phase4 && (() => {
              const sevItems: [string, number, string][] = [
                ['High', phase4.severityCounts.high, '#dc2626'],
                ['Medium', phase4.severityCounts.medium, '#d97706'],
                ['Low', phase4.severityCounts.low, '#0369a1'],
              ];
              const sevTotal = sevItems.reduce((a, [, v]) => a + v, 0);
              let sevAcc = 0;
              const sevStops = sevTotal > 0
                ? sevItems.filter(([, v]) => v > 0).map(([, v, colour]) => {
                    const from = (sevAcc / sevTotal) * 360;
                    sevAcc += v;
                    return `${colour} ${from.toFixed(1)}deg ${((sevAcc / sevTotal) * 360).toFixed(1)}deg`;
                  }).join(',')
                : '#bbf7d0 0deg 360deg';
              const auditRows = (data.auditLog ?? []).slice(0, 15);
              const doneCount = phase4.recommendedActions
                .filter((a) => auditChecks.has(a.action)).length;
              return (
                <>
                  <section className="sa-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(230px,100%),1fr))', marginBottom: 16 }}>
                    <StatCard ic={I.shieldStar}
                      bg={phase4.riskScore >= 85 ? C.successBg : phase4.riskScore >= 60 ? C.warningBg : C.dangerBg}
                      color={phase4.riskScore >= 85 ? C.successInk : phase4.riskScore >= 60 ? C.warningInk : C.dangerInk}
                      label="Risk score"
                      value={`${phase4.riskScore} / 100`}
                      sub={`${phase4.riskLabel} · −18 high, −8 medium, −3 low`} />
                    <StatCard ic={I.alert} bg={C.dangerBg} color={C.dangerInk} label="High-severity findings"
                      value={<CountUp value={phase4.severityCounts.high} />}
                      sub={`${phase4.findings.length} findings in all`} />
                    <StatCard ic={I.users} bg={C.infoBg} color={C.infoInk} label="Accounts with findings"
                      value={<CountUp value={phase4.userRisk.length} />}
                      sub={`of ${users.length} accounts loaded`} />
                    <StatCard ic={I.badge} bg={C.tealBg} color={C.tealInk} label="Change requests waiting"
                      value={<CountUp value={phase4.pendingChanges} />}
                      sub="Locked-profile edits needing your OK"
                      onOpen={phase4.pendingChanges > 0
                        ? () => { setSection('approvals'); setApprovalFilter('changes'); }
                        : undefined} />
                  </section>

                  <section className="sa-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(330px,100%),1fr))', alignItems: 'start' }}>
                    <div className="sa-card">
                      <CardHead ic={I.gauge} bg={C.warningBg} color={C.warningInk}
                        title="Risk at a glance"
                        desc="Findings by severity. The score is a sorting aid — review each finding manually."
                        action={(
                          <button className="sa-btn sa-btn-ghost" style={{ padding: '8px 14px' }}
                            onClick={() => printReport('audit')}>
                            {I.download} Audit PDF
                          </button>
                        )} />
                      <div className="sa-donut-wrap">
                        <div className="sa-donut" role="img"
                          aria-label={`Findings by severity: ${phase4.severityCounts.high} high, ${phase4.severityCounts.medium} medium, ${phase4.severityCounts.low} low`}
                          style={{ background: `conic-gradient(${sevStops})` }}>
                          <div className="sa-donut-centre">
                            <b>{phase4.findings.length}</b>
                            <span>Findings</span>
                          </div>
                        </div>
                        <div className="sa-legend">
                          {sevItems.map(([label, count, colour]) => (
                            <div key={label} className="sa-legend-row">
                              <i style={{ background: colour }} />
                              <span>{label} severity</span>
                              <strong>{count}</strong>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div style={{ marginTop: 20 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 7 }}>
                          <span style={{ color: MUTED, fontWeight: 700 }}>Risk score</span>
                          <strong>{phase4.riskScore} / 100 · {phase4.riskLabel}</strong>
                        </div>
                        <div className="sa-risk-meter" role="img" aria-label={`Risk score ${phase4.riskScore} of 100, ${phase4.riskLabel}`}>
                          <span style={{
                            width: `${phase4.riskScore}%`,
                            background: phase4.riskScore >= 85
                              ? 'linear-gradient(90deg,#22c55e,#15803d)'
                              : phase4.riskScore >= 60
                                ? 'linear-gradient(90deg,#f59e0b,#d97706)'
                                : 'linear-gradient(90deg,#f87171,#dc2626)',
                          }} />
                        </div>
                        <p style={{ color: MUTED, fontSize: 12.5, margin: '9px 0 0', lineHeight: 1.55 }}>
                          Starts at 100, loses 18 per high finding, 8 per medium, 3 per low (floor 5).
                          Rule-based and transparent — nothing is faked.
                        </p>
                      </div>
                    </div>

                    <div className="sa-card">
                      <CardHead ic={I.checkCircle} bg={C.tealBg} color={C.tealInk}
                        title="Recommended actions"
                        desc={phase4.recommendedActions.length
                          ? `${doneCount} of ${phase4.recommendedActions.length} ticked. Ticks are saved on this device/browser only — there is no server record of them.`
                          : 'Nothing to do right now.'} />
                      {phase4.recommendedActions.length === 0 ? (
                        <div className="sa-allclear" style={{ marginTop: 0 }}>
                          <span style={{ display: 'inline-flex' }}>{I.check}</span>
                          <span>No findings, no actions. Usage, dues and logins all look normal.</span>
                        </div>
                      ) : phase4.recommendedActions.map((a) => (
                        <label key={a.action}
                          className={`sa-check-row${auditChecks.has(a.action) ? ' done' : ''}`}>
                          <input type="checkbox" checked={auditChecks.has(a.action)}
                            onChange={() => toggleAuditCheck(a.action)} />
                          <span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                            {a.action}
                            {a.count > 1 && (
                              <span style={{ color: MUTED }}> ({a.count} findings)</span>
                            )}
                          </span>
                          <span className={`sa-pill ${a.severity === 'high' ? 'bad' : a.severity === 'medium' ? 'wait' : 'info'}`}
                            style={{ flex: 'none' }}>
                            {a.severity}
                          </span>
                        </label>
                      ))}
                      {phase4.pendingChanges > 0 && (
                        <button className="sa-btn sa-btn-outline" style={{ marginTop: 14 }}
                          onClick={() => { setSection('approvals'); setApprovalFilter('changes'); }}>
                          {I.badge} Review {phase4.pendingChanges} change request{phase4.pendingChanges === 1 ? '' : 's'}
                        </button>
                      )}
                    </div>
                  </section>

                  <section className="sa-card" style={{ marginTop: 16 }}>
                    <CardHead ic={I.shieldStar} bg={C.warningBg} color={C.warningInk}
                      title={`Findings by severity · ${phase4.findings.length}`}
                      desc="Usage spikes, limit abuse, overdue dues, dormant paid users, login variety, outward numbers." />
                    {phase4.findings.length === 0 ? (
                      <div className="sa-allclear" style={{ marginTop: 0 }}>
                        <span style={{ display: 'inline-flex' }}>{I.check}</span>
                        <span>No findings. Usage, dues and logins all look normal.</span>
                      </div>
                    ) : ([
                      ['high', 'High — act first'],
                      ['medium', 'Medium — review soon'],
                      ['low', 'Low — keep an eye'],
                    ] as const).map(([sev, label]) => {
                      const group = phase4.findings.filter((f) => f.severity === sev);
                      if (group.length === 0) return null;
                      return (
                        <div key={sev}>
                          <div className="sa-sev-head">
                            <h3>{label}</h3>
                            <span className={`sa-pill ${sev === 'high' ? 'bad' : sev === 'medium' ? 'wait' : 'info'}`}>
                              {group.length}
                            </span>
                          </div>
                          {group.map((f) => (
                            <div key={f.key} className="sa-finding">
                              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                                <span className={`sa-pill ${f.severity === 'high' ? 'bad' : f.severity === 'medium' ? 'wait' : 'info'}`}>
                                  {f.severity}
                                </span>
                                <strong style={{ fontSize: 14.5, overflowWrap: 'anywhere' }}>{f.title}</strong>
                              </div>
                              <p>{f.detail}</p>
                              <p className="sa-finding-action">{f.action}</p>
                              {f.userId && (
                                <button className="sa-btn sa-btn-ghost" style={{ marginTop: 10, padding: '7px 14px', fontSize: 12.5 }}
                                  onClick={() => setDrawerUserId(f.userId!)}>
                                  {I.eye} Review user
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      );
                    })}
                  </section>

                  <section className="sa-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(330px,100%),1fr))', marginTop: 16, alignItems: 'start' }}>
                    <div className="sa-card">
                      <CardHead ic={I.users} bg={C.dangerBg} color={C.dangerInk}
                        title="User risk table"
                        desc="Accounts carrying findings, highest risk points first." />
                      {phase4.userRisk.length === 0 ? (
                        <p style={{ color: MUTED, fontSize: 14, margin: 0 }}>
                          No account carries a finding right now.
                        </p>
                      ) : (
                        <div className="sa-table-wrap">
                          <table className="sa-table" style={{ minWidth: 560 }}>
                            <thead>
                              <tr><th>Account</th><th>Risk points</th><th>Findings</th><th>Top issue</th><th /></tr>
                            </thead>
                            <tbody>
                              {phase4.userRisk.map((r) => (
                                <tr key={r.userId}>
                                  <td style={{ overflowWrap: 'anywhere' }}>
                                    <strong>{r.email}</strong>
                                    <span style={{ display: 'block', marginTop: 4 }}>
                                      <span className={`sa-pill ${r.worst === 'high' ? 'bad' : r.worst === 'medium' ? 'wait' : 'info'}`}>
                                        worst: {r.worst}
                                      </span>
                                    </span>
                                  </td>
                                  <td>
                                    <strong>{r.score}</strong>
                                    <span className="sa-bar-track" style={{ display: 'block', marginTop: 6, minWidth: 70 }}>
                                      <span className="sa-bar-fill" style={{
                                        width: `${Math.min(100, (r.score / Math.max(1, phase4.userRisk[0].score)) * 100)}%`,
                                        background: r.worst === 'high' ? '#dc2626' : r.worst === 'medium' ? '#d97706' : '#0369a1',
                                      }} />
                                    </span>
                                  </td>
                                  <td>{r.count}</td>
                                  <td style={{ overflowWrap: 'anywhere' }}>{r.top}</td>
                                  <td>
                                    <button className="sa-btn sa-btn-ghost" style={{ padding: '7px 13px', fontSize: 12.5 }}
                                      onClick={() => setDrawerUserId(r.userId)}>
                                      {I.eye} Review
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    <div className="sa-card">
                      <CardHead ic={I.history} bg={C.infoBg} color={C.infoInk}
                        title="Recent audit log"
                        desc="Who changed what, newest first."
                        action={(
                          <button className="sa-btn sa-btn-ghost" style={{ padding: '8px 14px' }}
                            onClick={() => printReport('audit')}>
                            {I.download} Audit PDF
                          </button>
                        )} />
                      {auditRows.length === 0 ? (
                        <p style={{ color: MUTED, fontSize: 14, margin: 0 }}>No audit entries recorded yet.</p>
                      ) : auditRows.map((a, i) => (
                        <div key={String(a.id ?? i)} className="sa-audit-log-row">
                          <span className="sa-stat-ic" style={{ background: C.infoBg, color: C.infoInk, width: 36, height: 36, borderRadius: 11 }}>
                            {I.history}
                          </span>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <strong style={{ display: 'block', overflowWrap: 'anywhere', fontSize: 13.5 }}>
                              {humanAuditAction(a)}
                            </strong>
                            <span style={{ color: MUTED, fontSize: 12.5, overflowWrap: 'anywhere' }}>
                              {users.find((u) => u.id === a.owner_id)?.email || 'unknown account'}
                              {a.actor_email ? ` · by ${String(a.actor_email)}` : ''}
                            </span>
                          </div>
                          <span style={{ color: MUTED, fontSize: 12.5, whiteSpace: 'nowrap' }}>
                            {fmtDateTime(a.created_at)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>
                </>
              );
            })()}

            {section === 'users' && (
              <>
                <section className="sa-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(210px,100%),1fr))', marginBottom: 16 }}>
                  <StatCard ic={I.users} bg="var(--sa-accent-soft)" color={C.accentInk} label="Total accounts"
                    value={<CountUp value={users.length} />}
                    sub={`${users.filter((u) => u.plan === 'free').length} free · ${users.filter((u) => u.plan !== 'free').length} paid`} />
                  <StatCard ic={I.crown} bg={C.warningBg} color={C.warningInk} label="On paid plans"
                    value={<CountUp value={users.filter((u) => u.plan !== 'free').length} />}
                    sub={`${users.filter((u) => u.plan === 'pro').length} Pro · ${users.filter((u) => u.plan === 'business').length} Business · ${users.filter((u) => u.plan === 'multi_branch').length} Multi-Branch`} />
                  <StatCard ic={I.send} bg={C.tealBg} color={C.tealInk} label="Emails sent — all accounts (loaded)"
                    value={<CountUp value={stats.sent} />}
                    sub={`${stats.health}% delivery (sent ÷ sent+failed) · ${stats.failed} failed${stats.emailOther ? ` · ${stats.emailOther} other` : ''} · ${stats.emailTotal} rows`} />
                  <StatCard ic={I.ban} bg={C.dangerBg} color={C.dangerInk} label="Suspended accounts"
                    value={<CountUp value={users.filter((u) => u.suspended).length} />}
                    sub="Cannot sign in until reactivated" />
                </section>
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', marginBottom: 16 }}>
                  <label className="sa-search">
                    {I.search}
                    <input value={search} onChange={(e) => { setSearch(e.target.value); setUsersShown(PAGE_SIZE); }}
                      placeholder="Search users…" title="Search email, name, organisation, sender profile" aria-label="Search users by email, name, organisation or sender profile" />
                  </label>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {(['all', 'free', 'pro', 'business', 'multi_branch', 'custom'] as const).map((p) => (
                      <button key={p} className={`sa-chip${planFilter === p ? ' on' : ''}`}
                        onClick={() => { setPlanFilter(p); setUsersShown(PAGE_SIZE); }}>
                        {p === 'all' ? `All (${users.length})` : `${planLabel(p)} (${users.filter((u) => u.plan === p).length})`}
                      </button>
                    ))}
                    <button className="sa-btn sa-btn-ghost" onClick={exportUsersCsv}>
                      {I.download} Export CSV
                    </button>
                  </div>
                </div>
                {shownUsers.length === 0 ? (
                  <section className="sa-card sa-empty">
                    <BrandLogo size={76} />
                    <p style={{ color: MUTED, margin: '10px 0 0' }}>No users match this search.</p>
                  </section>
                ) : (
                  <div className="sa-user-grid">
                    {shownUsers.slice(0, usersShown).map((u) => (
                      <article key={u.id} className="sa-user-card" onClick={() => setDrawerUserId(u.id)}
                        aria-label={`Open ${u.email}`}>
                        <div style={{ display: 'flex', gap: 12, alignItems: 'center', minWidth: 0 }}>
                          <Avatar photo={u.photo} label={u.name || u.email} size={52} round={26} />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <strong style={{ display: 'block', overflowWrap: 'anywhere', fontSize: 15 }}>
                              {u.name || u.email}
                            </strong>
                            <span style={{ color: MUTED, fontSize: 12.5, overflowWrap: 'anywhere' }}>
                              {u.name ? u.email : 'No name set'}
                              {u.organisation ? ` · ${u.organisation}` : ''}
                            </span>
                          </div>
                          <span className="sa-plan" style={planPillStyle(u.plan)}>{planLabel(u.plan)}</span>
                        </div>
                        {u.suspended && <span className="sa-pill bad" style={{ alignSelf: 'flex-start' }}>suspended — cannot sign in</span>}
                        <div className="sa-user-stats">
                          <div><b>{u.sent}</b><span>Sent</span></div>
                          <div><b>{u.campaigns}</b><span>Campaigns</span></div>
                          <div><b>{u.people.toLocaleString('en-IN')}</b><span>People</span></div>
                          <div><b>{u.databases}</b><span>Databases</span></div>
                        </div>
                        <p style={{ color: MUTED, fontSize: 12.5, margin: 0 }}>
                          Joined {fmtDate(u.created)} · Last login {fmtDate(u.lastLogin)}
                          {u.failed ? <> · <span style={{ color: C.dangerInk }}>{u.failed} failed emails</span></> : null}
                        </p>
                        <div className="sa-user-actions" onClick={(e) => e.stopPropagation()}>
                          <button className="sa-btn sa-btn-outline" onClick={() => setDrawerUserId(u.id)}>
                            {I.eye} Open
                          </button>
                          <button type="button" className="sa-btn sa-btn-ghost" onClick={() => setEmailUser({ id: u.id, email: u.email, name: u.name })}>{I.mail} Email</button>
                          {u.profile.phone && (
                            <a className="sa-btn sa-btn-ghost" target="_blank" rel="noreferrer"
                              href={`https://wa.me/${(() => { const d = u.profile.phone.replace(/\D/g, ''); return d.length === 10 ? `91${d}` : d; })()}`}>
                              {I.chat} WhatsApp
                            </a>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
                <Pager shown={usersShown} total={shownUsers.length}
                  onMore={() => setUsersShown((n) => n + PAGE_SIZE)}
                  capNote={data.totals?.profiles != null && data.totals.profiles > data.profiles.length
                    ? `server loaded the newest ${data.profiles.length} of ${data.totals.profiles.toLocaleString('en-IN')} profiles — older accounts are not in this panel yet`
                    : data.authUsers.length >= (data.caps?.authUsers ?? 500)
                      ? `server loads at most ${data.caps?.authUsers ?? 500} accounts — there may be more`
                      : undefined} />
                <p style={{ color: MUTED, fontSize: 13, marginTop: 12 }}>
                  Sorted by recent activity. Click any account to see everything about it — profiles, databases, campaigns,
                  tickets, templates, login history — and to edit, suspend or delete its data.
                </p>
              </>
            )}

            {section === 'approvals' && (() => {
              const pending = data.tickets
                .filter((t) => t.status === 'open' || t.status === 'answered')
                .sort((a, b) => new Date(String(b.created_at)).getTime() - new Date(String(a.created_at)).getTime());
              // Definitions (approvalCounts): decided = approved +
              // rejected; finished = decided + closed (+ legacy).
              const counts = approvalCounts(data.tickets, data.changeRequests);
              const decided = data.tickets
                .filter((t) => t.status !== 'open' && t.status !== 'answered')
                .sort((a, b) => new Date(String(b.updated_at || b.created_at)).getTime() -
                  new Date(String(a.updated_at || a.created_at)).getTime());
              const requestedPlan = (t: Row) => parsePlanRequest(t)?.planId ?? null;
              const isCustomTicket = (t: Row) =>
                /custom|postpaid|contract/i.test(String(t.category || '')) ||
                /^custom plan/i.test(String(t.subject || ''));
              const categoryLabel = (t: Row) => {
                const info = parsePlanRequest(t);
                if (info) return `Plan upgrade${info.months ? ` · ${info.months} mo` : ''}`;
                if (isCustomTicket(t)) return 'Custom plan';
                return String(t.category).replace(/-/g, ' ');
              };
              const pendingChanges = (data.changeRequests ?? [])
                .filter((r) => String(r.status) === 'pending')
                .sort((a, b) => new Date(String(b.created_at)).getTime() - new Date(String(a.created_at)).getTime());
              /* Phase 7: priority + attachments (tolerant pre-migration:
                 priority defaults 'normal', attachments []). */
              const prioOf = (t: Row) =>
                ['low', 'normal', 'high', 'urgent'].includes(String(t.priority))
                  ? String(t.priority) : 'normal';
              const prioRank: Record<string, number> = { urgent: 0, high: 1, normal: 2, low: 3 };
              const prioPill = (t: Row) =>
                prioOf(t) === 'urgent' ? 'bad' : prioOf(t) === 'high' ? 'wait'
                  : prioOf(t) === 'low' ? 'info' : 'neutral';
              const attachmentsFor = (t: Row) =>
                (data.ticketAttachments ?? []).filter((a) => String(a.ticket_id) === String(t.id));
              const renderAttachments = (list: Row[]) => list.length === 0 ? null : (
                <div style={{ display: 'grid', gap: 7, marginTop: 9 }}>
                  {list.map((a) => {
                    const href = a.data_base64
                      ? `data:${String(a.mime_type)};base64,${String(a.data_base64)}` : '';
                    const kb = Math.max(1, Math.round(Number(a.size_bytes || 0) / 1024));
                    return (
                      <div key={String(a.id)} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', background: 'var(--sa-surface)', border: `1px solid ${C.borderSoft}`, borderRadius: 12, padding: '8px 10px', color: INK }}>
                        {href && String(a.mime_type).startsWith('image/') ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={href} alt={String(a.file_name)} style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 9, flexShrink: 0 }} />
                        ) : (
                          <span className="sa-pill bad" style={{ flexShrink: 0 }}>PDF</span>
                        )}
                        <span style={{ flex: 1, minWidth: 'min(140px, 100%)' }}>
                          <strong style={{ display: 'block', fontSize: 13, overflowWrap: 'anywhere' }}>{String(a.file_name)}</strong>
                          <span style={{ color: MUTED, fontSize: 12 }}>
                            {kb} KB{a.data_omitted ? ' · too many attachments loaded — ask client to re-send if needed' : ''}
                          </span>
                        </span>
                        {href && (
                          <a href={href} download={String(a.file_name)} className="sa-btn sa-btn-ghost"
                            style={{ textDecoration: 'none', minHeight: 40 }}>
                            Download
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
              const visiblePending = pending.filter((t) => {
                if (approvalStatus === 'open' && t.status !== 'open') return false;
                if (approvalStatus === 'answered' && t.status !== 'answered') return false;
                if (approvalStatus === 'decided') return false;
                const isPlan = Boolean(parsePlanRequest(t));
                const isCustom = isCustomTicket(t);
                if (approvalPriority !== 'all' && prioOf(t) !== approvalPriority) return false;
                if (approvalFilter === 'plan' && !isPlan) return false;
                if (approvalFilter === 'custom' && !isCustom) return false;
                if (approvalFilter === 'changes') return false;
                if (approvalFilter === 'support' && (isPlan || isCustom)) return false;
                const q = approvalQuery.trim().toLowerCase();
                if (!q) return true;
                const user = users.find((u) => u.id === t.user_id);
                return `${t.subject} ${t.message} ${user?.email ?? ''} ${categoryLabel(t)} ${prioOf(t)}`
                  .toLowerCase()
                  .includes(q);
              }).sort((a, b) => approvalUrgentFirst
                ? prioRank[prioOf(a)] - prioRank[prioOf(b)] ||
                  new Date(String(b.created_at)).getTime() - new Date(String(a.created_at)).getTime()
                : 0);
              const visibleChanges = pendingChanges.filter((r) => {
                const q = approvalQuery.trim().toLowerCase();
                if (!q) return true;
                const owner = users.find((u) => u.id === r.owner_id);
                return `${r.field} ${r.old_value} ${r.new_value} ${r.reason} ${owner?.email ?? ''} ${r.requested_by_email}`
                  .toLowerCase().includes(q);
              });
              const ageDays = (t: Row) =>
                Math.floor((Date.now() - new Date(String(t.created_at)).getTime()) / 86400000);
              const toggleSelect = (id: string) =>
                setSelectedTickets((prev) => {
                  const next = new Set(prev);
                  if (next.has(id)) next.delete(id); else next.add(id);
                  return next;
                });
              const bulk = (status: 'approved' | 'rejected') => {
                const ids = [...selectedTickets];
                askConfirm(
                  `${status === 'approved' ? 'Approve' : 'Reject'} ${ids.length} request${ids.length > 1 ? 's' : ''}?`,
                  status === 'approved'
                    ? 'Plan-upgrade requests in this batch will upgrade those users automatically.'
                    : 'These requests will be marked rejected. Users keep their current plan.',
                  status === 'approved' ? 'Approve all' : 'Reject all',
                  status === 'rejected',
                  async () => {
                    await act({ action: 'bulk-ticket-status', ticketIds: ids, status }, 'bulk');
                    setSelectedTickets(new Set());
                  }
                );
              };
              const threadFor = (t: Row) => messagesByTicket.get(String(t.id)) ?? [];
              const lastSender = (t: Row) => {
                const msgs = threadFor(t);
                return msgs.length ? String(msgs[msgs.length - 1].sender_type) : '';
              };
              /* ── AI suggestion + loss analysis (rule-based, transparent) ──
                 Per pending change / plan / custom request: recommendation,
                 confidence, reasons, and ₹ exposure both ways, computed
                 only from loaded plan + usage data. Never auto-acts —
                 Approve/Reject buttons below stay the admin's decision.
                 Loss if approved  = remaining letter-credit value
                   + unpaid postpaid/contract dues + over-limit usage value
                   (plan upgrade: one month price at risk until payment
                   is confirmed, since approval is manual).
                 Loss if rejected  = plan MRR at churn risk (Free: likely
                   upgrade value when usage is already heavy). */
              const analyseRequest = (
                userId: unknown,
                kind: 'change' | 'plan' | 'custom',
                req?: Row,
                wantPlan?: string | null,
              ) => {
                const user = users.find((u) => u.id === userId);
                if (!user) return null;
                const now = Date.now();
                const day = 86400000;
                const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
                const prevStart = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1).getTime();
                const plan = CD_PLANS.find((p) => p.id === user.plan) ?? CD_PLANS[0];
                const ratePaise = user.letterRatePaise > 0 ? user.letterRatePaise : plan.extraLetterPaise;
                const rate = ratePaise / 100; // ₹ per letter
                const isLetterEv = (u: Row) => u.event_type === 'letters_printed' || u.event_type === 'letters_downloaded';
                const myUsage = data.usage.filter((u) => u.user_id === user.id && isLetterEv(u));
                const lettersBetween = (from: number, to = Infinity) => myUsage
                  .filter((u) => { const t = new Date(String(u.created_at)).getTime(); return t >= from && t < to; })
                  .reduce((a, u) => a + Math.max(0, Number(u.count) || 0), 0);
                const lettersMonth = lettersBetween(monthStart);
                const lettersPrev = lettersBetween(prevStart, monthStart);
                const lettersAll = lettersBetween(0);
                const includedRaw = includedLettersFor(user.plan, user.customLettersPerMonth);
                const unlimitedPrint = includedRaw === null;
                const included = unlimitedPrint ? 0 : includedRaw;
                const emailedMonth = data.usage
                  .filter((u) => u.user_id === user.id && u.event_type === 'emails_sent' &&
                    new Date(String(u.created_at)).getTime() >= monthStart)
                  .reduce((a, u) => a + Math.max(0, Number(u.count) || 0), 0);
                const usedThisMonth = lettersMonth + emailedMonth;
                const balance = unlimitedPrint ? 0
                  : Math.max(0, included + user.letterCredits - usedThisMonth);
                const remainingValue = unlimitedPrint ? 0 : Math.max(0, balance) * rate;
                const usedValue = lettersMonth * rate;
                const overLetters = unlimitedPrint ? 0
                  : Math.max(0, usedThisMonth - included - user.letterCredits);
                const overLetterValue = overLetters * rate;
                const monthlyPrice = user.plan === 'custom'
                  ? Math.round(rate * (user.customLettersPerMonth || lettersMonth))
                  : (planPriceInr(user.plan) ?? plan.priceInr)
                    + user.extraBranches * ADDON_BRANCH_INR + user.extraUsers * ADDON_USER_INR;
                const isPostpaid = user.billingType === 'postpaid' || user.billingType === 'contract';
                const dues = isPostpaid ? lettersMonth * rate : 0;
                const overdue = Boolean(isPostpaid && user.paymentDueDate &&
                  new Date(String(user.paymentDueDate)).getTime() < now);
                const expired = Boolean(user.planExpiresAt && user.plan !== 'free' &&
                  new Date(String(user.planExpiresAt)).getTime() < now);
                const profileRow = data.profiles.find((p) => p.id === user.id) || {};
                const planStart = profileRow.plan_started_at || user.created;
                const daysOnPlan = planStart
                  ? Math.max(0, Math.floor((now - new Date(String(planStart)).getTime()) / day)) : 0;
                const accountAge = user.created
                  ? Math.max(0, Math.floor((now - new Date(String(user.created)).getTime()) / day)) : 0;
                const dbLimit = user.customDatabases > 0 ? user.customDatabases : plan.databases;
                const peopleLimit = (user.customPeoplePerDb > 0 ? user.customPeoplePerDb : plan.peoplePerDb) * dbLimit;
                const profilesUsed = data.commProfiles.filter((c) => c.user_id === user.id).length;
                const profileLimit = plan.senderProfiles; // 0 = unlimited
                const teamLimit = plan.teamUsers;
                const overDb = Math.max(0, user.databases - dbLimit);
                const overPeople = Math.max(0, user.people - peopleLimit);
                const overProfiles = profileLimit > 0 ? Math.max(0, profilesUsed - profileLimit) : 0;
                const overTeam = Math.max(0, user.teamCount - teamLimit);
                /* Over-limit usage valued at plan price share per unit. */
                const overLimitValue = overLetterValue
                  + (dbLimit > 0 ? overDb * (monthlyPrice / dbLimit) : 0)
                  + (profileLimit > 0 ? overProfiles * (monthlyPrice / profileLimit) : 0)
                  + (teamLimit > 0 ? overTeam * (monthlyPrice / teamLimit) : 0);
                const spike = lettersMonth >= 50 && lettersPrev > 0 && lettersMonth >= lettersPrev * 3;
                const profileEdits = (data.auditLog ?? []).filter((a) =>
                  a.owner_id === user.id && now - new Date(String(a.created_at)).getTime() < 30 * day &&
                  /profile|comm|letterhead|address/i.test(`${String(a.action)} ${String(a.target_type)}`)).length;
                const pastChanges = (data.changeRequests ?? []).filter((r) =>
                  r.owner_id === user.id && String(r.id) !== String(req?.id ?? '')).length;
                const outwardNums = data.campaigns
                  .filter((c) => c.user_id === user.id)
                  .map((c) => Number(c.outward_no ?? c.outward_number ?? c.outward_next))
                  .filter((n) => Number.isFinite(n) && n > 0)
                  .sort((a, b) => a - b);
                const outwardDupes = outwardNums.filter((n, i) => i > 0 && n === outwardNums[i - 1]).length;
                const outwardGaps = outwardNums.length > 1
                  ? (outwardNums[outwardNums.length - 1] - outwardNums[0] + 1) - new Set(outwardNums).size : 0;
                const identityField = kind === 'change' &&
                  /organisation|organization|address|designation|name|header|footer|logo/i.test(String(req?.field ?? ''));
                const requesterNotOwner = kind === 'change' && Boolean(req?.requested_by_email) &&
                  String(req?.requested_by_email).toLowerCase() !== user.email.toLowerCase();

                let lossApprove = remainingValue + (overdue ? dues : 0) + overLimitValue;
                let approveLabel = 'Exposure if approved';
                if (kind === 'plan' && wantPlan) {
                  const target = CD_PLANS.find((p) => p.id === wantPlan);
                  lossApprove = (planPriceInr(wantPlan) ?? target?.priceInr ?? 0) + (overdue ? dues : 0) + overLimitValue;
                  approveLabel = 'At risk if approved unpaid';
                } else if (kind === 'custom') {
                  lossApprove = Math.max(monthlyPrice, dues) + overLimitValue;
                  approveLabel = 'Monthly value at risk';
                }
                const heavyFree = user.plan === 'free' &&
                  (lettersAll >= 20 || user.people >= 40 || user.databases >= 1 && user.campaigns >= 3);
                const lossReject = monthlyPrice > 0 ? monthlyPrice : heavyFree ? 499 : 0;

                let score = 0;
                const reasons: { tone: 'bad' | 'warn' | 'good'; text: string }[] = [];
                const add = (pts: number, tone: 'bad' | 'warn' | 'good', text: string) => {
                  score += pts; reasons.push({ tone, text });
                };
                if (user.suspended) add(40, 'bad', 'Account is suspended — do not approve anything until that is resolved.');
                if (overdue) add(30, 'bad', `Payment overdue — about ₹${Math.round(dues).toLocaleString('en-IN')} dues this month (${user.billingType}). Collect first.`);
                if (expired) add(20, 'bad', `Plan expired ${fmtDate(user.planExpiresAt)} but limits still active.`);
                if (overLetters > 0) add(25, 'bad', `${overLetters.toLocaleString('en-IN')} letters beyond plan + top-up — ₹${Math.round(overLetterValue).toLocaleString('en-IN')} of unpaid usage.`);
                if (spike) add(15, 'warn', `Usage spike: ${lettersMonth.toLocaleString('en-IN')} printed/PDF letters this month vs ${lettersPrev.toLocaleString('en-IN')} last month (3x+).`);
                if (profileEdits >= 5) add(20, 'warn', `${profileEdits} profile/address edits in 30 days — identity keeps changing.`);
                else if (profileEdits >= 3) add(8, 'warn', `${profileEdits} profile edits in 30 days.`);
                if (pastChanges >= 3) add(15, 'warn', `${pastChanges} earlier change requests from this account.`);
                if (identityField) add(15, 'warn', 'This changes locked identity (organisation/address/designation/letterhead) — letters after this carry the new identity.');
                if (requesterNotOwner) add(15, 'warn', `Requested by ${String(req?.requested_by_email)}, not the account owner.`);
                if (accountAge < 7) add(15, 'warn', `New account — joined ${accountAge} day${accountAge === 1 ? '' : 's'} ago, little history to trust.`);
                if (outwardDupes > 0) add(15, 'bad', `${outwardDupes} duplicate outward number${outwardDupes === 1 ? '' : 's'} in campaign register.`);
                else if (outwardGaps > 0) add(5, 'warn', `${outwardGaps} gap${outwardGaps === 1 ? '' : 's'} in outward number sequence.`);
                if (overDb + overProfiles + overTeam > 0) add(10, 'warn',
                  `Over plan limits: ${[overDb && `${overDb} extra database(s)`, overProfiles && `${overProfiles} extra sender profile(s)`, overTeam && `${overTeam} extra team seat(s)`].filter(Boolean).join(', ')}.`);
                if (monthlyPrice > 0 && !overdue && !expired) add(-10, 'good',
                  `Paying customer — ${planLabel(user.plan)} ₹${monthlyPrice.toLocaleString('en-IN')}/mo${isPostpaid ? ` (${user.billingType})` : ''}, ${daysOnPlan} days on plan.`);
                if (lettersMonth > 0 && overLetters === 0 && !spike) add(-8, 'good',
                  `Healthy usage — ${lettersMonth.toLocaleString('en-IN')} printed/PDF letters this month (₹${Math.round(usedValue).toLocaleString('en-IN')} value) inside plan.`);
                if (accountAge >= 90 && profileEdits < 3 && pastChanges === 0) add(-8, 'good',
                  `Stable account — ${accountAge} days old, no earlier change requests.`);
                if (kind === 'plan' && heavyFree) add(-10, 'good', 'Free usage already heavy — genuine upgrade need, not a trial jump.');
                if (reasons.length === 0) reasons.push({ tone: 'good', text: 'No risk signals in plan, usage or audit data.' });

                const recommendation = score >= 55 ? 'Reject'
                  : score >= 28 ? 'Approve with condition' : 'Approve';
                const condition = overdue ? 'Collect overdue dues first, then approve.'
                  : user.suspended ? 'Resolve suspension first.'
                  : identityField || requesterNotOwner ? 'Verify on a call with the owner, then approve.'
                  : kind === 'plan' ? 'Confirm payment received, then approve.'
                  : overLetters > 0 ? 'Sell a letter pack / upgrade first, then approve.'
                  : 'Approve after a quick owner confirmation.';
                const confidence = Math.min(95, 55
                  + (myUsage.length ? 15 : 0)
                  + ((data.auditLog ?? []).length ? 10 : 0)
                  + (accountAge >= 30 ? 10 : 0)
                  + (user.campaigns > 0 ? 5 : 0));
                const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
                const numbers: [string, string][] = [
                  ['Plan', `${planLabel(user.plan)}${monthlyPrice ? ` · ${inr(monthlyPrice)}/mo` : ' · ₹0'}${isPostpaid ? ` · ${user.billingType}` : ''} · ${daysOnPlan} days on plan`],
                  ['Printed/PDF letters this month', `${lettersMonth.toLocaleString('en-IN')} used (${inr(usedValue)} value at ${ratePaise}p) · last month ${lettersPrev.toLocaleString('en-IN')}`],
                  ['Letter balance', unlimitedPrint
                    ? 'Unlimited print on this plan'
                    : `${balance.toLocaleString('en-IN')} left${overLetters > 0 ? ` · ${overLetters.toLocaleString('en-IN')} over limit this month` : ''} of ${included.toLocaleString('en-IN')} included + ${user.letterCredits.toLocaleString('en-IN')} top-up · worth ${inr(remainingValue)}`],
                  ['Databases / people', `${user.databases} / ${dbLimit} databases · ${user.people.toLocaleString('en-IN')} / ${peopleLimit.toLocaleString('en-IN')} people in total (${peopleCapacityText(dbLimit, dbLimit > 0 ? Math.round(peopleLimit / dbLimit) : 0, peopleLimit)})`],
                  ['Sender profiles / team', `${profilesUsed} / ${profileLimit || 'unlimited'} profiles · ${user.teamCount} / ${teamLimit} team seats`],
                  ['Profile edits (30d)', `${profileEdits} · earlier change requests ${pastChanges}`],
                  ...(isPostpaid ? [['Dues this month (est.)', `${inr(dues)}${overdue ? ' · OVERDUE' : ''}`] as [string, string]] : []),
                  ...(overLimitValue > 0 ? [['Over-limit usage value', inr(overLimitValue)] as [string, string]] : []),
                  ...(outwardNums.length ? [['Outward register', `${outwardDupes} duplicate(s), ${outwardGaps} gap(s)`] as [string, string]] : []),
                ];
                return {
                  recommendation, condition, confidence, reasons: reasons.slice(0, 5),
                  lossApprove, approveLabel, lossReject, numbers, inr, score,
                };
              };
              const renderAiSuggestion = (
                userId: unknown,
                kind: 'change' | 'plan' | 'custom',
                cardKey: string,
                req?: Row,
                wantPlan?: string | null,
              ) => {
                const a = analyseRequest(userId, kind, req, wantPlan);
                if (!a) return null;
                const open = openLogs.has(cardKey);
                const toggle = () => setOpenLogs((prev) => {
                  const next = new Set(prev);
                  if (next.has(cardKey)) next.delete(cardKey); else next.add(cardKey);
                  return next;
                });
                const recStyle = a.recommendation === 'Approve'
                  ? { bg: C.successBg, ink: C.successInk }
                  : a.recommendation === 'Reject'
                    ? { bg: C.dangerBg, ink: C.dangerInk }
                    : { bg: C.warningBg, ink: C.warningInk };
                return (
                  <div style={{
                    background: 'var(--sa-info-bg)', border: '1px solid var(--sa-border)', borderRadius: 16,
                    padding: '13px 14px', marginBottom: 12,
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ display: 'inline-flex', color: '#6d5bd0' }}>{I.sparkle}</span>
                      <strong style={{ fontFamily: FONT_HEAD, fontSize: 14 }}>AI suggestion</strong>
                      <span style={{
                        background: recStyle.bg, color: recStyle.ink, borderRadius: 999,
                        padding: '3px 10px', fontWeight: 800, fontSize: 12,
                      }}>{a.recommendation}</span>
                      <span style={{ color: MUTED, fontSize: 12, marginLeft: 'auto' }}>
                        {a.confidence}% confidence
                      </span>
                    </div>
                    {a.recommendation === 'Approve with condition' && (
                      <p style={{ margin: '8px 0 0', fontSize: 13.5, color: 'var(--sa-text)' }}>
                        Condition: <strong>{a.condition}</strong>
                      </p>
                    )}
                    <div style={{
                      display: 'grid', gap: 8, marginTop: 11,
                      gridTemplateColumns: 'repeat(auto-fit,minmax(min(140px,100%),1fr))',
                    }}>
                      <div style={{ background: 'var(--sa-surface)', border: '1px solid var(--sa-border)', borderRadius: 12, padding: '9px 11px' }}>
                        <span style={{ display: 'block', color: MUTED, fontSize: 11, fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                          {a.approveLabel}
                        </span>
                        <strong style={{ fontSize: 17, color: a.lossApprove > 0 ? C.dangerInk : C.successInk }}>
                          {a.inr(a.lossApprove)}
                        </strong>
                      </div>
                      <div style={{ background: 'var(--sa-surface)', border: '1px solid var(--sa-border)', borderRadius: 12, padding: '9px 11px' }}>
                        <span style={{ display: 'block', color: MUTED, fontSize: 11, fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                          If rejected — churn risk
                        </span>
                        <strong style={{ fontSize: 17, color: a.lossReject > 0 ? C.warningInk : MUTED }}>
                          {a.lossReject > 0 ? `${a.inr(a.lossReject)}/mo` : '₹0'}
                        </strong>
                      </div>
                    </div>
                    <ul style={{ margin: '11px 0 0', paddingLeft: 18, display: 'grid', gap: 5, fontSize: 13.5, lineHeight: 1.5, color: 'var(--sa-text)' }}>
                      {a.reasons.map((r, i) => (
                        <li key={i} style={{ overflowWrap: 'anywhere' }}>
                          <span style={{
                            color: r.tone === 'bad' ? C.dangerInk : r.tone === 'warn' ? C.warningInk : C.successInk,
                            fontWeight: 800,
                          }}>{r.tone === 'bad' ? 'Risk: ' : r.tone === 'warn' ? 'Watch: ' : 'Good: '}</span>
                          {r.text}
                        </li>
                      ))}
                    </ul>
                    <button type="button" className="sa-btn sa-btn-ghost"
                      style={{ width: '100%', justifyContent: 'center', minHeight: 42, marginTop: 11, background: 'var(--sa-surface)' }}
                      aria-expanded={open} onClick={toggle}>
                      {open ? 'Hide numbers' : 'Show numbers behind this'}
                    </button>
                    {open && (
                      <div style={{ marginTop: 10, background: 'var(--sa-surface)', border: '1px solid var(--sa-border)', borderRadius: 12, padding: '4px 12px' }}>
                        {a.numbers.map(([l, v]) => (
                          <div className="sa-log-row" key={l} style={{ padding: '9px 2px' }}>
                            <span style={{ flex: '0 1 42%', color: MUTED, fontSize: 13 }}>{l}</span>
                            <strong style={{ flex: 1, fontSize: 13.5, overflowWrap: 'anywhere' }}>{v}</strong>
                          </div>
                        ))}
                        <p style={{ margin: '9px 0', color: MUTED, fontSize: 12, lineHeight: 1.55 }}>
                          Rule-based estimate from this user&apos;s plan, letter usage, limits and audit
                          history (risk score {a.score}). Exposure = remaining credit value + overdue dues
                          + over-limit usage value. Suggestion only — your Approve/Reject below decides.
                        </p>
                      </div>
                    )}
                  </div>
                );
              };
              /* Expandable per-user data logs on request cards, so the
                 approve/reject decision is made with the user's real
                 usage in front of the admin. All from loaded payload. */
              const renderUserLogs = (userId: unknown, cardKey: string) => {
                const user = users.find((u) => u.id === userId);
                if (!user) return null;
                const open = openLogs.has(cardKey);
                const toggle = () => setOpenLogs((prev) => {
                  const next = new Set(prev);
                  if (next.has(cardKey)) next.delete(cardKey); else next.add(cardKey);
                  return next;
                });
                const now = Date.now();
                const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
                const isLetterEv = (u: Row) => u.event_type === 'letters_printed' || u.event_type === 'letters_downloaded';
                const myUsage = data.usage.filter((u) => u.user_id === user.id);
                const lettersMonth = myUsage.filter((u) => isLetterEv(u) &&
                  new Date(String(u.created_at)).getTime() >= monthStart)
                  .reduce((a, u) => a + Math.max(0, Number(u.count) || 0), 0);
                const lettersAll = myUsage.filter(isLetterEv)
                  .reduce((a, u) => a + Math.max(0, Number(u.count) || 0), 0);
                const included = includedLettersFor(user.plan, user.customLettersPerMonth);
                const emailedMonth = myUsage
                  .filter((u) => u.event_type === 'emails_sent' &&
                    new Date(String(u.created_at)).getTime() >= monthStart)
                  .reduce((a, u) => a + Math.max(0, Number(u.count) || 0), 0);
                const rawBalance = included === null ? null
                  : included + user.letterCredits - lettersMonth - emailedMonth;
                const balance = rawBalance === null ? null : Math.max(0, rawBalance);
                const overLimit = rawBalance === null ? 0 : Math.max(0, -rawBalance);
                const myDbs = data.databases.filter((d) => d.user_id === user.id);
                const myCampaigns = data.campaigns.filter((c) => c.user_id === user.id)
                  .sort((a, b) => new Date(String(b.updated_at || b.created_at)).getTime() -
                    new Date(String(a.updated_at || a.created_at)).getTime());
                const myTickets = data.tickets.filter((t) => t.user_id === user.id)
                  .sort((a, b) => new Date(String(b.created_at)).getTime() -
                    new Date(String(a.created_at)).getTime());
                const myTeam = (data.teamMembers ?? []).filter((m) => m.owner_id === user.id);
                const myLogins = data.logins.filter((l) => l.user_id === user.id)
                  .sort((a, b) => new Date(String(b.created_at)).getTime() -
                    new Date(String(a.created_at)).getTime());
                const ipSet = new Set(myLogins.map((l) => String(l.ip_address || '')).filter(Boolean));
                const places = [...new Set(myLogins
                  .map((l) => [l.city, l.country].filter(Boolean).join(', ')).filter(Boolean))];
                const myAudit = (data.auditLog ?? []).filter((a) => a.owner_id === user.id)
                  .sort((a, b) => new Date(String(b.created_at)).getTime() -
                    new Date(String(a.created_at)).getTime());
                const recentUsage = [...myUsage]
                  .sort((a, b) => new Date(String(b.created_at)).getTime() -
                    new Date(String(a.created_at)).getTime()).slice(0, 6);
                const kv: [string, string][] = [
                  ['Plan', `${planLabel(user.plan)}${user.billingType !== 'prepaid' ? ` · ${user.billingType}` : ''}`],
                  ['Letter balance (est.)', balance === null ? 'Unlimited print'
                    : `${balance.toLocaleString('en-IN')} left${overLimit > 0 ? ` · ${overLimit.toLocaleString('en-IN')} over limit this month` : ''}`],
                  ['Letters this month (print/PDF)', lettersMonth.toLocaleString('en-IN')],
                  ['Letters all time, print/PDF (loaded)', lettersAll.toLocaleString('en-IN')],
                  ['Top-up credits', user.letterCredits.toLocaleString('en-IN')],
                  ['Databases / people', `${user.databases} database(s) · ${user.people.toLocaleString('en-IN')} people in total`],
                  ['Campaigns', String(user.campaigns)],
                  ['Emails sent / failed', `${user.sent} / ${user.failed}${user.emailOther ? ` · ${user.emailOther} other status` : ''}`],
                  ['Tickets (all)', String(myTickets.length)],
                  ['Team members', String(myTeam.length)],
                  ['Last login', user.lastLogin ? `${fmtDate(user.lastLogin)} · ${relTime(user.lastLogin)}` : 'never'],
                  ['Login IPs (loaded)', `${ipSet.size}${places.length ? ` · ${places.slice(0, 3).join(' · ')}` : ''}`],
                ];
                if (user.planExpiresAt) kv.push(['Plan expires', fmtDate(user.planExpiresAt)]);
                if (user.paymentDueDate) kv.push(['Payment due', fmtDate(user.paymentDueDate)]);
                const row = (label: string, value: string) => (
                  <div className="sa-log-row" key={label + value}>
                    <span>{label}</span><strong>{value}</strong>
                  </div>
                );
                return (
                  <div style={{ marginBottom: 12 }}>
                    <button type="button" className="sa-btn sa-btn-ghost"
                      style={{ width: '100%', justifyContent: 'center', minHeight: 44 }}
                      aria-expanded={open} onClick={toggle}>
                      {I.eye} {open ? 'Hide user data logs' : 'User data logs — check before deciding'}
                    </button>
                    {open && (
                      <div className="sa-logs" style={{ marginTop: 10, marginBottom: 0 }}>
                        <h4>Account &amp; usage</h4>
                        {kv.map(([l, v]) => row(l, v))}
                        <h4>Databases{myDbs.length ? ` (${myDbs.length})` : ''}</h4>
                        {myDbs.length ? myDbs.slice(0, 8).map((d) => row(
                          `${String(d.name || 'Untitled')}${d.department ? ` · ${String(d.department)}` : ''}`,
                          peopleLabel(Number(d.row_count || 0))))
                          : <p style={{ margin: 0, color: MUTED, fontSize: 13 }}>No databases yet.</p>}
                        <h4>Recent campaigns</h4>
                        {myCampaigns.length ? myCampaigns.slice(0, 5).map((c) => row(
                          `${String(c.name || 'Untitled')} · ${fmtDate(c.updated_at || c.created_at)}`,
                          `${String(c.status || 'draft')} · ${peopleLabel(Number(c.recipient_count || 0))}`))
                          : <p style={{ margin: 0, color: MUTED, fontSize: 13 }}>No campaigns yet.</p>}
                        <h4>Ticket history</h4>
                        {myTickets.length ? myTickets.slice(0, 6).map((t) => row(
                          `${String(t.subject)} · ${fmtDate(t.created_at)}`,
                          String(t.status)))
                          : <p style={{ margin: 0, color: MUTED, fontSize: 13 }}>No tickets yet.</p>}
                        <h4>Team members</h4>
                        {myTeam.length ? myTeam.slice(0, 8).map((m) => row(
                          `${String(m.email)} · ${String(m.role).replace(/_/g, ' ')}`,
                          String(m.status)))
                          : <p style={{ margin: 0, color: MUTED, fontSize: 13 }}>No team members.</p>}
                        <h4>Recent usage events</h4>
                        {recentUsage.length ? recentUsage.map((u) => row(
                          `${String(u.event_type).replace(/_/g, ' ')} · ${fmtDateTime(u.created_at)}`,
                          `× ${Number(u.count || 1).toLocaleString('en-IN')}`))
                          : <p style={{ margin: 0, color: MUTED, fontSize: 13 }}>No usage events recorded.</p>}
                        <h4>Recent audit log</h4>
                        {myAudit.length ? myAudit.slice(0, 6).map((a) => row(
                          `${humanAuditAction(a)} · ${fmtDateTime(a.created_at)}`,
                          String(a.actor_email || '—')))
                          : <p style={{ margin: 0, color: MUTED, fontSize: 13 }}>No audit entries recorded.</p>}
                        <p style={{ margin: '12px 0 0', color: MUTED, fontSize: 12 }}>
                          From records loaded in Super Admin
                          {myLogins.length ? ` · last sign-in ${fmtDateTime(myLogins[0].created_at)}` : ''}
                          {now - new Date(String(user.created || now)).getTime() < 7 * 86400000
                            ? ' · account joined in the last 7 days' : ''}.
                        </p>
                      </div>
                    )}
                  </div>
                );
              };
              const renderConversationPopup = () => {
                const t = data.tickets.find((x) => String(x.id) === openThreadId);
                if (!t) return null;
                const user = users.find((u) => u.id === t.user_id);
                const userEmail = user?.email || '';
                const msgs = threadFor(t);
                const ready = data.ticketMessagesReady !== false;
                const close = () => { setOpenThreadId(null); setReplyDraft(''); };
                return (
                  <div className="sa-convo-overlay" onClick={close} role="presentation">
                    <div className="sa-convo" role="dialog" aria-modal="true"
                      aria-label={`Conversation with ${userEmail || 'client'}`}
                      onClick={(e) => e.stopPropagation()}>
                      <div className="sa-convo-head">
                        <Avatar photo={user?.photo} label={user?.name || userEmail || 'C'} size={46} round={14} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <strong style={{ display: 'block', overflowWrap: 'anywhere', fontSize: 16 }}>
                            {user?.name || userEmail || 'Client'}
                          </strong>
                          <span style={{ color: MUTED, fontSize: 12.5, overflowWrap: 'anywhere' }}>
                            {userEmail} · {String(t.subject)}
                          </span>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                            <span className="sa-pill neutral">{msgs.length + 1} message{msgs.length ? 's' : ''}</span>
                            <span className={`sa-pill ${prioPill(t)}`}>{prioOf(t)} priority</span>
                            {attachmentsFor(t).length > 0 && (
                              <span className="sa-pill info">
                                {attachmentsFor(t).length} attachment{attachmentsFor(t).length === 1 ? '' : 's'}
                              </span>
                            )}
                            <span className={`sa-pill ${t.status === 'answered' ? 'info' : t.status === 'approved' ? 'ok' : t.status === 'rejected' ? 'bad' : 'wait'}`}>
                              {String(t.status)}
                            </span>
                            {lastSender(t) === 'user' && msgs.length > 0 && (
                              <span className="sa-unread">client replied last</span>
                            )}
                          </div>
                        </div>
                        <button type="button" className="sa-icon-btn safe" onClick={close} aria-label="Close conversation" title="Close conversation">
                          {I.x}
                        </button>
                      </div>
                      <div className="sa-convo-body">
                        <div className="sa-thread">
                          <div className="sa-bubble-row">
                            <Avatar photo={user?.photo} label={user?.name || userEmail || 'C'} size={30} round={15} />
                            <div className="sa-bubble user">
                              {String(t.message)}
                              {renderAttachments(attachmentsFor(t).filter((a) => !a.message_id))}
                              <small>{userEmail || 'Client'} · {fmtDateTime(t.created_at)} · {relTime(t.created_at)} · first message</small>
                            </div>
                          </div>
                          {msgs.map((m) => (
                            <div key={String(m.id)} className={`sa-bubble-row ${m.sender_type === 'admin' ? 'admin' : ''}`}>
                              {m.sender_type !== 'admin' && (
                                <Avatar photo={user?.photo} label={user?.name || userEmail || 'C'} size={30} round={15} />
                              )}
                              <div className={`sa-bubble ${m.sender_type === 'admin' ? 'admin' : 'user'}`}>
                                {String(m.body)}
                                {renderAttachments(attachmentsFor(t).filter((a) => String(a.message_id) === String(m.id)))}
                                <small>
                                  {m.sender_type === 'admin' ? 'You (Swinfosystems)' : userEmail || 'Client'}
                                  {' · '}{fmtDateTime(m.created_at)} · {relTime(m.created_at)}
                                </small>
                              </div>
                              {m.sender_type === 'admin' && <span className="sa-avatar">S</span>}
                            </div>
                          ))}
                          {msgs.length === 0 && Boolean(t.admin_reply) && (
                            <div className="sa-bubble-row admin">
                              <div className="sa-bubble admin">
                                {String(t.admin_reply)}
                                <small>You (Swinfosystems) · earlier reply</small>
                              </div>
                              <span className="sa-avatar">S</span>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="sa-convo-foot">
                        {!ready ? (
                          <div className="sa-config warn">
                            <span className="sa-config-ic">{I.alert}</span>
                            <span>
                              Conversation is not switched on yet — run{' '}
                              <strong>supabase/super-admin-batch2-schema.sql</strong> once in Supabase,
                              then replies work here and in the client dashboard.
                            </span>
                          </div>
                        ) : (
                          <>
                            <div className="sa-reply">
                              <textarea className="sa-textarea" style={{ flex: 1 }}
                                placeholder={`Reply to ${userEmail || 'the client'}…`}
                                aria-label="Reply to client"
                                value={replyDraft}
                                onChange={(e) => setReplyDraft(e.target.value)} />
                              <button className="sa-btn sa-btn-primary" disabled={busy === `reply-${String(t.id)}` || !replyDraft.trim()}
                                onClick={async () => {
                                  const text = replyDraft.trim();
                                  setReplyDraft('');
                                  await act(
                                    { action: 'ticket-reply', ticketId: t.id, text },
                                    `reply-${String(t.id)}`
                                  );
                                }}>
                                {I.send} Send
                              </button>
                            </div>
                            <p className="sa-field-hint" style={{ margin: '7px 4px 0' }}>
                              Reply appears instantly here and in the client dashboard.
                              Replying does not approve or reject — use the card buttons for that.
                            </p>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              };
              return (
              <>
                <section className="sa-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(220px,100%),1fr))', marginBottom: 16 }}>
                  <StatCard ic={I.inbox} bg="var(--sa-accent-soft)" color={C.accentInk} label="Waiting on you (all)"
                    value={<CountUp value={counts.waitingTotal} />}
                    sub={`${counts.waitingTickets} ticket(s) (${counts.open} open + ${counts.answered} answered) + ${counts.waitingChanges} change request(s)`} />
                  <StatCard ic={I.checkCircle} bg={C.tealBg} color={C.tealInk} label="Decided (approved + rejected)"
                    value={<CountUp value={counts.decided} />}
                    sub={`${counts.approved} approved · ${counts.rejected} rejected · ${counts.closed} closed without decision${counts.otherFinished ? ` · ${counts.otherFinished} other` : ''} = ${counts.finished} finished`} />
                  <StatCard ic={I.clock} bg={C.warningBg} color={C.warningInk} label="Oldest waiting"
                    value={pending.length
                      ? <span style={{ fontSize: 24 }}>{ageDays(pending[pending.length - 1])} day{ageDays(pending[pending.length - 1]) === 1 ? '' : 's'} old</span>
                      : '—'}
                    sub={pending.length ? String(pending[pending.length - 1].subject) : 'All clear — nothing pending'} />
                </section>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 }}
                  role="group" aria-label="Approval status filter">
                  {(
                    [
                      ['waiting', `Waiting tickets (${counts.waitingTickets})`],
                      ['open', `Open (${counts.open})`],
                      ['answered', `Answered (${counts.answered})`],
                      ['decided', `Finished (${counts.finished} = ${counts.decided} decided + ${counts.closed + counts.otherFinished} closed/other)`],
                      ['all', `All tickets (${counts.allTickets})`],
                    ] as const
                  ).map(([value, label]) => (
                    <button key={value} type="button"
                      className={`sa-chip ${approvalStatus === value ? 'on' : ''}`}
                      onClick={() => { setApprovalStatus(value); setTicketsShown(10); setDecidedShown(10); }}
                      aria-pressed={approvalStatus === value}>
                      {label}
                    </button>
                  ))}
                  <span style={{ color: MUTED, fontSize: 12.5 }}>
                    Newest first · showing {Math.min(ticketsShown, visiblePending.length)} of {visiblePending.length} waiting
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14 }}>
                  {(
                    [
                      ['all', `All waiting (${counts.waitingTotal} = ${counts.waitingTickets} tickets + ${counts.waitingChanges} changes)`],
                      ['plan', `Plan upgrades (${pending.filter((t) => parsePlanRequest(t)).length})`],
                      ['custom', `Custom plans (${pending.filter((t) => isCustomTicket(t)).length})`],
                      ['changes', `Change requests (${pendingChanges.length})`],
                      ['support', `Support (${pending.filter((t) => !parsePlanRequest(t) && !isCustomTicket(t)).length})`],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      className={`sa-chip ${approvalFilter === value ? 'on' : ''}`}
                      onClick={() => { setApprovalFilter(value); setTicketsShown(10); setDecidedShown(10); setChangesShown(10); }}
                      aria-pressed={approvalFilter === value}
                    >
                      {label}
                    </button>
                  ))}
                  {(
                    [
                      ['all', 'All priorities'],
                      ['urgent', `Urgent (${pending.filter((t) => prioOf(t) === 'urgent').length})`],
                      ['high', `High (${pending.filter((t) => prioOf(t) === 'high').length})`],
                      ['normal', 'Normal'],
                      ['low', 'Low'],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      className={`sa-chip ${approvalPriority === value ? 'on' : ''}`}
                      onClick={() => { setApprovalPriority(value); setTicketsShown(10); }}
                      aria-pressed={approvalPriority === value}
                    >
                      {label}
                    </button>
                  ))}
                  <button
                    type="button"
                    className={`sa-chip ${approvalUrgentFirst ? 'on' : ''}`}
                    onClick={() => setApprovalUrgentFirst((v) => !v)}
                    aria-pressed={approvalUrgentFirst}
                  >
                    Urgent first
                  </button>
                  <input
                    className="sa-input"
                    style={{ flex: '1 1 200px', minHeight: 44 }}
                    type="search"
                    placeholder="Search tickets…" title="Search subject, message or user email" aria-label="Search approvals by subject, message or user email"
                    value={approvalQuery}
                    onChange={(e) => { setApprovalQuery(e.target.value); setTicketsShown(10); setDecidedShown(10); setChangesShown(10); }}
                  />
                </div>

                {selectedTickets.size > 0 && (
                  <div className="sa-bulkbar" role="region" aria-label="Bulk actions">
                    <span className="sa-bulk-count">{selectedTickets.size}</span>
                    <span>
                      <strong style={{ display: 'block', lineHeight: 1.3 }}>
                        {selectedTickets.size} request{selectedTickets.size > 1 ? 's' : ''} selected
                      </strong>
                      <span style={{ color: MUTED, fontSize: 12.5 }}>
                        Approving a plan request upgrades that user automatically.
                      </span>
                    </span>
                    <button className="sa-btn sa-btn-primary" disabled={busy === 'bulk'} onClick={() => bulk('approved')}>
                      {I.check} Approve selected
                    </button>
                    <button className="sa-btn sa-btn-ghost" disabled={busy === 'bulk'}
                      style={{ color: C.dangerInk, borderColor: '#fecaca' }} onClick={() => bulk('rejected')}>
                      {I.x} Reject selected
                    </button>
                    <button className="sa-btn sa-btn-ghost" style={{ marginLeft: 'auto' }}
                      onClick={() => setSelectedTickets(new Set())}>
                      {I.x} Clear selection
                    </button>
                  </div>
                )}

                {pending.length === 0 && (
                  <section className="sa-card sa-empty" style={{ marginBottom: 16 }}>
                    <BrandLogo />
                    <h3 style={{ margin: '12px 0 4px', fontFamily: FONT_HEAD }}>All clear</h3>
                    <p style={{ color: MUTED, margin: 0 }}>No tickets are waiting right now.{counts.waitingChanges > 0 ? ` ${counts.waitingChanges} change request(s) below still need your OK.` : ' New plan and support requests will land here.'}</p>
                  </section>
                )}

                {(approvalFilter === 'all' || approvalFilter === 'changes') &&
                  approvalStatus !== 'decided' && visibleChanges.length > 0 && (
                  <>
                  <section className="sa-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(330px,100%),1fr))', marginBottom: 16 }}>
                    {visibleChanges.slice(0, changesShown).map((r) => {
                      const owner = users.find((u) => u.id === r.owner_id);
                      const rid = String(r.id);
                      const expanded = expandedApprovals.has(`cr-${rid}`);
                      return (
                        <article key={rid} className="sa-card sa-lift sa-approval-card">
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                            <span style={{ background: 'var(--sa-warning-bg)', color: 'var(--sa-warning-ink)', borderRadius: 999, padding: '4px 11px', fontWeight: 800, fontSize: 12.5 }}>
                              Change request · {String(r.target_type).replace(/_/g, ' ')}
                            </span>
                            <span className="sa-pill wait">{I.clock} {relTime(r.created_at)}</span>
                          </div>
                          <h3 style={{ margin: '14px 0 8px', fontSize: 17, overflowWrap: 'anywhere' }}>
                            {String(r.field).replace(/_/g, ' ')}
                          </h3>
                          <button onClick={() => owner && setDrawerUserId(owner.id)}
                            style={{ display: 'flex', width: '100%', textAlign: 'left', gap: 12, alignItems: 'center', background: C.surfaceSoft, border: `1px solid ${C.borderSoft}`, borderRadius: 14, padding: '11px 13px', cursor: 'pointer', fontFamily: 'inherit', color: INK }}>
                            <Avatar photo={owner?.photo} label={owner?.name || owner?.email || 'U'} size={42} round={13} />
                            <span style={{ flex: 1, minWidth: 0 }}>
                              <strong style={{ display: 'block', overflowWrap: 'anywhere', fontSize: 14 }}>
                                {owner?.email || 'Unknown account'}
                              </strong>
                              <span style={{ color: MUTED, fontSize: 12.5 }}>
                                Requested by {String(r.requested_by_email || owner?.email || 'account user')} · {owner?.plan || 'free'} plan
                              </span>
                            </span>
                            <span style={{ color: '#c3ccd9' }}>{I.chevron}</span>
                          </button>
                          <div style={{ display: 'grid', gap: 8, margin: '13px 0', fontSize: 14 }}>
                            <div style={{ background: 'var(--sa-soft)', borderRadius: 12, padding: '10px 13px' }}>
                              <span style={{ color: MUTED, fontSize: 12, fontWeight: 800 }}>CURRENT</span>
                              <div style={{ overflowWrap: 'anywhere' }}>{String(r.old_value || '—')}</div>
                            </div>
                            <div style={{ background: 'var(--sa-accent-soft)', border: '1px solid #fed7aa', borderRadius: 12, padding: '10px 13px' }}>
                              <span style={{ color: C.accentInk, fontSize: 12, fontWeight: 800 }}>REQUESTED</span>
                              <div style={{ overflowWrap: 'anywhere', fontWeight: 700 }}>{String(r.new_value || '—')}</div>
                            </div>
                            {Boolean(r.reason) && (
                              <p style={{ margin: 0, color: 'var(--sa-text)' }}>Reason: {String(r.reason)}</p>
                            )}
                          </div>
                          <button type="button" className="sa-btn sa-btn-ghost"
                            style={{ width: '100%', justifyContent: 'center', marginBottom: 10, minHeight: 44 }}
                            aria-expanded={expanded}
                            onClick={() => setExpandedApprovals((prev) => {
                              const next = new Set(prev);
                              if (next.has(`cr-${rid}`)) next.delete(`cr-${rid}`); else next.add(`cr-${rid}`);
                              return next;
                            })}>
                            {expanded ? 'Hide details' : 'Details · AI check & activity'}
                          </button>
                          {expanded && renderAiSuggestion(r.owner_id, 'change', `ai-cr-${rid}`, r)}
                          {expanded && renderUserLogs(r.owner_id, `cr-${rid}`)}
                          <input className="sa-input" style={{ width: '100%', minHeight: 44, marginBottom: 10 }}
                            placeholder="Review note / reason (optional, shown in record)"
                            aria-label="Review note"
                            value={changeNotes[rid] || ''}
                            onChange={(e) => setChangeNotes({ ...changeNotes, [rid]: e.target.value })} />
                          <div style={{ display: 'flex', gap: 10 }}>
                            <button className="sa-btn sa-btn-ghost" style={{ flex: 1, justifyContent: 'center', color: C.dangerInk, borderColor: '#fecaca' }}
                              disabled={busy === `cr-${rid}`}
                              onClick={() => askConfirm('Reject this change?',
                                'Nothing will be changed. The request is marked rejected with your note.',
                                'Reject change', true,
                                () => act({ action: 'review-change-request', requestId: rid, decision: 'rejected', note: changeNotes[rid] || '' }, `cr-${rid}`))}>
                              {I.x} Reject
                            </button>
                            <button className="sa-btn sa-btn-primary" style={{ flex: 1.4, justifyContent: 'center' }}
                              disabled={busy === `cr-${rid}`}
                              onClick={() => askConfirm('Approve this change?',
                                `The ${String(r.field).replace(/_/g, ' ')} will change to “${String(r.new_value || '')}” immediately.`,
                                'Approve change', false,
                                () => act({ action: 'review-change-request', requestId: rid, decision: 'approved', note: changeNotes[rid] || '' }, `cr-${rid}`))}>
                              {I.check} Approve change
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </section>
                  <Pager shown={changesShown} total={visibleChanges.length} pageSize={10}
                    onMore={() => setChangesShown((n) => n + 10)}
                    onAll={() => setChangesShown(visibleChanges.length)} />
                  </>
                )}
                {approvalFilter === 'changes' && pendingChanges.length === 0 && (
                  <section className="sa-card sa-empty" style={{ marginBottom: 16 }}>
                    <BrandLogo />
                    <h3 style={{ margin: '12px 0 4px', fontFamily: FONT_HEAD }}>No change requests</h3>
                    <p style={{ color: MUTED, margin: 0 }}>Locked-profile change requests from users and department heads will land here for your review.</p>
                  </section>
                )}

                <section className="sa-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(330px,100%),1fr))' }}>
                  {visiblePending.slice(0, ticketsShown).map((t) => {
                    const user = users.find((u) => u.id === t.user_id);
                    const want = requestedPlan(t);
                    const age = ageDays(t);
                    const id = String(t.id);
                    const expanded = expandedApprovals.has(id);
                    return (
                      <article key={id} className="sa-card sa-lift sa-approval-card"
                        style={age > 2 ? { borderColor: '#fde68a', background: '#fffdf5' } : undefined}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                          <label style={{ display: 'flex', alignItems: 'center', gap: 9, cursor: 'pointer', fontSize: 13, fontWeight: 700, color: MUTED }}>
                            <input type="checkbox" checked={selectedTickets.has(id)}
                              onChange={() => toggleSelect(id)} aria-label="Select for bulk action"
                              style={{ width: 17, height: 17, accentColor: ORANGE }} />
                            <span style={{ background: 'var(--sa-teal-bg)', color: 'var(--sa-teal-ink)', borderRadius: 999, padding: '4px 11px', fontWeight: 800, fontSize: 12.5, textTransform: 'capitalize' }}>
                              {categoryLabel(t)}
                            </span>
                          </label>
                          <span style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                            <span className={`sa-pill ${prioPill(t)}`}>{prioOf(t)} priority</span>
                            {attachmentsFor(t).length > 0 && (
                              <span className="sa-pill info">
                                {attachmentsFor(t).length} attachment{attachmentsFor(t).length === 1 ? '' : 's'}
                              </span>
                            )}
                            <span className={`sa-pill ${t.status === 'answered' ? 'info' : 'wait'}`}>
                              {t.status === 'answered' ? I.chat : I.inbox} {String(t.status)}
                            </span>
                            <span className={`sa-pill ${age > 2 ? 'bad' : age >= 1 ? 'wait' : 'info'}`}>
                              {I.clock} {age === 0 ? 'today' : `${age}d waiting`}
                            </span>
                          </span>
                        </div>
                        <h3 style={{ margin: '14px 0 8px', fontSize: 17 }}>{String(t.subject)}</h3>

                        <button onClick={() => user && setDrawerUserId(user.id)}
                          style={{ display: 'flex', width: '100%', textAlign: 'left', gap: 12, alignItems: 'center', background: C.surfaceSoft, border: `1px solid ${C.borderSoft}`, borderRadius: 14, padding: '11px 13px', cursor: 'pointer', fontFamily: 'inherit', color: INK }}>
                          <Avatar photo={user?.photo} label={user?.name || user?.email || 'U'} size={42} round={13} />
                          <span style={{ flex: 1, minWidth: 0 }}>
                            <strong style={{ display: 'block', overflowWrap: 'anywhere', fontSize: 14 }}>
                              {user?.email || 'Unknown account'}
                            </strong>
                            <span style={{ color: MUTED, fontSize: 12.5 }}>
                              {[user?.name, user?.organisation].filter(Boolean).join(' · ') || 'No name set'} · joined {fmtDate(user?.created)}
                            </span>
                          </span>
                          <span style={{ color: '#c3ccd9' }}>{I.chevron}</span>
                        </button>

                        {want && user && (
                          <div className="sa-plan-flow" aria-label={`Plan change from ${planLabel(user.plan)} to ${planLabel(want)}`}>
                            <span className="sa-plan-step">
                              <small>Current plan</small>
                              <span className="sa-plan" style={{ background: 'var(--sa-soft)', color: MUTED }}>{planLabel(user.plan)}</span>
                            </span>
                            <span className="sa-plan-arrow">{I.arrowRight}</span>
                            <span className="sa-plan-step">
                              <small>Requested</small>
                              <span className="sa-plan" style={{ background: 'var(--sa-accent-soft)', color: 'var(--sa-accent-ink)' }}>
                                {I.crown} {planLabel(want)}
                              </span>
                            </span>
                            <span className="sa-plan-note">Approving upgrades them instantly</span>
                          </div>
                        )}

                        {user && expanded && (
                          <div className="sa-kv" style={{ marginTop: 13, gridTemplateColumns: 'repeat(auto-fit,minmax(min(120px,100%),1fr))' }}>
                            <div><span>Sent</span><strong>{user.sent}</strong></div>
                            <div><span>Campaigns</span><strong>{user.campaigns}</strong></div>
                            <div><span>People</span><strong>{user.people.toLocaleString('en-IN')}</strong></div>
                            <div><span>Databases</span><strong>{user.databases}</strong></div>
                          </div>
                        )}

                        <p className={`sa-approval-msg${expanded ? ' open' : ''}`}
                          style={{ background: 'var(--sa-soft)', borderRadius: 12, padding: 13, color: 'var(--sa-text)', fontSize: 14, lineHeight: 1.55, margin: '13px 0' }}>
                          {String(t.message)}
                        </p>
                        <p style={{ color: MUTED, fontSize: 12.5, margin: '0 0 13px' }}>
                          Asked {fmtDateTime(t.created_at)} · {relTime(t.created_at)}
                          {t.status === 'answered' && <> · <span className="sa-pill info">answered — waiting for client</span></>}
                          {lastSender(t) === 'user' && threadFor(t).length > 0 && (
                            <> · <span className="sa-unread">client replied</span></>
                          )}
                        </p>
                        <button type="button" className="sa-btn sa-btn-ghost"
                          style={{ width: '100%', justifyContent: 'center', marginBottom: 10, minHeight: 44 }}
                          aria-expanded={expanded}
                          onClick={() => setExpandedApprovals((prev) => {
                            const next = new Set(prev);
                            if (next.has(id)) next.delete(id); else next.add(id);
                            return next;
                          })}>
                          {expanded ? 'Hide details' : 'Details · usage, AI check & activity'}
                        </button>
                        {expanded && (want || isCustomTicket(t)) && renderAiSuggestion(t.user_id, want ? 'plan' : 'custom', `ai-t-${id}`, t, want)}
                        {expanded && renderUserLogs(t.user_id, `t-${id}`)}
                        <button className="sa-btn sa-btn-ghost" style={{ width: '100%', justifyContent: 'center', marginBottom: 10 }}
                          onClick={() => {
                            setOpenThreadId(id);
                            setReplyDraft('');
                          }}>
                          {I.chat} {`Conversation${threadFor(t).length ? ` (${threadFor(t).length})` : ''}`}
                        </button>
                        {want || isCustomTicket(t) ? (
                          <div className="sa-approval-actions" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                            <button className="sa-btn sa-btn-ghost" style={{ flex: 1, justifyContent: 'center', color: C.dangerInk, borderColor: '#fecaca' }}
                              disabled={busy === id}
                              onClick={() => askConfirm(isCustomTicket(t) ? 'Reject this custom plan?' : 'Reject this upgrade?',
                                `${user?.email || 'This user'} stays on ${user?.plan || 'free'}. They will see a rejection message in their support thread.`,
                                isCustomTicket(t) ? 'Reject custom plan' : 'Reject upgrade', true,
                                () => act({ action: 'ticket-status', ticketId: t.id, status: 'rejected' }, id))}>
                              {I.x} Reject
                            </button>
                            <button className="sa-btn sa-btn-primary" style={{ flex: 1.4, justifyContent: 'center' }}
                              disabled={busy === id}
                              onClick={() => askConfirm(isCustomTicket(t) ? 'Approve this custom plan?' : 'Approve this upgrade?',
                                isCustomTicket(t)
                                  ? 'Ticket is approved and the user is told in their thread. Then set their custom limits from the user drawer (button below) so the plan actually applies.'
                                  : user
                                    ? `${user.email} will be upgraded from ${planLabel(user.plan)} to ${planLabel(String(want))} immediately, and told in their support thread.`
                                    : `This user will be upgraded to ${planLabel(String(want))} immediately.`,
                                isCustomTicket(t) ? 'Approve custom plan' : 'Approve upgrade', false,
                                () => act({ action: 'ticket-status', ticketId: t.id, status: 'approved' }, id))}>
                              {I.check} Approve {want ? planLabel(want) : 'custom'}
                            </button>
                            {isCustomTicket(t) && user && (
                              <button className="sa-btn sa-btn-ghost" style={{ flexBasis: '100%', justifyContent: 'center' }}
                                onClick={() => setDrawerUserId(user.id)}>
                                {I.pencil} Set custom limits for {user.email}
                              </button>
                            )}
                          </div>
                        ) : (
                          <div className="sa-approval-actions" style={{ display: 'flex', gap: 10 }}>
                            <button className="sa-btn sa-btn-ghost" style={{ flex: 1, justifyContent: 'center' }}
                              disabled={busy === id}
                              onClick={() => askConfirm('Close this ticket?',
                                'The client will see it as closed and can reopen by replying.',
                                'Close ticket', false,
                                () => act({ action: 'ticket-status', ticketId: t.id, status: 'closed' }, id))}>
                              {I.x} Close ticket
                            </button>
                            <button className="sa-btn sa-btn-primary" style={{ flex: 1.4, justifyContent: 'center' }}
                              disabled={busy === id}
                              onClick={() => {
                                setOpenThreadId(id);
                                setReplyDraft('');
                              }}>
                              {I.chat} Reply to client
                            </button>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </section>

                <Pager shown={ticketsShown} total={visiblePending.length} pageSize={10}
                  onMore={() => setTicketsShown((n) => n + 10)}
                  onAll={() => setTicketsShown(visiblePending.length)}
                  capNote={data.totals?.tickets != null && data.totals.tickets > data.tickets.length
                    ? `server loaded the newest ${data.tickets.length} of ${data.totals.tickets.toLocaleString('en-IN')} tickets — older tickets are not in this panel yet`
                    : undefined} />

                {(approvalStatus === 'decided' || approvalStatus === 'all') && decided.length > 0 && (
                  <>
                    <div style={{ margin: '28px 0 12px' }}>
                      <CardHead ic={I.history} bg={C.infoBg} color={C.infoInk}
                        title={`Decision history · ${counts.finished} finished`}
                        desc={`${counts.approved} approved + ${counts.rejected} rejected = ${counts.decided} decided, plus ${counts.closed} closed without a decision${counts.otherFinished ? ` and ${counts.otherFinished} other` : ''}. Newest first; conversations stay open for follow-ups.`} />
                    </div>
                    <section className="sa-card" style={{ padding: '8px 18px' }}>
                      {decided.slice(0, decidedShown).map((t) => {
                        const user = users.find((u) => u.id === t.user_id);
                        const id = String(t.id);
                        return (
                          <div key={id}>
                          <div className="sa-mini-row">
                            <span style={{ flex: 1, minWidth: 0 }}>
                              <strong style={{ display: 'block', overflowWrap: 'anywhere', fontSize: 14 }}>
                                {String(t.subject)}
                              </strong>
                              <span style={{ color: MUTED, fontSize: 12.5 }}>
                                {user?.email || 'Unknown account'} · {String(t.category)} · asked {fmtDate(t.created_at)}
                                {lastSender(t) === 'user' && threadFor(t).length > 0 ? ' · client replied last' : ''}
                              </span>
                            </span>
                            {requestedPlan(t) && user && (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 750, color: MUTED, whiteSpace: 'nowrap' }}>
                                <span className="sa-plan" style={{ background: 'var(--sa-soft)', color: MUTED }}>{planLabel(user.plan)}</span>
                                <span style={{ color: ORANGE, display: 'inline-flex' }}>{I.arrowRight}</span>
                                <span className="sa-plan" style={{ background: 'var(--sa-accent-soft)', color: 'var(--sa-accent-ink)' }}>{planLabel(String(requestedPlan(t)))}</span>
                              </span>
                            )}
                            <span className={`sa-pill ${t.status === 'approved' ? 'ok' : t.status === 'rejected' ? 'bad' : 'neutral'}`}>
                              {t.status === 'approved' ? I.checkCircle : t.status === 'rejected' ? I.xCircle : I.clock}
                              {String(t.status)}
                            </span>
                            <button className="sa-btn sa-btn-ghost" style={{ minHeight: 40, padding: '8px 14px' }} aria-label="Open conversation" title="Open conversation"
                              onClick={() => {
                                setOpenThreadId(id);
                                setReplyDraft('');
                              }}>
                              {I.chat} Open
                            </button>
                            <button className="sa-danger-btn" aria-label="Delete ticket"
                              onClick={() => askDelete('cd_support_tickets', t.id, `ticket “${String(t.subject)}”`)}>
                              {I.trash} Delete
                            </button>
                          </div>
                          </div>
                        );
                      })}
                    </section>
                  </>
                )}
                {(approvalStatus === 'decided' || approvalStatus === 'all') && decided.length > 0 && (
                  <Pager shown={decidedShown} total={decided.length} pageSize={10}
                    onMore={() => setDecidedShown((n) => n + 10)}
                    onAll={() => setDecidedShown(decided.length)} />
                )}
                {data.tickets.length === 0 && (
                  <div className="sa-card sa-empty">
                    <BrandLogo size={76} />
                    <p style={{ color: MUTED, margin: '10px 0 0' }}>No tickets yet. Plan upgrade and support requests will appear here.</p>
                  </div>
                )}
                {openThreadId && renderConversationPopup()}
              </>
              );
            })()}

            {section === 'notices' && (() => {
              const rows = data.publicNotices ?? [];
              const published = rows.filter((n) => n.status === 'published');
              const TYPE_LABELS: Record<string, string> = {
                notice: 'Public Notice', press: 'Press Release',
                advisory: 'Advisory', statement: 'Statement',
                circular: 'Circular', announcement: 'Announcement',
              };
              const STYLE_LABELS: Record<string, string> = {
                'bank-classic': 'Bank Classic',
                'letterhead-press': 'Letterhead Press',
                'poster-card': 'Poster Card', framed: 'Framed Official',
              };
              const typeBreakdown = Object.entries(TYPE_LABELS)
                .map(([id, label]) => ({
                  label, count: rows.filter((n) => n.type === id).length,
                }))
                .filter((t) => t.count > 0)
                .map((t) => `${t.count} ${t.label.toLowerCase()}${t.count === 1 ? '' : 's'}`)
                .join(' · ');
              return (
                <>
                  <section className="sa-card" style={{ marginBottom: 16 }}>
                    <h3 style={{ margin: '0 0 6px', fontFamily: FONT_HEAD }}>
                      {rows.length} total · {published.length} published
                      {typeBreakdown ? ` · ${typeBreakdown}` : ''}
                    </h3>
                    <p style={{ color: MUTED, margin: 0, fontSize: 13.5 }}>
                      Published items are live at <a href="/notices" target="_blank" rel="noreferrer">/notices</a>.
                      Unpublish or delete anything that should not be public.
                      {rows.length === 0 && ' Nothing yet — or the phase-10 migration has not run.'}
                    </p>
                  </section>
                  {rows.map((n) => {
                    const owner = users.find((u) => u.id === String(n.user_id));
                    return (
                      <section key={String(n.id)} className="sa-card" style={{ marginBottom: 12 }}>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 6 }}>
                          <span className="sa-badge" style={{
                            position: 'static',
                            ...(/^#[0-9a-fA-F]{6}$/.test(String(n.accent_color || ''))
                              ? { background: String(n.accent_color), color: '#fff' }
                              : {}),
                          }}>
                            {TYPE_LABELS[String(n.type)] ?? 'Public Notice'}
                          </span>
                          {STYLE_LABELS[String(n.design_style)] && (
                            <span style={{ fontSize: 12.5, color: MUTED }}>
                              {STYLE_LABELS[String(n.design_style)]}
                            </span>
                          )}
                          <span style={{ fontSize: 12.5, color: MUTED }}>{String(n.category || '')}</span>
                          <span style={{
                            fontSize: 12, fontWeight: 800, padding: '2px 9px', borderRadius: 999,
                            background: n.status === 'published' ? C.successBg : C.warningBg,
                            color: n.status === 'published' ? C.successInk : C.warningInk,
                          }}>{n.status === 'published' ? 'Published' : 'Draft'}</span>
                          <span style={{ fontSize: 12.5, color: MUTED }}>
                            {String(n.notice_date || '').slice(0, 10)}
                          </span>
                        </div>
                        <h3 style={{ margin: '0 0 4px', fontFamily: FONT_HEAD, fontSize: 16 }}>
                          {String(n.title || '(untitled)')}
                        </h3>
                        <p style={{ color: MUTED, margin: '0 0 12px', fontSize: 13 }}>
                          {String(n.organisation || '')}
                          {owner ? ` · ${owner.email}` : ''}
                        </p>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          {n.status === 'published' && (
                            <a className="sa-btn sa-btn-ghost" href={`/notices/${String(n.slug)}`}
                              target="_blank" rel="noreferrer">View public page</a>
                          )}
                          {n.status === 'published' && (
                            <button type="button" className="sa-btn sa-btn-ghost"
                              disabled={busy === `notice-unpub-${String(n.id)}`}
                              onClick={() => askConfirm(
                                'Unpublish this item?',
                                `“${String(n.title)}” will be hidden from the public page immediately. The customer keeps it as a draft.`,
                                'Unpublish', false,
                                () => act({ action: 'notice-unpublish', id: String(n.id) }, `notice-unpub-${String(n.id)}`))}>
                              Unpublish
                            </button>
                          )}
                          <button type="button" className="sa-btn sa-btn-ghost"
                            onClick={() => askDelete('cd_public_notices', n.id, String(n.title || 'public notice'))}>
                            Delete
                          </button>
                        </div>
                      </section>
                    );
                  })}
                </>
              );
            })()}

            {section === 'marketing' && (
              <MarketingSection
                users={marketingUsers}
                pushDevices={data.totals?.pushSubscriptions ?? data.pushSubscriptions.length}
                smtpReady={Boolean(data.audienceConfig?.smtpConfigured)}
                smtpFrom={data.audienceConfig?.smtpFrom ?? ''}
                onAi={aiEmailDraftFor}
                onSendSegment={(segment, userIds, subject, body) =>
                  act({ action: 'marketing-send', segment, userIds, subject, text: body }, 'marketing-send')}
                onPushBroadcast={(title, text, url) =>
                  act({ action: 'push-broadcast', title, text, url }, 'marketing-push')}
                history={(data.marketingSends ?? []).map((r) => ({
                  segment: String(r.segment || ''), subject: String(r.subject || ''),
                  recipient_count: Number(r.recipient_count || 0),
                  sent_count: Number(r.sent_count || 0),
                  failed_count: Number(r.failed_count || 0),
                  created_at: r.created_at, kind: String(r.kind || ''),
                }))}
                showToast={showToast}
              />
            )}

            {section === 'site' && (
              <>
                <section className="sa-card" style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
                  <span className="sa-stat-ic" style={{ background: C.infoBg, color: C.infoInk, width: 52, height: 52, borderRadius: 16 }}>{I.globe}</span>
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
                    <BrandLogo />
                    <h3 style={{ margin: '12px 0 4px', fontFamily: FONT_HEAD }}>No site check yet</h3>
                    <p style={{ color: MUTED, margin: '0 0 18px' }}>
                      Run one live check and this page fills with page speed, uptime and the slowest pages.
                    </p>
                    {checkButton}
                  </section>
                ) : (
                  <>
                    <section className="sa-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(220px,100%),1fr))', marginBottom: 16 }}>
                      <StatCard ic={I.checkCircle}
                        bg={pagesUp === checkList.length ? C.successBg : C.warningBg}
                        color={pagesUp === checkList.length ? C.successInk : C.warningInk}
                        label="Pages up"
                        value={<><CountUp value={pagesUp} /> <span style={{ fontSize: 18, color: MUTED }}>/ {ALL_PAGES.length}</span></>}
                        sub={checking ? `Checking… ${checkedCount} done` : checkedAt ? `Checked ${checkedAt.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : ''} />
                      <StatCard ic={I.gauge} bg={C.infoBg} color={C.infoInk} label="Average response"
                        value={<><CountUp value={avgMs} /> <span style={{ fontSize: 18, color: MUTED }}>ms</span></>}
                        sub={`Across ${checkList.length} pages checked`} />
                      <StatCard ic={I.rocket} bg="var(--sa-accent-soft)" color={C.accentInk} label="Fastest page"
                        value={<>{checkList.length ? Math.min(...checkList.map((p) => p.result.ms)) : 0} <span style={{ fontSize: 18, color: MUTED }}>ms</span></>}
                        sub={checkList.length ? [...checkList].sort((a, b) => a.result.ms - b.result.ms)[0].path : '—'} />
                      <div className="sa-card sa-lift" style={{ display: 'grid', placeItems: 'center', gap: 10, textAlign: 'center' }}>
                        <span className="sa-stat-ic" style={{ background: C.accentSoft, color: C.accentInk }}>{I.refresh}</span>
                        {checkButton}
                        <span style={{ color: MUTED, fontSize: 12.5 }}>Live check from your browser</span>
                      </div>
                    </section>

                    <section className="sa-card" style={{ marginBottom: 16 }}>
                      <CardHead ic={I.clock} bg={C.warningBg} color={C.warningInk}
                        title="Slowest pages" desc="Where a visitor waits longest — fix these first." />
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

                <section className="sa-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(280px,100%),1fr))' }}>
                  <div className="sa-card">
                    <CardHead ic={I.mail} bg={C.accentSoft} color={C.accentInk}
                      title="Email delivery" desc="All accounts, loaded rows. Rate = sent ÷ (sent + failed); other statuses shown separately." />
                    <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                      <svg width="104" height="104" viewBox="0 0 104 104">
                        <circle cx="52" cy="52" r="44" fill="none" stroke="var(--sa-soft)" strokeWidth="11" />
                        <circle cx="52" cy="52" r="44" fill="none" stroke={ORANGE} strokeWidth="11" strokeLinecap="round"
                          strokeDasharray={`${(stats.health / 100) * 276} 276`} transform="rotate(-90 52 52)"
                          style={{ transition: 'stroke-dasharray 1s ease' }} />
                        <text x="52" y="50" textAnchor="middle" fontSize="24" fontWeight="850" fill={INK}>{stats.health}%</text>
                        <text x="52" y="68" textAnchor="middle" fontSize="11" fill={MUTED}>delivered</text>
                      </svg>
                      <div style={{ fontSize: 14, lineHeight: 2 }}>
                        Sent <strong>{stats.sent}</strong><br />
                        Failed <strong>{stats.failed}</strong><br />
                        {stats.emailOther > 0 && <>Other status <strong>{stats.emailOther}</strong><br /></>}
                        Letter outputs in all <strong>{(stats.sent + stats.letters).toLocaleString('en-IN')}</strong>
                        <span style={{ color: MUTED }}> ({stats.letters.toLocaleString('en-IN')} printed/PDF + {stats.sent} emailed)</span>
                      </div>
                    </div>
                  </div>

                  <div className="sa-card">
                    <CardHead ic={I.crown} bg={C.warningBg} color={C.warningInk}
                      title="Users by plan" desc={`${users.length} accounts in all`} />
                    <div style={{ display: 'grid', gap: 14 }}>
                      {planCounts.map(({ plan, count }, i) => (
                        <div key={plan}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 6 }}>
                            <span style={{ fontWeight: 700 }}>{planLabel(plan)}</span>
                            <strong>{count}</strong>
                          </div>
                          <span className="sa-bar-track" style={{ display: 'block' }}>
                            <span className="sa-bar-fill" style={{
                              width: `${users.length ? Math.max(3, (count / users.length) * 100) : 0}%`,
                              background: ['#94a3b8', '#f26a36', '#0f766e', '#2563eb', '#7c6aae'][i],
                            }} />
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="sa-card" style={{ gridColumn: '1 / -1' }}>
                    <CardHead ic={I.chart} bg={C.tealBg} color={C.tealInk}
                      title="Campaigns per month" desc="Last 12 months, all users" />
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

            {section === 'audience' && (() => {
              const cfg = data.audienceConfig;
              const subs = data.newsletter;
              const active = subs.filter((n) => n.status === 'subscribed');
              const aud = audienceCounts(subs);
              const shownSubs = subs.filter((n) =>
                !nlSearch || `${String(n.email)} ${String(n.status)} ${String(n.source)}`
                  .toLowerCase().includes(nlSearch.toLowerCase()));
              const push = data.pushSubscriptions;
              const exportNewsletterCsv = () => {
                const head = 'email,status,source,subscribed_on,unsubscribed_on';
                const lines = subs.map((n) => [
                  n.email, n.status, n.source,
                  n.consent_at ? String(n.consent_at).slice(0, 10) : '',
                  n.unsubscribed_at ? String(n.unsubscribed_at).slice(0, 10) : '',
                ].map(csvCell).join(','));
                const blob = new Blob([[head, ...lines].join('\n')], { type: 'text/csv' });
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = 'swalekhani-newsletter.csv';
                a.click();
                URL.revokeObjectURL(a.href);
              };
              const copyActiveEmails = async () => {
                try {
                  await navigator.clipboard.writeText(active.map((n) => String(n.email)).join(', '));
                  showToast(`Copied ${active.length} subscribed email address(es).`);
                } catch {
                  showToast('Copy failed — your browser blocked clipboard access.', true);
                }
              };
              const shownPush = push.filter((d) =>
                !pushSearch || `${String(d.id)} ${String(d.endpoint_host || '')} ${String(d.user_agent || '')}`
                  .toLowerCase().includes(pushSearch.toLowerCase()));
              /* Email-maker toolbar: wraps/inserts markdown at the cursor. */
              const insertFormat = (kind: 'bold' | 'italic' | 'heading' | 'list' | 'link' | 'button' | 'divider' | 'image') => {
                const ta = nlBodyRef.current;
                const start = ta?.selectionStart ?? nlBody.length;
                const end = ta?.selectionEnd ?? nlBody.length;
                const sel = nlBody.slice(start, end);
                let insert = '';
                if (kind === 'bold') insert = `**${sel || 'bold text'}**`;
                else if (kind === 'italic') insert = `*${sel || 'italic text'}*`;
                else if (kind === 'heading') insert = `\n\n## ${sel || 'Heading'}\n\n`;
                else if (kind === 'list') insert = (sel || 'First point\nSecond point')
                  .split('\n').map((l) => `- ${l.replace(/^-\s+/, '')}`).join('\n');
                else if (kind === 'divider') insert = '\n\n---\n\n';
                else {
                  const label = kind === 'link' ? 'Link URL (https://…)'
                    : kind === 'button' ? 'Button link URL (https://…)' : 'Image URL (https://…)';
                  const url = window.prompt(label, 'https://');
                  if (!url) return;
                  if (!/^https?:\/\//i.test(url.trim())) {
                    showToast('That URL must start with https:// — nothing was inserted.', true);
                    return;
                  }
                  if (kind === 'link') insert = `[${sel || 'link text'}](${url.trim()})`;
                  else if (kind === 'button') insert = `\n\n[[${sel || 'Open Swalekhani'}]](${url.trim()})\n\n`;
                  else insert = `\n\n![${sel || 'Image'}](${url.trim()})\n\n`;
                }
                setNlBody(nlBody.slice(0, start) + insert + nlBody.slice(end));
                requestAnimationFrame(() => {
                  const el = nlBodyRef.current;
                  if (el) { el.focus(); el.setSelectionRange(start + insert.length, start + insert.length); }
                });
              };
              const generateAiEmail = async () => {
                if (!nlAiPrompt.trim()) {
                  showToast('Tell the AI what the email is about first.', true);
                  return;
                }
                setNlAiBusy(true);
                try {
                  const r = await dashboardApi<{ ok?: boolean; message: string; subject?: string; body?: string }>(
                    '/api/super-admin',
                    { method: 'POST', body: JSON.stringify({
                      action: 'ai-email', prompt: nlAiPrompt.trim(),
                      subject: nlSubject, text: nlBody,
                    }) });
                  if (r.ok === false || !r.subject || !r.body) {
                    showToast(r.message, true);
                  } else {
                    setNlSubject(r.subject);
                    setNlBody(r.body);
                    showToast(r.message);
                  }
                } catch (e) {
                  showToast(e instanceof Error ? e.message : 'AI draft failed. Nothing was inserted.', true);
                } finally { setNlAiBusy(false); }
              };
              const configNote = (ok: boolean, okText: string, missing: string[], fix: string) => (
                <div className={`sa-config ${ok ? 'ok' : 'warn'}`} role={ok ? undefined : 'alert'}>
                  <span className="sa-config-ic">{ok ? I.checkCircle : I.alert}</span>
                  <span>
                    <b>{ok ? 'Sender ready' : 'Sender not configured yet'}</b>
                    {ok ? okText : <>Missing env var(s): {missing.join(', ')}. {fix} Sending stays blocked until this is set — subscribers and lists below still work.</>}
                  </span>
                </div>
              );
              return (
                <>
                  <div className="sa-tabs" role="tablist" aria-label="Audience channels">
                    <button role="tab" aria-selected={audienceTab === 'newsletter'}
                      className={`sa-tab${audienceTab === 'newsletter' ? ' on' : ''}`}
                      onClick={() => setAudienceTab('newsletter')}>
                      <span className="sa-tab-ic">{I.mail}</span>
                      <span>
                        <b>Newsletter</b>
                        <span>{aud.subscribed} subscribed · {aud.unsubscribed} unsubscribed{aud.other ? ` · ${aud.other} other` : ''} · {aud.total} total</span>
                      </span>
                    </button>
                    <button role="tab" aria-selected={audienceTab === 'push'}
                      className={`sa-tab${audienceTab === 'push' ? ' on' : ''}`}
                      onClick={() => setAudienceTab('push')}>
                      <span className="sa-tab-ic">{I.bell}</span>
                      <span>
                        <b>Push notifications</b>
                        <span>{push.length} device{push.length === 1 ? '' : 's'} (separate from newsletter)</span>
                      </span>
                    </button>
                  </div>

                  {audienceTab === 'newsletter' && (
                    <>
                      <div className="sa-aud-banner newsletter">
                        <span className="sa-stat-ic" style={{ background: C.accentSoft, color: C.accentInk }}>{I.mail}</span>
                        <div>
                          <h3 style={{ fontFamily: FONT_HEAD }}>Newsletter — email channel</h3>
                          <p>One short email a month to subscribed readers. Design it in the email maker below,
                            preview it exactly as readers see it, then dry-run, test, and send.</p>
                        </div>
                      </div>
                      <div className="sa-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(190px,100%),1fr))' }}>
                        <StatCard ic={I.users} bg="var(--sa-accent-soft)" color={C.accentInk} label="Newsletter rows in total"
                          value={<CountUp value={aud.total} />} sub={`${aud.subscribed} subscribed + ${aud.unsubscribed} unsubscribed${aud.other ? ` + ${aud.other} other status` : ''} = ${aud.total}`} />
                        <StatCard ic={I.checkCircle} bg={C.successBg} color={C.successInk} label="Subscribed (mailed)"
                          value={<CountUp value={aud.subscribed} />} sub="Only these receive the next newsletter" />
                        <StatCard ic={I.xCircle} bg="var(--sa-soft)" color={MUTED} label="Unsubscribed"
                          value={<CountUp value={aud.unsubscribed} />} sub={`Never mailed — do-not-email record${aud.other ? ` · ${aud.other} row(s) have another status and are not mailed either` : ''}`} />
                        <StatCard ic={I.send} bg={cfg?.smtpConfigured ? C.tealBg : C.warningBg}
                          color={cfg?.smtpConfigured ? C.tealInk : C.warningInk} label="Email sender"
                          value={<span style={{ fontSize: 23 }}>{cfg?.smtpConfigured ? 'Ready' : 'Not set up'}</span>}
                          sub={cfg?.smtpConfigured
                            ? (cfg.smtpFrom ? `Sending as ${cfg.smtpFrom}` : 'Zoho SMTP configured')
                            : 'Add Zoho SMTP env vars in Vercel'} />
                      </div>

                      <section className="sa-card sa-compose">
                        <CardHead ic={I.mail} bg={C.accentSoft} color={C.accentInk}
                          title="Email maker — send newsletter"
                          desc="Goes only to subscribed readers, each with their own one-click unsubscribe footer. Unsubscribed addresses are never mailed." />
                        {cfg && configNote(cfg.smtpConfigured,
                          `Email sender ready${cfg.smtpFrom ? ` — sending as ${cfg.smtpFrom}` : ''}.`,
                          cfg.smtpMissing,
                          'Add SMTP_HOST, SMTP_USER and SMTP_PASS (Zoho app password) in Vercel to enable sending.')}
                        <div className="sa-email-grid" style={{ marginTop: 14 }}>
                        <div style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
                          <div className="sa-ai-box">
                            <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 13.5, color: C.accentInk }}>
                              {I.sparkle} AI assistance
                            </span>
                            <div className="sa-ai-row">
                              <input className="sa-input" value={nlAiPrompt} maxLength={2000}
                                onChange={(e) => setNlAiPrompt(e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter') generateAiEmail(); }}
                                placeholder="e.g. Announce new RTI templates, warm and short"
                                aria-label="AI email instruction" />
                              <button type="button" className="sa-btn sa-btn-outline" disabled={nlAiBusy}
                                onClick={generateAiEmail}>
                                <span className={nlAiBusy ? 'sa-spin' : ''} style={{ display: 'inline-flex' }}>{I.sparkle}</span>
                                {nlAiBusy ? 'Writing…' : 'Write with AI'}
                              </button>
                            </div>
                            <span className="sa-field-hint">
                              Fills the subject and body below — always review in the preview before sending.
                              {nlBody.trim() ? ' Your current draft is sent as context to improve.' : ''}
                            </span>
                          </div>
                          <label className="sa-field">Subject
                            <input className="sa-input" value={nlSubject} maxLength={200}
                              onChange={(e) => setNlSubject(e.target.value)}
                              placeholder="One short email a month — this month's letters" />
                            <span className="sa-field-hint">Short and clear works best · {nlSubject.length}/200 characters</span>
                          </label>
                          <div className="sa-field">Body
                            <div className="sa-toolbar" role="toolbar" aria-label="Email formatting">
                              <button type="button" className="sa-tool-btn" title="Bold" onClick={() => insertFormat('bold')}><strong>B</strong> Bold</button>
                              <button type="button" className="sa-tool-btn" title="Italic" onClick={() => insertFormat('italic')}><em>I</em> Italic</button>
                              <button type="button" className="sa-tool-btn" title="Heading" onClick={() => insertFormat('heading')}>H Heading</button>
                              <button type="button" className="sa-tool-btn" title="List" onClick={() => insertFormat('list')}>{I.list} List</button>
                              <button type="button" className="sa-tool-btn" title="Link" onClick={() => insertFormat('link')}>{I.link} Link</button>
                              <button type="button" className="sa-tool-btn" title="Button" onClick={() => insertFormat('button')}>Button</button>
                              <button type="button" className="sa-tool-btn" title="Divider" onClick={() => insertFormat('divider')}>— Divider</button>
                              <button type="button" className="sa-tool-btn" title="Image from URL" onClick={() => insertFormat('image')}>{I.image} Image</button>
                            </div>
                            <textarea ref={nlBodyRef} className="sa-textarea" value={nlBody} maxLength={20000}
                              style={{ minHeight: 220 }}
                              onChange={(e) => setNlBody(e.target.value)}
                              placeholder="Namaskar,&#10;&#10;This month on Swalekhani…" aria-label="Newsletter body" />
                            <span className="sa-field-hint">
                              Formatting renders in the sent email and in the live preview. A plain-text
                              version is sent alongside for readers without HTML. Unsubscribe footer is automatic.
                            </span>
                          </div>
                          <label className="sa-field">Test send to one subscribed address (optional)
                            <input className="sa-input" value={nlOnly}
                              onChange={(e) => setNlOnly(e.target.value)}
                              placeholder="Leave empty to send to all subscribed readers" />
                            <span className="sa-field-hint">Safest first step: send a test to yourself, check it, then send to everyone.</span>
                          </label>
                          <div className="sa-recipient-strip">
                            <span style={{ color: C.accentInk, display: 'inline-flex' }}>{I.users}</span>
                            {nlOnly.trim()
                              ? <span>Next send goes to <strong>{nlOnly.trim()}</strong> only (test).</span>
                              : <span>Next send goes to <strong>{active.length} subscribed reader{active.length === 1 ? '' : 's'}</strong>. Unsubscribed addresses are skipped.</span>}
                          </div>
                          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                            <button className="sa-btn sa-btn-ghost" disabled={busy === 'nl-dry'}
                              onClick={() => act(
                                { action: 'newsletter-send', subject: nlSubject, text: nlBody, format: 'markdown', dryRun: true, only: nlOnly.trim() || undefined },
                                'nl-dry')}>
                              Dry run — who would get it?
                            </button>
                            <button className="sa-btn sa-btn-primary" disabled={busy === 'nl-send'}
                              onClick={() => askConfirm(
                                nlOnly.trim() ? 'Send test newsletter?' : 'Send newsletter to all subscribers?',
                                nlOnly.trim()
                                  ? `“${nlSubject}” will be emailed to ${nlOnly.trim()} only.`
                                  : `“${nlSubject}” will be emailed to every subscribed reader — ${active.length} loaded here` +
                                    (data.totals?.newsletter != null && data.totals.newsletter > subs.length
                                      ? ` (the server list is capped, so the real subscribed total may be higher)`
                                      : '') +
                                    `. This cannot be unsent. Type the loaded subscribed count to confirm.`,
                                'Send now', false,
                                () => act(
                                  { action: 'newsletter-send', subject: nlSubject, text: nlBody, format: 'markdown', only: nlOnly.trim() || undefined },
                                  'nl-send'),
                                nlOnly.trim() ? undefined : { typeCount: active.length, typeLabel: 'subscribed readers loaded' })}>
                              {I.send} {nlOnly.trim() ? 'Send test' : `Send to ${active.length} readers`}
                            </button>
                          </div>
                        </div>
                        <div>
                          <span className="sa-field" style={{ marginBottom: 8 }}>Live preview — as readers see it</span>
                          <div className="sa-email-preview" aria-label="Email preview">
                            <div className="sa-email-sheet">
                              <div className="sa-email-brand">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src="/logo4-icon.png" alt="Swalekhani" width={56} height={56} />
                                <b>Swalekhani</b>
                                <span>Letters that get answers</span>
                              </div>
                              <div className="sa-email-rule" />
                              <div className="sa-email-rule2" />
                              <h3 className="sa-email-subject" style={{ fontFamily: FONT_HEAD }}>
                                {nlSubject.trim() || 'Your subject line'}
                              </h3>
                              <EmailPreviewBody body={nlBody} />
                              <div className="sa-email-foot">
                                Swalekhani — Letters that get answers.<br />
                                You are getting this because you asked for one short email a month from Swalekhani.<br />
                                <span className="sa-email-link">Unsubscribe in one click</span><br />
                                Questions? Write to advsanket01@gmail.com — Swinfosystems LLP.
                              </div>
                            </div>
                          </div>
                          <span className="sa-field-hint" style={{ display: 'block', marginTop: 8 }}>
                            Each reader gets their own working unsubscribe link in place of the preview text.
                          </span>
                        </div>
                        </div>
                      </section>

                      <section className="sa-card" style={{ marginTop: 16 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                          <CardHead ic={I.users} bg={C.infoBg} color={C.infoInk}
                            title="Subscribers"
                            desc={`${shownSubs.length} of ${subs.length} shown · search, copy or export the list`} />
                          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                            {!nlSearchOpen ? (
                              <button type="button"
                                className={`sa-search-toggle${nlSearch ? ' has-dot' : ''}`}
                                aria-label="Search subscribers" aria-expanded={false}
                                title="Search subscribers"
                                onClick={() => setNlSearchOpen(true)}>
                                {I.search}
                              </button>
                            ) : (
                              <span className="sa-inline-search">
                                <label className="sa-search">
                                  {I.search}
                                  <input autoFocus value={nlSearch}
                                    onChange={(e) => { setNlSearch(e.target.value); setSubsShown(PAGE_SIZE); }}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Escape') { setNlSearchOpen(false); setNlSearch(''); setSubsShown(PAGE_SIZE); }
                                    }}
                                    placeholder="Search email…" aria-label="Search subscribers" />
                                </label>
                                <button type="button" className="sa-search-close"
                                  aria-label="Close subscriber search"
                                  onClick={() => { setNlSearchOpen(false); setNlSearch(''); setSubsShown(PAGE_SIZE); }}>
                                  {I.x}
                                </button>
                              </span>
                            )}
                            <button className="sa-btn sa-btn-ghost" onClick={copyActiveEmails} disabled={!active.length}>
                              {I.copy} Copy subscribed emails
                            </button>
                            <button className="sa-btn sa-btn-ghost" onClick={exportNewsletterCsv} disabled={!subs.length}>
                              {I.download} Export CSV
                            </button>
                          </div>
                        </div>
                        {shownSubs.length === 0 ? (
                          <div className="sa-empty">
                            <BrandLogo />
                            <p>{subs.length ? 'No subscriber matches that search.' : 'No newsletter subscribers yet — the signup form is live on the site.'}</p>
                          </div>
                        ) : (
                          <div className="sa-sub-grid">
                            {shownSubs.slice(0, subsShown).map((n) => (
                              <article key={String(n.email)} className="sa-sub-card">
                                <Avatar label={String(n.email)} size={44} round={22} />
                                <div className="sa-sub-main">
                                  <strong style={{ overflowWrap: 'anywhere' }}>{String(n.email)}</strong>
                                  {(looksSuspicious(n.email) || looksSuspicious(n.source) || looksSuspicious((n as Row).name)) && (
                                    <span className="sa-pill bad" style={{ textTransform: 'none', whiteSpace: 'normal' }}
                                      title="This row contains code-like text. It is shown as plain text and cannot run. Check it before mailing; delete it manually only if you decide to.">
                                      {I.alert} Suspicious / invalid entry — shown as plain text, check before mailing
                                    </span>
                                  )}
                                  <span className="sa-sub-meta">
                                    {String(n.source || 'website')} · joined {fmtDate(n.consent_at || n.created_at)}
                                    {n.status !== 'subscribed' && n.unsubscribed_at
                                      ? ` · left ${fmtDate(n.unsubscribed_at)}` : ''}
                                  </span>
                                  <div className="sa-sub-foot">
                                    <span className={`sa-pill ${n.status === 'subscribed' ? 'ok' : 'neutral'}`}>
                                      {String(n.status)}
                                    </span>
                                    <button className="sa-danger-btn" style={{ marginLeft: 'auto' }}
                                      aria-label={`Delete subscriber ${String(n.email)}`}
                                      disabled={busy === `nl-del-${String(n.email)}`}
                                      onClick={() => askConfirm(
                                        'Delete this subscriber?',
                                        `${String(n.email)} will be permanently removed from the newsletter list. ` +
                                        'Note: deleting an unsubscribed record removes the do-not-email block, so they could sign up again.',
                                        'Delete permanently', true,
                                        () => act(
                                          { action: 'newsletter-delete', email: String(n.email) },
                                          `nl-del-${String(n.email)}`))}>
                                      {I.trash} Delete
                                    </button>
                                  </div>
                                </div>
                              </article>
                            ))}
                          </div>
                        )}
                      </section>
                    </>
                  )}

                  {audienceTab === 'newsletter' && (
                    <Pager shown={subsShown} total={shownSubs.length}
                      onMore={() => setSubsShown((n) => n + PAGE_SIZE)}
                      capNote={data.totals?.newsletter != null && data.totals.newsletter > subs.length
                        ? `server loaded the newest ${subs.length} of ${data.totals.newsletter.toLocaleString('en-IN')} subscribers — older ones are not in this list (sends still go to everyone subscribed)`
                        : undefined} />
                  )}

                  {audienceTab === 'push' && (
                    <>
                      <div className="sa-aud-banner push">
                        <span className="sa-stat-ic" style={{ background: C.infoBg, color: C.infoInk }}>{I.bell}</span>
                        <div>
                          <h3 style={{ fontFamily: FONT_HEAD }}>Push notifications — device channel</h3>
                          <p>Short alerts on subscribed browsers and phones. Separate from the newsletter:
                            no email addresses here, only devices. Test one device before any broadcast.</p>
                        </div>
                      </div>
                      <div className="sa-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(190px,100%),1fr))' }}>
                        <StatCard ic={I.bell} bg="var(--sa-accent-soft)" color={C.accentInk} label="Push subscriptions"
                          value={<CountUp value={push.length} />}
                          sub="Browsers that allowed notifications" />
                        <StatCard ic={I.globe} bg={C.infoBg} color={C.infoInk} label="Push services"
                          value={<CountUp value={new Set(push.map((p) => String(p.endpoint_host || ''))).size} />}
                          sub={[...new Set(push.map((p) => String(p.endpoint_host || 'unknown')))].slice(0, 3).join(', ') || '—'} />
                        <StatCard ic={I.send} bg={cfg?.vapidConfigured ? C.tealBg : C.warningBg}
                          color={cfg?.vapidConfigured ? C.tealInk : C.warningInk} label="Push sender"
                          value={<span style={{ fontSize: 23 }}>{cfg?.vapidConfigured ? 'Ready' : 'Not set up'}</span>}
                          sub={cfg?.vapidConfigured ? 'VAPID keys configured' : 'Add VAPID keys in Vercel'} />
                      </div>

                      <section className="sa-card sa-compose">
                        <CardHead ic={I.bell} bg={C.infoBg} color={C.infoInk}
                          title="Send push broadcast"
                          desc="A notification on every subscribed browser. Tapping it opens the page you choose." />
                        {cfg && configNote(cfg.vapidConfigured,
                          'Push sender ready — VAPID keys are configured.',
                          cfg.vapidMissing,
                          'Add the VAPID keys in Vercel (docs/push-newsletter-setup.md) to enable sending.')}
                        <div style={{ display: 'grid', gap: 12, marginTop: 14 }}>
                          <label className="sa-field">Title
                            <input className="sa-input" value={pushTitle} maxLength={120}
                              onChange={(e) => setPushTitle(e.target.value)}
                              placeholder="New letter templates are live" />
                            <span className="sa-field-hint">The bold first line on the phone · {pushTitle.length}/120 characters</span>
                          </label>
                          <label className="sa-field">Message
                            <input className="sa-input" value={pushBody} maxLength={300}
                              onChange={(e) => setPushBody(e.target.value)}
                              placeholder="Write a professional letter in minutes — try the new templates." />
                            <span className="sa-field-hint">One short line — phones cut long messages · {pushBody.length}/300 characters</span>
                          </label>
                          <label className="sa-field">Opens page
                            <input className="sa-input" value={pushUrl}
                              onChange={(e) => setPushUrl(e.target.value)}
                              placeholder="/templates" />
                            <span className="sa-field-hint">Site path opened when the notification is tapped, e.g. /templates</span>
                          </label>
                          <div className="sa-recipient-strip">
                            <span style={{ color: C.accentInk, display: 'inline-flex' }}>{I.smartphone}</span>
                            <span>
                              Preview: <strong>{pushTitle.trim() || 'Notification title'}</strong>
                              {pushBody.trim() ? <> — {pushBody.trim()}</> : null}
                              {' '}· goes to <strong>all {data.totals?.pushSubscriptions ?? push.length} device{(data.totals?.pushSubscriptions ?? push.length) === 1 ? '' : 's'}</strong>, opens {pushUrl || '/'}.
                              Use a row&apos;s Test button first to check one device.
                            </span>
                          </div>
                          <div>
                            <button className="sa-btn sa-btn-primary" disabled={busy === 'push-send' || !push.length}
                              onClick={() => {
                                const totalDevices = data.totals?.pushSubscriptions ?? push.length;
                                askConfirm(
                                  'Send push to ALL subscribed devices?',
                                  `“${pushTitle}” will be pushed to all ${totalDevices} subscribed browser(s) — every device, no segment — opening ${pushUrl || '/'}. This cannot be unsent. Type the device count to confirm.`,
                                  'Send broadcast', true,
                                  () => act(
                                    { action: 'push-broadcast', title: pushTitle, text: pushBody, url: pushUrl },
                                    'push-send'),
                                  { typeCount: totalDevices, typeLabel: 'subscribed devices' });
                              }}>
                              {I.bell} Send to {data.totals?.pushSubscriptions ?? push.length} devices
                            </button>
                          </div>
                        </div>
                      </section>

                      <section className="sa-card" style={{ marginTop: 16 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                          <CardHead ic={I.smartphone} bg={C.infoBg} color={C.infoInk}
                            title="Subscribed devices"
                            desc={`${shownPush.length} of ${push.length} shown · endpoint addresses and keys stay on the server — only the push service and device are shown.`} />
                          {!pushSearchOpen ? (
                            <button type="button"
                              className={`sa-search-toggle${pushSearch ? ' has-dot' : ''}`}
                              aria-label="Search push devices" aria-expanded={false}
                              title="Search devices"
                              onClick={() => setPushSearchOpen(true)}>
                              {I.search}
                            </button>
                          ) : (
                            <span className="sa-inline-search">
                              <label className="sa-search">
                                {I.search}
                                <input autoFocus value={pushSearch}
                                  onChange={(e) => { setPushSearch(e.target.value); setPushShown(PAGE_SIZE); }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Escape') { setPushSearchOpen(false); setPushSearch(''); setPushShown(PAGE_SIZE); }
                                  }}
                                  placeholder="Search service or device…" aria-label="Search push devices" />
                              </label>
                              <button type="button" className="sa-search-close"
                                aria-label="Close device search"
                                onClick={() => { setPushSearchOpen(false); setPushSearch(''); setPushShown(PAGE_SIZE); }}>
                                {I.x}
                              </button>
                            </span>
                          )}
                        </div>
                        {push.length === 0 ? (
                          <div className="sa-empty">
                            <BrandLogo />
                            <p>No push subscriptions yet — visitors can enable notifications in site Settings.</p>
                          </div>
                        ) : shownPush.length === 0 ? (
                          <div className="sa-empty">
                            <p>No device matches that search.</p>
                          </div>
                        ) : (
                          <div className="sa-sub-grid">
                            {shownPush.slice(0, pushShown).map((p) => (
                              <article key={String(p.id)} className="sa-sub-card">
                                <span className="sa-stat-ic" style={{ background: C.infoBg, color: C.infoInk, width: 44, height: 44, borderRadius: 22 }}>
                                  {I.smartphone}
                                </span>
                                <div className="sa-sub-main">
                                  <strong>Device {String(p.id)}</strong>
                                  <span className="sa-sub-meta" title={String(p.user_agent || '')}>
                                    {String(p.endpoint_host || 'push service')} · subscribed {fmtDate(p.created_at)}
                                  </span>
                                  <div className="sa-sub-foot">
                                    <button className="sa-btn sa-btn-outline" style={{ padding: '8px 14px', minHeight: 42 }}
                                      disabled={busy === `push-test-${String(p.id)}`}
                                      onClick={() => act(
                                        {
                                          action: 'push-test', id: String(p.id),
                                          title: pushTitle.trim() || 'Test notification from Swalekhani',
                                          text: pushBody.trim() || 'Notifications are working.',
                                          url: pushUrl || '/',
                                        },
                                        `push-test-${String(p.id)}`)}>
                                      {I.send} Test this device
                                    </button>
                                    <button className="sa-danger-btn" style={{ marginLeft: 'auto' }}
                                      aria-label={`Delete push subscription ${String(p.id)}`}
                                      disabled={busy === `push-del-${String(p.id)}`}
                                      onClick={() => askConfirm(
                                        'Delete this push subscription?',
                                        `Subscription ${String(p.id)} will be removed and that browser will stop receiving Swalekhani notifications.`,
                                        'Delete permanently', true,
                                        () => act(
                                          { action: 'push-delete', id: String(p.id) },
                                          `push-del-${String(p.id)}`))}>
                                      {I.trash} Delete
                                    </button>
                                  </div>
                                </div>
                              </article>
                            ))}
                          </div>
                        )}
                        <Pager shown={pushShown} total={shownPush.length}
                          onMore={() => setPushShown((n) => n + PAGE_SIZE)}
                          capNote={data.totals?.pushSubscriptions != null && data.totals.pushSubscriptions > push.length
                            ? `server loaded the newest ${push.length} of ${data.totals.pushSubscriptions.toLocaleString('en-IN')} devices — older ones are not in this list (broadcasts still go to every device)`
                            : undefined} />
                      </section>
                    </>
                  )}
                </>
              );
            })()}

            {section === 'calendar' && (() => {
              const { y, m } = calCursor;
              const first = new Date(y, m, 1);
              const lead = (first.getDay() + 6) % 7; // Monday-first
              const cells = Array.from({ length: 42 }, (_, i) => new Date(y, m, i - lead + 1));
              const emailOf = (id: unknown) => users.find((u) => u.id === id)?.email || 'unknown';
              const dayItems = (d: Date) => {
                const same = (v: unknown) => v && new Date(String(v)).toDateString() === d.toDateString();
                return {
                  signups: data.authUsers.filter((u) => same(u.created_at)),
                  logins: data.logins.filter((l) => l.event === 'login' && same(l.created_at)),
                  campaigns: data.campaigns.filter((c) => same(c.created_at)),
                  emails: data.emails.filter((e) => same(e.created_at)),
                  tickets: data.tickets.filter((t) => same(t.created_at)),
                };
              };
              const sel = new Date(selectedDay);
              const selItems = dayItems(sel);
              const monthLabel = first.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
              const move = (delta: number) => {
                const n = new Date(y, m + delta, 1);
                setCalCursor({ y: n.getFullYear(), m: n.getMonth() });
              };
              const ageing = data.tickets
                .filter((t) => t.status === 'open')
                .sort((a, b) => new Date(String(a.created_at)).getTime() - new Date(String(b.created_at)).getTime());
              const dot = (colour: string, n: number, label: string) =>
                n > 0 ? (
                  <span key={label} title={`${n} ${label}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                    <i style={{ background: colour }} />
                  </span>
                ) : null;
              return (
              <>
                <section className="sa-card">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
                    <span className="sa-stat-ic" style={{ background: C.tealBg, color: C.tealInk }}>{I.calendar}</span>
                    <h3 style={{ margin: 0, fontFamily: FONT_HEAD, fontSize: 20, flex: '1 1 auto', whiteSpace: 'nowrap' }}>{monthLabel}</h3>
                    <button className="sa-btn sa-btn-ghost sa-cal-nav" onClick={() => move(-1)} aria-label="Previous month">
                      <span style={{ display: 'inline-flex', transform: 'rotate(180deg)' }}>{I.chevron}</span> Prev
                    </button>
                    <button className="sa-btn sa-btn-ghost sa-cal-nav" onClick={() => {
                      const n = new Date();
                      setCalCursor({ y: n.getFullYear(), m: n.getMonth() });
                      setSelectedDay(n.toDateString());
                    }}>{I.calendar} Today</button>
                    <button className="sa-btn sa-btn-ghost sa-cal-nav" onClick={() => move(1)} aria-label="Next month">
                      Next {I.chevron}
                    </button>
                  </div>
                  <div className="sa-cal2">
                    {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                      <div key={d} style={{ color: MUTED, fontSize: 12, fontWeight: 800, textAlign: 'center', padding: '2px 0' }}>{d}</div>
                    ))}
                    {cells.map((d, i) => {
                      const items = dayItems(d);
                      const total = items.signups.length + items.campaigns.length +
                        items.emails.length + items.tickets.length;
                      const isToday = d.toDateString() === today.toDateString();
                      const isSel = d.toDateString() === selectedDay;
                      return (
                        <button key={i} className={`sa-cal2-day${isSel ? ' sel' : ''}`}
                          onClick={() => setSelectedDay(d.toDateString())}
                          style={{
                            opacity: d.getMonth() === m ? 1 : 0.42,
                            background: isToday && !isSel ? 'var(--sa-accent-soft)' : undefined,
                            borderColor: isToday && !isSel ? ORANGE : undefined,
                          }}>
                          <strong style={{ fontSize: 13.5, color: isToday ? C.accentInk : undefined }}
                            title={isToday ? 'Today' : undefined}>
                            {d.getDate()}
                          </strong>
                          <span className="sa-dots">
                            {dot('#15803d', items.signups.length, 'signups')}
                            {dot('#f26a36', items.emails.length, 'emails')}
                            {dot('#3b82f6', items.campaigns.length, 'campaigns')}
                            {dot('#dc2626', items.tickets.length, 'tickets')}
                            {dot('#0369a1', items.logins.length, 'logins')}
                          </span>
                          {total > 0 && (
                            <span className="sa-counts">
                              {[
                                items.signups.length ? `${items.signups.length} signup${items.signups.length > 1 ? 's' : ''}` : '',
                                items.emails.length ? `${items.emails.length} emails` : '',
                                items.campaigns.length ? `${items.campaigns.length} campaigns` : '',
                                items.tickets.length ? `${items.tickets.length} tickets` : '',
                                items.logins.length ? `${items.logins.length} logins` : '',
                              ].filter(Boolean).join(' · ')}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <div style={{ display: 'flex', gap: 16, marginTop: 16, fontSize: 13, color: MUTED, flexWrap: 'wrap' }}>
                    {[['#15803d', 'Signups'], ['#f26a36', 'Emails'], ['#3b82f6', 'Campaigns'],
                      ['#dc2626', 'Tickets'], ['#0369a1', 'Logins']].map(([colour, label]) => (
                      <span key={label} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <i style={{ width: 9, height: 9, borderRadius: '50%', background: colour, display: 'block' }} />{label}
                      </span>
                    ))}
                    <span>Tap any day for its full list below.</span>
                  </div>
                </section>

                <div className="sa-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(300px,100%),1fr))', marginTop: 16 }}>
                  <section className="sa-card">
                    <CardHead ic={I.calendar} bg={C.accentSoft} color={C.accentInk}
                      title={sel.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                      desc="Everything recorded on this day, across all users" />
                    {selItems.signups.length + selItems.campaigns.length + selItems.emails.length +
                      selItems.tickets.length + selItems.logins.length === 0 && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '10px 0' }}>
                        <BrandLogo size={58} />
                        <p style={{ color: MUTED, margin: 0 }}>Quiet day — nothing recorded.</p>
                      </div>
                    )}
                    {selItems.signups.map((u) => (
                      <div key={String(u.id)} className="sa-mini-row">
                        <span style={{ color: C.successInk }}>{I.users}</span>
                        <span style={{ flex: 1 }}><strong>New signup</strong> · {String(u.email)}</span>
                        <span style={{ color: MUTED, fontSize: 12.5 }}>{fmtTime(u.created_at)}</span>
                      </div>
                    ))}
                    {selItems.campaigns.map((c) => (
                      <div key={String(c.id)} className="sa-mini-row">
                        <span style={{ color: ORANGE }}>{I.rocket}</span>
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <strong style={{ overflowWrap: 'anywhere' }}>{String(c.name || 'Campaign')}</strong>
                          <span style={{ color: MUTED }}> · {emailOf(c.user_id)}</span>
                        </span>
                        <span className="sa-pill info">{String(c.status || 'draft')}</span>
                      </div>
                    ))}
                    {selItems.tickets.map((t) => (
                      <div key={String(t.id)} className="sa-mini-row">
                        <span style={{ color: C.warningInk }}>{I.ticket}</span>
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <strong style={{ overflowWrap: 'anywhere' }}>{String(t.subject)}</strong>
                          <span style={{ color: MUTED }}> · {emailOf(t.user_id)}</span>
                        </span>
                        <span className={`sa-pill ${t.status === 'open' ? 'wait' : t.status === 'approved' ? 'ok' : 'neutral'}`}>
                          {String(t.status)}
                        </span>
                      </div>
                    ))}
                    {selItems.emails.length > 0 && (
                      <div className="sa-mini-row">
                        <span style={{ color: ORANGE }}>{I.send}</span>
                        <span style={{ flex: 1 }}>
                          <strong>{selItems.emails.filter((e) => e.status === 'sent').length} emails sent</strong>
                          {selItems.emails.some((e) => e.status === 'failed') &&
                            <span style={{ color: C.dangerInk }}>
                              {' '}· {selItems.emails.filter((e) => e.status === 'failed').length} failed
                            </span>}
                          <span style={{ color: MUTED }}>
                            {' '}by {[...new Set(selItems.emails.map((e) => emailOf(e.user_id)))].join(', ')}
                          </span>
                        </span>
                      </div>
                    )}
                    {selItems.logins.length > 0 && (
                      <div className="sa-mini-row">
                        <span style={{ color: C.infoInk }}>{I.login}</span>
                        <span style={{ flex: 1 }}>
                          <strong>{selItems.logins.length} logins</strong>
                          <span style={{ color: MUTED }}>
                            {' '}· {[...new Set(selItems.logins.map((l) => emailOf(l.user_id)))].join(', ')}
                          </span>
                        </span>
                      </div>
                    )}
                  </section>

                  <section className="sa-card">
                    <CardHead ic={I.badge} bg={C.warningBg} color={C.warningInk}
                      title="Needs your attention"
                      desc="Pending approvals, oldest first. Birthday reminders live in each user's own dashboard — people rows are not loaded here." />
                    {ageing.length === 0 && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '8px 0' }}>
                        <BrandLogo size={58} />
                        <p style={{ color: MUTED, margin: 0 }}>Nothing pending. All clear.</p>
                      </div>
                    )}
                    {ageing.slice(0, 8).map((t) => {
                      const age = Math.floor((Date.now() - new Date(String(t.created_at)).getTime()) / 86400000);
                      return (
                        <button key={String(t.id)} onClick={() => setSection('approvals')}
                          style={{ display: 'flex', width: '100%', textAlign: 'left', gap: 12, padding: '11px 4px', border: 'none', borderTop: `1px solid ${C.borderSoft}`, background: 'none', cursor: 'pointer', alignItems: 'center', fontFamily: 'inherit', color: INK }}>
                          <span style={{ flex: 1, minWidth: 0 }}>
                            <strong style={{ display: 'block', fontSize: 14, overflowWrap: 'anywhere' }}>{String(t.subject)}</strong>
                            <span style={{ color: MUTED, fontSize: 12.5 }}>{emailOf(t.user_id)} · {String(t.category)}</span>
                          </span>
                          <span className={`sa-pill ${age > 2 ? 'bad' : age >= 1 ? 'wait' : 'info'}`}>
                            {age === 0 ? 'today' : `${age}d`}
                          </span>
                          <span style={{ color: ORANGE }}>{I.chevron}</span>
                        </button>
                      );
                    })}
                  </section>
                </div>
              </>
              );
            })()}

            {section === 'activity' && (() => {
              const kinds = [
                ['all', 'All', logEntries.length],
                ['login', 'Logins', logEntries.filter((e) => e.kind === 'login').length],
                ['campaign', 'Campaigns', logEntries.filter((e) => e.kind === 'campaign').length],
                ['email', 'Emails', logEntries.filter((e) => e.kind === 'email').length],
                ['ticket', 'Tickets', logEntries.filter((e) => e.kind === 'ticket').length],
              ] as const;
              const q = logQuery.trim().toLowerCase();
              const filtered = logEntries.filter((e) =>
                (logFilter === 'all' || e.kind === logFilter) &&
                (!q || `${e.title} ${e.sub} ${e.meta || ''} ${e.userEmail} ${e.ip}`.toLowerCase().includes(q)));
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
              const barList = (title: string, rows: { label: string; count: number }[], colour: string,
                ic: React.ReactNode, bg: string) => (
                <div className="sa-card">
                  <CardHead ic={ic} bg={bg} color={colour} title={title} />
                  {rows.length === 0 && <p style={{ color: MUTED, fontSize: 13.5, margin: 0 }}>No data captured yet.</p>}
                  <div style={{ display: 'grid', gap: 11 }}>
                    {rows.slice(0, 8).map((r) => (
                      <div key={r.label} className="sa-bar-row sa-bar-row-compact">
                        <span className="sa-bar-name" style={{ fontSize: 13.5 }}>{r.label}</span>
                        <span className="sa-bar-track">
                          <span className="sa-bar-fill" style={{
                            width: `${Math.max(4, (r.count / Math.max(1, rows[0]?.count || 1)) * 100)}%`,
                            background: colour,
                          }} />
                        </span>
                        <strong style={{ textAlign: 'right' }}>{r.count}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              );
              return (
                <>
                  <section className="sa-card" style={{ marginBottom: 18, padding: '18px 20px 12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
                      <span style={{ color: criticalAlerts.length ? C.dangerInk : C.successInk, display: 'inline-flex' }}>
                        {criticalAlerts.length ? I.alert : I.shield}
                      </span>
                      <h3 style={{ margin: 0, fontFamily: FONT_HEAD, fontSize: 18 }}>
                        Alerts <span style={{ color: MUTED, fontWeight: 600 }}>· {alerts.length} active
                        {criticalAlerts.length ? ` · ${criticalAlerts.length} serious` : ''}</span>
                      </h3>
                      {alerts.length > 0 && (
                        <button className="sa-btn sa-btn-ghost" style={{ marginLeft: 'auto', padding: '7px 14px', fontSize: 12.5 }}
                          onClick={() => setAlertsExpanded((v) => !v)}>
                          {alertsExpanded ? 'Show less' : `See all (${alerts.length})`}
                        </button>
                      )}
                    </div>
                    {data.alertDismissalsReady === false && (
                      <div className="sa-config warn" style={{ marginBottom: 12 }}>
                        <span className="sa-config-ic">{I.alert}</span>
                        <span>
                          Dismiss/snooze is not switched on yet — run{' '}
                          <strong>supabase/super-admin-batch2-schema.sql</strong> once in Supabase.
                        </span>
                      </div>
                    )}
                    {alerts.length === 0 && (
                      <p style={{ color: MUTED, margin: '0 0 8px', fontSize: 14 }}>
                        No active alerts. {dismissedAlerts.length
                          ? `${dismissedAlerts.length} dismissed/snoozed below.`
                          : 'Multi-account IPs, failed-email spikes, old approvals and plan-limit warnings will appear here.'}
                      </p>
                    )}
                    {(alertsExpanded ? alerts : criticalAlerts).map((a) => (
                      <div key={a.key} className={`sa-alert ${a.level}`}>
                        <span style={{ flex: 'none', marginTop: 1 }}>{I.alert}</span>
                        <span style={{ minWidth: 0 }}>
                          <strong style={{ display: 'block' }}>
                            {a.title}
                            {a.severity === 'critical' && <> <span className="sa-pill bad">serious</span></>}
                          </strong>
                          <span style={{ fontSize: 13.5, overflowWrap: 'anywhere' }}>{a.detail}</span>
                        </span>
                        <span className="sa-alert-actions">
                          <button onClick={() => setSection(a.go)}>View</button>
                          <button disabled={busy === `alert-${a.key}`}
                            onClick={() => act(
                              { action: 'alert-dismiss', alertKey: a.key, mode: 'snoozed', count: a.count },
                              `alert-${a.key}`)}>
                            {I.moon} Snooze 7d
                          </button>
                          <button disabled={busy === `alert-${a.key}`}
                            onClick={() => act(
                              { action: 'alert-dismiss', alertKey: a.key, mode: 'dismissed', count: a.count },
                              `alert-${a.key}`)}>
                            {I.eyeOff} Dismiss
                          </button>
                        </span>
                      </div>
                    ))}
                    {!alertsExpanded && alerts.length > criticalAlerts.length && (
                      <p style={{ color: MUTED, fontSize: 13, margin: '2px 4px 8px' }}>
                        +{alerts.length - criticalAlerts.length} minor alert{alerts.length - criticalAlerts.length > 1 ? 's' : ''} hidden — See all to view, snooze or dismiss.
                      </p>
                    )}
                    {dismissedAlerts.length > 0 && (
                      <div style={{ borderTop: `1px solid ${C.borderSoft}`, paddingTop: 10, marginBottom: 6 }}>
                        <button onClick={() => setShowDismissed((v) => !v)}
                          style={{ background: 'none', border: 'none', color: MUTED, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, padding: 0 }}>
                          {showDismissed ? 'Hide' : 'Show'} dismissed / snoozed ({dismissedAlerts.length})
                        </button>
                        {showDismissed && dismissedAlerts.map(({ alert: a, mode, until }) => (
                          <div key={a.key} className="sa-mini-row">
                            <span style={{ color: MUTED }}>{I.eyeOff}</span>
                            <span style={{ flex: 1, minWidth: 0 }}>
                              <strong style={{ display: 'block', fontSize: 13.5, overflowWrap: 'anywhere' }}>{a.title}</strong>
                              <span style={{ color: MUTED, fontSize: 12.5 }}>
                                {mode === 'snoozed'
                                  ? `Snoozed until ${fmtDate(until)}`
                                  : 'Dismissed — returns only if the problem doubles'}
                              </span>
                            </span>
                            <button className="sa-btn sa-btn-ghost" style={{ padding: '7px 13px', fontSize: 12.5 }}
                              disabled={busy === `alert-${a.key}`}
                              onClick={() => act({ action: 'alert-restore', alertKey: a.key }, `alert-${a.key}`)}>
                              {I.undo} Restore
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
                    <button className={`sa-chip${activityTab === 'log' ? ' on' : ''}`}
                      onClick={() => setActivityTab('log')}>
                      Detailed log ({logEntries.length})
                    </button>
                    <button className={`sa-chip${activityTab === 'ips' ? ' on' : ''}`}
                      onClick={() => setActivityTab('ips')}>
                      IP &amp; devices analysis
                    </button>
                  </div>

                  {activityTab === 'ips' && ipAnalysis && (
                    <>
                      <section className="sa-card" style={{ marginBottom: 16 }}>
                        <CardHead ic={I.shield} bg={C.infoBg} color={C.infoInk} title="Traffic capture" />
                        <p style={{ margin: 0, color: MUTED, fontSize: 13.5, lineHeight: 1.6 }}>
                          {ipAnalysis.captured} of {ipAnalysis.total} login records carry IP, location and
                          device data. Capture starts from the first login after the activity migration
                          is run in Supabase; older rows show “—” and cannot be backfilled.
                          Analysis recomputes on every refresh.
                        </p>
                      </section>
                      {ipAnalysis.captured === 0 ? (
                        <section className="sa-card sa-empty">
                          <BrandLogo size={80} />
                          <h3 style={{ margin: '12px 0 4px' }}>No IP data yet</h3>
                          <p style={{ color: MUTED, margin: 0 }}>
                            Run supabase/super-admin-activity-schema.sql once in Supabase, then every
                            new login records IP, city/country, device, browser and OS here.
                          </p>
                        </section>
                      ) : (
                        <>
                          <section className="sa-card" style={{ marginBottom: 16 }}>
                            <CardHead ic={I.pin} bg={C.accentSoft} color={C.accentInk}
                              title="Where logins come from"
                              desc="Login locations on a real map of India (OpenStreetMap) — spot traffic from one place, or accounts appearing in unexpected cities." />
                            <LocationMap places={(() => {
                              const emailOf = (id: unknown) =>
                                users.find((u) => u.id === id)?.email || 'unknown';
                              const m = new Map<string, MapPlace & { accountSet: Set<string> }>();
                              for (const l of data.logins) {
                                if (!l.city && !l.region && !l.country) continue;
                                const label = [l.city, l.region, l.country].filter(Boolean).join(', ');
                                const entry = m.get(label) || {
                                  label,
                                  city: String(l.city || ''), region: String(l.region || ''),
                                  country: String(l.country || ''),
                                  count: 0, accounts: [], accountSet: new Set<string>(),
                                };
                                entry.count += 1;
                                entry.accountSet.add(emailOf(l.user_id));
                                m.set(label, entry);
                              }
                              return [...m.values()].map(({ accountSet, ...rest }) => ({
                                ...rest, accounts: [...accountSet],
                              }));
                            })()} />
                          </section>
                          <section className="sa-card" style={{ marginBottom: 16, padding: '18px 20px 10px' }}>
                            <CardHead ic={I.pin} bg={C.dangerBg} color={C.dangerInk}
                              title="Top IP addresses"
                              desc="An IP used by more than one account is flagged — possible multi-account use." />
                            {ipAnalysis.topIps.slice(0, 15).map((row) => (
                              <div key={row.ip} className="sa-mini-row">
                                <span style={{ color: row.accounts.length > 1 ? C.dangerInk : C.infoInk }}>{I.pin}</span>
                                <span style={{ flex: 1, minWidth: 0 }}>
                                  <strong style={{ display: 'block', overflowWrap: 'anywhere' }}>
                                    {row.ip}
                                    {row.accounts.length > 1 && <> <span className="sa-pill bad">{row.accounts.length} accounts</span></>}
                                  </strong>
                                  <span style={{ color: MUTED, fontSize: 12.5 }}>
                                    {row.accounts.join(', ')}
                                    {row.places.length ? ` · ${row.places.join(' / ')}` : ''}
                                    {row.last ? ` · last ${relTime(row.last)}` : ''}
                                  </span>
                                </span>
                                <strong>{row.count}</strong>
                              </div>
                            ))}
                          </section>
                          <div className="sa-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(280px,100%),1fr))' }}>
                            {barList('Locations', ipAnalysis.locations, '#0369a1', I.pin, C.infoBg)}
                            {barList('Devices', ipAnalysis.devices, '#f26a36', I.smartphone, 'var(--sa-accent-soft)')}
                            {barList('Browsers', ipAnalysis.browsers, '#0f766e', I.globe, C.tealBg)}
                            {barList('Operating systems', ipAnalysis.osList, '#b45309', I.layers, C.warningBg)}
                          </div>
                        </>
                      )}
                    </>
                  )}

                  {activityTab === 'log' && (
                    <>
                      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', marginBottom: 6 }}>
                        <label className="sa-search">
                          {I.search}
                          <input value={logQuery}
                            onChange={(e) => { setLogQuery(e.target.value); setLogShown(PAGE_SIZE); }}
                            placeholder="Search activity…" title="Search user email, IP, city, device" aria-label="Search activity log by user email, IP, city or device" />
                        </label>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          {kinds.map(([key, label, count]) => (
                            <button key={key}
                              className={`sa-chip${logFilter === key ? ' on' : ''}`}
                              onClick={() => { setLogFilter(key); setLogShown(PAGE_SIZE); }}>
                              {label} ({count})
                            </button>
                          ))}
                        </div>
                      </div>
                      {visible.length === 0 ? (
                        <section className="sa-card sa-empty">
                          <BrandLogo size={80} />
                          <h3 style={{ margin: '12px 0 4px' }}>Nothing logged here</h3>
                          <p style={{ color: MUTED, margin: 0 }}>
                            {q
                              ? `No entries match “${logQuery}”. Try an email, IP or city.`
                              : 'Logins, campaigns, emails and tickets will appear here as they happen.'}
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
                                      {e.meta && (
                                        <span className="sa-log-sub" style={{ display: 'block', fontSize: 12.5 }}>
                                          {e.meta}
                                        </span>
                                      )}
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
                          <Pager shown={visible.length} total={filtered.length}
                            onMore={() => setLogShown((n) => n + PAGE_SIZE)}
                            capNote="loaded entries only — server caps at the newest 500 logins, 1,000 emails, 300 campaigns and 300 tickets" />
                        </>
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

      {drawerUserId && (() => {
        const u = users.find((x) => x.id === drawerUserId);
        if (!u) return null;
        return (
          <UserDrawer
            key={u.id}
            user={u}
            data={data}
            busy={busy}
            act={act}
            askConfirm={askConfirm}
            askDelete={askDelete}
            onClose={() => setDrawerUserId(null)}
            onEmail={() => setEmailUser({ id: u.id, email: u.email, name: u.name })}
          />
        );
      })()}

      {emailUser && (
        <EmailComposerModal
          open
          title={`Email ${emailUser.name || emailUser.email}`}
          toLabel={emailUser.email}
          onClose={() => setEmailUser(null)}
          onAi={(prompt, subject, body) => aiEmailDraftFor(
            `${prompt} (This is a personal email from the Swalekhani team to one account holder, ${emailUser.email}.)`,
            subject, body)}
          onSend={(subject, body) =>
            act({ action: 'send-user-email', userId: emailUser.id, subject, text: body },
              `send-user-email-${emailUser.id}`)}
          sendLabel="Send email"
          confirmText={`Send this email to ${emailUser.email} from the Swalekhani sender? This cannot be unsent.`}
        />
      )}

      {confirm && (
        <div className="sa-overlay" onClick={() => setConfirm(null)}>
          <div className="sa-modal" role="dialog" aria-modal="true" aria-label={confirm.title}>
            <div className="sa-modal-card" onClick={(e) => e.stopPropagation()}>
              <div style={{
                width: 52, height: 52, borderRadius: 16, display: 'grid', placeItems: 'center',
                background: confirm.danger ? C.dangerBg : C.accentSoft,
                color: confirm.danger ? C.dangerInk : C.accentInk, marginBottom: 14,
              }}>{confirm.danger ? I.alert : I.shield}</div>
              <h3 style={{ margin: '0 0 8px', fontFamily: FONT_HEAD, fontSize: 19 }}>{confirm.title}</h3>
              <p style={{ color: MUTED, margin: '0 0 22px', lineHeight: 1.6 }}>{confirm.body}</p>
              {confirm.typeCount != null && (
                <label className="sa-field" style={{ marginBottom: 18 }}>
                  Type {confirm.typeCount} ({confirm.typeLabel || 'recipients'}) to confirm this broadcast
                  <input
                    className="sa-input" inputMode="numeric" autoComplete="off"
                    value={confirmTyped} autoFocus
                    placeholder={String(confirm.typeCount)}
                    aria-label={`Type ${confirm.typeCount} to confirm`}
                    onChange={(e) => setConfirmTyped(e.target.value.replace(/[^0-9]/g, ''))}
                    onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }}
                  />
                  <span className="sa-field-hint">
                    {confirmTyped === String(confirm.typeCount)
                      ? 'Count matches — you can send now.'
                      : 'The send button stays off until the exact count is typed.'}
                  </span>
                </label>
              )}
              <div style={{ display: 'flex', gap: 10 }}>
                <button className="sa-btn sa-btn-ghost" style={{ flex: 1, justifyContent: 'center' }}
                  onClick={() => setConfirm(null)}>Cancel</button>
                <button className="sa-btn" disabled={confirm.typeCount != null && confirmTyped !== String(confirm.typeCount)} style={{
                  flex: 1.3, justifyContent: 'center', color: '#fff',
                  opacity: confirm.typeCount != null && confirmTyped !== String(confirm.typeCount) ? 0.5 : 1,
                  background: confirm.danger ? 'linear-gradient(135deg,#dc2626,#b91c1c)' : 'linear-gradient(135deg,#f26a36,#ea7c28)',
                }} onClick={async () => { const run = confirm.run; setConfirm(null); setConfirmTyped(''); await run(); }}>
                  {confirm.confirmLabel}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Floating Dock type: desktop bottom dock (CSS shows it
          only in dock layout ≥901px). */}
      <nav className="sa-dock" aria-label="Dock navigation">
        {([
          ['overview', 'Overview', I.home],
          ['users', 'Users', I.users],
          ['approvals', 'Approvals', I.badge],
          ['reports', 'Reports', I.fileText],
          ['revenue', 'Revenue', I.wallet],
          ['payments', 'Payments', I.crown],
          ['audit', 'AI Audit', I.shieldStar],
          ['marketing', 'Marketing', I.megaphone],
          ['audience', 'Audience', I.megaphone],
        ] as [Section, string, React.ReactNode][]).map(([key, label, ic]) => (
          <button key={key} type="button" title={label}
            className={section === key ? 'on' : ''}
            aria-current={section === key ? 'page' : undefined}
            onClick={() => setSection(key)}>
            {ic}<span>{label}</span>
          </button>
        ))}
        <button type="button" onClick={() => setNavOpen(true)} aria-label="Open full menu">
          {I.menu}<span>More</span>
        </button>
      </nav>
      {toasts.length > 0 && (
        <div className="sa-toasts" role="status" aria-live="polite">
          {toasts.map((toast) => (
            <div key={toast.id} className={`sa-toast${toast.error ? ' err' : ''}`}>
              {toast.error ? I.alert : I.checkCircle}
              <span>{toast.text}</span>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}

/* ── User detail drawer: everything about one account + actions ─────── */
interface DrawerUser {
  id: string; email: string; name: string; organisation: string;
  senderOrgs: string[]; plan: string; photo: string; created: unknown; lastLogin: unknown;
  provider: string; suspended: boolean;
  profile: { full_name: string; organisation: string; phone: string; role_title: string; city: string };
  campaigns: number; databases: number; people: number; emails: number;
  sent: number; failed: number; templates: number; tickets: number; logins: number;
  letterCredits: number; billingType: string;
  customDatabases: number; customPeoplePerDb: number; customLettersPerMonth: number;
  letterRatePaise: number; planExpiresAt: unknown; paymentDueDate: unknown;
  planNote: string; teamCount: number;
  extraBranches: number; extraUsers: number;
}

function UserDrawer({ user: u, data, busy, act, askConfirm, askDelete, onClose, onEmail }: {
  user: DrawerUser;
  data: Data;
  busy: string;
  act: (body: Record<string, unknown>, key: string) => Promise<boolean>;
  askConfirm: (title: string, body: string, label: string, danger: boolean,
    run: () => Promise<unknown> | unknown) => void;
  askDelete: (table: string, id: unknown, label: string, extra?: string) => void;
  onClose: () => void;
  onEmail: () => void;
}) {
  const [form, setForm] = useState(u.profile);
  const [grantCustom, setGrantCustom] = useState('');
  const [customForm, setCustomForm] = useState({
    billingType: u.billingType || 'prepaid',
    customDatabases: u.customDatabases ? String(u.customDatabases) : '',
    customPeoplePerDb: u.customPeoplePerDb ? String(u.customPeoplePerDb) : '',
    customLettersPerMonth: u.customLettersPerMonth ? String(u.customLettersPerMonth) : '',
    letterRatePaise: u.letterRatePaise ? String(u.letterRatePaise) : '',
    planExpiresAt: u.planExpiresAt ? String(u.planExpiresAt).slice(0, 10) : '',
    paymentDueDate: u.paymentDueDate ? String(u.paymentDueDate).slice(0, 10) : '',
    planNote: u.planNote || '',
  });
  const [addonForm, setAddonForm] = useState({
    extraBranches: String(u.extraBranches || 0),
    extraUsers: String(u.extraUsers || 0),
  });
  const [editingProfile, setEditingProfile] = useState<string | null>(null);
  const [profileForm, setProfileForm] = useState({ name: '', organisation: '', email: '', phone: '' });

  const commProfiles = data.commProfiles.filter((c) => c.user_id === u.id);
  const databases = data.databases.filter((d) => d.user_id === u.id);
  const campaigns = data.campaigns.filter((c) => c.user_id === u.id);
  const templates = data.templates.filter((t) => t.owner_id === u.id);
  const tickets = data.tickets.filter((t) => t.user_id === u.id);
  const smtp = data.smtpMeta.filter((c) => c.user_id === u.id);
  const teamMembers = (data.teamMembers ?? []).filter((m) => m.owner_id === u.id);
  const loginHistory = data.logins.filter((l) => l.user_id === u.id).slice(0, 15);
  const recentEmails = data.emails.filter((e) => e.user_id === u.id).slice(0, 10);
  const plan = CD_PLANS.find((pl) => pl.id === u.plan) || CD_PLANS[0];

  const sectionTitle = (t: string, n?: number, ic?: React.ReactNode) => (
    <h3 style={{
      margin: '18px 0 10px', fontFamily: FONT_HEAD, fontSize: 15,
      display: 'flex', alignItems: 'center', gap: 9,
    }}>
      {ic && (
        <span className="sa-stat-ic" style={{
          background: C.accentSoft, color: C.accentInk, width: 32, height: 32, borderRadius: 10,
        }}>{ic}</span>
      )}
      <span>{t}{n !== undefined && <span style={{ color: MUTED, fontWeight: 600 }}> · {n}</span>}</span>
    </h3>
  );
  const empty = (t: string) => <p style={{ color: MUTED, fontSize: 13.5, margin: 0 }}>{t}</p>;

  return (
    <>
      <div className="sa-overlay" onClick={onClose} />
      <aside className="sa-drawer" role="dialog" aria-modal="true" aria-label={`User ${u.email}`}>
        <div className="sa-drawer-head" style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
          <Avatar photo={u.photo} label={u.name || u.email} size={60} round={30} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2 style={{ margin: 0, fontFamily: FONT_HEAD, fontSize: 20, overflowWrap: 'anywhere' }}>{u.email}</h2>
            <p style={{ margin: '3px 0 0', color: MUTED, fontSize: 13.5 }}>
              {[u.name, u.organisation].filter(Boolean).join(' · ') || 'No name / organisation set'}
            </p>
            <div style={{ display: 'flex', gap: 7, marginTop: 8, flexWrap: 'wrap' }}>
              <span className="sa-plan" style={planPillStyle(u.plan)}>{planLabel(u.plan)} plan</span>
              {(u.extraBranches > 0 || u.extraUsers > 0) && (
                <span className="sa-pill info">
                  +{u.extraBranches} branch{u.extraBranches === 1 ? '' : 'es'} · +{u.extraUsers} user{u.extraUsers === 1 ? '' : 's'}
                </span>
              )}
              {u.suspended && <span className="sa-pill bad">suspended</span>}
              <span className="sa-pill neutral">{u.provider} sign-in</span>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
              <button type="button" className="sa-btn sa-btn-outline" onClick={onEmail}
                style={{ padding: '8px 14px', minHeight: 40 }}>
                {I.mail} Email
              </button>
              {u.profile.phone && (
                <a className="sa-btn sa-btn-ghost" target="_blank" rel="noreferrer"
                  href={`https://wa.me/${(() => { const digits = u.profile.phone.replace(/\D/g, ''); return digits.length === 10 ? `91${digits}` : digits; })()}`}
                  style={{ textDecoration: 'none', padding: '8px 14px', minHeight: 40 }}>
                  {I.chat} WhatsApp
                </a>
              )}
            </div>
          </div>
          <button className="sa-icon-btn safe" onClick={onClose} aria-label="Close user details" title="Close user details">{I.x}</button>
        </div>

        <section className="sa-drawer-sec">
        <div className="sa-sec-label">Usage</div>
        <div className="sa-kv" style={{ marginTop: 12 }}>
          <div><span>Emails sent</span><strong>{u.sent}</strong></div>
          <div><span>Failed</span><strong>{u.failed}</strong></div>
          <div><span>Campaigns</span><strong>{u.campaigns}</strong></div>
          <div><span>People</span><strong>{u.people.toLocaleString('en-IN')}</strong></div>
          <div><span>Databases</span><strong>{u.databases} / {plan.databases}</strong></div>
          <div><span>Templates</span><strong>{u.templates}</strong></div>
          <div><span>Joined</span><strong>{fmtDate(u.created)}</strong></div>
          <div><span>Last login</span><strong>{fmtDate(u.lastLogin)}</strong></div>
          <div><span>Logins recorded</span><strong>{u.logins}</strong></div>
          <div><span>Tickets</span><strong>{u.tickets}</strong></div>
        </div>

        {sectionTitle('Databases', databases.length, I.database)}
        {databases.length === 0 && empty('No people databases uploaded.')}
        {databases.map((d) => (
          <div key={String(d.id)} className="sa-mini-row">
            <span style={{ color: ORANGE }}>{I.database}</span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <strong style={{ display: 'block', overflowWrap: 'anywhere' }}>{String(d.name)}</strong>
              <span style={{ color: MUTED, fontSize: 12.5 }}>
                {peopleLabel(Number(d.row_count || 0))} · {String(d.source || 'import')} · {fmtDate(d.created_at)}
              </span>
            </span>
            <button className="sa-danger-btn" aria-label="Delete database"
              onClick={() => askDelete('cd_databases', d.id, `database “${String(d.name)}”`,
                ` All ${peopleLabel(Number(d.row_count || 0))} rows and their notes will be deleted.`)}>
              {I.trash} Delete
            </button>
          </div>
        ))}

        {sectionTitle('Campaigns', campaigns.length, I.rocket)}
        {campaigns.length === 0 && empty('No campaigns created.')}
        {campaigns.map((c) => (
          <div key={String(c.id)} className="sa-mini-row">
            <span style={{ color: ORANGE }}>{I.rocket}</span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <strong style={{ display: 'block', overflowWrap: 'anywhere' }}>{String(c.name || 'Untitled')}</strong>
              <span style={{ color: MUTED, fontSize: 12.5 }}>
                {String(c.subject || 'No subject')} · {Number(c.recipient_count || 0)} recipients · {fmtDate(c.created_at)}
              </span>
            </span>
            <span className={`sa-pill ${c.status === 'sent' ? 'ok' : c.status === 'failed' ? 'bad' : 'info'}`}>
              {String(c.status || 'draft')}
            </span>
            <button className="sa-danger-btn" aria-label="Delete campaign"
              onClick={() => askDelete('cd_campaigns', c.id, `campaign “${String(c.name || 'Untitled')}”`,
                ' Email send history is kept, unlinked from the campaign.')}>
              {I.trash} Delete
            </button>
          </div>
        ))}

        {sectionTitle('Saved templates', templates.length, I.layers)}
        {templates.length === 0 && empty('No saved templates.')}
        {templates.map((t) => (
          <div key={String(t.id)} className="sa-mini-row">
            <span style={{ flex: 1, minWidth: 0 }}>
              <strong style={{ display: 'block', overflowWrap: 'anywhere' }}>{String(t.name)}</strong>
              <span style={{ color: MUTED, fontSize: 12.5 }}>
                {String(t.category || 'General')} · {String(t.lang || 'en')} · {fmtDate(t.created_at)}
              </span>
            </span>
            <button className="sa-danger-btn" aria-label="Delete template"
              onClick={() => askDelete('cd_templates', t.id, `template “${String(t.name)}”`)}>
              {I.trash} Delete
            </button>
          </div>
        ))}

        {sectionTitle('Tickets', tickets.length, I.ticket)}
        {tickets.length === 0 && empty('No support or upgrade tickets.')}
        {tickets.map((t) => (
          <div key={String(t.id)} className="sa-mini-row">
            <span style={{ flex: 1, minWidth: 0 }}>
              <strong style={{ display: 'block', overflowWrap: 'anywhere' }}>{String(t.subject)}</strong>
              <span style={{ color: MUTED, fontSize: 12.5 }}>
                {String(t.category)} · {fmtDateTime(t.created_at)}
              </span>
            </span>
            <span className={`sa-pill ${t.status === 'approved' ? 'ok' : t.status === 'rejected' ? 'bad' : t.status === 'open' ? 'wait' : 'neutral'}`}>
              {String(t.status)}
            </span>
            <button className="sa-danger-btn" aria-label="Delete ticket"
              onClick={() => askDelete('cd_support_tickets', t.id, `ticket “${String(t.subject)}”`)}>
              {I.trash} Delete
            </button>
          </div>
        ))}

        {sectionTitle('Login history', undefined, I.login)}
        {loginHistory.length === 0 && empty('No logins recorded yet.')}
        {loginHistory.map((l) => (
          <div key={String(l.id)} className="sa-mini-row">
            <span style={{ color: C.infoInk }}>{I.login}</span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <strong style={{ display: 'block', fontSize: 13.5 }}>
                {String(l.event || 'login').startsWith('superadmin:')
                  ? `Super Admin: ${humanAdminEvent(l.event)}`
                  : 'Signed in'}
              </strong>
              <span style={{ color: MUTED, fontSize: 12.5 }}>
                {l.ip_address
                  ? `IP ${String(l.ip_address)} · ${[l.city, l.region, l.country].filter(Boolean).join(', ') || 'Location —'} · ${[l.device, l.browser, l.os].filter(Boolean).join(' · ') || 'Device —'}`
                  : 'IP — · Location — · Device — (before activity logging)'}
              </span>
            </span>
            <span style={{ color: MUTED, fontSize: 12.5, whiteSpace: 'nowrap' }}>{fmtDateTime(l.created_at)}</span>
          </div>
        ))}

        {sectionTitle('Recent emails', undefined, I.send)}
        {recentEmails.length === 0 && empty('No emails sent yet.')}
        {recentEmails.map((e) => (
          <div key={String(e.id)} className="sa-mini-row">
            <span style={{ flex: 1, minWidth: 0 }}>
              <strong style={{ display: 'block', overflowWrap: 'anywhere', fontSize: 13.5 }}>
                {String(e.to_name || e.to_email || 'Recipient')}
              </strong>
              <span style={{ color: MUTED, fontSize: 12.5 }}>
                {String(e.subject || 'No subject')} · {fmtDateTime(e.created_at)}
                {e.error ? ` · ${humanSendError(e.error)}` : ''}
              </span>
            </span>
            <span className={`sa-pill ${e.status === 'sent' ? 'ok' : e.status === 'failed' ? 'bad' : 'info'}`}>{String(e.status)}</span>
          </div>
        ))}
        </section>

        <section className="sa-drawer-sec">
          <div className="sa-sec-label">Account</div>
        {sectionTitle('Edit profile', undefined, I.pencil)}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(200px,100%),1fr))', gap: 12 }}>
          {([
            ['full_name', 'Full name'], ['organisation', 'Organisation'],
            ['phone', 'Phone'], ['role_title', 'Role / title'], ['city', 'City'],
          ] as const).map(([key, label]) => (
            <label key={key} className="sa-field">{label}
              <input className="sa-input" value={form[key]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
            </label>
          ))}
        </div>
        <button className="sa-btn sa-btn-outline" style={{ marginTop: 14 }} disabled={busy === `prof-${u.id}`}
          onClick={() => act({ action: 'update-profile', userId: u.id, fields: form }, `prof-${u.id}`)}>
          {I.check} Save profile
        </button>

        {sectionTitle('Sender profiles', commProfiles.length, I.mail)}
        {commProfiles.length === 0 && empty('No sender / letterhead profiles.')}
        {commProfiles.map((c) => (
          <div key={String(c.id)}>
            <div className="sa-mini-row">
              <span style={{ flex: 1, minWidth: 0 }}>
                <strong style={{ display: 'block', overflowWrap: 'anywhere' }}>
                  {String(c.organisation || c.name || 'Unnamed profile')}
                  {Boolean(c.is_default) && <> <span className="sa-pill info">default</span></>}
                </strong>
                <span style={{ color: MUTED, fontSize: 12.5 }}>
                  {[c.name, c.designation, c.email, c.phone].filter(Boolean).join(' · ') || 'No details'}
                </span>
              </span>
              <button className="sa-btn sa-btn-ghost" style={{ minHeight: 40, padding: '8px 14px' }} aria-label="Edit sender profile"
                onClick={() => {
                  setEditingProfile(editingProfile === String(c.id) ? null : String(c.id));
                  setProfileForm({
                    name: String(c.name || ''), organisation: String(c.organisation || ''),
                    email: String(c.email || ''), phone: String(c.phone || ''),
                  });
                }}>{I.pencil} Edit</button>
              <button className="sa-danger-btn" aria-label="Delete sender profile"
                onClick={() => askDelete('cd_communication_profiles', c.id,
                  `sender profile “${String(c.organisation || c.name || 'Unnamed')}”`,
                  ' Campaigns using it will keep their content but lose the letterhead link.')}>
                {I.trash} Delete
              </button>
            </div>
            {editingProfile === String(c.id) && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(170px,100%),1fr))', gap: 10, padding: '10px 4px 14px' }}>
                {([
                  ['name', 'Name'], ['organisation', 'Organisation'],
                  ['email', 'Email'], ['phone', 'Phone'],
                ] as const).map(([key, label]) => (
                  <label key={key} className="sa-field">{label}
                    <input className="sa-input" value={profileForm[key]}
                      onChange={(e) => setProfileForm({ ...profileForm, [key]: e.target.value })} />
                  </label>
                ))}
                <button className="sa-btn sa-btn-outline" style={{ alignSelf: 'end', justifyContent: 'center' }}
                  disabled={busy === `cp-${String(c.id)}`}
                  onClick={async () => {
                    await act({ action: 'update-row', table: 'cd_communication_profiles', id: String(c.id), fields: profileForm }, `cp-${String(c.id)}`);
                    setEditingProfile(null);
                  }}>
                  Save
                </button>
              </div>
            )}
          </div>
        ))}

        {sectionTitle('SMTP credentials', smtp.length, I.mail)}
        {smtp.length === 0 && empty('No SMTP credentials saved — this user has not set up email sending.')}
        {smtp.map((c) => (
          <div key={String(c.id)} className="sa-mini-row">
            <span style={{ color: ORANGE }}>{I.mail}</span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <strong style={{ display: 'block', overflowWrap: 'anywhere' }}>
                {String(c.from_email || c.name || 'Credential')}
                {Boolean(c.is_default) && <> <span className="sa-pill info">default</span></>}
              </strong>
              <span style={{ color: MUTED, fontSize: 12.5 }}>
                {String(c.host || '')}
                {c.last_tested_at
                  ? ` · last test ${c.last_test_ok ? 'passed' : 'FAILED'} ${fmtDate(c.last_tested_at)}`
                  : ' · never tested'}
              </span>
            </span>
          </div>
        ))}
        <p style={{ color: MUTED, fontSize: 12.5, margin: '8px 0 0' }}>
          Passwords are encrypted and never shown, even to Super Admin.
        </p>

        </section>

        <section className="sa-drawer-sec">
          <div className="sa-sec-label">Letters</div>
        {sectionTitle('Letter credits', undefined, I.send)}
        <p style={{ color: MUTED, fontSize: 13.5, margin: '0 0 12px' }}>
          Top-up balance: <strong style={{ color: INK }}>{u.letterCredits.toLocaleString('en-IN')} letters</strong>
          {u.plan === 'custom' && u.customLettersPerMonth
            ? <> · custom plan includes {u.customLettersPerMonth.toLocaleString('en-IN')}/month at {u.letterRatePaise}p/letter</>
            : null}
          {u.teamCount ? <> · {u.teamCount} team member{u.teamCount === 1 ? '' : 's'}</> : null}
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          {[500, 1000].map((n) => (
            <button key={n} className="sa-btn sa-btn-ghost" disabled={busy === `grant-${u.id}`}
              onClick={() => askConfirm(`Grant ${n.toLocaleString('en-IN')} letters?`,
                `${u.email} gets +${n.toLocaleString('en-IN')} top-up letters (entry pack ₹199 = 500). Recorded in the letter ledger.`,
                `Grant ${n.toLocaleString('en-IN')}`, false,
                () => act({ action: 'grant-letters', userId: u.id, letters: n, amountPaise: n === 500 ? 19900 : 0, note: `Pack granted by Super Admin (${n} letters)` }, `grant-${u.id}`))}>
              {I.send} +{n.toLocaleString('en-IN')} letters
            </button>
          ))}
          <input className="sa-input" type="number" inputMode="numeric" min={1}
            style={{ width: 140, minHeight: 44 }} placeholder="Custom count"
            aria-label="Custom letter count"
            value={grantCustom} onChange={(e) => setGrantCustom(e.target.value)} />
          <button className="sa-btn sa-btn-outline" disabled={busy === `grant-${u.id}` || !(Number(grantCustom) > 0)}
            onClick={async () => {
              const n = Math.trunc(Number(grantCustom));
              setGrantCustom('');
              await act({ action: 'grant-letters', userId: u.id, letters: n, note: 'Custom grant by Super Admin' }, `grant-${u.id}`);
            }}>
            Grant
          </button>
        </div>

        {sectionTitle('Custom plan', undefined, I.crown)}
        <p style={{ color: MUTED, fontSize: 13.5, margin: '0 0 12px' }}>
          For postpaid / contract customers: set their own limits and per-letter rate.
          Saving switches this account to the Custom plan.
          {u.planExpiresAt ? <> Current expiry {fmtDate(u.planExpiresAt)}.</> : null}
          {u.paymentDueDate ? <> Payment due {fmtDate(u.paymentDueDate)}.</> : null}
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(180px,100%),1fr))', gap: 12 }}>
          <label className="sa-field">Billing type
            <select className="sa-select" value={customForm.billingType}
              onChange={(e) => setCustomForm({ ...customForm, billingType: e.target.value })}>
              <option value="prepaid">Prepaid</option>
              <option value="postpaid">Postpaid (monthly bill)</option>
              <option value="contract">Contract (agreement + invoice)</option>
            </select>
          </label>
          {([
            ['customDatabases', 'Databases'],
            ['customPeoplePerDb', 'People per database'],
            ['customLettersPerMonth', 'Letters / month'],
            ['letterRatePaise', 'Rate (paise / letter)'],
          ] as const).map(([key, label]) => (
            <label key={key} className="sa-field">{label}
              <input className="sa-input" type="number" inputMode="numeric" min={0}
                value={customForm[key]}
                onChange={(e) => setCustomForm({ ...customForm, [key]: e.target.value })} />
            </label>
          ))}
          <label className="sa-field">Plan expiry
            <input className="sa-input" type="date" value={customForm.planExpiresAt}
              onChange={(e) => setCustomForm({ ...customForm, planExpiresAt: e.target.value })} />
          </label>
          <label className="sa-field">Payment due date
            <input className="sa-input" type="date" value={customForm.paymentDueDate}
              onChange={(e) => setCustomForm({ ...customForm, paymentDueDate: e.target.value })} />
          </label>
          <label className="sa-field">Plan note
            <input className="sa-input" value={customForm.planNote}
              placeholder="e.g. 12-month contract, invoice monthly"
              onChange={(e) => setCustomForm({ ...customForm, planNote: e.target.value })} />
          </label>
        </div>
        <button className="sa-btn sa-btn-outline" style={{ marginTop: 14 }} disabled={busy === `custom-${u.id}`}
          onClick={() => askConfirm('Save custom plan?',
            `${u.email} moves to a Custom ${customForm.billingType} plan with these limits. Their data stays untouched.`,
            'Save custom plan', false,
            () => act({
              action: 'set-custom-plan', userId: u.id,
              billingType: customForm.billingType,
              customDatabases: Number(customForm.customDatabases) || 0,
              customPeoplePerDb: Number(customForm.customPeoplePerDb) || 0,
              customLettersPerMonth: Number(customForm.customLettersPerMonth) || 0,
              letterRatePaise: Number(customForm.letterRatePaise) || 0,
              planExpiresAt: customForm.planExpiresAt,
              paymentDueDate: customForm.paymentDueDate,
              planNote: customForm.planNote,
            }, `custom-${u.id}`))}>
          {I.check} Save custom plan
        </button>

        {sectionTitle('Plan & add-ons', undefined, I.wallet)}
        <p style={{ color: MUTED, fontSize: 13.5, margin: '0 0 12px', lineHeight: 1.6 }}>
          Current plan: <strong style={{ color: INK }}>{planLabel(u.plan)}</strong>
          {planPriceInr(u.plan) !== null
            ? <> · ₹{(planPriceInr(u.plan) ?? 0).toLocaleString('en-IN')}/month</> : null}
          {(() => {
            const base = SA_PLANS.find((pl) => pl.id === u.plan);
            return base
              ? <> · {base.profiles + u.extraBranches} branch profiles · {base.users + u.extraUsers} users with add-ons</>
              : null;
          })()}
          . Extra branch/profile ₹{ADDON_BRANCH_INR}/month, extra user ₹{ADDON_USER_INR}/month.
          Change the plan itself from Actions below; custom limits above still apply on Custom.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(180px,100%),1fr))', gap: 12 }}>
          <label className="sa-field">Extra branches / profiles
            <input className="sa-input" type="number" inputMode="numeric" min={0} max={10000}
              value={addonForm.extraBranches}
              onChange={(e) => setAddonForm({ ...addonForm, extraBranches: e.target.value })} />
            <span className="sa-field-hint">₹{ADDON_BRANCH_INR}/month each</span>
          </label>
          <label className="sa-field">Extra users
            <input className="sa-input" type="number" inputMode="numeric" min={0} max={10000}
              value={addonForm.extraUsers}
              onChange={(e) => setAddonForm({ ...addonForm, extraUsers: e.target.value })} />
            <span className="sa-field-hint">₹{ADDON_USER_INR}/month each</span>
          </label>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginTop: 14 }}>
          <button className="sa-btn sa-btn-outline" disabled={busy === `addons-${u.id}`}
            onClick={() => act({
              action: 'set-user-addons', userId: u.id,
              extraBranches: Math.max(0, Math.trunc(Number(addonForm.extraBranches) || 0)),
              extraUsers: Math.max(0, Math.trunc(Number(addonForm.extraUsers) || 0)),
            }, `addons-${u.id}`)}>
            {I.check} Save add-ons
          </button>
          <span style={{ color: MUTED, fontSize: 13.5, fontWeight: 650 }}>
            Add-ons total: ₹{(
              Math.max(0, Math.trunc(Number(addonForm.extraBranches) || 0)) * ADDON_BRANCH_INR
              + Math.max(0, Math.trunc(Number(addonForm.extraUsers) || 0)) * ADDON_USER_INR
            ).toLocaleString('en-IN')}/month
          </span>
        </div>

        </section>

        <section className="sa-drawer-sec">
          <div className="sa-sec-label">Team</div>
        {sectionTitle('Team members', teamMembers.length, I.users)}
        {teamMembers.length === 0 && empty('No team members invited yet — this account works solo.')}
        {teamMembers.map((m) => (
          <div key={String(m.id || m.email)} className="sa-mini-row">
            <Avatar label={String(m.email || 'T')} size={38} round={19} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <strong style={{ display: 'block', overflowWrap: 'anywhere' }}>{String(m.email || 'Invited member')}</strong>
              <span style={{ color: MUTED, fontSize: 12.5 }}>
                {[String(m.role || '').replace(/_/g, ' '), m.department ? String(m.department) : '']
                  .filter(Boolean).join(' · ') || 'Member'}
                {m.invited_at ? ` · invited ${fmtDate(m.invited_at)}` : ''}
              </span>
            </span>
            <span className={`sa-pill ${String(m.status) === 'active' ? 'ok' : 'wait'}`}>
              {String(m.status || 'invited')}
            </span>
          </div>
        ))}
        </section>

        <section className="sa-drawer-sec">
          <div className="sa-sec-label">Actions</div>
        {sectionTitle('Contact & plan', undefined, I.shieldStar)}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
          <button type="button" className="sa-btn sa-btn-ghost" onClick={onEmail}>
            {I.mail} Email user
          </button>
          {u.profile.phone && (
            <>
              <a className="sa-btn sa-btn-ghost" href={`tel:${u.profile.phone.replace(/[^\d+]/g, '')}`} style={{ textDecoration: 'none' }}>
                {I.smartphone} Call {u.profile.phone}
              </a>
              <a
                className="sa-btn sa-btn-ghost"
                href={`https://wa.me/${(() => {
                  const d = u.profile.phone.replace(/\D/g, '');
                  return d.length === 10 ? `91${d}` : d;
                })()}`}
                target="_blank"
                rel="noreferrer"
                style={{ textDecoration: 'none' }}
              >
                {I.chat} WhatsApp
              </a>
            </>
          )}
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, fontWeight: 700, color: MUTED }}>
            Plan
            <select className="sa-select" value={u.plan} disabled={busy === u.id}
              aria-label={`Change plan for ${u.email}`}
              onChange={(e) => act({ action: 'set-plan', userId: u.id, plan: e.target.value }, u.id)}>
              <option value="free">Free · ₹0</option>
              <option value="pro">Pro · ₹499/mo</option>
              <option value="business">Business · ₹999/mo</option>
              <option value="multi_branch">Multi-Branch · ₹1,999/mo</option>
              <option value="custom">Custom</option>
            </select>
          </label>
          {u.suspended && (
            <button className="sa-btn sa-btn-ghost" disabled={busy === `susp-${u.id}`}
              onClick={() => askConfirm('Reactivate this account?',
                `${u.email} will be able to sign in again immediately.`,
                'Reactivate', false,
                () => act({ action: 'reactivate-user', userId: u.id }, `susp-${u.id}`))}>
              {I.check} Reactivate account
            </button>
          )}
        </div>

        {/* Danger zone: destructive account actions live apart from
            everyday contact/plan controls, each with a text label. */}
        <div className="sa-danger-zone" role="group" aria-label="Danger zone">
          <h3>Danger zone</h3>
          <p>
            These actions affect this user&apos;s sign-in or delete the account.
            Each one asks for confirmation first — nothing here happens on one tap.
          </p>
          <div className="sa-danger-actions">
          {!u.suspended && (
            <button className="sa-btn sa-btn-ghost" disabled={busy === `susp-${u.id}`}
              style={{ color: C.dangerInk, borderColor: '#fecaca' }}
              onClick={() => askConfirm('Suspend this account?',
                `${u.email} will no longer be able to sign in. Their data stays untouched and you can reactivate any time.`,
                'Suspend account', true,
                () => act({ action: 'suspend-user', userId: u.id }, `susp-${u.id}`))}>
              {I.ban} Suspend account — block sign-in (data kept)
            </button>
          )}
          <button className="sa-btn sa-btn-ghost" disabled={busy === `reset-${u.id}`}
            onClick={() => askConfirm('Send password reset email?',
              `A one-time password reset link will be emailed to ${u.email} from Swalekhani. ` +
              'Their current password keeps working until they set a new one. The link is never shown here.',
              'Send reset email', false,
              () => act({ action: 'reset-password', userId: u.id }, `reset-${u.id}`))}>
            {I.mail} Send password reset email
          </button>
          <button className="sa-btn sa-btn-ghost" disabled={busy === `del-user-${u.id}`}
            style={{ color: C.dangerInk, borderColor: '#fecaca' }}
            onClick={() => askConfirm('Delete this user permanently?',
              `${u.email} and ALL their data — databases, people, campaigns, sender profiles, ` +
              'templates, tickets, team members and login history — will be permanently deleted. ' +
              'They will no longer be able to sign in. This cannot be undone. ' +
              'Admin accounts cannot be deleted here.',
              'Delete user permanently', true,
              async () => {
                if (await act({ action: 'delete-user', userId: u.id }, `del-user-${u.id}`)) onClose();
              })}>
            {I.trash} Delete user permanently — all data, cannot be undone
          </button>
          </div>
        </div>

        </section>

      </aside>
    </>
  );
}
