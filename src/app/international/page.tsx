import { Metadata } from 'next';
import Link from 'next/link';
import { INTL_COUNTRIES, formatUsd, pricingForCountry } from '@/lib/international';

export const metadata: Metadata = {
  title: 'International — Letters, Notices & Bulk Campaigns',
  description:
    'Swalekhani for UAE businesses, Kenyan SACCOs and Philippine cooperatives. Bulk personalised letters, public notices, branch sender profiles and USD pricing.',
  alternates: { canonical: '/international' },
  openGraph: {
    title: 'Swalekhani International',
    description: 'Write once. Reach everyone. Letters and notices for businesses and cooperatives outside India.',
    url: 'https://swalekhani.swinfosystems.tech/international',
    images: ['/icon-512.png'],
    type: 'website',
  },
};

export default function InternationalPage() {
  return (
    <main className="min-h-screen bg-[#fff8ee] dark:bg-[#0a0d13] text-slate-700 dark:text-white/80 px-4 py-10 pt-24">
      <div className="max-w-6xl mx-auto">
        <div className="text-center max-w-3xl mx-auto">
          <p className="text-sm font-bold tracking-wide text-orange-600 uppercase">Swalekhani International</p>
          <h1 className="mt-2 text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white">
            Write once. Reach everyone.
          </h1>
          <p className="mt-3 text-slate-600 dark:text-white/60">
            Bulk personalised letters, public notices and branch sender profiles for
            businesses and cooperatives outside India. Pay for branches, not per letter.
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/mascots/gajju-lekhu-duo.webp" alt="Gajju, your Creative Director, and Lekhu, your letter assistant" className="mx-auto mt-6 w-64 max-w-full h-auto" />
          <p className="text-sm text-slate-500 dark:text-white/50">Gajju, your Creative Director · Lekhu, your letter assistant</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-10">
          {INTL_COUNTRIES.map((c) => {
            const pricing = pricingForCountry(c.code);
            const business = pricing?.plans.find((p) => p.planId === 'business');
            return (
              <section key={c.code} className="rounded-3xl bg-white dark:bg-white/5 border-2 border-orange-200 dark:border-white/10 p-6 flex flex-col">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">{c.name}</h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-white/50">{c.audience}</p>
                <p className="mt-3 text-sm leading-relaxed flex-1">{c.subhead}</p>
                {business && (
                  <p className="mt-4 font-semibold text-slate-900 dark:text-white">
                    Business {formatUsd(business.monthlyUsd)}/month · {formatUsd(business.annualUsd)}/year
                  </p>
                )}
                <Link
                  href={`/international/${c.slug}`}
                  className="mt-5 inline-flex justify-center rounded-xl bg-orange-500 px-5 py-3 font-semibold text-white hover:bg-orange-600 transition-colors"
                >
                  Swalekhani in {c.name === 'United Arab Emirates' ? 'UAE' : c.name}
                </Link>
              </section>
            );
          })}
        </div>

        <section className="mt-8 rounded-3xl border-2 border-teal-700/30 bg-teal-50 dark:bg-white/5 p-6">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">How international billing works</h2>
          <ul className="mt-3 space-y-2 text-sm sm:text-base">
            <li>• Prices are in USD. Annual billing is 10× monthly — 2 months free.</li>
            <li>• Checkout is handled by our Merchant of Record, who is the legal seller for foreign orders and handles customer-side tax. Taxes are calculated at checkout — no surprise charges after.</li>
            <li>• No card · Cancel anytime · Your data stays yours · Export anytime. Start on the free plan; your data is never deleted.</li>
            <li>• Your plan activates online after successful payment. No physical goods, no shipping.</li>
            <li>• India customers keep INR pricing on the <Link href="/pricing" className="underline underline-offset-2 font-semibold">India pricing page</Link>.</li>
          </ul>
        </section>

        <p className="mt-8 text-center text-sm text-slate-500 dark:text-white/50">
          Questions? <a href="mailto:hq@swinfosystems.tech" className="underline underline-offset-2 font-semibold">hq@swinfosystems.tech</a>
          {' · '}<Link href="/security" className="underline underline-offset-2">Security</Link>
          {' · '}<Link href="/refund" className="underline underline-offset-2">Refund Policy</Link>
          {' · '}<Link href="/terms" className="underline underline-offset-2">Terms</Link>
          {' · '}<Link href="/privacy" className="underline underline-offset-2">Privacy</Link>
        </p>
      </div>
    </main>
  );
}
