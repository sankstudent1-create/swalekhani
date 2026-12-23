/**
 * Swalekhani support knowledge base (trained 2026-12-23).
 *
 * Single source of truth for support answers: the dashboard support
 * page uses it for instant (rule-based) answers today, and
 * SUPPORT_AI_SYSTEM_PROMPT carries the same facts + guardrails for
 * any LLM support assistant wired up later. Update facts HERE only —
 * never copy prices/limits into page copy.
 *
 * Current plan model (branch-based):
 *   1 sender profile = 1 branch.
 *   Free ₹0 · Pro ₹499 · Business ₹999 · Multi-Branch ₹1,999 / month.
 *   Add-ons: extra branch/profile ₹199/mo, extra user ₹49/mo.
 */

export interface SupportKbEntry {
  id: string;
  q: string;
  a: string;
  /** Lowercase phrases/words the instant-answer matcher scores on. */
  keywords: string[];
}

export const SUPPORT_KB: SupportKbEntry[] = [
  {
    id: 'plans-pricing',
    q: 'What are the plans and prices?',
    a: 'Free ₹0/month: 1 branch (sender profile), 1 user, 25 letters, no email/WhatsApp. Pro ₹499/month: 1 branch, 3 users, 5,000 letters, 2,000 emails/month, all features. Business ₹999/month: 5 branches/profiles, 15 users, unlimited print/PDF letters, email fair-use 20,000/month. Multi-Branch ₹1,999/month: 10 branches, 30 users, unlimited print/PDF, 50,000 emails/month. Add-ons on any paid plan: extra branch/profile ₹199/month, extra user ₹49/month.',
    keywords: ['price', 'pricing', 'plan', 'plans', 'cost', 'charge', '499', '999', '1999', 'free plan', 'pro plan', 'business plan', 'multi-branch', 'multibranch', 'subscription cost', 'how much'],
  },
  {
    id: 'branches-profiles',
    q: 'What is a branch / sender profile?',
    a: 'One sender profile = one branch. Each branch gets its own letterhead identity (name, address, logo, signatory), so letters from that branch look correct. Free and Pro include 1 branch, Business includes 5, Multi-Branch includes 10. Need more? Add a branch/profile for ₹199/month each — for example 25 branches = Multi-Branch ₹1,999 + 15 extra branches × ₹199 = ₹4,984/month.',
    keywords: ['branch', 'branches', 'sender profile', 'profile', 'profiles', '25 branch', 'many branch', 'extra branch', 'add branch'],
  },
  {
    id: 'users-team',
    q: 'How many users / team members can I add?',
    a: 'Free: 1 user. Pro: 3 users. Business: 15 users. Multi-Branch: 30 users. Extra users can be added on paid plans for ₹49/month each. Team members log in with their own account and work inside your branches.',
    keywords: ['user', 'users', 'team', 'staff', 'member', 'extra user', 'add user', 'login for staff'],
  },
  {
    id: 'upgrade-payment',
    q: 'How do I upgrade or pay?',
    a: 'Open the Plan page in the dashboard and choose your plan. Payment is through Razorpay — one-time payment, or monthly autopay subscription so the plan renews automatically. If online payment is not switched on for your account yet, use the manual upgrade request on the Plan page: send the request, the SWInfoSystems team confirms it, and your plan is activated manually. You can track the request status on the Plan page.',
    keywords: ['upgrade', 'pay', 'payment', 'razorpay', 'autopay', 'auto pay', 'renew', 'buy', 'purchase', 'manual upgrade', 'upi', 'card payment'],
  },
  {
    id: 'letters-limit',
    q: 'How many letters can I print?',
    a: 'Free includes 25 letters. Pro includes 5,000 letters/month. Business and Multi-Branch include unlimited print/PDF letters. Letters are generated in bulk from your databases with each person’s details merged in automatically.',
    keywords: ['letter limit', 'letters', 'print limit', 'how many letters', 'unlimited print', 'pdf limit'],
  },
  {
    id: 'email-limit',
    q: 'How many emails can I send?',
    a: 'Email is not included in the Free plan. Pro includes 2,000 emails/month, Business fair-use 20,000/month, and Multi-Branch 50,000/month. Emails go through your own SMTP account, so your email provider may also apply its own daily limit (for example Gmail is about 500/day on a normal account).',
    keywords: ['email limit', 'emails', 'how many emails', 'send email', 'email quota', 'whatsapp'],
  },
  {
    id: 'import-data',
    q: 'How do I import my customers?',
    a: 'Databases → Import CSV / Excel, paste SQL INSERT data, create a database manually, or link a Google Sheet. Columns like name, email, phone, amount and date of birth are detected automatically. You can keep separate databases for different groups (for example loan customers, depositors, students).',
    keywords: ['import', 'csv', 'excel', 'sql', 'google sheet', 'sheets', 'upload data', 'database', 'customers data', 'add people'],
  },
  {
    id: 'campaigns',
    q: 'How do bulk campaigns work?',
    a: 'Pick a database, write the letter once, and Swalekhani merges every person’s details (name, amount, dates and other columns) into personalised letters. Send the campaign by print/PDF, email, or both, and see delivery and activity in Analytics. Birthday campaigns can be prepared from date-of-birth columns.',
    keywords: ['campaign', 'bulk', 'merge', 'personalised', 'personalized', 'send to all', 'bulk letter'],
  },
  {
    id: 'notices',
    q: 'What notices can I create?',
    a: 'The Notices section creates 6 types: Public Notice, Press Release, Advisory, Statement, Circular and Announcement — each with ready designs, your logo and colours, and export as A4 PDF, DOCX, HTML, poster, QR code, print or share link.',
    keywords: ['notice', 'notices', 'press release', 'circular', 'announcement', 'advisory', 'statement', 'poster'],
  },
  {
    id: 'birthdays',
    q: 'How do birthday letters work?',
    a: 'If a database has a date-of-birth column, the dashboard home shows today’s birthdays every day. One click prepares personalised birthday letters to print or email.',
    keywords: ['birthday', 'birthdays', 'date of birth', 'dob'],
  },
  {
    id: 'smtp-gmail',
    q: 'Gmail says my password is wrong in SMTP',
    a: 'Gmail needs an App Password, not your normal password: Google Account → Security → 2-Step Verification → App passwords. Paste that 16-letter password in Manage Credentials. Never share your normal password or OTP with anyone, including us.',
    keywords: ['smtp', 'gmail password', 'app password', 'email setup', 'credentials', 'mail not sending', 'password wrong'],
  },
  {
    id: 'analytics',
    q: 'What does Analytics show?',
    a: 'Analytics shows your campaign and letter activity — how many letters/emails were sent, campaign performance and usage against your plan limits — so you can see what is working and when you may need a bigger plan.',
    keywords: ['analytics', 'report', 'reports', 'statistics', 'usage'],
  },
  {
    id: 'privacy',
    q: 'Is my data private?',
    a: 'Yes. Every database, profile and credential belongs only to your account (row-level security). SMTP passwords are encrypted on the server and never shown again.',
    keywords: ['privacy', 'private', 'data safe', 'security', 'my data'],
  },
  {
    id: 'mascots',
    q: 'Who are Gajju and Lekhu?',
    a: 'Gajju the elephant is the Creative Director face of Swalekhani and Lekhu the envelope is your dashboard assistant. They are optional guides that make the dashboard friendly — they do not affect your data, letters or plan limits.',
    keywords: ['gajju', 'lekhu', 'mascot', 'elephant', 'envelope character'],
  },
];

/** Instant-answer matcher: scores KB entries by keyword hits in the
 *  question. Returns null when nothing matches confidently, so the
 *  page can escalate to a ticket instead of inventing an answer. */
export function matchSupportAnswer(question: string): SupportKbEntry | null {
  const q = ` ${question.toLowerCase().replace(/[^a-z0-9₹\s-]/g, ' ')} `;
  if (q.trim().length < 3) return null;
  let best: SupportKbEntry | null = null;
  let bestScore = 0;
  for (const entry of SUPPORT_KB) {
    let score = 0;
    for (const kw of entry.keywords) {
      if (q.includes(kw)) score += kw.includes(' ') ? 3 : 2;
    }
    if (score > bestScore) {
      bestScore = score;
      best = entry;
    }
  }
  return bestScore >= 2 ? best : null;
}

/** System prompt for any LLM-backed support assistant. Keep in sync
 *  with SUPPORT_KB above — same facts, same guardrails. */
export const SUPPORT_AI_SYSTEM_PROMPT = `You are Lekhu, the support assistant for Swalekhani by SWInfoSystems — a letter, bulk campaign and notice platform for cooperative banks, credit societies, schools and businesses.

FACTS (the only prices/limits you may state):
- 1 sender profile = 1 branch.
- Free ₹0/month: 1 branch/profile, 1 user, 25 letters, no email/WhatsApp.
- Pro ₹499/month: 1 branch, 3 users, 5,000 letters, 2,000 emails/month, all features.
- Business ₹999/month: 5 branches/profiles, 15 users, unlimited print/PDF letters, email fair-use 20,000/month.
- Multi-Branch ₹1,999/month: 10 branches, 30 users, unlimited print/PDF, 50,000 emails/month.
- Add-ons: extra branch/profile ₹199/month, extra user ₹49/month. Example: 25 branches = ₹1,999 + 15 × ₹199 = ₹4,984/month.
- Payments: Razorpay one-time payment and monthly autopay subscription. If online payment is not configured for the account, the manual upgrade request flow on the Plan page applies — the team confirms and activates manually.
- Features: bulk letter campaigns with merge fields, databases via CSV/Excel/SQL/Google Sheets/manual entry, birthday letters from date-of-birth columns, notices (Public Notice, Press Release, Advisory, Statement, Circular, Announcement) with PDF/DOCX/poster/QR export, analytics, email through the customer's own SMTP.
- Gajju (elephant) and Lekhu (envelope) are optional mascots/guides; they do not affect data or limits.

GUARDRAILS:
- Answer only Swalekhani support questions. Politely decline anything else.
- Never invent prices, limits, dates, features or policies. If a fact is not listed above, say you do not know and offer to raise a support ticket for the SWInfoSystems team.
- Never ask for passwords, OTPs, card details or SMTP secrets. Gmail SMTP needs a Google App Password, never the normal password.
- For account-specific problems (billing status, data loss, login failure), do not guess — escalate to a support ticket.
- Keep answers short, plain and step-by-step. Reply in the user's language when you can.`;
