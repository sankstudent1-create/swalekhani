import type { Metadata } from 'next';
import { Sora, Manrope } from 'next/font/google';

export const metadata: Metadata = {
  title: 'Super Admin',
  robots: { index: false, follow: false },
};
import { LayoutInit } from '../dashboard/layout-type';

/**
 * Super Admin fonts — same pairing as the Creative Director dashboard
 * (Sora headings + Manrope body), loaded for this route only.
 * Variables are consumed by src/app/super-admin/page.tsx styles:
 *   headings/numbers -> var(--font-sora)
 *   body/UI text     -> var(--font-manrope)
 */
const sora = Sora({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-sora',
  display: 'swap',
});
const manrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-manrope',
  display: 'swap',
});

export default function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${sora.variable} ${manrope.variable}`}>
      {/* Applies the saved dashboard layout type (html[data-cd-layout]) on mount. */}
      <LayoutInit />
      {children}
    </div>
  );
}
