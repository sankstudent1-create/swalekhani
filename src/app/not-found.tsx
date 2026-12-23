import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page Not Found",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-20 text-center">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-500">404</p>
      <h1 className="mt-3 text-3xl font-bold">This page could not be found</h1>
      <p className="mt-3 text-slate-600 dark:text-slate-300">
        The page may have moved. Start from one of these instead:
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/" className="rounded-full bg-slate-900 px-5 py-2.5 font-semibold text-white dark:bg-white dark:text-slate-900">
          Home
        </Link>
        <Link href="/tools/letterpad-generator" className="rounded-full border px-5 py-2.5 font-semibold">
          Letterpad Generator
        </Link>
        <Link href="/templates" className="rounded-full border px-5 py-2.5 font-semibold">
          Templates
        </Link>
        <Link href="/guides" className="rounded-full border px-5 py-2.5 font-semibold">
          Guides
        </Link>
        <Link href="/pricing" className="rounded-full border px-5 py-2.5 font-semibold">
          Pricing
        </Link>
      </div>
    </main>
  );
}
