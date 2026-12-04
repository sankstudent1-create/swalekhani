import { Metadata } from 'next';
import LastUpdatedLine from '@/components/LastUpdatedLine';

export const metadata: Metadata = {
 title: 'Cookies Policy',
 description: 'Cookies Policy for Swalekhani AI Letterpad Platform — what cookies and browser storage this site uses.',
 alternates: {
 canonical: '/cookies',
 },
};

export default function CookiesPolicy() {
 return (
 <main className="min-h-screen bg-[#faf8f3] dark:bg-[#0a0d13] text-slate-700 dark:text-white/80 p-8 pt-24 max-w-4xl mx-auto">
 <h1 className="text-4xl font-bold text-slate-900 dark:text-white mb-6">Cookies Policy</h1>
 <LastUpdatedLine date="4 December 2026" />

 <div className="space-y-6">
 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">Who We Are</h2>
 <p>Swalekhani is operated by Swinfosystems LLP. You can contact us at <a href="mailto:advsanket01@gmail.com" className="text-blue-400 hover:underline">advsanket01@gmail.com</a> or through our <a href="/contact" className="text-blue-400 hover:underline">Contact page</a>.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">1. What Are Cookies?</h2>
 <p>Cookies are small text files stored on your device by your browser when you visit a website. They let the site — or a third-party service embedded in it, such as an advertising provider — remember information about your visit.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">2. Cookies This Site Uses</h2>
 <p>Swalekhani itself sets no cookies. Cookies may be set by the third-party services below, only when they are configured and in use:</p>
 <ul className="list-disc pl-6 mt-2 space-y-2">
 <li><strong>Google AdSense advertising cookies</strong> — Google uses cookies to serve ads based on your prior visits to our website or other websites, including personalised advertising. Google&apos;s use of advertising cookies enables it and its partners to serve ads to you based on your visit to our sites and/or other sites on the Internet.</li>
 <li><strong>Google Analytics 4 cookies</strong> — when analytics is configured for this site, Google sets cookies such as <code>_ga</code> and <code>_ga_&lt;measurement-id&gt;</code> to tell repeat visits apart and to count page views. These cookies collect no letter text and no name or email address. If analytics is not configured, no analytics cookies are set at all.</li>
 </ul>
 <p className="mt-2">The newsletter and push notifications do not use cookies either — see section 3.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">3. Browser Storage (Not Cookies)</h2>
 <p>Some information is kept in your browser&apos;s local storage rather than in cookies. This data stays on your device and is never sent to our servers:</p>
 <ul className="list-disc pl-6 mt-2 space-y-2">
 <li><strong>Letter drafts</strong> — the letters you write and your AI chat history, so your work is still there when you return.</li>
 <li><strong>Language preference</strong> — the site language you selected.</li>
 <li><strong>Theme preference</strong> — light or dark mode.</li>
 <li><strong>Push subscription ID</strong> — if you enable notifications, a visible ID (for example &ldquo;push_a1b2c3d4&rdquo;, stored as <code>swalekhani-push-id</code>) so Notification settings can show you what is stored about your browser. It holds no personal information, and clearing it does not delete the server-side subscription — use &ldquo;Delete my subscription entirely&rdquo; in Notification settings for that.</li>
 </ul>
 <p className="mt-2">Clearing your browser data deletes all of the above.</p>
 <p className="mt-2">The site also installs a service worker (a small background script) so pages can work offline. It stores cached copies of pages on your device and handles notification taps. It collects nothing and sends nothing anywhere. You can remove it in your browser&apos;s site settings.</p>
 <p className="mt-2">We never ask for notification permission when a page loads, and we show no pop-ups of our own. Notifications are only ever offered after you tap &ldquo;Enable notifications&rdquo; in Notification settings, and we do not repeat the request if you say no.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">4. How to Control Cookies</h2>
 <p>You can opt out of personalised advertising by visiting <a href="https://myadcenter.google.com/" className="text-blue-400 hover:underline" target="_blank" rel="noopener noreferrer">Google Ads Settings</a>. You can also opt out of Google Analytics on all websites with the <a href="https://tools.google.com/dlpage/gaoptout" className="text-blue-400 hover:underline" target="_blank" rel="noopener noreferrer">Google Analytics Opt-out Add-on</a>. You can also block or delete cookies at any time in your browser settings — the site will continue to work, although ads may be less relevant to you.</p>
 <p className="mt-2">To stop the newsletter, tap the unsubscribe link at the bottom of any newsletter email, or visit <a href="/unsubscribe" className="text-blue-400 hover:underline">/unsubscribe</a> with the link from an email — no login needed. To stop notifications, turn them off in Notification settings, or delete the subscription entirely there; your browser&apos;s site settings can also block notifications for Swalekhani.</p>
 </section>

 <section>
 <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">5. Contact Us</h2>
 <p>If you have any questions about this Cookies Policy, contact Swinfosystems LLP at <a href="mailto:advsanket01@gmail.com" className="text-blue-400 hover:underline">advsanket01@gmail.com</a> or through our <a href="/contact" className="text-blue-400 hover:underline">Contact page</a>.</p>
 </section>
 </div>
 </main>
 );
}
