import { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
 title: 'Pricing — Swalekhani Plans for Cooperative Banks & Businesses',
 description: 'Swalekhani pricing: Free, Pro ₹499/month, Business ₹999/month and Multi-Branch ₹1,999/month. All features in every paid plan — pay for branches, sender profiles, users and letters.',
 alternates: { canonical: '/pricing' },
 openGraph: {
 title: 'Pricing — Swalekhani',
 description: 'Free, Pro ₹499, Business ₹999 and Multi-Branch ₹1,999 per month. All features in every paid plan.',
 url: 'https://swalekhani.swinfosystems.tech/pricing',
 images: ['/icon-512.png'],
 type: 'website',
 },
 twitter: {
 card: 'summary_large_image',
 title: 'Pricing | Swalekhani',
 description: 'Free, Pro ₹499, Business ₹999 and Multi-Branch ₹1,999 per month.',
 images: ['/icon-512.png'],
 },
};

const PLANS = [
 {
 name: 'Free',
 price: '₹0',
 per: 'forever',
 color: 'border-slate-300',
 head: 'bg-slate-400',
 annual: 'Free forever · No card needed',
 rows: ['1 branch · 1 sender profile', '1 user', '25 letters / month', 'Letterpad + templates', 'No email / WhatsApp'],
 },
 {
 name: 'Pro',
 price: '₹499',
 per: '/month',
 color: 'border-orange-400',
 head: 'bg-orange-500',
 annual: 'or ₹5,988 for 12 months, pay once',
 rows: ['1 branch · 1 sender profile', '3 users', '5,000 letters / month', 'ALL features included', 'Email up to 2,000 / month included', 'Notices · Birthdays · AI'],
 },
 {
 name: 'Business',
 price: '₹999',
 per: '/month',
 color: 'border-teal-700',
 head: 'bg-teal-800',
 annual: 'or ₹11,988 for 12 months, pay once',
 popular: true,
 rows: ['Up to 5 branches', '5 sender profiles', '15 users', 'Unlimited print / PDF letters', 'Email up to 20,000 / month included', 'Departments · Team roles'],
 },
 {
 name: 'Multi-Branch',
 price: '₹1,999',
 per: '/month',
 color: 'border-violet-500',
 head: 'bg-violet-600',
 annual: 'or ₹23,988 for 12 months, pay once',
 rows: ['Up to 10 branches', '10 sender profiles', '30 users', 'Unlimited print / PDF letters', 'Email up to 50,000 / month included', 'Priority support'],
 },
];

export default function PricingPage() {
 return (
 <main className="min-h-screen bg-[#fff8ee] dark:bg-[#0a0d13] text-slate-700 dark:text-white/80 px-4 py-10 pt-24">
 <div className="max-w-6xl mx-auto">
 <div className="text-center max-w-3xl mx-auto">
 <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white">Simple pricing. Pay for your branches, not per letter.</h1>
 <p className="mt-3 text-slate-600 dark:text-white/60">All features in every paid plan. Difference is branches, sender profiles, users and letters. 1 sender profile = 1 branch.</p>
 <p className="mt-3 text-sm text-slate-600 dark:text-white/60">Swalekhani is SaaS subscription software for cooperative banks, credit societies and businesses. It is a digital service: your plan is activated online on your account immediately after successful payment. No physical goods, no shipping.</p>
 {/* eslint-disable-next-line @next/next/no-img-element */}
 <img src="/mascots/gajju-lekhu-duo.webp" alt="Gajju, your Creative Director, and Lekhu, your letter assistant" className="mx-auto mt-6 w-64 max-w-full h-auto" />
 <p className="text-sm text-slate-600 dark:text-white/60">Gajju, your Creative Director · Lekhu, your letter assistant</p>
 </div>

 <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mt-10">
 {PLANS.map((p) => (
 <section key={p.name} className={`relative rounded-3xl bg-white dark:bg-white/5 border-2 ${p.color} overflow-hidden flex flex-col`}>
 {'popular' in p && p.popular ? <span className="absolute top-3 right-3 z-10 rounded-full bg-white px-3 py-1 text-xs font-bold text-teal-800 shadow">Most popular</span> : null}
 <h2 className={`${p.head} text-white font-bold text-lg px-5 py-3`}>{p.name}</h2>
 <div className="p-5 flex flex-col flex-1">
 <p className="text-4xl font-bold text-slate-900 dark:text-white">{p.price}<span className="text-base font-normal text-slate-500 dark:text-white/50"> {p.per}</span></p>
 <p className="mt-1 text-sm font-semibold text-teal-800 dark:text-teal-200">{p.annual}</p>
 <ul className="mt-4 space-y-2 text-sm flex-1">
 {p.rows.map((r) => (
 <li key={r} className="flex gap-2"><span aria-hidden="true" className="text-orange-500">●</span><span>{r}</span></li>
 ))}
 </ul>
 <Link href="/dashboard/signup" className="mt-6 inline-flex justify-center rounded-xl bg-orange-500 px-5 py-3 font-semibold text-white hover:bg-orange-600 transition-colors">
 {p.name === 'Free' ? 'Start free' : `Choose ${p.name}`}
 </Link>
 </div>
 </section>
 ))}
 </div>

 <section className="mt-8 rounded-3xl border-2 border-teal-700/30 bg-white dark:bg-white/5 p-6">
 <h2 className="text-xl font-bold text-slate-900 dark:text-white">Plain answers before you pay</h2>
 <ul className="mt-3 space-y-2 text-sm sm:text-base">
 <li><strong>Monthly or 12 months:</strong> autopay is monthly until you cancel. Pay once for 1, 6 or 12 months — 12 months is 12 × the monthly price, shown on each plan. Nothing is charged after a pay-once period ends.</li>
 <li><strong>Email limit:</strong> included emails are shown on each plan (Business 20,000/month). Above that, we contact you before any extra charge — your letters never stop.</li>
 <li><strong>Tax:</strong> prices are in ₹. Any tax, if applicable, is shown before you pay — no surprise charge after.</li>
 <li><strong>Free plan:</strong> no card needed. <strong>Cancel anytime</strong> — access stays till the end of the paid period, then the account returns to Free. Your data is never deleted.</li>
 </ul>
 <p className="mt-4 text-sm font-semibold text-slate-700 dark:text-white/80">No card · Cancel anytime · Your data stays yours · Export anytime</p>
 </section>

 <section className="mt-8 rounded-3xl border-2 border-orange-300 bg-orange-50 dark:bg-white/5 p-6">
 <h2 className="text-xl font-bold text-slate-900 dark:text-white">More branches? Add easily</h2>
 <p className="mt-2 text-sm sm:text-base">Extra branch / sender profile <strong>₹199 / month</strong> · Extra user <strong>₹49 / month</strong> · Letter pack <strong>₹199 one-time for 500 letters</strong></p>
 <p className="mt-2 font-semibold text-orange-800 dark:text-orange-300">Example: 25 branches = Multi-Branch ₹1,999 + 15 extra × ₹199 = ₹4,984 / month</p>
 </section>

 <section className="mt-8 rounded-3xl border-2 border-teal-700/30 bg-teal-50 dark:bg-white/5 p-6 text-center">
 <h2 className="text-xl font-bold text-slate-900 dark:text-white">Outside India?</h2>
 <p className="mt-2 text-sm sm:text-base">UAE, Kenya and Philippines pricing is in USD, with annual billing and Merchant-of-Record checkout.</p>
 <Link href="/international" className="mt-4 inline-flex justify-center rounded-xl bg-teal-800 px-6 py-3 font-semibold text-white">See international pricing</Link>
 </section>

 <section className="mt-8 text-center">
 <p className="text-slate-600 dark:text-white/60">Already have an account? <Link href="/dashboard/login" className="underline underline-offset-2 font-semibold">Log in</Link> and upgrade from your plan page. Monthly autopay can be cancelled anytime.</p>
 <p className="mt-4 text-sm text-slate-500 dark:text-white/50">
 <Link href="/refund" className="underline underline-offset-2">Refund Policy</Link>{' · '}
 <Link href="/terms" className="underline underline-offset-2">Terms</Link>{' · '}
 <Link href="/privacy" className="underline underline-offset-2">Privacy</Link>{' · '}
 <Link href="/contact" className="underline underline-offset-2">Contact</Link>
 </p>
 <p className="mt-3 text-sm text-slate-500 dark:text-white/50">Swinfosystems HQ, Kalika Nagar, Beed, Maharashtra - 431122 · <a href="mailto:hq@swinfosystems.tech" className="underline underline-offset-2">hq@swinfosystems.tech</a></p>
 </section>
 </div>
 </main>
 );
}
