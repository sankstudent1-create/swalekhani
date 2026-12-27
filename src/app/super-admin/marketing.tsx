'use client';

import { useMemo, useState } from 'react';
import { EmailEditorFields } from './email-composer';

export interface MarketingUser {
  id: string;
  email: string;
  name: string;
  organisation: string;
  plan: string;
  suspended: boolean;
  created: unknown;
  lastLogin: unknown;
  campaigns: number;
  databases: number;
  people: number;
  letterCredits: number;
  billingType: string;
  paymentDueDate: unknown;
  lettersMonth: number;
  lettersAllTime: number;
  letterBalance: number;
}

type HistoryItem = {
  segment: string;
  subject: string;
  recipient_count: number;
  sent_count: number;
  failed_count: number;
  created_at: unknown;
  kind?: string;
};

type SegmentId =
  | 'all'
  | 'free'
  | 'pro'
  | 'business'
  | 'multi_branch'
  | 'custom'
  | 'dormant-paid'
  | 'heavy-free'
  | 'low-balance'
  | 'overdue'
  | 'new'
  | 'inactive-30';

type SegmentStats = {
  count: number;
  suspendedCount: number;
  avgLettersMonth: number;
  avgPeople: number;
  avgBalance: number;
  avgCampaigns: number;
};

type Segment = {
  id: SegmentId;
  label: string;
  desc: string;
  members: MarketingUser[];
  stats: SegmentStats;
  angle: string;
  timing: string;
};

const DAY = 24 * 60 * 60 * 1000;
const PLAN_URL = 'https://swalekhani.swinfosystems.tech/dashboard/plan';
const DASHBOARD_URL = 'https://swalekhani.swinfosystems.tech/dashboard';

function toTime(value: unknown): number {
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value < 1e12 ? value * 1000 : value;
  }
  if (typeof value === 'string' && value.trim()) {
    const t = Date.parse(value);
    return Number.isNaN(t) ? NaN : t;
  }
  return NaN;
}

function fmtDate(value: unknown): string {
  const t = toTime(value);
  if (Number.isNaN(t)) return '—';
  return new Date(t).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function norm(value: string): string {
  return (value || '').trim().toLowerCase();
}

function isPaid(u: MarketingUser): boolean {
  const p = norm(u.plan);
  return p === 'pro' || p === 'business' || p === 'multi_branch' || p === 'custom';
}

/** No login in the last 30 days; a never-logged-in user only counts once
 *  the account itself is older than 30 days (so fresh signups are excluded). */
function noLogin30(u: MarketingUser, now: number): boolean {
  const login = toTime(u.lastLogin);
  if (!Number.isNaN(login)) return login < now - 30 * DAY;
  const created = toTime(u.created);
  return !Number.isNaN(created) && created < now - 30 * DAY;
}

type SegmentDef = {
  id: SegmentId;
  label: string;
  desc: string;
  match: (u: MarketingUser, now: number) => boolean;
  suggest: (s: SegmentStats) => { angle: string; timing: string };
};

const round1 = (n: number) => Math.round(n * 10) / 10;

const SEGMENT_DEFS: SegmentDef[] = [
  {
    id: 'all',
    label: 'All users',
    desc: 'Every account that can receive mail.',
    match: () => true,
    suggest: (s) => ({
      angle:
        s.count === 0
          ? 'No sendable users yet — nothing to announce to. Re-check after new signups arrive.'
          : `Use only for news that truly affects all ${s.count} users (a launch, a policy change). For offers, a narrower segment converts better and annoys fewer people.`,
      timing: 'Weekday morning, at most once a month for this segment.',
    }),
  },
  {
    id: 'free',
    label: 'Free plan',
    desc: 'On the Free plan today.',
    match: (u) => norm(u.plan) === 'free',
    suggest: (s) => ({
      angle:
        s.avgLettersMonth >= 8
          ? `They already average ${round1(s.avgLettersMonth)} letters a month — lead with what Pro (₹499) removes: the ceiling they are about to hit, not a feature list.`
          : 'Most are still light users. Lead with one useful thing they can do today (a ready letter template), then mention Pro (₹499) softly at the end.',
      timing: 'Tuesday–Thursday, late morning, when office work is in full swing.',
    }),
  },
  {
    id: 'pro',
    label: 'Pro plan',
    desc: 'Paying Pro customers.',
    match: (u) => norm(u.plan) === 'pro',
    suggest: (s) => ({
      angle:
        s.avgPeople >= 100
          ? `Averaging ${Math.round(s.avgPeople)} people in their databases — these are growing teams. Business (₹999) with 5 branch profiles and 15 team seats is the natural next step.`
          : 'Keep them happy first: a useful tip or new feature beats an upsell. Mention the ₹199 / 500-letter pack only if their balance is running low.',
      timing: 'Mid-month, away from their renewal date, so it never feels like a bill.',
    }),
  },
  {
    id: 'business',
    label: 'Business plan',
    desc: 'Paying Business customers.',
    match: (u) => norm(u.plan) === 'business',
    suggest: () => ({
      angle:
        'Your highest-value accounts. Send service value — a new capability, a workflow tip for their team, or a personal check-in — not discounts.',
      timing: 'Weekday morning; keep it rare (once a month at most) so it stays welcome.',
    }),
  },
  {
    id: 'multi_branch',
    label: 'Multi-Branch plan',
    desc: 'Paying Multi-Branch customers (10 branch profiles, 30 users).',
    match: (u) => norm(u.plan) === 'multi_branch',
    suggest: () => ({
      angle:
        'Your largest organisations. Send service value — branch rollout help, a workflow tip for their teams, or a personal check-in. Extra branches are ₹199/month and extra users ₹49/month if they grow further.',
      timing: 'Weekday morning; keep it rare (once a month at most) so it stays welcome.',
    }),
  },
  {
    id: 'custom',
    label: 'Custom plan',
    desc: 'On a custom / negotiated plan.',
    match: (u) => norm(u.plan) === 'custom',
    suggest: () => ({
      angle:
        'Custom terms mean a personal relationship. Write like a person, reference their usage, and offer a quick call or reply — never a generic blast tone.',
      timing: 'Send individually-feeling mail on a weekday; avoid festival-week noise.',
    }),
  },
  {
    id: 'dormant-paid',
    label: 'Dormant paid',
    desc: 'Paid plan, but no login in 30 days.',
    match: (u, now) => isPaid(u) && noLogin30(u, now),
    suggest: (s) => ({
      angle:
        s.count === 0
          ? 'Good news — every paying customer has logged in within 30 days. No win-back needed right now.'
          : `${s.count} paying ${s.count === 1 ? 'customer is' : 'customers are'} quiet. They are paying for something they stopped opening: remind them of one concrete win (a campaign they can send in minutes) and ask if something blocked them.`,
      timing: 'Before their next renewal, while there is still time to re-activate them.',
    }),
  },
  {
    id: 'heavy-free',
    label: 'Heavy free — upgrade chance',
    desc: 'Free, but using it like a paying customer.',
    match: (u) =>
      norm(u.plan) === 'free' &&
      (u.lettersMonth >= 15 || u.people > 40 || (u.databases >= 1 && u.campaigns >= 2)),
    suggest: (s) => ({
      angle:
        s.count === 0
          ? 'No free user has crossed the heavy-use line yet. Watch this segment — the first names here are your warmest upgrade leads.'
          : `Highest upgrade chance on the platform: averaging ${round1(s.avgLettersMonth)} letters a month and ${Math.round(s.avgPeople)} people per account on Free. Name the limit they are near and put Pro (₹499) one click away.`,
      timing: 'Send soon after they cross the line — within the same week, while the need is fresh.',
    }),
  },
  {
    id: 'low-balance',
    label: 'Low letter balance',
    desc: 'Paid/custom at 100 or fewer letters left; free at 5 or fewer.',
    match: (u) =>
      (isPaid(u) && u.letterBalance <= 100) ||
      (norm(u.plan) === 'free' && u.letterBalance <= 5),
    suggest: (s) => ({
      angle:
        s.count === 0
          ? 'Nobody is close to running out of letters. No top-up nudge needed today.'
          : `Average balance here is ${Math.round(s.avgBalance)} letters. A short, helpful heads-up with the ₹199 / 500-letter pack (or a plan upgrade for free users) prevents a failed send mid-campaign.`,
      timing: 'Immediately — before their next campaign fails for want of letters.',
    }),
  },
  {
    id: 'overdue',
    label: 'Overdue payment',
    desc: 'Postpaid / contract, payment due date has passed.',
    match: (u, now) => {
      const b = norm(u.billingType);
      if (b !== 'postpaid' && b !== 'contract') return false;
      const due = toTime(u.paymentDueDate);
      return !Number.isNaN(due) && due < now;
    },
    suggest: (s) => ({
      angle:
        s.count === 0
          ? 'No overdue postpaid or contract accounts. Collections are clean right now.'
          : 'Polite and firm: state the due date has passed, keep the relationship warm, and make paying the easiest next step. No marketing content in this mail.',
      timing: 'Send today, and follow up personally if there is no reply in 3 working days.',
    }),
  },
  {
    id: 'new',
    label: 'New — joined in 14 days',
    desc: 'Signed up in the last two weeks.',
    match: (u, now) => {
      const c = toTime(u.created);
      return !Number.isNaN(c) && c >= now - 14 * DAY;
    },
    suggest: (s) => ({
      angle:
        s.avgLettersMonth >= 3
          ? 'They are already sending letters — congratulate the start, show one next step (a database or a campaign), and let Pro wait until they feel a limit.'
          : 'Most have barely started. One small first win — write and send a single letter — matters more than any offer. Keep it to three short lines and one button.',
      timing: 'Within their first week; a second gentle nudge around day 10 if still quiet.',
    }),
  },
  {
    id: 'inactive-30',
    label: 'Inactive 30+ days',
    desc: 'Joined over 30 days ago, no login in 30 days (or never).',
    match: (u, now) => {
      const c = toTime(u.created);
      return !Number.isNaN(c) && c < now - 30 * DAY && noLogin30(u, now);
    },
    suggest: (s) => ({
      angle:
        s.count === 0
          ? 'Everyone who joined over a month ago has been back recently. Nothing to win back.'
          : `${s.count} accounts have gone quiet. An honest "we miss you — here is what is new, and reply if something did not work" earns more returns than a discount you do not normally give.`,
      timing: 'One win-back, then rest them for at least a month before trying again.',
    }),
  },
];

type Template = {
  id: string;
  name: string;
  desc: string;
  subject: string;
  body: string;
};

const TEMPLATES: Template[] = [
  {
    id: 'upgrade',
    name: 'Upgrade offer',
    desc: 'Free → Pro / Business / Multi-Branch',
    subject: 'Your letters are growing — Pro removes the ceiling',
    body: `Hello,

You are writing more letters with Swalekhani, and that is exactly what it is built for.

## What changes on Pro

- **5,000 letters a month**, **1 branch profile** and **3 team users**, with every feature unlocked
- Pro is **₹499/month**; Business, with unlimited printing, 5 branch profiles and 15 users, is **₹999/month**; Multi-Branch (10 profiles, 30 users) is **₹1,999/month**
- Growing further? Add an extra branch for **₹199/month** or an extra user for **₹49/month**

Your existing letters, databases and campaigns stay exactly as they are — only the limits go up.

[[See plans and upgrade]](${PLAN_URL})

Thank you for writing with us.

Team Swalekhani`,
  },
  {
    id: 'letter-pack',
    name: 'Letter pack',
    desc: 'Top up 500 letters for ₹199',
    subject: 'Running low on letters? Add 500 for ₹199',
    body: `Hello,

A quick heads-up so a campaign never stops halfway: your letter balance is getting low.

## The simple top-up

Add a **500-letter pack for ₹199** and keep sending — no plan change, no interruption to your databases or campaigns.

[[Add a letter pack]](${PLAN_URL})

If your sending has grown for good, the same page shows Pro (₹499), Business (₹999) and Multi-Branch (₹1,999), which may suit you better.

Team Swalekhani`,
  },
  {
    id: 'renewal',
    name: 'Renewal reminder',
    desc: 'Plan or payment coming due',
    subject: 'A gentle reminder about your Swalekhani plan',
    body: `Hello,

This is a friendly reminder that your Swalekhani plan payment is due. Renewing on time keeps your letters, databases, team access and campaigns running without a break.

## Renew in a minute

Open your plan page to check your current plan and complete the payment.

[[Open my plan page]](${PLAN_URL})

If you have already paid, please ignore this mail — and thank you. If anything looks wrong, just reply to this email and we will sort it out.

Team Swalekhani`,
  },
  {
    id: 'win-back',
    name: 'Win-back',
    desc: 'For users who went quiet',
    subject: 'We miss your letters — anything we can fix?',
    body: `Hello,

It has been a while since you last wrote with Swalekhani, and we would genuinely like to know why.

## One letter is all it takes to restart

Your account, databases and past letters are still here, ready when you are. Pick a template, add your people, and send — it takes a few minutes.

[[Open my dashboard]](${DASHBOARD_URL})

And if something did not work for you, reply to this email and tell us. Real replies shape what we build next.

Team Swalekhani`,
  },
  {
    id: 'new-feature',
    name: 'New feature',
    desc: 'Announce something new (edit first)',
    subject: 'New in Swalekhani: [feature name]',
    body: `Hello,

We have added something new to Swalekhani: **[feature name]**.

## What it does for you

[One or two plain sentences: what it does, and the everyday problem it removes. Replace this line before sending.]

Try it from your dashboard — it is already live on your account.

[[Try it now]](${DASHBOARD_URL})

As always, reply and tell us what you think.

Team Swalekhani`,
  },
  {
    id: 'festival',
    name: 'Festival greeting',
    desc: 'Warm wishes, no hard sell',
    subject: 'Warm festival wishes from Team Swalekhani',
    body: `Hello,

On this festive occasion, everyone at Swalekhani wishes you and your family health, happiness and prosperity.

Thank you for trusting us with your letters through the year. We will keep working to make every letter you send clearer, faster and more likely to get an answer.

With warm regards,

Team Swalekhani

[[Open Swalekhani]](${DASHBOARD_URL})`,
  },
];

function Icon({ d, size = 16 }: { d: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flex: 'none' }}
    >
      <path d={d} />
    </svg>
  );
}

const ICONS = {
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  spark: 'M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4L12 3zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z',
  mail: 'M4 6h16v12H4zM4 7l8 6 8-6',
  bell: 'M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8M10.3 21a2 2 0 0 0 3.4 0',
  send: 'M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z',
  clock: 'M12 22a10 10 0 1 1 0-20 10 10 0 0 1 0 20zM12 6v6l4 2',
  alert: 'M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01',
  check: 'M20 6L9 17l-5-5',
  layers: 'M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5',
};

const MK_CSS = `
.mk-wrap{display:grid;gap:16px;min-width:0;max-width:100%}
.mk-wrap>*{min-width:0;max-width:100%}
.mk-wrap *{box-sizing:border-box}
.mk-head{display:flex;align-items:flex-start;gap:12px;flex-wrap:wrap}
.mk-head h2{margin:0;font-size:19px;line-height:1.3}
.mk-head p{margin:4px 0 0;color:var(--sa-muted,#64748b);font-size:13.5px;line-height:1.55;max-width:640px}
.mk-head .mk-head-side{margin-left:auto;display:flex;gap:8px;flex-wrap:wrap;align-items:center;max-width:100%}
.mk-head-side .sa-pill{white-space:normal;overflow-wrap:anywhere}
.mk-seg-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(250px,100%),1fr));gap:12px}
.mk-seg{text-align:left;font-family:inherit;cursor:pointer;background:var(--sa-surface,#fff);
  border:1.5px solid var(--sa-border-soft,#f3ecdd);border-radius:16px;padding:15px;display:grid;gap:8px;
  color:var(--sa-text,#1e293b);transition:border-color .15s ease,box-shadow .15s ease;min-width:0;width:100%}
.mk-seg:hover{border-color:var(--sa-accent-ring,#fdba74)}
.mk-seg.on{border-color:var(--sa-accent,#f26a36);box-shadow:0 0 0 3px var(--sa-accent-soft,#fff1e6)}
.mk-seg-top{display:flex;align-items:flex-start;gap:10px}
.mk-seg-name{font-weight:800;font-size:14.5px;line-height:1.35}
.mk-seg-desc{color:var(--sa-muted,#64748b);font-size:12.5px;line-height:1.5}
.mk-seg-count{margin-left:auto;text-align:right;flex:none}
.mk-seg-count b{display:block;font-size:22px;line-height:1.1}
.mk-seg-count span{font-size:11px;font-weight:700;color:var(--sa-faint,#94a3b8);text-transform:uppercase;letter-spacing:.06em}
.mk-ai{background:var(--sa-accent-soft,#fff7ed);border:1px solid var(--sa-border-soft,#f3ecdd);
  border-radius:12px;padding:10px 12px;font-size:12.5px;line-height:1.55;color:var(--sa-text,#1e293b)}
.mk-ai-label{display:flex;align-items:center;gap:6px;font-size:11px;font-weight:850;letter-spacing:.08em;
  text-transform:uppercase;color:var(--sa-accent-ink,#c2410c);margin-bottom:4px}
.mk-ai .mk-timing{display:flex;gap:6px;align-items:flex-start;margin-top:6px;color:var(--sa-muted,#64748b)}
.mk-ai .mk-timing svg{margin-top:2px}
.mk-stats{display:flex;gap:8px;flex-wrap:wrap}
.mk-sample{display:grid;gap:6px;margin:0;padding:0;list-style:none}
.mk-sample li{display:flex;gap:8px;flex-wrap:wrap;align-items:baseline;background:var(--sa-soft,#fbf7ee);
  border:1px solid var(--sa-border-soft,#f3ecdd);border-radius:10px;padding:8px 11px;font-size:13px;min-width:0}
.mk-sample .mk-email{font-weight:700;overflow-wrap:anywhere}
.mk-sample .mk-who{color:var(--sa-muted,#64748b);overflow-wrap:anywhere}
.mk-tpl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(205px,100%),1fr));gap:12px}
.mk-tpl{text-align:left;font-family:inherit;cursor:pointer;background:var(--sa-soft,#fbf7ee);
  border:1px solid var(--sa-border-soft,#f3ecdd);border-radius:14px;padding:14px;display:grid;gap:5px;
  color:var(--sa-text,#1e293b);transition:border-color .15s ease;min-width:0;width:100%}
.mk-tpl:hover{border-color:var(--sa-accent-ring,#fdba74)}
.mk-tpl b{font-size:14px;display:flex;align-items:center;gap:8px}
.mk-tpl span{color:var(--sa-muted,#64748b);font-size:12.5px;line-height:1.5}
.mk-actions{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:14px}
.mk-note{display:flex;gap:9px;align-items:flex-start;border-radius:12px;padding:11px 14px;
  font-size:13px;line-height:1.55;margin-top:12px}
.mk-note svg{margin-top:2px}
.mk-note.warn{background:var(--sa-warning-bg,#fffbeb);color:var(--sa-warning-ink,#92400e);border:1px solid var(--sa-warning,#fde68a)}
.mk-note.info{background:var(--sa-info-bg,#eff6ff);color:var(--sa-info-ink,#1d4ed8);border:1px solid var(--sa-info,#bfdbfe)}
.mk-confirm{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-top:14px;
  background:var(--sa-accent-soft,#fff7ed);border:1.5px dashed var(--sa-accent-ring,#fdba74);
  border-radius:14px;padding:13px 15px;font-size:13.5px;line-height:1.55}
.mk-confirm .mk-confirm-btns{margin-left:auto;display:flex;gap:8px;flex-wrap:wrap}
.mk-typecount{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-weight:700}
.mk-typecount input{width:110px;min-height:42px}
.mk-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:14px}
.mk-history{min-width:620px}
.mk-history .mk-subject{max-width:280px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mk-empty-note{color:var(--sa-muted,#64748b);font-size:13.5px;line-height:1.6;max-width:560px;margin:6px auto 0}
@media (max-width:560px){
  .mk-actions .sa-btn,.mk-confirm .mk-confirm-btns .sa-btn{flex:1 1 100%;justify-content:center}
  .mk-confirm .mk-confirm-btns{margin-left:0;width:100%}
  .mk-head .mk-head-side{margin-left:0}
}
`;

export function MarketingSection({
  users,
  pushDevices,
  smtpReady,
  smtpFrom,
  onAi,
  onSendSegment,
  onPushBroadcast,
  history,
  showToast,
}: {
  users: MarketingUser[];
  pushDevices: number;
  smtpReady: boolean;
  smtpFrom: string;
  onAi: (prompt: string, subject: string, body: string) => Promise<{ subject: string; body: string } | null>;
  onSendSegment: (segment: string, userIds: string[], subject: string, body: string) => Promise<boolean>;
  onPushBroadcast: (title: string, text: string, url: string) => Promise<boolean>;
  history: HistoryItem[];
  showToast: (text: string, error?: boolean) => void;
}) {
  // No segment pre-selected: sending must start from an explicit
  // choice, never a default audience.
  const [segmentId, setSegmentId] = useState<SegmentId | null>(null);
  const [subject, setSubjectState] = useState('');
  const [body, setBodyState] = useState('');
  const [confirmSend, setConfirmSend] = useState(false);
  // Broadcast gate: exact recipient/device count must be typed.
  const [typedSendCount, setTypedSendCount] = useState('');
  const [typedPushCount, setTypedPushCount] = useState('');
  const [sending, setSending] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [pendingTemplate, setPendingTemplate] = useState<Template | null>(null);

  const [pushTitle, setPushTitle] = useState('');
  const [pushText, setPushText] = useState('');
  const [pushUrl, setPushUrl] = useState(DASHBOARD_URL);
  const [confirmPush, setConfirmPush] = useState(false);
  const [pushing, setPushing] = useState(false);

  const segments = useMemo<Segment[]>(() => {
    const now = Date.now();
    return SEGMENT_DEFS.map((def) => {
      const matched = users.filter((u) => def.match(u, now));
      const members = matched.filter((u) => !u.suspended);
      const n = members.length;
      const avg = (pick: (u: MarketingUser) => number) =>
        n === 0 ? 0 : members.reduce((sum, u) => sum + (pick(u) || 0), 0) / n;
      const stats: SegmentStats = {
        count: n,
        suspendedCount: matched.length - n,
        avgLettersMonth: avg((u) => u.lettersMonth),
        avgPeople: avg((u) => u.people),
        // Unlimited-print plans carry a 999999 balance sentinel —
        // average only capped balances; -1 means everyone is unlimited.
        avgBalance: (() => {
          const capped = members.filter((u) => u.letterBalance < 900000);
          return capped.length
            ? capped.reduce((sum, u) => sum + u.letterBalance, 0) / capped.length
            : n > 0 ? -1 : 0;
        })(),
        avgCampaigns: avg((u) => u.campaigns),
      };
      const { angle, timing } = def.suggest(stats);
      return { id: def.id, label: def.label, desc: def.desc, members, stats, angle, timing };
    });
  }, [users]);

  const selected = segments.find((s) => s.id === segmentId) ?? null;
  const suspendedTotal = users.filter((u) => u.suspended).length;
  const draftReady = subject.trim().length > 0 && body.trim().length > 0;
  const canSend = smtpReady && Boolean(selected) && (selected?.stats.count ?? 0) > 0 && draftReady && !sending;

  const setSubject = (v: string) => {
    setSubjectState(v);
    setConfirmSend(false);
  };
  const setBody = (v: string) => {
    setBodyState(v);
    setConfirmSend(false);
  };

  const pickSegment = (id: SegmentId) => {
    setSegmentId(id);
    setConfirmSend(false);
    setTypedSendCount('');
  };

  const loadTemplate = (t: Template) => {
    setSubjectState(t.subject);
    setBodyState(t.body);
    setConfirmSend(false);
    setPendingTemplate(null);
    showToast(`Template loaded: ${t.name}. Edit it${selected ? `, then send to ${selected.label}` : ', then choose a segment to send to'}.`);
  };

  const clickTemplate = (t: Template) => {
    if ((subject.trim() || body.trim()) && (subject !== t.subject || body !== t.body)) {
      setPendingTemplate(t);
    } else {
      loadTemplate(t);
    }
  };

  const segmentContext = selected
    ? `You are writing a marketing email for Swalekhani (letter-writing platform, ` +
    `https://swalekhani.swinfosystems.tech). Audience segment: "${selected.label}" ` +
    `(${selected.desc}) — ${selected.stats.count} recipients, averaging ` +
    `${round1(selected.stats.avgLettersMonth)} letters/month, ${Math.round(selected.stats.avgPeople)} ` +
    `people per account, letter balance ${selected.stats.avgBalance < 0 ? 'unlimited print' : Math.round(selected.stats.avgBalance)}. ` +
    `Suggested angle: ${selected.angle} Timing note: ${selected.timing} ` +
    `Rules: warm, calm, plain English; short paragraphs; markdown dialect only ` +
    `(**bold**, ## headings, and one call-to-action button written as [[Button text]](URL) ` +
    `using ${PLAN_URL} for plan/upgrade mails or ${DASHBOARD_URL} otherwise). ` +
    `Known prices only — Pro ₹499/month, Business ₹999/month, Multi-Branch ₹1,999/month, extra branch ₹199/month, extra user ₹49/month, 500-letter pack ₹199. ` +
    `Never invent discounts, deadlines, features, or merge-tag placeholders like {{name}}.`
    : 'You are writing a marketing email for Swalekhani (letter-writing platform). No audience segment is chosen yet — write generally, with known prices only, and never invent discounts or deadlines.';

  const runAiPersonalize = async () => {
    if (aiBusy || !selected) return;
    setAiBusy(true);
    try {
      const prompt =
        segmentContext +
        (draftReady
          ? ' Personalize the current draft for this segment: sharpen the subject, lead with the suggested angle, keep every fact true.'
          : ' Write a fresh subject and body for this segment from scratch, following the suggested angle.');
      const result = await onAi(prompt, subject, body);
      if (result && (result.subject.trim() || result.body.trim())) {
        if (result.subject.trim()) setSubjectState(result.subject);
        if (result.body.trim()) setBodyState(result.body);
        setConfirmSend(false);
        showToast(`AI draft ready for ${selected?.label} — read it before sending.`);
      } else {
        showToast('AI could not draft this time. Your current text is unchanged.', true);
      }
    } catch {
      showToast('AI could not draft this time. Your current text is unchanged.', true);
    } finally {
      setAiBusy(false);
    }
  };

  const doSend = async () => {
    if (!canSend || !selected) return;
    setSending(true);
    try {
      const ok = await onSendSegment(
        selected.id,
        selected.members.map((u) => u.id),
        subject.trim(),
        body,
      );
      if (ok) {
        setConfirmSend(false);
        setTypedSendCount('');
        showToast(`Sent to ${selected.stats.count} ${selected.stats.count === 1 ? 'user' : 'users'} in ${selected.label}.`);
      } else {
        showToast('Sending failed — nothing was marked as sent. Check SMTP and try again.', true);
      }
    } catch {
      showToast('Sending failed — nothing was marked as sent. Check SMTP and try again.', true);
    } finally {
      setSending(false);
    }
  };

  const pushReady =
    pushDevices > 0 && pushTitle.trim().length > 0 && pushText.trim().length > 0 && !pushing;

  const doPush = async () => {
    if (!pushReady) return;
    const url = pushUrl.trim();
    if (url && !/^https:\/\//i.test(url)) {
      showToast('Push link must start with https:// — fix it and try again.', true);
      return;
    }
    setPushing(true);
    try {
      const ok = await onPushBroadcast(pushTitle.trim(), pushText.trim(), url);
      if (ok) {
        setConfirmPush(false); setTypedPushCount('');
        showToast(`Push sent to ${pushDevices} ${pushDevices === 1 ? 'device' : 'devices'}.`);
      } else {
        showToast('Push failed — no broadcast was sent.', true);
      }
    } catch {
      showToast('Push failed — no broadcast was sent.', true);
    } finally {
      setPushing(false);
    }
  };

  return (
    <div className="mk-wrap">
      <style>{MK_CSS}</style>

      {/* ---------- Segments ---------- */}
      <section className="sa-card">
        <div className="mk-head">
          <div>
            <h2>Marketing segments</h2>
            <p>
              Pick who the mail is for. Counts below are sendable users only — suspended
              accounts are always excluded from sends
              {suspendedTotal > 0
                ? ` (${suspendedTotal} suspended ${suspendedTotal === 1 ? 'account' : 'accounts'} excluded right now)`
                : ''}
              .
            </p>
          </div>
          <div className="mk-head-side">
            {smtpReady ? (
              <span className="sa-pill ok">
                <Icon d={ICONS.check} size={13} /> Email ready{smtpFrom ? ` · ${smtpFrom}` : ''}
              </span>
            ) : (
              <span className="sa-pill wait">
                <Icon d={ICONS.alert} size={13} /> SMTP not ready — sending disabled
              </span>
            )}
          </div>
        </div>

        <div className="mk-seg-grid" style={{ marginTop: 16 }}>
          {segments.map((seg) => (
            <button
              key={seg.id}
              type="button"
              className={`mk-seg${seg.id === segmentId ? ' on' : ''}`}
              aria-pressed={seg.id === segmentId}
              onClick={() => pickSegment(seg.id)}
            >
              <span className="mk-seg-top">
                <span>
                  <span className="mk-seg-name">{seg.label}</span>
                  <span className="mk-seg-desc" style={{ display: 'block', marginTop: 2 }}>
                    {seg.desc}
                  </span>
                </span>
                <span className="mk-seg-count">
                  <b>{seg.stats.count}</b>
                  <span>sendable</span>
                </span>
              </span>
              {seg.stats.suspendedCount > 0 ? (
                <span className="sa-pill neutral" style={{ justifySelf: 'start' }}>
                  {seg.stats.suspendedCount} suspended excluded
                </span>
              ) : null}
              <span className="mk-ai" style={{ display: 'block' }}>
                <span className="mk-ai-label">
                  <Icon d={ICONS.spark} size={13} /> AI suggestion
                </span>
                {seg.angle}
                <span className="mk-timing">
                  <Icon d={ICONS.clock} size={13} />
                  <span>{seg.timing}</span>
                </span>
              </span>
            </button>
          ))}
        </div>
        {!selected ? (
          <div className="mk-note info" style={{ marginTop: 14 }}>
            <span><strong>Choose a segment…</strong> Nothing is selected yet, so nothing can be sent until you pick who this mail is for.</span>
          </div>
        ) : null}
      </section>

      {/* ---------- Selected segment detail ---------- */}
      {selected ? (
      <>
      <section className="sa-card">
        <div className="mk-head">
          <div>
            <h2>{selected.label}</h2>
            <p>
              {selected.stats.count} sendable{' '}
              {selected.stats.count === 1 ? 'recipient' : 'recipients'}
              {selected.stats.suspendedCount > 0
                ? ` · ${selected.stats.suspendedCount} suspended in this segment, excluded from the send`
                : ''}
              .
            </p>
          </div>
          <div className="mk-head-side">
            <span className="sa-pill info">
              <Icon d={ICONS.users} size={13} /> {selected.id}
            </span>
          </div>
        </div>

        <div className="mk-stats" style={{ marginTop: 14 }}>
          <span className="sa-pill neutral">Avg {round1(selected.stats.avgLettersMonth)} letters / month</span>
          <span className="sa-pill neutral">Avg {Math.round(selected.stats.avgPeople)} people</span>
          <span className="sa-pill neutral">Avg {round1(selected.stats.avgCampaigns)} campaigns</span>
          <span className="sa-pill neutral">{selected.stats.avgBalance < 0 ? 'Unlimited print' : `Avg balance ${Math.round(selected.stats.avgBalance)} letters`}</span>
        </div>

        <div className="mk-two" style={{ marginTop: 16 }}>
          <div>
            <div className="sa-sec-label" style={{ paddingTop: 0 }}>Sample recipients</div>
            {selected.members.length === 0 ? (
              <p className="sa-field-hint" style={{ marginTop: 8 }}>
                Nobody sendable in this segment right now.
              </p>
            ) : (
              <ul className="mk-sample" style={{ marginTop: 8 }}>
                {selected.members.slice(0, 8).map((u) => (
                  <li key={u.id}>
                    <span className="mk-email">{u.email}</span>
                    {u.name || u.organisation ? (
                      <span className="mk-who">
                        {[u.name, u.organisation].filter(Boolean).join(' · ')}
                      </span>
                    ) : null}
                    <span className="sa-pill neutral" style={{ marginLeft: 'auto' }}>
                      {u.plan || 'free'}
                    </span>
                  </li>
                ))}
                {selected.members.length > 8 ? (
                  <li>
                    <span className="mk-who">
                      …and {selected.members.length - 8} more
                    </span>
                  </li>
                ) : null}
              </ul>
            )}
          </div>
          <div>
            <div className="sa-sec-label" style={{ paddingTop: 0 }}>What to send them</div>
            <div className="mk-ai" style={{ marginTop: 8 }}>
              <span className="mk-ai-label">
                <Icon d={ICONS.spark} size={13} /> AI suggestion
              </span>
              {selected.angle}
              <span className="mk-timing">
                <Icon d={ICONS.clock} size={13} />
                <span>{selected.timing}</span>
              </span>
            </div>
          </div>
        </div>
      </section>

      </>
      ) : null}

      {/* ---------- Templates ---------- */}
      <section className="sa-card">
        <div className="mk-head">
          <div>
            <h2>Templates</h2>
            <p>
              Click one to load it into the composer below. Prices inside are the real ones
              (Pro ₹499, Business ₹999, Multi-Branch ₹1,999, extra branch ₹199, extra user ₹49, 500-letter pack ₹199) — edit the words freely.
            </p>
          </div>
        </div>
        <div className="mk-tpl-grid" style={{ marginTop: 16 }}>
          {TEMPLATES.map((t) => (
            <button key={t.id} type="button" className="mk-tpl" onClick={() => clickTemplate(t)}>
              <b>
                <Icon d={ICONS.layers} size={15} /> {t.name}
              </b>
              <span>{t.desc}</span>
              <span style={{ fontStyle: 'italic' }}>“{t.subject}”</span>
            </button>
          ))}
        </div>
        {pendingTemplate ? (
          <div className="mk-confirm" role="alert">
            <span>
              Replace your current draft with the <strong>{pendingTemplate.name}</strong>{' '}
              template? Unsaved edits in the composer will be lost.
            </span>
            <span className="mk-confirm-btns">
              <button type="button" className="sa-btn sa-btn-ghost" onClick={() => setPendingTemplate(null)}>
                Keep my draft
              </button>
              <button
                type="button"
                className="sa-btn sa-btn-primary"
                onClick={() => loadTemplate(pendingTemplate)}
              >
                Load template
              </button>
            </span>
          </div>
        ) : null}
      </section>

      {/* ---------- Compose + send ---------- */}
      <section className="sa-card">
        <div className="mk-head">
          <div>
            <h2>Compose email</h2>
            <p>
              {selected ? (
                <>This will go to <strong>{selected.label}</strong> — {selected.stats.count}{' '}
                {selected.stats.count === 1 ? 'recipient' : 'recipients'}, suspended accounts
                excluded.</>
              ) : (
                <>Choose a segment above first — you can draft now, but nothing can be sent until a segment is picked.</>
              )}
            </p>
          </div>
          <div className="mk-head-side">
            <button
              type="button"
              className="sa-btn sa-btn-outline"
              onClick={runAiPersonalize}
              disabled={aiBusy || !selected}
            >
              <Icon d={ICONS.spark} size={15} />
              {aiBusy ? 'AI is writing…' : selected ? `AI personalize for ${selected.label}` : 'Choose a segment for AI personalize'}
            </button>
          </div>
        </div>

        <div style={{ marginTop: 16 }}>
          <EmailEditorFields
            subject={subject}
            setSubject={setSubject}
            body={body}
            setBody={setBody}
            onAi={(prompt, s, b) => onAi(`${segmentContext}\n\nOwner's request: ${prompt}`, s, b)}
            aiPlaceholder={selected ? `e.g. Make this warmer for ${selected.label}, one clear button, no discount promises` : 'Choose a segment above, then ask AI to personalise for them'}
            showPreview
            footerNote={
              !selected
                ? 'No segment chosen yet — sending stays disabled until you pick one above.'
                : smtpReady
                  ? `Sends from ${smtpFrom || 'the configured SMTP sender'} to ${selected.stats.count} ${selected.stats.count === 1 ? 'recipient' : 'recipients'} in ${selected.label}. Suspended accounts are excluded.`
                  : 'SMTP is not configured yet, so sending is disabled. You can still draft and preview.'
            }
          />
        </div>

        {!selected ? (
          <div className="mk-note info">
            <Icon d={ICONS.mail} size={15} />
            <span><strong>Choose a segment…</strong> Pick who this mail is for above to enable sending.</span>
          </div>
        ) : !smtpReady ? (
          <div className="mk-note warn">
            <Icon d={ICONS.alert} size={15} />
            <span>
              Email sending is off because SMTP is not ready. Configure SMTP first — the
              draft above is safe to keep editing meanwhile.
            </span>
          </div>
        ) : selected.stats.count === 0 ? (
          <div className="mk-note warn">
            <Icon d={ICONS.alert} size={15} />
            <span>
              {selected.label} has 0 sendable recipients right now, so there is nobody to
              send to. Pick another segment above.
            </span>
          </div>
        ) : !draftReady ? (
          <div className="mk-note info">
            <Icon d={ICONS.mail} size={15} />
            <span>Add a subject and a body — or load a template / use AI personalize — to enable sending.</span>
          </div>
        ) : null}

        {!confirmSend || !selected ? (
          <div className="mk-actions">
            <button
              type="button"
              className="sa-btn sa-btn-primary"
              disabled={!canSend}
              onClick={() => setConfirmSend(true)}
            >
              <Icon d={ICONS.send} size={15} />
              {selected ? `Send to ${selected.label} (${selected.stats.count})` : 'Choose a segment first'}
            </button>
            <span className="sa-field-hint">
              You will confirm the exact recipient count before anything is sent.
            </span>
          </div>
        ) : (
          <div className="mk-confirm" role="alert">
            <span>
              Send <strong>“{subject.trim()}”</strong> to exactly{' '}
              <strong>
                {selected.stats.count} {selected.stats.count === 1 ? 'recipient' : 'recipients'}
              </strong>{' '}
              in <strong>{selected.label}</strong>
              {selected.stats.suspendedCount > 0
                ? ` (${selected.stats.suspendedCount} suspended excluded)`
                : ''}
              ? This cannot be unsent.
            </span>
            <label className="mk-typecount">
              Type {selected.stats.count} to confirm
              <input
                className="sa-input" inputMode="numeric" autoComplete="off" autoFocus
                value={typedSendCount} placeholder={String(selected.stats.count)}
                aria-label={`Type ${selected.stats.count} recipients to confirm`}
                onChange={(e) => setTypedSendCount(e.target.value.replace(/[^0-9]/g, ''))}
              />
            </label>
            <span className="mk-confirm-btns">
              <button
                type="button"
                className="sa-btn sa-btn-ghost"
                disabled={sending}
                onClick={() => { setConfirmSend(false); setTypedSendCount(''); }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="sa-btn sa-btn-primary"
                disabled={!canSend || typedSendCount !== String(selected.stats.count)}
                onClick={doSend}
              >
                <Icon d={ICONS.send} size={15} />
                {sending ? 'Sending…' : `Yes, send to ${selected.stats.count}`}
              </button>
            </span>
          </div>
        )}
      </section>

      {/* ---------- Push broadcast ---------- */}
      <section className="sa-card">
        <div className="mk-head">
          <div>
            <h2>Push notification</h2>
            <p>
              Honest note: push devices are not linked to user accounts, so a push cannot
              target a segment — it goes to <strong>all {pushDevices}{' '}
              {pushDevices === 1 ? 'device' : 'devices'}</strong> that allowed notifications,
              whoever they belong to.
            </p>
          </div>
          <div className="mk-head-side">
            <span className={`sa-pill ${pushDevices > 0 ? 'ok' : 'wait'}`}>
              <Icon d={ICONS.bell} size={13} /> {pushDevices}{' '}
              {pushDevices === 1 ? 'device' : 'devices'}
            </span>
          </div>
        </div>

        <div className="mk-two" style={{ marginTop: 16 }}>
          <label className="sa-field">
            Title
            <input
              className="sa-input"
              value={pushTitle}
              maxLength={80}
              placeholder="e.g. New letter templates are live"
              onChange={(e) => {
                setPushTitle(e.target.value);
                setConfirmPush(false); setTypedPushCount('');
              }}
            />
          </label>
          <label className="sa-field">
            Link when tapped
            <input
              className="sa-input"
              value={pushUrl}
              inputMode="url"
              placeholder={DASHBOARD_URL}
              onChange={(e) => {
                setPushUrl(e.target.value);
                setConfirmPush(false); setTypedPushCount('');
              }}
            />
          </label>
        </div>
        <label className="sa-field" style={{ marginTop: 12 }}>
          Message
          <textarea
            className="sa-textarea"
            style={{ minHeight: 76 }}
            value={pushText}
            maxLength={240}
            placeholder="One short line people will read on their lock screen."
            onChange={(e) => {
              setPushText(e.target.value);
              setConfirmPush(false); setTypedPushCount('');
            }}
          />
          <span className="sa-field-hint">{pushText.length}/240 characters. Keep it short and useful — push is easy to switch off.</span>
        </label>

        {pushDevices === 0 ? (
          <div className="mk-note warn">
            <Icon d={ICONS.alert} size={15} />
            <span>No devices have allowed push notifications yet, so a broadcast would reach nobody.</span>
          </div>
        ) : null}

        {!confirmPush ? (
          <div className="mk-actions">
            <button
              type="button"
              className="sa-btn sa-btn-primary"
              disabled={!pushReady}
              onClick={() => setConfirmPush(true)}
            >
              <Icon d={ICONS.bell} size={15} />
              Push to all {pushDevices} {pushDevices === 1 ? 'device' : 'devices'}
            </button>
          </div>
        ) : (
          <div className="mk-confirm" role="alert">
            <span>
              Send this push to <strong>all {pushDevices}{' '}
              {pushDevices === 1 ? 'device' : 'devices'}</strong>? It is not limited to{' '}
              {selected ? `${selected.label} or any` : 'any'} segment. This cannot be unsent.
            </span>
            <label className="mk-typecount">
              Type {pushDevices} to confirm
              <input
                className="sa-input" inputMode="numeric" autoComplete="off" autoFocus
                value={typedPushCount} placeholder={String(pushDevices)}
                aria-label={`Type ${pushDevices} devices to confirm`}
                onChange={(e) => setTypedPushCount(e.target.value.replace(/[^0-9]/g, ''))}
              />
            </label>
            <span className="mk-confirm-btns">
              <button
                type="button"
                className="sa-btn sa-btn-ghost"
                disabled={pushing}
                onClick={() => { setConfirmPush(false); setTypedPushCount(''); }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="sa-btn sa-btn-primary"
                disabled={!pushReady || typedPushCount !== String(pushDevices)}
                onClick={doPush}
              >
                <Icon d={ICONS.bell} size={15} />
                {pushing ? 'Sending…' : `Yes, push to ${pushDevices}`}
              </button>
            </span>
          </div>
        )}
      </section>

      {/* ---------- History ---------- */}
      <section className="sa-card">
        <div className="mk-head">
          <div>
            <h2>Send history</h2>
            <p>Every marketing send, newest first as supplied.</p>
          </div>
        </div>

        {history.length === 0 ? (
          <div className="sa-empty">
            <Icon d={ICONS.mail} size={26} />
            <p className="mk-empty-note">
              No marketing sends recorded yet. If you have already sent a campaign and it
              does not appear here, the phase-9 migration that stores send history may not
              be applied yet — apply it, then new sends will be recorded here.
            </p>
          </div>
        ) : (
          <div className="sa-table-wrap" style={{ marginTop: 14 }}>
            <table className="sa-table mk-history">
              <thead>
                <tr>
                  <th>Segment</th>
                  <th>Subject</th>
                  <th>Recipients</th>
                  <th>Sent</th>
                  <th>Failed</th>
                  <th>When</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h, i) => (
                  <tr key={`${h.segment}-${String(h.created_at)}-${i}`}>
                    <td>
                      <span className="sa-pill info">{h.segment || '—'}</span>
                      {h.kind ? (
                        <span className="sa-pill neutral" style={{ marginLeft: 6 }}>
                          {h.kind}
                        </span>
                      ) : null}
                    </td>
                    <td className="mk-subject" title={h.subject}>
                      {h.subject || '—'}
                    </td>
                    <td>{h.recipient_count}</td>
                    <td>{h.sent_count}</td>
                    <td>
                      {h.failed_count > 0 ? (
                        <span className="sa-pill bad">{h.failed_count}</span>
                      ) : (
                        0
                      )}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>{fmtDate(h.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
