import Script from "next/script";

/**
 * Google Analytics 4 (gtag.js), loaded ONLY when NEXT_PUBLIC_GA_ID is set.
 *
 * - No hardcoded measurement ID: the ID comes from the environment.
 * - When the variable is unset (or not a GA4 measurement ID), this renders
 *   nothing — no gtag script, no dataLayer, no analytics cookies.
 * - Do NOT reuse the swinfosystems.tech GA4 measurement ID here:
 *   swalekhani.swinfosystems.tech needs its own GA4 property/stream,
 *   whose measurement ID is set as NEXT_PUBLIC_GA_ID in Vercel.
 */
export default function GoogleAnalytics() {
  const gaId = process.env.NEXT_PUBLIC_GA_ID;
  if (!gaId || !/^G-[A-Z0-9]{4,}$/.test(gaId)) return null;

  return (
    <>
      <Script
        id="ga4-gtag"
        async
        strategy="afterInteractive"
        src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
      />
      <Script
        id="ga4-config"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${gaId}');
          `,
        }}
      />
    </>
  );
}
