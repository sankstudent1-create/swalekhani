import { Metadata } from 'next';
import Link from 'next/link';
import LastUpdatedLine from '@/components/LastUpdatedLine';

export const metadata: Metadata = {
 title: 'Refund & Cancellation Policy',
 description: 'Refund and cancellation policy for Swalekhani paid plans by Swinfosystems LLP — INR plans in India, USD plans outside India, add-ons, letter packs, cancellation, and refund timelines.',
 alternates: {
 canonical: '/refund',
 },
 openGraph: {
 title: 'Refund & Cancellation Policy',
 description: 'Refund and cancellation policy for Swalekhani paid plans by Swinfosystems LLP.',
 url: 'https://swalekhani.swinfosystems.tech/refund',
 images: ['/logo4-og.png'],
 type: 'website',
 },
 twitter: {
 card: 'summary_large_image',
 title: 'Refund & Cancellation Policy | Swalekhani',
 description: 'Refund and cancellation policy for Swalekhani paid plans by Swinfosystems LLP.',
 images: ['/logo4-og.png'],
 },
};

export default function RefundPolicy() {
 return (
 <main className="min-h-screen bg-[#faf8f3] dark:bg-[#0a0d13] text-slate-700 dark:text-white/80 p-8 pt-24 max-w-4xl mx-auto">
 <h1 className="text-4xl font-bold text-slate-900 dark:text-white mb-6">Refund &amp; Cancellation Policy</h1>
 <LastUpdatedLine date="27 December 2026" />

 <div className="space-y-6">
 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">1. Who this policy covers</h2>
 <p>Swalekhani is operated by Swinfosystems LLP (&ldquo;we&rdquo;, &ldquo;us&rdquo;). This policy covers paid Swalekhani plans and purchases made on swalekhani.swinfosystems.tech. The free plan and the free letterpad tools involve no payment, so no refund applies to them.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">2. Paid plans and prices</h2>
 <p>Our monthly plans are Pro at ₹499 per month, Business at ₹999 per month, and Multi-Branch at ₹1,999 per month. Optional add-ons are an extra branch (sender profile) at ₹199 per month and an extra user at ₹49 per month. We also offer a one-time letter pack at ₹199 for 500 letters. Prices are shown in Indian Rupees (₹) before you pay. See our <a href="/pricing" className="text-blue-400 hover:underline">Pricing page</a> for full plan details.</p>
 <p className="mt-3">Swalekhani is a SaaS subscription software service for cooperative banks, credit societies and businesses. Delivery is fully online: your paid plan is activated on your account immediately after successful payment. There is no physical product and no shipping.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">3. Outside India — USD plans</h2>
 <p>Outside India, plans are priced in US Dollars (USD) — see the <Link href="/international" className="text-blue-400 hover:underline">International pages</Link> for your country&apos;s price — and are sold by our Merchant of Record, who is the legal seller for foreign orders, handles checkout and customer-side tax, and shows the final amount (including any tax) before you pay. Taxes are calculated at checkout; there are no surprise charges after. Available payment methods are shown at checkout. Annual billing is 10× the monthly price. You can cancel from the billing portal on your dashboard plan page; cancellation stops future charges and access stays till the end of the paid period, then the account returns to the free plan and your data is not deleted. The refund cases in section 5 (duplicate charge, failed payment with money deducted, wrong amount) apply to USD orders too; approved refunds are returned by the seller to your original payment method, and the time to reach you depends on the seller and your bank.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">4. Cancelling a subscription in India (autopay)</h2>
 <p>You can cancel your monthly autopay subscription at any time from your dashboard plan page, or by writing to us at the contact email below. Cancellation stops future charges. Your paid plan stays active until the end of the billing period you have already paid for, and then your account moves to the free plan. Your letters, databases, and data are not deleted when a plan ends.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">5. Refunds</h2>
 <p>Because paid plans give immediate access to digital features, we do not offer partial-month refunds for a billing period that has already started and been used. Cancelling stops the next charge; it does not refund the current period.</p>
 <p className="mt-3">We will refund you in full if any of these happen:</p>
 <ul className="list-disc pl-6 mt-2 space-y-1">
 <li>You were charged twice for the same plan or purchase (duplicate charge).</li>
 <li>Money was deducted but the payment failed and your plan or letter pack was not activated.</li>
 <li>You were charged a wrong amount different from the price shown before payment.</li>
 </ul>
 <p className="mt-3">Unused one-time letter packs that were never applied to your account are also eligible for a refund on request.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">6. How to request a refund</h2>
 <p>Email us at <a href="mailto:hq@swinfosystems.tech" className="text-blue-400 hover:underline">hq@swinfosystems.tech</a> with your registered email address, the payment date, the amount, and the payment ID if you have it. We will check the payment record and reply with the outcome.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">7. Refund timeline and method (India)</h2>
 <p>Approved refunds are sent back to the original payment method (the same UPI account, card, or bank account used to pay). Once we approve and process a refund, it normally reaches you within 5–7 business days, depending on your bank or payment provider.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">8. Changes to this policy</h2>
 <p>We may update this policy from time to time. The version published on this page applies to payments made after it is published.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">9. Contact Us</h2>
 <p>For refund or cancellation questions, contact Swinfosystems LLP at <a href="mailto:hq@swinfosystems.tech" className="text-blue-400 hover:underline">hq@swinfosystems.tech</a>, or through our <a href="/contact" className="text-blue-400 hover:underline">Contact page</a>. See also our <a href="/terms" className="text-blue-400 hover:underline">Terms of Service</a> and <a href="/privacy" className="text-blue-400 hover:underline">Privacy Policy</a>.</p>
 <address className="not-italic mt-2">Swinfosystems HQ, Kalika Nagar, Beed, Maharashtra - 431122</address>
 </section>
 </div>
 </main>
 );
}
