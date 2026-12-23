import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://swalekhani.swinfosystems.tech";

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/admin", "/admin/", "/dashboard", "/dashboard/", "/super-admin", "/super-admin/", "/settings", "/offline", "/unsubscribe"],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
