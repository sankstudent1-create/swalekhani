"use client";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import NewsletterSignup from '@/components/NewsletterSignup';
import { useSiteLang } from '@/lib/site-i18n/context';

export default function Footer() {
  const { t } = useSiteLang();
  const pathname = usePathname();
  // Dashboard and Super Admin have their own shells — no site footer inside the app.
  if (pathname === '/dashboard' || pathname.startsWith('/dashboard/')) return null;
  if (pathname === '/super-admin' || pathname.startsWith('/super-admin/')) return null;
  return (
    <footer className="relative z-10 border-t border-slate-200 dark:border-white/10 bg-white dark:bg-[#0d1117]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#fff8ee] border border-orange-100 flex items-center justify-center overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo4-icon.png" alt="Swalekhani logo" className="w-8 h-8 object-contain" />
            </div>
            <div>
              <p className="font-heading font-bold text-[15px] text-slate-900 dark:text-white leading-tight">Swalekhani</p>
              <p className="text-[11px] text-slate-600 dark:text-white/50">{t.chrome.footerTagline}</p>
            </div>
          </div>
          <nav className="flex flex-wrap justify-center gap-x-7 gap-y-2 text-sm font-medium">
            {[
              { href: '/templates', label: t.chrome.navTemplates },
              { href: '/formats', label: t.chrome.navFormats },
              { href: '/tools/letterpad-generator', label: t.chrome.navStudio },
              { href: '/pricing', label: 'Pricing' },
              { href: '/international', label: 'International' },
              { href: '/about', label: t.chrome.navAbout },
              { href: '/contact', label: t.chrome.navContact },
            ].map((l) => (
              <Link key={l.href} href={l.href} className="text-slate-600 dark:text-white/70 hover:text-slate-900 dark:hover:text-white transition-colors">
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-[13px] font-medium">
            <Link href="/privacy" className="text-slate-600 dark:text-white/60 hover:text-slate-900 dark:hover:text-white transition-colors">{t.legal.privacyTitle}</Link>
            <Link href="/terms" className="text-slate-600 dark:text-white/60 hover:text-slate-900 dark:hover:text-white transition-colors">{t.legal.termsTitle}</Link>
            <Link href="/refund" className="text-slate-600 dark:text-white/60 hover:text-slate-900 dark:hover:text-white transition-colors">Refund Policy</Link>
            <Link href="/security" className="text-slate-600 dark:text-white/60 hover:text-slate-900 dark:hover:text-white transition-colors">Security</Link>
            <Link href="/cookies" className="text-slate-600 dark:text-white/60 hover:text-slate-900 dark:hover:text-white transition-colors">{t.legal.cookiesTitle}</Link>
            <Link href="/disclaimer" className="text-slate-600 dark:text-white/60 hover:text-slate-900 dark:hover:text-white transition-colors">{t.legal.disclaimerTitle}</Link>
            <Link href="/settings" className="text-slate-600 dark:text-white/60 hover:text-slate-900 dark:hover:text-white transition-colors">Settings</Link>
          </div>
        </div>
        <div className="mt-8 pt-6 border-t border-slate-100 dark:border-white/10">
          <div className="mx-auto max-w-md">
            <NewsletterSignup />
          </div>
        </div>
        <div className="mt-8 pt-6 border-t border-slate-100 dark:border-white/10 text-center">
          <p className="text-xs text-slate-600 dark:text-white/50">
            © {new Date().getFullYear()} Swalekhani by Swinfosystems LLP. {t.chrome.footerRights}
          </p>
          <p className="text-xs text-slate-600 dark:text-white/50 mt-2">
            Swinfosystems HQ, Kalika Nagar, Beed, Maharashtra - 431122 ·{' '}
            <a href="mailto:hq@swinfosystems.tech" className="underline decoration-slate-300 dark:decoration-white/25 underline-offset-2">hq@swinfosystems.tech</a>
          </p>
        </div>
      </div>
    </footer>
  );
}
