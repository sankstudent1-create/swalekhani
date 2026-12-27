import { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  INTL_COUNTRIES,
  countryBySlug,
  formatUsd,
  pricingForCountry,
  type BillingCountry,
} from '@/lib/international';

export function generateStaticParams() {
  return INTL_COUNTRIES.map((c) => ({ country: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ country: string }>;
}): Promise<Metadata> {
  const { country } = await params;
  const c = countryBySlug(country);
  if (!c) return {};
  return {
    // Root layout template appends "| Swalekhani" — do not repeat it.
    title: c.headline,
    description: c.subhead,
    alternates: { canonical: `/international/${c.slug}` },
    openGraph: {
      title: c.headline,
      description: c.subhead,
      url: `https://swalekhani.swinfosystems.tech/international/${c.slug}`,
      images: ['/logo4-og.png'],
      type: 'website',
    },
  };
}

/** Labelled HTML sample of the letter output (not a screenshot). */
const SAMPLE_BODY: Record<string, { org: string; subject: string; lines: string[] }> = {
  AE: {
    org: 'Your Company LLC',
    subject: 'Payment reminder — Invoice {invoice_no}',
    lines: [
      'Dear {name},',
      'This is a friendly reminder that payment for invoice {invoice_no} is now due. Please arrange payment at your earliest convenience, or contact our accounts team if you have already paid.',
      'Thank you for your business.',
    ],
  },
  KE: {
    org: 'Your SACCO Society Ltd',
    subject: 'Loan repayment reminder — Member No. {member_no}',
    lines: [
      'Dear {name},',
      'Our records show your loan repayment is due this month. Please visit your nearest branch or contact us to regularise your account and protect your guarantors.',
      'Thank you for banking with us.',
    ],
  },
  PH: {
    org: 'Your Cooperative',
    subject: 'Loan payment reminder — Member No. {member_no}',
    lines: [
      'Dear {name},',
      'This is a gentle reminder that your loan payment is due. Please settle at the cooperative office or contact us if you need a restructuring discussion.',
      'Thank you for being a valued member.',
    ],
  },
};

function SampleLetter({ code }: { code: BillingCountry }) {
  const s = SAMPLE_BODY[code] ?? SAMPLE_BODY.KE;
  return (
    <figure className="rounded-3xl bg-white dark:bg-white/5 border-2 border-orange-200 dark:border-white/10 p-5 sm:p-6">
      <figcaption className="text-xs font-bold uppercase tracking-wide text-teal-700 dark:text-teal-300">
        Sample letter — your letterhead, personalised per member
      </figcaption>
      <div className="mt-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-[#fffdf8] dark:bg-white/5 p-5 shadow-sm">
        <p className="text-center font-bold text-slate-900 dark:text-white">{s.org}</p>
        <p className="text-center text-xs text-slate-500 dark:text-white/50">
          Head Office · Branch address · Email · Phone
        </p>
        <div className="my-3 border-t-2 border-teal-700/40" />
        <p className="flex flex-wrap justify-between gap-2 text-xs text-slate-500 dark:text-white/50">
          <span>Ref. No. {'{outward_no}'}</span>
          <span>Date: {'{date}'}</span>
        </p>
        <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
          Subject: {s.subject}
        </p>
        {s.lines.map((l) => (
          <p key={l} className="mt-2 text-sm leading-relaxed">{l}</p>
        ))}
        <p className="mt-4 text-sm">
          Yours faithfully,
          <br />
          <span className="font-semibold text-slate-900 dark:text-white">Authorised Signatory</span>
        </p>
      </div>
      <p className="mt-3 text-xs text-slate-500 dark:text-white/50">
        One letter, written once — {'{name}'} and other fields fill automatically
        for every member or customer. Print, PDF or email.
      </p>
    </figure>
  );
}

export default async function InternationalCountryPage({
  params,
}: {
  params: Promise<{ country: string }>;
}) {
  const { country } = await params;
  const c = countryBySlug(country);
  if (!c) notFound();
  const pricing = pricingForCountry(c.code);
  if (!pricing) notFound();

  const faqs: { q: string; a: React.ReactNode }[] = [
    {
      q: 'Who charges me, and is tax included?',
      a: 'Outside India, plans are sold in USD by our Merchant of Record, who is the legal seller for foreign orders and handles checkout and customer-side tax. The final amount, including any tax, is shown before you pay — taxes are calculated at checkout, with no surprise charges after.',
    },
    {
      q: 'How do I pay?',
      a:
        c.code === 'KE'
          ? 'Card payment at launch. For an annual pilot, ask us about payment options for your SACCO — we will confirm what is available before you commit. We do not promise a method we cannot switch on.'
          : c.code === 'PH'
            ? 'Card payment at launch. For an annual pilot, ask us about payment options for your cooperative — we will confirm what is available before you commit. We do not promise a method we cannot switch on.'
            : 'Card payment at launch, in USD. Annual billing is 10× monthly (2 months free), which most businesses prefer for approvals.',
    },
    {
      q: 'Is our member/customer data safe?',
      a: (
        <>
          Your databases belong to your organisation, team access is role-based,
          AI drafting is optional, and you can export or ask us to delete your
          data. Plain answers on our{' '}
          <Link href="/security" className="underline underline-offset-2 font-semibold">
            Security &amp; Trust page
          </Link>
          .
        </>
      ),
    },
    {
      q: 'Can I cancel?',
      a: 'Yes, anytime from the billing portal on your plan page. Access stays till the end of the paid period, then the account returns to Free. Your data is never deleted.',
    },
    ...(c.code === 'AE'
      ? [
          {
            q: 'What about Arabic letters?',
            a: 'English templates are ready now. Arabic follows the same letterhead and reference-number workflow; we check right-to-left output with you during pilot onboarding before you rely on it.',
          },
        ]
      : []),
  ];

  return (
    <main className="min-h-screen bg-[#fff8ee] dark:bg-[#0a0d13] text-slate-700 dark:text-white/80 px-4 py-10 pt-24">
      <div className="max-w-6xl mx-auto">
        <p className="text-sm">
          <Link href="/international" className="underline underline-offset-2 font-semibold">International</Link>
          {' / '}{c.name}
        </p>
        <div className="mt-4 max-w-3xl">
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white">{c.headline}</h1>
          <p className="mt-3 text-slate-600 dark:text-white/60">{c.subhead}</p>
          <p className="mt-2 text-sm text-slate-500 dark:text-white/50">For {c.audience}.</p>
          {c.code === 'KE' && (
            <p className="mt-3 text-sm font-semibold text-teal-800 dark:text-teal-200">
              Built for the same cooperative workflow Swalekhani already runs in
              India — import members, write once, send personalised letters.
            </p>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href={`/dashboard/signup?country=${c.code}`}
              className="inline-flex justify-center rounded-xl bg-orange-500 px-6 py-3 font-semibold text-white hover:bg-orange-600 transition-colors"
            >
              Start free pilot
            </Link>
            <a
              href="#pricing"
              className="inline-flex justify-center rounded-xl border-2 border-orange-300 px-6 py-3 font-semibold text-orange-700 dark:text-orange-300"
            >
              See USD pricing
            </a>
          </div>
          <p className="mt-3 text-sm text-slate-500 dark:text-white/50">
            No card · Cancel anytime · Your data stays yours · Export anytime · 25 letters/month free
            anytime. Self-serve setup — no call needed. Questions by email: we reply within 2 business days.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mt-10">
          <SampleLetter code={c.code} />
          <div className="grid gap-5">
            <section className="rounded-3xl bg-white dark:bg-white/5 border-2 border-orange-200 dark:border-white/10 p-6">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">What you can send</h2>
              <ul className="mt-3 space-y-2 text-sm sm:text-base">
                {c.useCases.map((u) => (
                  <li key={u} className="flex gap-2"><span aria-hidden="true" className="text-orange-500">●</span><span>{u}</span></li>
                ))}
              </ul>
              {c.code === 'PH' && (
                <p className="mt-4 text-sm text-slate-500 dark:text-white/50">{c.localNote}</p>
              )}
            </section>
            <section className="rounded-3xl bg-teal-50 dark:bg-white/5 border-2 border-teal-700/30 p-6">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">How it works</h2>
              <ol className="mt-3 space-y-2 text-sm sm:text-base list-decimal list-inside">
                <li>Import your member/customer list (CSV or Excel).</li>
                <li>Write the letter once, with merge fields and your letterhead.</li>
                <li>Print, PDF or email a personalised letter for everyone — with outward/reference numbers.</li>
              </ol>
            </section>
          </div>
        </div>

        <section className="mt-5 rounded-3xl bg-white dark:bg-white/5 border-2 border-teal-700/30 p-6">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Sample letters included in pilot setup</h2>
          <ol className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 text-sm sm:text-base list-decimal list-inside">
            {c.sampleLetters.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </section>

        <h2 id="pricing" className="mt-12 text-2xl font-bold text-slate-900 dark:text-white scroll-mt-24">Pricing in USD</h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-white/60">
          All features in every paid plan. Monthly or annual — annual is 10×
          monthly (2 months free). Taxes are calculated at checkout; no surprise
          charges after.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mt-5">
          {pricing.plans.map((p) => {
            const popular = p.planId === 'business';
            const perBranch = (p.monthlyUsd / p.branches).toFixed(2).replace(/\.00$/, '');
            return (
              <section
                key={p.planId}
                className={`relative rounded-3xl bg-white dark:bg-white/5 border-2 p-6 flex flex-col ${
                  popular
                    ? 'border-teal-600 shadow-[0_16px_40px_-18px_rgba(13,148,136,0.45)]'
                    : 'border-orange-200 dark:border-white/10'
                }`}
              >
                {popular && (
                  <span className="absolute -top-3 left-5 rounded-full bg-teal-600 px-3 py-1 text-xs font-bold text-white">
                    Most popular
                  </span>
                )}
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">{p.name}</h3>
                <p className="mt-2 text-4xl font-bold text-slate-900 dark:text-white">
                  {formatUsd(p.monthlyUsd)}<span className="text-base font-normal text-slate-500"> /month</span>
                </p>
                <p className="text-base font-semibold text-slate-700 dark:text-white/80">
                  or {formatUsd(p.annualUsd)} / year
                  <span className="text-sm font-normal text-slate-500 dark:text-white/50"> (2 months free)</span>
                </p>
                <p className="text-sm text-teal-700 dark:text-teal-300 font-medium">
                  {p.branches > 1 ? `About $${perBranch} per branch / month` : 'For a single branch'}
                </p>
                <ul className="mt-4 space-y-2 text-sm flex-1">
                  <li>{p.branches} branch{p.branches === 1 ? '' : 'es'} · {p.branches} sender profile{p.branches === 1 ? '' : 's'}</li>
                  <li>{p.users} users</li>
                  <li>{p.letters}</li>
                  <li>{p.emails}</li>
                  <li>Notices · Birthdays · AI</li>
                </ul>
                <Link
                  href={`/dashboard/signup?country=${c.code}&plan=${p.planId}`}
                  className="mt-6 inline-flex justify-center rounded-xl bg-orange-500 px-5 py-3 font-semibold text-white hover:bg-orange-600 transition-colors"
                >
                  Start free, choose {p.name} later
                </Link>
              </section>
            );
          })}
        </div>
        <p className="mt-3 text-center text-sm text-slate-500 dark:text-white/50">
          Free plan · No card needed · Cancel anytime
        </p>

        <section className="mt-8 rounded-3xl border-2 border-orange-300 bg-orange-50 dark:bg-white/5 p-6">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">More branches? Add easily</h2>
          <p className="mt-2 text-sm sm:text-base">
            Extra branch / sender profile <strong>{formatUsd(pricing.extraBranchMonthlyUsd)} / month</strong>
            {' · '}Extra user <strong>{formatUsd(pricing.extraUserMonthlyUsd)} / month</strong>
          </p>
          <p className="mt-2 text-sm text-slate-600 dark:text-white/60">
            Add-ons have their own subscription, separate from your base plan — adding
            branches never re-charges your base plan.
          </p>
        </section>

        <section className="mt-8 rounded-3xl bg-white dark:bg-white/5 border-2 border-teal-700/20 dark:border-white/10 p-6">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Questions, answered plainly</h2>
          <div className="mt-4 space-y-4">
            {faqs.map((f) => (
              <div key={f.q}>
                <h3 className="font-semibold text-slate-900 dark:text-white">{f.q}</h3>
                <p className="mt-1 text-sm sm:text-base leading-relaxed">{f.a}</p>
              </div>
            ))}
          </div>
        </section>

        <p className="mt-8 text-center text-sm text-slate-500 dark:text-white/50">
          Already have an account? <Link href="/dashboard/login" className="underline underline-offset-2 font-semibold">Log in</Link>
          {' · '}<a href="mailto:hq@swinfosystems.tech" className="underline underline-offset-2">hq@swinfosystems.tech</a>
          {' · '}<Link href="/security" className="underline underline-offset-2">Security</Link>
          {' · '}<Link href="/refund" className="underline underline-offset-2">Refund Policy</Link>
          {' · '}<Link href="/terms" className="underline underline-offset-2">Terms</Link>
          {' · '}<Link href="/privacy" className="underline underline-offset-2">Privacy</Link>
        </p>
      </div>
    </main>
  );
}
