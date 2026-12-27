import { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  INTL_COUNTRIES,
  countryBySlug,
  formatUsd,
  pricingForCountry,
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
    title: `${c.headline} | Swalekhani`,
    description: c.subhead,
    alternates: { canonical: `/international/${c.slug}` },
    openGraph: {
      title: c.headline,
      description: c.subhead,
      url: `https://swalekhani.swinfosystems.tech/international/${c.slug}`,
      images: ['/icon-512.png'],
      type: 'website',
    },
  };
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
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href={`/dashboard/signup?country=${c.code}`}
              className="inline-flex justify-center rounded-xl bg-orange-500 px-6 py-3 font-semibold text-white hover:bg-orange-600 transition-colors"
            >
              Start free pilot
            </Link>
            <a
              href={`mailto:hq@swinfosystems.tech?subject=${encodeURIComponent(`Swalekhani pilot — ${c.name}`)}`}
              className="inline-flex justify-center rounded-xl border-2 border-orange-300 px-6 py-3 font-semibold text-orange-700 dark:text-orange-300"
            >
              Book a demo
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mt-10">
          <section className="rounded-3xl bg-white dark:bg-white/5 border-2 border-orange-200 dark:border-white/10 p-6">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">What you can send</h2>
            <ul className="mt-3 space-y-2 text-sm sm:text-base">
              {c.useCases.map((u) => (
                <li key={u} className="flex gap-2"><span aria-hidden="true" className="text-orange-500">●</span><span>{u}</span></li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-slate-500 dark:text-white/50">{c.localNote}</p>
          </section>

          <section className="rounded-3xl bg-white dark:bg-white/5 border-2 border-teal-700/30 p-6">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">Sample letters included in pilot setup</h2>
            <ol className="mt-3 space-y-2 text-sm sm:text-base list-decimal list-inside">
              {c.sampleLetters.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          </section>
        </div>

        <h2 className="mt-12 text-2xl font-bold text-slate-900 dark:text-white">Pricing in USD</h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-white/60">
          All features in every paid plan. Annual = 10× monthly (2 months free).
          Checkout tax is handled by our Merchant of Record.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mt-5">
          {pricing.plans.map((p) => (
            <section key={p.planId} className="rounded-3xl bg-white dark:bg-white/5 border-2 border-orange-200 dark:border-white/10 p-6 flex flex-col">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">{p.name}</h3>
              <p className="mt-2 text-4xl font-bold text-slate-900 dark:text-white">
                {formatUsd(p.monthlyUsd)}<span className="text-base font-normal text-slate-500"> /month</span>
              </p>
              <p className="text-sm text-slate-500 dark:text-white/50">or {formatUsd(p.annualUsd)} / year</p>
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
                Choose {p.name}
              </Link>
            </section>
          ))}
        </div>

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

        <p className="mt-8 text-center text-sm text-slate-500 dark:text-white/50">
          Already have an account? <Link href="/dashboard/login" className="underline underline-offset-2 font-semibold">Log in</Link>
          {' · '}<a href="mailto:hq@swinfosystems.tech" className="underline underline-offset-2">hq@swinfosystems.tech</a>
          {' · '}<Link href="/refund" className="underline underline-offset-2">Refund Policy</Link>
          {' · '}<Link href="/terms" className="underline underline-offset-2">Terms</Link>
          {' · '}<Link href="/privacy" className="underline underline-offset-2">Privacy</Link>
        </p>
      </div>
    </main>
  );
}
