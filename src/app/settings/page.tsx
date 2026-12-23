import type { Metadata } from "next";
import { jsonLdStringify } from '@/lib/security/json-ld';
import NewsletterSignup from "@/components/NewsletterSignup";
import PushSettings from "@/components/PushSettings";

export const metadata: Metadata = {
  title: "Notification & Email Settings",
  description:
    "Manage your Swalekhani notifications and newsletter: turn browser notifications on or off, delete your push subscription, or unsubscribe from emails.",
  alternates: {
    canonical: "/settings",
  },
  robots: { index: false, follow: false },
  openGraph: {
    title: "Notification & Email Settings | Swalekhani",
    description:
      "Turn Swalekhani notifications on or off, delete your push subscription, or unsubscribe from the newsletter — no account needed.",
    url: "https://swalekhani.swinfosystems.tech/settings",
    images: ["/icon-512.png"],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Notification & Email Settings | Swalekhani",
    description:
      "Manage Swalekhani notifications and newsletter preferences — no account needed.",
    images: ["/icon-512.png"],
  },
};

const breadcrumbJsonLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: "https://swalekhani.swinfosystems.tech/" },
    { "@type": "ListItem", position: 2, name: "Settings", item: "https://swalekhani.swinfosystems.tech/settings" },
  ],
};

export default function SettingsPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdStringify(breadcrumbJsonLd) }}
      />
      <h1 className="font-heading text-2xl font-bold text-slate-900 dark:text-white">
        Notification &amp; email settings
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-white/70">
        Everything here is opt-in. We never ask for notification permission
        until you tap the button below, and you can turn everything off or
        delete your subscription at any time — no account needed. See our{" "}
        <a href="/privacy" className="underline">Privacy Policy</a> and{" "}
        <a href="/cookies" className="underline">Cookies Policy</a> for what
        is stored and how to remove it.
      </p>

      <section aria-labelledby="push-heading" className="mt-8">
        <h2 id="push-heading" className="font-heading text-lg font-semibold text-slate-900 dark:text-white">
          Browser notifications
        </h2>
        <div className="mt-3">
          <PushSettings />
        </div>
      </section>

      <section aria-labelledby="newsletter-heading" className="mt-10">
        <h2 id="newsletter-heading" className="font-heading text-lg font-semibold text-slate-900 dark:text-white">
          Newsletter
        </h2>
        <div className="mt-3">
          <NewsletterSignup />
        </div>
      </section>

      <section aria-labelledby="prompts-heading" className="mt-10">
        <h2 id="prompts-heading" className="font-heading text-lg font-semibold text-slate-900 dark:text-white">
          Pop-ups on this site
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-white/70">
          Swalekhani shows at most one calm prompt per visit, and at most one
          per week across all prompt types — install the app, continue a
          draft, or hear about the newsletter. Prompts never appear on your
          first visit or the moment a page loads, and every one can be
          dismissed. Dismissing a prompt remembers your choice. Clearing this
          site&apos;s data in your browser resets these preferences.
        </p>
      </section>
    </main>
  );
}
