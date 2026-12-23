import type { ReactNode } from "react";
import { jsonLdStringify } from '@/lib/security/json-ld';
import Link from "next/link";

export interface GuideFaq {
  q: string;
  a: string;
}

const SITE_URL = "https://swalekhani.swinfosystems.tech";

/**
 * Shared chrome for /guides/* pages (server components only).
 * Builds Article + FAQPage + BreadcrumbList JSON-LD from props, renders
 * the breadcrumb, H1, language note, FAQ section, and related links.
 * Guide body copy lives inline in each page file in English, Hindi and
 * Marathi — no shared-dictionary keys, no machine translation of the
 * other 22 languages.
 */
export function GuideArticle({
  slug,
  title,
  description,
  faqs,
  children,
}: {
  slug: string;
  title: string;
  description: string;
  faqs: GuideFaq[];
  children: ReactNode;
}) {
  const url = `${SITE_URL}/guides/${slug}`;
  const article = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: title,
    description,
    url,
    author: { "@type": "Organization", name: "Swalekhani" },
    publisher: {
      "@type": "Organization",
      name: "Swalekhani",
      logo: { "@type": "ImageObject", url: `${SITE_URL}/icon-512.png` },
    },
    datePublished: "2026-12-04",
    dateModified: "2026-12-04",
    inLanguage: ["en", "hi", "mr"],
    mainEntityOfPage: url,
  };
  const faqPage = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
      { "@type": "ListItem", position: 2, name: "Guides", item: `${SITE_URL}/guides` },
      { "@type": "ListItem", position: 3, name: title, item: url },
    ],
  };

  return (
    <main className="min-h-screen bg-[#faf8f3] dark:bg-[#0a0d13] text-slate-900 dark:text-white font-sans pt-28 pb-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdStringify(article) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdStringify(faqPage) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdStringify(breadcrumb) }} />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="text-sm text-slate-500 dark:text-white/50 mb-6">
          <Link href="/" className="hover:text-slate-900 dark:hover:text-white">
            Home
          </Link>
          <span className="mx-2">/</span>
          <span>Guides</span>
          <span className="mx-2">/</span>
          <span className="text-slate-700 dark:text-white/70">{title}</span>
        </nav>

        <h1 className="font-heading font-extrabold text-3xl sm:text-4xl lg:text-[2.6rem] tracking-tight leading-[1.15] mb-4">
          {title}
        </h1>
        <p className="text-base sm:text-lg text-slate-600 dark:text-white/60 leading-relaxed mb-4">
          {description}
        </p>
        <p className="text-sm text-slate-500 dark:text-white/50 border border-slate-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 px-4 py-3 mb-10">
          This guide is available in English, Hindi (हिन्दी) and Marathi (मराठी) below. The
          letterpad generator itself supports all 25 site languages.
        </p>

        {children}

        <section className="mt-12">
          <h2 className="text-2xl font-bold tracking-tight mb-4">Frequently asked questions</h2>
          <div className="space-y-4">
            {faqs.map((f) => (
              <div
                key={f.q}
                className="border border-slate-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 px-5 py-4"
              >
                <h3 className="font-semibold mb-1">{f.q}</h3>
                <p className="text-slate-600 dark:text-white/60 leading-relaxed text-[15px]">{f.a}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-12 border-t border-slate-200 dark:border-white/10 pt-8">
          <h2 className="text-2xl font-bold tracking-tight mb-4">Draft it with Swalekhani</h2>
          <p className="text-slate-600 dark:text-white/60 leading-relaxed mb-5">
            Use the guide above, then generate a clean, print-ready letter on your letterhead —
            no account needed, free A4 PDF export.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/tools/letterpad-generator"
              className="inline-flex items-center px-5 py-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold text-[15px] hover:-translate-y-0.5 transition-all"
            >
              Open the Letterpad Generator
            </Link>
            <Link
              href="/templates"
              className="inline-flex items-center px-5 py-3 rounded-xl border border-slate-300 dark:border-white/15 font-semibold text-[15px] hover:-translate-y-0.5 transition-all"
            >
              Browse Letterhead Templates
            </Link>
            <Link
              href="/formats"
              className="inline-flex items-center px-5 py-3 rounded-xl border border-slate-300 dark:border-white/15 font-semibold text-[15px] hover:-translate-y-0.5 transition-all"
            >
              Browse Letter Formats
            </Link>
            <Link
              href="/dashboard/signup"
              className="inline-flex items-center px-5 py-3 rounded-xl border border-slate-300 dark:border-white/15 font-semibold text-[15px] hover:-translate-y-0.5 transition-all"
            >
              Send Bulk Letters
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}

/** One language block inside a guide: English, Hindi or Marathi. */
export function LangSection({
  lang,
  label,
  children,
}: {
  lang: "en" | "hi" | "mr";
  label: string;
  children: ReactNode;
}) {
  return (
    <section lang={lang} className="mb-10">
      <h2 className="text-2xl font-bold tracking-tight mb-4">{label}</h2>
      {children}
    </section>
  );
}

export function GuideH3({ children }: { children: ReactNode }) {
  return <h3 className="text-lg font-semibold mt-6 mb-2">{children}</h3>;
}

export function GuideP({ children }: { children: ReactNode }) {
  return <p className="text-slate-600 dark:text-white/60 leading-relaxed mb-3 text-[15px]">{children}</p>;
}

export function GuideList({ items }: { items: ReactNode[] }) {
  return (
    <ol className="list-decimal pl-6 space-y-2 text-slate-600 dark:text-white/60 leading-relaxed text-[15px] mb-3">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ol>
  );
}

export function GuideBullets({ items }: { items: ReactNode[] }) {
  return (
    <ul className="list-disc pl-6 space-y-2 text-slate-600 dark:text-white/60 leading-relaxed text-[15px] mb-3">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

/** Monospace sample-letter skeleton. */
export function SampleBox({ children }: { children: ReactNode }) {
  return (
    <pre className="whitespace-pre-wrap font-mono text-[13px] leading-relaxed bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-5 py-4 overflow-x-auto mb-3 text-slate-700 dark:text-white/70">
      {children}
    </pre>
  );
}
