import { Metadata } from 'next';
import Link from 'next/link';
import LastUpdatedLine from '@/components/LastUpdatedLine';

export const metadata: Metadata = {
  title: 'Security & Trust',
  description:
    'How Swalekhani protects organisation and member data: dashboard accounts and team roles, data storage with Supabase, AI processing by Groq, payments, export and deletion, and support hours.',
  alternates: { canonical: '/security' },
  openGraph: {
    title: 'Security & Trust',
    description: 'How Swalekhani protects organisation and member data.',
    url: 'https://swalekhani.swinfosystems.tech/security',
    images: ['/logo4-og.png'],
    type: 'website',
  },
};

const SECTIONS: { title: string; body: React.ReactNode }[] = [
  {
    title: 'Who we are',
    body: (
      <p>
        Swalekhani is operated by <strong>Swinfosystems LLP</strong>, Kalika Nagar,
        Beed, Maharashtra - 431122, India. We are an email-first team:{' '}
        <a href="mailto:hq@swinfosystems.tech" className="underline underline-offset-2 font-semibold">
          hq@swinfosystems.tech
        </a>
        . The free letter studio needs no account; the dashboard for cooperative
        banks, SACCOs, cooperatives and businesses is account-based.
      </p>
    ),
  },
  {
    title: 'Your data stays yours',
    body: (
      <p>
        Customer/member databases, sender profiles, campaigns and notices you add
        to the dashboard belong to your organisation. We use them only to provide
        the service to you — we do not sell data, and we do not use your member
        lists for our own marketing. You can export your databases (CSV) and your
        letters from the dashboard at any time, and you can ask us by email to
        delete your account and its data; we verify the request comes from the
        account owner before deleting. Cancelling a paid plan never deletes your
        data — the account simply returns to the free plan.
      </p>
    ),
  },
  {
    title: 'Where data is stored',
    body: (
      <p>
        The website is hosted on Vercel. Dashboard accounts and data are stored
        with Supabase (database and sign-in). Data travels over encrypted HTTPS
        connections. Free letter studio drafts stay in your own browser unless
        you save them in the dashboard or use the AI feature.
      </p>
    ),
  },
  {
    title: 'Access control',
    body: (
      <p>
        Dashboard access needs a signed-in account. The account owner invites team
        members with roles (department head, staff, viewer) and department limits,
        so a clerk sees only the work allotted to them. Plan, billing country and
        credits cannot be changed from the browser — they are enforced on the
        server and in the database. Passwords are handled by our sign-in provider
        and are never stored by us in plain text.
      </p>
    ),
  },
  {
    title: 'AI processing',
    body: (
      <p>
        AI drafting is optional. When you ask the AI to draft or edit a letter,
        your brief and the details you selected for that draft are sent over an
        encrypted connection to Groq, our AI provider, only to generate the draft.
        By default Groq does not retain inference data or use it to train models;
        see our <Link href="/privacy" className="underline underline-offset-2 font-semibold">Privacy Policy</Link>{' '}
        for details. Always review names, dates and amounts in an AI draft before
        sending.
      </p>
    ),
  },
  {
    title: 'Payments',
    body: (
      <p>
        In India, paid plans are charged in INR through Razorpay. Outside India,
        plans are priced in USD and sold by our Merchant of Record, who is the
        legal seller for foreign orders, handles checkout and customer-side tax,
        and shows the final amount before you pay — taxes are calculated at
        checkout, with no surprise charges after. Card, UPI and bank details are
        entered with the payment provider; we do not store them. Cancel anytime;
        access stays till the end of the paid period. See the{' '}
        <Link href="/refund" className="underline underline-offset-2 font-semibold">Refund Policy</Link>.
      </p>
    ),
  },
  {
    title: 'Support hours',
    body: (
      <p>
        Support is by email and dashboard Data Support. We reply within{' '}
        <strong>2 business days</strong>. Our team works from India (IST,
        UTC+5:30) — for reference, 10:00 in India is 08:30 in the UAE (GST),
        07:30 in Kenya (EAT) and 12:30 in the Philippines (PHT), so most
        international messages are answered the same or next business day.
      </p>
    ),
  },
  {
    title: 'Questions from your board or IT team?',
    body: (
      <p>
        Write to{' '}
        <a href="mailto:hq@swinfosystems.tech?subject=Swalekhani%20security%20questions" className="underline underline-offset-2 font-semibold">
          hq@swinfosystems.tech
        </a>{' '}
        and we will answer in writing. See also our{' '}
        <Link href="/privacy" className="underline underline-offset-2 font-semibold">Privacy Policy</Link>,{' '}
        <Link href="/terms" className="underline underline-offset-2 font-semibold">Terms</Link> and{' '}
        <Link href="/international" className="underline underline-offset-2 font-semibold">International pages</Link>.
      </p>
    ),
  },
];

export default function SecurityPage() {
  return (
    <main className="min-h-screen bg-[#fff8ee] dark:bg-[#0a0d13] text-slate-700 dark:text-white/80 px-4 py-10 pt-24">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white">
          Security &amp; Trust
        </h1>
        <p className="mt-3 text-slate-600 dark:text-white/60">
          Plain answers for cooperative banks, SACCOs, cooperatives and
          businesses trusting Swalekhani with member and customer letters.
        </p>
        <LastUpdatedLine date="27 December 2026" />
        <div className="mt-8 space-y-5">
          {SECTIONS.map((s) => (
            <section
              key={s.title}
              className="rounded-3xl bg-white dark:bg-white/5 border-2 border-teal-700/20 dark:border-white/10 p-6"
            >
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">{s.title}</h2>
              <div className="mt-2 text-sm sm:text-base leading-relaxed">{s.body}</div>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
