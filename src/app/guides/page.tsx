import type { Metadata } from "next";
import { jsonLdStringify } from '@/lib/security/json-ld';
import Link from "next/link";

export const metadata: Metadata = {
  title: "Letter Writing Guides & Formats",
  description:
    "Practical letter-writing guides — business letters, salary and experience certificates, legal notices, bank letters, and bonafide applications.",
  alternates: {
    canonical: "/guides",
  },
  openGraph: {
    title: "Letter Writing Guides & Formats | Swalekhani",
    description:
      "Practical letter-writing guides with formats, sample outlines, and common mistakes — in English, Hindi, and Marathi.",
    url: "https://swalekhani.swinfosystems.tech/guides",
    images: ["/icon-512.png"],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Letter Writing Guides & Formats | Swalekhani",
    description:
      "Practical letter-writing guides with formats and samples — in English, Hindi, and Marathi.",
    images: ["/icon-512.png"],
  },
};

const GUIDES = [
  {
    href: "/guides/business-letter-format",
    title: "Business Letter Format & Writing Guide",
    desc: "The standard format Indian companies use — structure, a sample outline, and the mistakes that get letters ignored.",
  },
  {
    href: "/guides/salary-certificate-request-letter",
    title: "Salary Certificate Request Letter",
    desc: "Ask your employer for a salary certificate for a loan, visa, or rental — what to include and a sample letter.",
  },
  {
    href: "/guides/experience-letter-request",
    title: "Experience Letter Request Format",
    desc: "Get your experience letter issued on time — the right format, the right moment to ask, and a sample.",
  },
  {
    href: "/guides/legal-notice-format",
    title: "Legal Notice Format & Drafting Guide",
    desc: "The structure advocates use for legal notices, a sample outline, and the mistakes that weaken a notice.",
  },
  {
    href: "/guides/bank-letter-format",
    title: "Bank Letter Format & Writing Guide",
    desc: "Statements, cheque books, address changes, duplicate passbooks — the format banks expect, with a sample.",
  },
  {
    href: "/guides/bonafide-certificate-application",
    title: "Bonafide Certificate Application",
    desc: "Apply for a bonafide certificate from your school or college — format, documents needed, and a sample.",
  },
];

export default function GuidesIndexPage() {
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://swalekhani.swinfosystems.tech/" },
      { "@type": "ListItem", position: 2, name: "Guides", item: "https://swalekhani.swinfosystems.tech/guides" },
    ],
  };
  return (
    <main className="min-h-screen bg-[#faf8f3] dark:bg-[#0a0d13] text-slate-900 dark:text-white font-sans pt-28 pb-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdStringify(breadcrumb) }} />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="text-sm text-slate-500 dark:text-white/50 mb-6">
          <Link href="/" className="hover:text-slate-900 dark:hover:text-white">
            Home
          </Link>
          <span className="mx-2">/</span>
          <span className="text-slate-700 dark:text-white/70">Guides</span>
        </nav>
        <h1 className="font-heading font-extrabold text-3xl sm:text-4xl lg:text-[2.6rem] tracking-tight leading-[1.15] mb-4">
          Letter Writing Guides &amp; Formats
        </h1>
        <p className="text-base sm:text-lg text-slate-600 dark:text-white/60 leading-relaxed mb-4">
          Short, practical guides for the letters people actually have to write — with the
          correct format, a sample outline, and the mistakes to avoid. Each guide is available
          in English, Hindi, and Marathi.
        </p>
        <p className="text-sm text-slate-500 dark:text-white/50 border border-slate-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 px-4 py-3 mb-10">
          These guides explain how to write the letter. To draft and export it on a letterhead,
          use the{" "}
          <Link href="/tools/letterpad-generator" className="underline">
            Letterpad Generator
          </Link>{" "}
          — free A4 PDF export, no account needed.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {GUIDES.map((g) => (
            <Link
              key={g.href}
              href={g.href}
              className="block border border-slate-200 dark:border-white/10 rounded-2xl bg-white dark:bg-white/5 px-5 py-5 hover:-translate-y-0.5 transition-all"
            >
              <h2 className="font-bold text-lg leading-snug mb-2">{g.title}</h2>
              <p className="text-slate-600 dark:text-white/60 leading-relaxed text-[15px]">{g.desc}</p>
            </Link>
          ))}
        </div>
        <section className="mt-12 border-t border-slate-200 dark:border-white/10 pt-8">
          <h2 className="text-xl font-bold tracking-tight mb-3">Looking for a ready-made format instead?</h2>
          <p className="text-slate-600 dark:text-white/60 leading-relaxed mb-5">
            The format library has fill-in letter formats for office orders, RTI applications,
            complaint letters, and leave applications — and the template library has letterheads
            for 14 professions.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/formats"
              className="inline-flex items-center px-5 py-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold text-[15px] hover:-translate-y-0.5 transition-all"
            >
              Browse Letter Formats
            </Link>
            <Link
              href="/templates"
              className="inline-flex items-center px-5 py-3 rounded-xl border border-slate-300 dark:border-white/15 font-semibold text-[15px] hover:-translate-y-0.5 transition-all"
            >
              Browse Letterhead Templates
            </Link>
            <Link
              href="/dashboard/signup"
              className="inline-flex items-center px-5 py-3 rounded-xl border border-slate-300 dark:border-white/15 font-semibold text-[15px] hover:-translate-y-0.5 transition-all"
            >
              Bulk Letters Dashboard
            </Link>
            <Link
              href="/notices"
              className="inline-flex items-center px-5 py-3 rounded-xl border border-slate-300 dark:border-white/15 font-semibold text-[15px] hover:-translate-y-0.5 transition-all"
            >
              Public Notices
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
