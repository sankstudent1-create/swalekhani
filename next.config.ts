import type { NextConfig } from "next";

// Security headers (hardening pass). The enforced CSP is deliberately
// minimal — frame-ancestors/object-src/base-uri only — so it cannot
// break Leaflet/OSM tiles, GA, AdSense, Google Fonts or Supabase.
// The full policy ships as Report-Only: watch the browser console /
// violation reports, tighten it, then promote it to enforced.
const CSP_REPORT_ONLY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://pagead2.googlesyndication.com https://*.googlesyndication.com https://*.googleadservices.com https://*.doubleclick.net",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://www.google-analytics.com https://*.google-analytics.com https://*.googlesyndication.com https://tile.openstreetmap.org",
  "frame-src https://*.googlesyndication.com https://*.doubleclick.net https://www.google.com",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "media-src 'self' blob: data:",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'self'",
  "form-action 'self'",
].join('; ');

const nextConfig: NextConfig = {
  reactCompiler: true,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value:
              'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
          },
          {
            key: 'Content-Security-Policy',
            value: "frame-ancestors 'self'; object-src 'none'; base-uri 'self'",
          },
          { key: 'Content-Security-Policy-Report-Only', value: CSP_REPORT_ONLY },
        ],
      },
      // App/auth screens must never be indexed (robots.txt disallow
      // alone does not stop URL-only indexing from external links).
      ...['/dashboard/:path*', '/super-admin/:path*', '/admin/:path*', '/settings', '/offline', '/unsubscribe'].map(
        (source) => ({
          source,
          headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
        })
      ),
    ];
  },
  async redirects() {
    const deletedToolSlugs = [
      'ssc',
      'rrb',
      'india-post-photo',
      'india-post-signature',
      'bank-thumb',
      'ibps-declaration',
      'neet-signature',
      'image-resizer',
      'image-compressor',
      'aspect-ratio-changer',
      'pdf-maker',
      'pdf-editor',
      'image-scanner',
      'image-format-converter',
      'image-rotate-flip',
      'image-cropper',
      'watermark-stamper',
      'bulk-image-converter',
      'gds-leave',
      'td-commission',
      'upi-qr',
    ];

    return deletedToolSlugs.map((slug) => ({
      source: `/tools/${slug}`,
      destination: '/templates',
      permanent: true,
    })).concat(
      // Gov templates removed in the corporate-focus redesign — send to the gallery
      ['government-letterpad', 'political-leader', 'gram-panchayat'].map(
        (slug) => ({
          source: `/templates/${slug}`,
          destination: '/templates',
          permanent: true,
        }),
      ),
      // Conventional legal URLs — send to the short canonical pages
      [
        { source: '/privacy-policy', destination: '/privacy', permanent: true },
        // Short login URL people can type/share — Creative Director sign-in
        { source: '/login', destination: '/dashboard/login', permanent: false },
        { source: '/terms-of-use', destination: '/terms', permanent: true },
        { source: '/cancellation', destination: '/refund', permanent: true },
        { source: '/refund-policy', destination: '/refund', permanent: true },
        { source: '/cookie-policy', destination: '/cookies', permanent: true },
        // Legacy tools index — retired; the gallery lives at /templates
        { source: '/tools', destination: '/templates', permanent: true },
      ],
    );
  },
};

export default nextConfig;
