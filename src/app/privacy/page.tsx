import { Metadata } from 'next';
import LastUpdatedLine from '@/components/LastUpdatedLine';

export const metadata: Metadata = {
 title: 'Privacy Policy',
 description: 'How Swalekhani handles your data: drafts in your browser, AI drafts processed by Groq, newsletter and push subscriptions, advertising and analytics (Google AdSense and Google Analytics), and rights under the DPDP Act 2023.',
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
 <p>Swalekhani has no accounts and no sign-up. The only information you provide is the text you type into the letterpad yourself — names, addresses, order numbers, and other details that belong in your letter. Two things are entirely opt-in, and only happen if you explicitly ask for them: the newsletter and browser notifications, described in section 2 below. We never add you to either one silently.</p>
 <p className="mt-2">Separately, Google Analytics (when configured for this site) and our hosting provider record anonymous usage data, described in sections 5 and 6. Neither sees the text of your letters.</p>
 <p className="mt-2">When you use the Ask AI feature, the text you submit is sent to our AI provider, Groq, as described in section 2 below. If you only type, format, and export a letter without using Ask AI, your letter text never leaves your browser.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">2. Newsletter and Push Notifications (Opt-In Only)</h2>
 <p><strong>Newsletter.</strong> If you choose to subscribe, we store only your email address, the time you consented, and a random unsubscribe token. We send one short email a month — new letter templates and writing tips — and nothing else. We never share your address with anyone. Every newsletter email carries an unsubscribe link in its footer; tapping it unsubscribes you in one click, with no login, or you can write to us and we will remove you by hand.</p>
 <p className="mt-2"><strong>Push notifications.</strong> We only ever ask your browser for notification permission after you read a short explanation and tap &ldquo;Enable notifications&rdquo; in Notification settings — never when a page loads, and never again if you say no. If you enable them, we store only the technical address your browser gives us for notifications, the two keys your browser generates for it, and a visible subscription ID (for example &ldquo;push_a1b2c3d4&rdquo;) that you can see in Notification settings. No name, no email, no tracking. You can turn notifications off there at any time, or delete the subscription entirely — deleting it means we can no longer send anything to that browser. We send at most one notification a week, only about Swalekhani.</p>
 <p className="mt-2"><strong>Pop-ups and install prompts.</strong> We show no pop-ups of our own. Your browser may offer to install Swalekhani as an app; that is your browser&apos;s own prompt, and saying no has no effect on the site.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">3. AI Processing (Groq)</h2>
 <p>When you ask the AI to draft or edit a letter, your brief and the letter details you entered are sent over an encrypted connection to Groq Inc. (Groq API, api.groq.com) solely to generate the draft. Groq processes the text to produce the draft and returns it to your browser. We do not send Groq any information about you beyond what you include in the letter text itself.</p>
 <p className="mt-2">By default, Groq does not retain customer data for inference requests, and Groq does not use inputs or outputs to train AI models. Groq may temporarily log inputs and outputs for up to 30 days only to troubleshoot reliability errors or investigate suspected abuse. For Groq&apos;s current data handling, please see Groq&apos;s own privacy policy and &ldquo;Your Data&rdquo; documentation.</p>
 <p className="mt-2">AI-generated drafts may be inaccurate. Always review names, dates, numbers, and facts before using a draft — see our <a href="/disclaimer" className="text-blue-400 hover:underline">Disclaimer</a>.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">4. Information Stored in Your Browser</h2>
 <p>Your letter drafts and AI chat history are stored only in your own browser&apos;s local storage, on your device. We do not receive, store, or back up your drafts on our servers. Clearing your browser data deletes them. Your theme preference is also stored locally in your browser. If you enable notifications, your subscription ID is also kept in your browser&apos;s local storage (as <code>swalekhani-push-id</code>) so Notification settings can show it to you; clearing it does not delete the server-side subscription — use &ldquo;Delete my subscription entirely&rdquo; in Notification settings for that.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">5. Advertising and Analytics (Google AdSense and Google Analytics)</h2>
 <p>We may display ads served by Google AdSense. Google uses cookies to serve ads based on your prior visits to our website or other websites.</p>
 <ul className="list-disc pl-6 mt-2 space-y-2">
 <li>Google&apos;s use of advertising cookies enables it and its partners to serve ads to our users based on their visit to our sites and/or other sites on the Internet.</li>
 <li>Users may opt out of personalized advertising by visiting <a href="https://myadcenter.google.com/" className="text-blue-400 hover:underline" target="_blank" rel="noopener noreferrer">Ads Settings</a>.</li>
 </ul>
 <p className="mt-2">We also use Google Analytics 4 to understand how visitors use Swalekhani — for example, which pages are visited and roughly how many visitors we get. <strong>Analytics only runs when it has been configured for this site: if no Google Analytics ID is set, no analytics script loads and no analytics cookies are set.</strong> When it is configured, Google Analytics sets cookies (such as <code>_ga</code>) and records page views, approximate location (city level, from your IP address), and device and browser information. It does not collect the text of your letters, your name, or your email address. Google may process this data on servers outside India; see Google&apos;s own privacy policy for details.</p>
 <p className="mt-2">You can opt out of Google Analytics on all websites with the <a href="https://tools.google.com/dlpage/gaoptout" className="text-blue-400 hover:underline" target="_blank" rel="noopener noreferrer">Google Analytics Opt-out Add-on</a>, or by blocking cookies in your browser settings — the site will continue to work. See our <a href="/cookies" className="text-blue-400 hover:underline">Cookies Policy</a> for the full list of cookies and local storage this site uses.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">6. Hosting and Log Files</h2>
 <p>This site is hosted on Vercel. Like most websites, our hosting provider records standard log data when you visit — internet protocol (IP) address, browser type, date and time, and the pages you visit — to operate the site and keep it secure. We do not combine log data with your letter content, and we do not sell any data.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">7. Data Retention</h2>
 <p>We do not keep copies of your letters or drafts on our servers, so there is nothing for us to retain or delete. Anything stored in your browser is yours to delete at any time by clearing your browser data. Hosting logs are kept by our hosting provider for its own operational and security purposes.</p>
 <p className="mt-2">Newsletter addresses are kept only while you are subscribed; unsubscribing removes you from the mailing list immediately (we keep the address on a do-not-email list so an old signup cannot add you back). Push subscriptions are kept only while notifications are on; turning them off or deleting the subscription removes the record entirely.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">8. Your Rights (India — DPDP Act, 2023)</h2>
 <p>Under India&apos;s Digital Personal Data Protection Act, 2023, you may ask us about any personal data we hold about you, and ask for it to be corrected or erased. Because we do not collect accounts or store your letters, in practice there is usually no personal data for us to return — but you can still write to us at <a href="mailto:advsanket01@gmail.com" className="text-blue-400 hover:underline">advsanket01@gmail.com</a> and we will answer. You may also raise a grievance with us at the same email address.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">9. Children&apos;s Data</h2>
 <p>Swalekhani is intended for users aged 18 and over. We do not knowingly collect personal data from children. If you are under 18, please use the site only with a parent or guardian.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">10. Contact Us</h2>
 <p>If you have any questions about this Privacy Policy, contact Swinfosystems LLP at <a href="mailto:hq@swinfosystems.tech" className="text-blue-400 hover:underline">hq@swinfosystems.tech</a> or <a href="mailto:advsanket01@gmail.com" className="text-blue-400 hover:underline">advsanket01@gmail.com</a>, or through our <a href="/contact" className="text-blue-400 hover:underline">Contact page</a>.</p>
 <address className="not-italic mt-2">Swinfosystems HQ, Kalika Nagar, Beed, Maharashtra - 431122</address>
 </section>
 </div>
 </main>
 );
}
