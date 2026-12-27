'use client';

/** Help — How to do everything (2026-12-13, his ask: question-mark
 *  guide telling how to do each and every thing). */
import Link from 'next/link';
import styles from '../dashboard.module.css';
import { SectionScene } from '../mascot';
import {
  IconPaperPlane, IconDatabase, IconMail, IconKey, IconUsers, IconChart,
  IconCake, IconUser, IconCrown, IconLifeBuoy, IconMagicPen, IconSend, IconChat, IconArrowRight,
  IconSparkles,
} from '../icons';

const SECTIONS: {
  id: string;
  title: string;
  Icon: typeof IconPaperPlane;
  href: string;
  intro: string;
  steps: string[];
  tips?: string[];
}[] = [
  {
    id: 'start', title: 'Start here — the full flow in 3 steps', Icon: IconPaperPlane,
    href: '/dashboard/campaigns',
    intro: 'Write once, reach everyone. The whole dashboard works in this order:',
    steps: [
      'Step 1 — People & sender: import your people in Databases (CSV, Excel or SQL — or tap "Try sample data" to practise) and save your sender identity once in Communication Profiles (name, designation, organisation, header, footer, signature).',
      'Step 2 — Write: create a Campaign and write the letter, start from a template, or let AI write it. Use {name} style fields for personal details.',
      'Step 3 — Preview & send: check the personalised letters, then Print all, Download PDF, Email all or WhatsApp — every letter is personalised automatically.',
    ],
    tips: ['Use {name}, {loan_amount} style fields anywhere in the letter — they are replaced per person.'],
  },
  {
    id: 'databases', title: 'Databases — import your people', Icon: IconDatabase,
    href: '/dashboard/databases',
    intro: 'Customers, members, students, borrowers — anyone you write to.',
    steps: [
      'Open Databases and give your list a name, e.g. "Bank customers 2026".',
      'Tap Import CSV / Excel and choose your file. The first row must be column names like name, phone, email, village, loan_amount, due_date, date_of_birth.',
      'For SQL: tap Import from SQL and paste INSERT statements exported from MySQL / PostgreSQL / phpMyAdmin.',
      'Check the table — columns and types (email, phone, date, amount) are detected automatically.',
      'Tap Campaign on any database to start writing to those people.',
    ],
    tips: [
      'Keep a date_of_birth column (YYYY-MM-DD) and birthday reminders appear automatically.',
      'Your data is visible only in your account — nobody else can see it.',
    ],
  },
  {
    id: 'profiles', title: 'Communication Profiles — your sender identity', Icon: IconMail,
    href: '/dashboard/profiles',
    intro: 'Save sender details once, reuse in every campaign letterhead.',
    steps: [
      'Open Communication Profiles and tap New profile.',
      'Fill name, designation, organisation, email, phone and address.',
      'Add header text (tagline under your organisation name) and footer text (printed at the page bottom).',
      'Set signature name — it prints above your designation at the end of each letter.',
      'Mark one profile Default; campaigns pick it automatically. You can keep separate profiles for bank, school, office etc.',
    ],
  },
  {
    id: 'campaigns', title: 'Create Campaign — personalised bulk letters', Icon: IconPaperPlane,
    href: '/dashboard/campaigns',
    intro: 'The heart of Creative Director: one letter, personalised for everyone.',
    steps: [
      'Step 1 — People & sender: choose the database and sender profile. Add conditions to filter, e.g. gender is male, loan_amount greater than 50000, village is Example Village.',
      'Tap "AI analyse this data" — AI reads your data and suggests useful filters (defaulters, high amounts, birthdays). You approve; AI never sends anything itself.',
      'Step 2 — Write: pick a starter (Loan reminder, Birthday wishes, Fee reminder, Meeting invitation, Welcome, Thank you), write your own, or describe the letter and tap AI write.',
      'Insert fields with the chips below the letter, e.g. Dear {name}, your amount ₹{loan_amount} was due on {due_date}. Amounts print as ₹50,000 and dates as 15 June 2025 automatically.',
      'Step 3 — Preview & send: preview each person with Previous/Next to check the merged letter, then Print all, Download PDF (one A4 page per person), Email all, or WhatsApp. Save the campaign to reuse it later.',
    ],
    tips: [
      'Unknown fields stay visible like {field} in the preview — fix the spelling to match your column name.',
      'Email sends up to 200 letters at a time through your own SMTP.',
    ],
  },
  {
    id: 'templates', title: 'My Templates — reuse your best letters', Icon: IconSparkles,
    href: '/dashboard/templates',
    intro: 'Save a letter once, reuse it for every new campaign in one click.',
    steps: [
      'Write a letter in Create Campaign, then tap "Save this letter as template" — give it a name and category, e.g. "Loan reminder — polite".',
      'Open My Templates to see all your saved letters with subject, category and language.',
      'Search by name, category or subject when your library grows.',
      'Tap Use template — the letter loads into a new campaign, ready to attach a database and send.',
      'Delete templates you no longer need with the Delete button on the card.',
    ],
    tips: [
      'Merge fields like {name} and {loan_amount} stay in the template and personalise again for each new database.',
      'Keep one template per letter type — reminder, thank you, invitation — and your monthly letters take minutes.',
    ],
  },
  {
    id: 'credentials', title: 'Credentials — connect your email (SMTP)', Icon: IconKey,
    href: '/dashboard/credentials',
    intro: 'Campaign email goes from your own email address, not ours.',
    steps: [
      'Open Credentials and type your email — server settings auto-detect for Gmail, Outlook, Yahoo, Zoho and your own domain.',
      'For Gmail: create an App Password (Google Account → Security → 2-Step Verification → App passwords) and paste that — never your normal password.',
      'Save, then tap Send test. A test email arrives in your own inbox.',
      'Now Email all in any campaign sends personalised letters from your address.',
    ],
    tips: [
      'Your password is encrypted on the server and never shown again — not even to you.',
      'Gmail allows roughly 500 emails per day on a normal account.',
    ],
  },
  {
    id: 'birthdays', title: 'Birthday letters — automatic every morning', Icon: IconCake,
    href: '/dashboard/birthdays',
    intro: 'Never miss a customer or member birthday again.',
    steps: [
      'Make sure a database has a date_of_birth column.',
      'On the dashboard home, today\'s birthdays appear in the Reminders card.',
      'Tap Prepare birthday letters — the campaign opens pre-filled and filtered to only today\'s birthdays.',
      'Print, download or email in one click.',
    ],
  },
  {
    id: 'people', title: 'People — Relationship Manager', Icon: IconUsers,
    href: '/dashboard/people',
    intro: 'Find any person across all your databases.',
    steps: [
      'Search by name, phone, village — anything. The top search bar also searches people from anywhere.',
      'Open a person to see their full record.',
      'Add notes like "Promised payment on 20th" — they stay saved with the person.',
      'See their email history and jump straight to a campaign for their database.',
    ],
  },
  {
    id: 'whatsapp', title: 'WhatsApp letters', Icon: IconChat,
    href: '/dashboard/campaigns',
    intro: 'Send the personalised letter on WhatsApp, person by person.',
    steps: [
      'In a campaign, after selecting people, tap WhatsApp (N) in the output bar.',
      'Tap a person\'s name — WhatsApp opens with their personalised letter ready.',
      'Press send in WhatsApp. Repeat for the next person.',
    ],
    tips: ['Bulk WhatsApp API sending needs a WhatsApp Business account — coming in a later phase.'],
  },
  {
    id: 'analytics', title: 'Analytics — your usage', Icon: IconChart,
    href: '/dashboard/analytics',
    intro: 'Letters printed and downloaded, emails sent, campaigns and people — at a glance, with recent activity.',
    steps: ['Open Analytics from the sidebar any time. Numbers update as you work.'],
  },
  {
    id: 'profile-plan', title: 'My Profile and User Plan', Icon: IconUser,
    href: '/dashboard/profile',
    intro: 'Your identity, login activity and plan limits.',
    steps: [
      'My Profile: update name, phone, organisation, role, city and photo; change your password; see recent logins.',
      'User Plan: see Free / Pro / Business limits and your usage bars. Tap Request upgrade and our team replies in Data Support — nothing is charged automatically.',
    ],
  },
  {
    id: 'support', title: 'Data Support — get help from our team', Icon: IconLifeBuoy,
    href: '/dashboard/support',
    intro: 'Stuck with an import, SMTP or a campaign?',
    steps: [
      'Check the common answers first.',
      'Still stuck? Create a ticket with subject and details — replies appear in My tickets.',
    ],
  },
  {
    id: 'studio', title: 'Letter Studio — single letters in 25 languages', Icon: IconMagicPen,
    href: '/tools/letterpad-generator',
    intro: 'For one-off letters: corporate, complaint, RTI, invitation and more — free, no login needed.',
    steps: [
      'Open Letter Studio from the sidebar promo card.',
      'Pick language and template, describe the letter, let AI write it.',
      'Download PDF/PNG or print with a proper letterhead.',
    ],
  },
  {
    id: 'bank', title: 'Example: bank defaulter reminders end-to-end', Icon: IconSend,
    href: '/dashboard/campaigns',
    intro: 'The full power in one flow:',
    steps: [
      'Import customers with loan_amount, due_date, guarantor and credit history columns.',
      'AI analyse this data → apply the defaulter / high-amount filter it suggests.',
      'Loan reminder starter already has {name}, ₹{loan_amount} and {due_date} merged.',
      'Preview two or three letters, then Print all — one personalised reminder per defaulter, ready for post.',
    ],
  },
];

export default function HelpPage() {
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 'min(280px, 100%)' }}>
        <h1 className={styles.h1}>Help — how to do everything</h1>
        <p className={styles.sub}>
          Write once. Reach everyone. Step-by-step guide for every feature of your Creative
          Director dashboard.
        </p>
        </div>
        <SectionScene scene="help" />
      </div>

      <div className={styles.card} style={{ marginBottom: 18 }}>
        <strong style={{ fontFamily: 'var(--font-outfit), sans-serif' }}>Jump to:</strong>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          {SECTIONS.map((s) => (
            <a key={s.id} href={`#${s.id}`} className={styles.chip}>
              <s.Icon size={13} /> {s.title.split(' — ')[0]}
            </a>
          ))}
        </div>
      </div>

      {SECTIONS.map((s) => (
        <section key={s.id} id={s.id} className={styles.card} style={{ marginBottom: 16, scrollMarginTop: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span className={`${styles.iconBadge} ${styles.iconOrange}`} style={{ marginBottom: 0 }}>
              <s.Icon size={22} />
            </span>
            <h2 style={{ margin: 0, fontSize: 19, fontFamily: 'var(--font-outfit), sans-serif', flex: 1, minWidth: 'min(160px, 100%)' }}>
              {s.title}
            </h2>
            <Link href={s.href} className={`${styles.btnGhost} ${styles.btnSmall}`}>
              Open <IconArrowRight size={13} />
            </Link>
          </div>
          <p className={styles.muted} style={{ margin: '12px 0' }}>{s.intro}</p>
          <ol style={{ margin: 0, paddingLeft: 22, lineHeight: 1.85, fontSize: 14.5 }}>
            {s.steps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
          {s.tips && (
            <div className={styles.notice} style={{ marginTop: 14, marginBottom: 0 }}>
              <span>
                {s.tips.map((t, i) => (
                  <span key={i} style={{ display: 'block' }}>Tip: {t}</span>
                ))}
              </span>
            </div>
          )}
        </section>
      ))}

      <div className={styles.card}>
        <h2
          style={{
            marginTop: 0, fontSize: 18, fontFamily: 'var(--font-outfit), sans-serif',
            display: 'flex', alignItems: 'center', gap: 8,
          }}
        >
          <IconCrown size={18} /> Still need help?
        </h2>
        <p className={styles.muted}>
          Create a ticket in Data Support and the SWInfoSystems team will reply there.
        </p>
        <Link href="/dashboard/support" className={styles.btn}>
          <IconLifeBuoy size={16} /> Open Data Support
        </Link>
      </div>
    </>
  );
}
