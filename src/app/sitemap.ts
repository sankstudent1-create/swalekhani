import type { MetadataRoute } from "next";

// lastModified is a real per-page date, not the deploy date:
// P1/P2 pages updated 23 Dec 2026 (dashboard/notices/SEO pass);
// the legal pages were revised on 4 Dec 2026 (policy fixes).
const routes: { path: string; priority: number; changeFrequency: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never"; lastModified: string }[] = [
  { path: "", priority: 1.0, changeFrequency: "daily", lastModified: "2026-12-23" },
  { path: "/tools/letterpad-generator", priority: 1.0, changeFrequency: "daily", lastModified: "2026-12-23" },
  { path: "/templates", priority: 0.95, changeFrequency: "weekly", lastModified: "2026-12-23" },
  { path: "/formats", priority: 0.9, changeFrequency: "weekly", lastModified: "2026-12-23" },
  { path: "/templates/company-letterpad", priority: 0.9, changeFrequency: "weekly", lastModified: "2026-11-29" },
  { path: "/templates/school-letterpad", priority: 0.9, changeFrequency: "weekly", lastModified: "2026-11-29" },
  { path: "/templates/doctor-letterpad", priority: 0.9, changeFrequency: "weekly", lastModified: "2026-11-29" },
  { path: "/templates/shop-letterpad", priority: 0.9, changeFrequency: "weekly", lastModified: "2026-11-29" },
  { path: "/templates/advocate", priority: 0.85, changeFrequency: "weekly", lastModified: "2026-11-29" },
  { path: "/templates/ca-accountant", priority: 0.85, changeFrequency: "weekly", lastModified: "2026-11-29" },
  { path: "/templates/real-estate-dealer", priority: 0.85, changeFrequency: "weekly", lastModified: "2026-11-29" },
  { path: "/templates/coaching-classes", priority: 0.85, changeFrequency: "weekly", lastModified: "2026-11-29" },
  { path: "/templates/clinic", priority: 0.85, changeFrequency: "weekly", lastModified: "2026-11-29" },
  { path: "/templates/restaurant-hotel", priority: 0.85, changeFrequency: "weekly", lastModified: "2026-11-29" },
  { path: "/templates/ngo-trust", priority: 0.85, changeFrequency: "weekly", lastModified: "2026-11-29" },
  { path: "/templates/contractor-builder", priority: 0.85, changeFrequency: "weekly", lastModified: "2026-11-29" },
  { path: "/templates/housing-society", priority: 0.85, changeFrequency: "weekly", lastModified: "2026-11-29" },
  { path: "/templates/freelancer", priority: 0.85, changeFrequency: "weekly", lastModified: "2026-11-29" },
  { path: "/formats/office-order", priority: 0.9, changeFrequency: "weekly", lastModified: "2026-11-29" },
  { path: "/formats/rti-application", priority: 0.9, changeFrequency: "weekly", lastModified: "2026-11-29" },
  { path: "/formats/complaint-letter", priority: 0.9, changeFrequency: "weekly", lastModified: "2026-11-29" },
  { path: "/formats/leave-application", priority: 0.9, changeFrequency: "weekly", lastModified: "2026-11-29" },
  { path: "/guides", priority: 0.9, changeFrequency: "weekly", lastModified: "2026-12-23" },
  { path: "/guides/business-letter-format", priority: 0.8, changeFrequency: "weekly", lastModified: "2026-12-04" },
  { path: "/guides/salary-certificate-request-letter", priority: 0.8, changeFrequency: "weekly", lastModified: "2026-12-04" },
  { path: "/guides/experience-letter-request", priority: 0.8, changeFrequency: "weekly", lastModified: "2026-12-04" },
  { path: "/guides/legal-notice-format", priority: 0.8, changeFrequency: "weekly", lastModified: "2026-12-04" },
  { path: "/guides/bank-letter-format", priority: 0.8, changeFrequency: "weekly", lastModified: "2026-12-04" },
  { path: "/guides/bonafide-certificate-application", priority: 0.8, changeFrequency: "weekly", lastModified: "2026-12-04" },
  { path: "/notices", priority: 0.9, changeFrequency: "daily", lastModified: "2026-12-23" },
  { path: "/pricing", priority: 0.9, changeFrequency: "monthly", lastModified: "2026-12-23" },
  { path: "/international", priority: 0.9, changeFrequency: "weekly", lastModified: "2026-12-27" },
  { path: "/international/uae", priority: 0.9, changeFrequency: "weekly", lastModified: "2026-12-27" },
  { path: "/international/kenya", priority: 0.9, changeFrequency: "weekly", lastModified: "2026-12-27" },
  { path: "/international/philippines", priority: 0.9, changeFrequency: "weekly", lastModified: "2026-12-27" },
  { path: "/about", priority: 0.7, changeFrequency: "monthly", lastModified: "2026-12-23" },
  { path: "/contact", priority: 0.6, changeFrequency: "monthly", lastModified: "2026-12-23" },
  { path: "/security", priority: 0.6, changeFrequency: "monthly", lastModified: "2026-12-27" },
  { path: "/privacy", priority: 0.5, changeFrequency: "monthly", lastModified: "2026-12-27" },
  { path: "/terms", priority: 0.5, changeFrequency: "monthly", lastModified: "2026-12-04" },
  { path: "/refund", priority: 0.5, changeFrequency: "monthly", lastModified: "2026-12-27" },
  { path: "/disclaimer", priority: 0.5, changeFrequency: "monthly", lastModified: "2026-12-04" },
  { path: "/cookies", priority: 0.5, changeFrequency: "monthly", lastModified: "2026-12-04" },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://swalekhani.swinfosystems.tech";

  return routes.map((r) => ({
    url: `${siteUrl}${r.path}`,
    lastModified: new Date(r.lastModified),
    changeFrequency: r.changeFrequency,
    priority: r.priority,
  }));
}
