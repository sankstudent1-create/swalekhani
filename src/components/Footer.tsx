"use client";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import NewsletterSignup from '@/components/NewsletterSignup';
import { useSiteLang } from '@/lib/site-i18n/context';

const linkCls =
  'inline-flex min-h-11 items-center text-sm text-slate-600 dark:text-white/70 hover:text-slate-900 dark:hover:text-white transition-colors';
const headCls =
  'text-sm font-bold uppercase tracking-wide text-slate-900 dark:text-white';

export default function Footer() {
  const { t } = useSiteLang();
  const pathname = usePathname();
  // Dashboard and Super Admin have their own shells — no site footer inside the app.
  if (pathname === '/dashboard' || pathname.startsWith('/dashboard/')) return null;
  if (pathname === '/super-admin' || pathname.startsWith('/super-admin/')) return null;

  const columns: { title: string; links: { href: string; label: string }[] }[] = [
    {
      title: 'Product',
      links: [
        { href: '/tools/letterpad-generator', label: 'Write a letter free' },
        { href: '/#bulk-letters', label: 'Bulk letters' },
        { href: '/templates', label: t.chrome.navTemplates },
        { href: '/notices', label: 'Public notices' },
        { href: '/pricing', label: 'Pricing' },
        { href: '/international', label: 'International' },
      ],
    },
    {
      title: 'Company',
      links: [
        { href: '/about', label: t.chrome.navAbout },
        { href: '/contact', label: t.chrome.navContact },
        { href: '/security', label: 'Security & trust' },
        { href: '/guides', label: 'Letter writing guides' },
        { href: '/formats', label: t.chrome.navFormats },
      ],
    },
    {
      title: 'Legal',
      links: [
        { href: '/privacy', label: t.legal.privacyTitle },
        { href: '/terms', label: t.legal.termsTitle },
        { href: '/refund', label: 'Refund & cancellation' },
        { href: '/cookies', label: t.legal.cookiesTitle },
        { href: '/disclaimer', label: t.legal.disclaimerTitle },
        { href: '/settings', label: 'Settings' },
      ],
    },
  ];

  return (
    <footer className="relative z-10 border-t border-teal-700/15 dark:border-white/10 bg-[#fff8ee] dark:bg-[#0d1117]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          {/* Brand */}
          <div>
            <Link href="/" className="inline-flex items-center gap-3 min-h-11" aria-label="Swalekhani home">
              <span className="w-11 h-11 rounded-xl bg-white border border-orange-100 flex items-center justify-center overflow-hidden shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo4-icon.png" alt="" className="w-9 h-9 object-contain" />
              </span>
              <span>
                <span className="block font-heading font-bold text-lg text-slate-900 dark:text-white leading-tight">
                  Swalekhani
                </span>
                <span className="block text-sm text-teal-800 dark:text-teal-200">
                  Letters that get answers.
                </span>
              </span>
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-600 dark:text-white/70">
              Write one professional letter free — or send personalised letters
              and notices to all your members and customers, with outward
              numbers. For cooperative banks, credit societies and businesses.
            </p>
            <p className="mt-4 text-sm text-slate-600 dark:text-white/70">
              No card needed to start · Cancel anytime · Your data stays yours
            </p>
            <div className="mt-6 max-w-md">
              <NewsletterSignup />
            </div>
          </div>

          {/* Link columns */}
          {columns.map((col) => (
            <nav key={col.title} aria-label={`Footer — ${col.title}`}>
              <h2 className={headCls}>{col.title}</h2>
              <ul className="mt-2">
                {col.links.map((l) => (
                  <li key={l.href + l.label}>
                    <Link href={l.href} className={linkCls}>
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="mt-10 pt-6 border-t border-teal-700/15 dark:border-white/10 flex flex-col gap-2 text-sm text-slate-600 dark:text-white/60 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} Swalekhani by Swinfosystems LLP.{' '}
            {t.chrome.footerRights}
          </p>
          <p>
            Swinfosystems HQ, Kalika Nagar, Beed, Maharashtra - 431122 ·{' '}
            <a
              href="mailto:hq@swinfosystems.tech"
              className="font-medium text-slate-700 dark:text-white/80 underline decoration-slate-300 dark:decoration-white/25 underline-offset-2 hover:text-slate-900 dark:hover:text-white"
            >
              hq@swinfosystems.tech
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
