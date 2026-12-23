import { Metadata } from 'next';
import LastUpdatedLine from '@/components/LastUpdatedLine';

export const metadata: Metadata = {
 title: 'Terms of Service',
 description: 'Terms of Service for Swalekhani, the AI letterpad platform by Swinfosystems LLP. Read the rules for using our letter templates, AI drafting, and PDF export.',
 alternates: {
 canonical: '/terms',
 },
 openGraph: {
 title: 'Terms of Service',
 description: 'Terms of Service for Swalekhani, the AI letterpad platform by Swinfosystems LLP.',
 url: 'https://swalekhani.swinfosystems.tech/terms',
 images: ['/icon-512.png'],
 type: 'website',
 },
 twitter: {
 card: 'summary_large_image',
 title: 'Terms of Service | Swalekhani',
 description: 'Terms of Service for Swalekhani, the AI letterpad platform by Swinfosystems LLP.',
 images: ['/icon-512.png'],
 },
};

export default function TermsOfService() {
 return (
 <main className="min-h-screen bg-[#faf8f3] dark:bg-[#0a0d13] text-slate-700 dark:text-white/80 p-8 pt-24 max-w-4xl mx-auto">
 <h1 className="text-4xl font-bold text-slate-900 dark:text-white mb-6">Terms of Service</h1>
 <LastUpdatedLine date="4 December 2026" />

 <div className="space-y-6">
 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">1. Acceptance of Terms</h2>
 <p>By accessing and using Swalekhani, you accept and agree to be bound by the terms and provisions of this agreement. Swalekhani is operated by Swinfosystems LLP (&ldquo;we&rdquo;, &ldquo;us&rdquo;). If you do not agree with these terms, please do not use the Service.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">2. Description of Service</h2>
 <p>Swalekhani provides users with tools for generating and formatting letters, documents, and other content (&ldquo;Service&rdquo;). The Service includes letter templates, a letterpad editor, PDF export, and an optional AI drafting assistant. You understand and agree that the Service is provided &ldquo;AS-IS&rdquo;. AI-generated drafts may be inaccurate — always review them before use (see our <a href="/disclaimer" className="text-blue-400 hover:underline">Disclaimer</a>).</p>
 <p className="mt-3">Swalekhani is a SaaS (Software as a Service) subscription product for cooperative banks, credit societies and businesses. Paid plans are digital services delivered online: your account is activated on this website immediately after successful payment. We do not sell or ship any physical goods. Current plan prices are listed on our <a href="/pricing" className="text-blue-400 hover:underline">Pricing page</a>.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">3. User Conduct</h2>
 <p>You agree to not use the Service to generate content that is unlawful, harmful, threatening, abusive, harassing, defamatory, vulgar, obscene, invasive of another&apos;s privacy, or otherwise objectionable. You must not use the Service to impersonate any government department, public authority, or official, or to create documents that falsely appear to be issued by them. You must not use the Service to mislead others about the origin, authorship, or authority of a document.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">4. Intellectual Property</h2>
 <p>The letters and content you generate using our tool belong to you. The platform itself, its branding, design, and original code belong to Swinfosystems LLP.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">5. Modifications to Service</h2>
 <p>We reserve the right at any time and from time to time to modify or discontinue, temporarily or permanently, the Service (or any part thereof) with or without notice.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">6. Limitation of Liability</h2>
 <p>To the maximum extent permitted by law, Swinfosystems LLP shall not be liable for any indirect, incidental, or consequential loss arising from your use of the Service, including any loss resulting from reliance on AI-generated drafts. Our total liability for any claim relating to the Service shall not exceed the amount you paid us for the Service, which is zero for the free Service.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">7. Termination</h2>
 <p>We may suspend or terminate your access to the Service at any time, without notice, if you misuse the Service or breach these terms — including using it to impersonate a government body or official, or to generate misleading documents. Because the Service requires no account, termination means blocking access from your device or network.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">8. Governing Law</h2>
 <p>These terms are governed by the laws of India. Any dispute arising out of or relating to these terms or the Service shall be subject to the jurisdiction of the courts in India.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">9. Contact Us</h2>
 <p>If you have any questions about these Terms of Service, contact Swinfosystems LLP at <a href="mailto:hq@swinfosystems.tech" className="text-blue-400 hover:underline">hq@swinfosystems.tech</a> or <a href="mailto:advsanket01@gmail.com" className="text-blue-400 hover:underline">advsanket01@gmail.com</a>, or through our <a href="/contact" className="text-blue-400 hover:underline">Contact page</a>.</p>
 <address className="not-italic mt-2">Swinfosystems HQ, Kalika Nagar, Beed, Maharashtra - 431122</address>
 </section>
 </div>
 </main>
 );
}
