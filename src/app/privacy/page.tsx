import { Metadata } from 'next';
import LastUpdatedLine from '@/components/LastUpdatedLine';

export const metadata: Metadata = {
 title: 'Privacy Policy',
 description: 'Privacy Policy for Swalekhani AI Letterpad Platform.',
 alternates: {
 canonical: '/privacy',
 },
};

export default function PrivacyPolicy() {
 return (
 <main className="min-h-screen bg-[#faf8f3] dark:bg-[#0a0d13] text-slate-700 dark:text-white/80 p-8 pt-24 max-w-4xl mx-auto">
 <h1 className="text-4xl font-bold text-slate-900 dark:text-white mb-6">Privacy Policy</h1>
 <LastUpdatedLine date="4 December 2026" />

 <div className="space-y-6">
 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">Who We Are</h2>
 <p>Swalekhani is operated by Swinfosystems LLP. You can contact us at <a href="mailto:advsanket01@gmail.com" className="text-blue-400 hover:underline">advsanket01@gmail.com</a> or through our <a href="/contact" className="text-blue-400 hover:underline">Contact page</a>.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">1. Information We Collect</h2>
 <p>Swalekhani has no accounts, no sign-up, no newsletter, and no contact form, so we do not collect your name or email address. The only information you provide is the text you type into the letterpad yourself — names, addresses, order numbers, and other details that belong in your letter.</p>
 <p className="mt-2">When you use the Ask AI feature, the text you submit is sent to our AI provider, Groq, as described in section 2 below. If you only type, format, and export a letter without using Ask AI, your letter text never leaves your browser.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">2. AI Processing (Groq)</h2>
 <p>When you ask the AI to draft or edit a letter, your brief and the letter details you entered are sent over an encrypted connection to Groq Inc. (Groq API, api.groq.com) solely to generate the draft. Groq processes the text to produce the draft and returns it to your browser. We do not send Groq any information about you beyond what you include in the letter text itself.</p>
 <p className="mt-2">By default, Groq does not retain customer data for inference requests, and Groq does not use inputs or outputs to train AI models. Groq may temporarily log inputs and outputs for up to 30 days only to troubleshoot reliability errors or investigate suspected abuse. For Groq&apos;s current data handling, please see Groq&apos;s own privacy policy and &ldquo;Your Data&rdquo; documentation.</p>
 <p className="mt-2">AI-generated drafts may be inaccurate. Always review names, dates, numbers, and facts before using a draft — see our <a href="/disclaimer" className="text-blue-400 hover:underline">Disclaimer</a>.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">3. Information Stored in Your Browser</h2>
 <p>Your letter drafts and AI chat history are stored only in your own browser&apos;s local storage, on your device. We do not receive, store, or back up your drafts on our servers. Clearing your browser data deletes them. Your theme preference is also stored locally in your browser.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">4. Advertising Cookies (Google AdSense)</h2>
 <p>We may display ads served by Google AdSense. Google uses cookies to serve ads based on your prior visits to our website or other websites.</p>
 <ul className="list-disc pl-6 mt-2 space-y-2">
 <li>Google&apos;s use of advertising cookies enables it and its partners to serve ads to our users based on their visit to our sites and/or other sites on the Internet.</li>
 <li>Users may opt out of personalized advertising by visiting <a href="https://myadcenter.google.com/" className="text-blue-400 hover:underline" target="_blank" rel="noopener noreferrer">Ads Settings</a>.</li>
 </ul>
 <p className="mt-2">We do not use Google Analytics or any other analytics service. See our <a href="/cookies" className="text-blue-400 hover:underline">Cookies Policy</a> for the full list of cookies and local storage this site uses.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">5. Hosting and Log Files</h2>
 <p>This site is hosted on Vercel. Like most websites, our hosting provider records standard log data when you visit — internet protocol (IP) address, browser type, date and time, and the pages you visit — to operate the site and keep it secure. We do not combine log data with your letter content, and we do not sell any data.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">6. Data Retention</h2>
 <p>We do not keep copies of your letters or drafts on our servers, so there is nothing for us to retain or delete. Anything stored in your browser is yours to delete at any time by clearing your browser data. Hosting logs are kept by our hosting provider for its own operational and security purposes.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">7. Your Rights (India — DPDP Act, 2023)</h2>
 <p>Under India&apos;s Digital Personal Data Protection Act, 2023, you may ask us about any personal data we hold about you, and ask for it to be corrected or erased. Because we do not collect accounts or store your letters, in practice there is usually no personal data for us to return — but you can still write to us at <a href="mailto:advsanket01@gmail.com" className="text-blue-400 hover:underline">advsanket01@gmail.com</a> and we will answer. You may also raise a grievance with us at the same email address.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">8. Children&apos;s Data</h2>
 <p>Swalekhani is intended for users aged 18 and over. We do not knowingly collect personal data from children. If you are under 18, please use the site only with a parent or guardian.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">9. Contact Us</h2>
 <p>If you have any questions about this Privacy Policy, contact Swinfosystems LLP at <a href="mailto:advsanket01@gmail.com" className="text-blue-400 hover:underline">advsanket01@gmail.com</a> or through our <a href="/contact" className="text-blue-400 hover:underline">Contact page</a>.</p>
 </section>
 </div>
 </main>
 );
}
