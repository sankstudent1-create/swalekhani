import type { Metadata } from "next";

// /formats is a client component, so its metadata lives here.
// Previously it inherited the homepage title/description and canonical,
// which told Google it was a duplicate of the homepage.
export const metadata: Metadata = {
  // Root layout applies the " | Swalekhani" title template, so give the
  // base title only — "Letter Formats | Swalekhani | Swalekhani" otherwise.
  title: "Letter Formats — Office, RTI, Complaint & Leave",
  description:
    "Ready-made letter formats — office order, RTI application, complaint letter, leave application and more. Pick a format, fill it in, and export a clean A4 PDF.",
  alternates: {
    canonical: "/formats",
  },
  openGraph: {
    title: "Letter Formats | Swalekhani",
    description:
      "Ready-made letter formats — office order, RTI application, complaint letter, leave application and more.",
    url: "https://swalekhani.swinfosystems.tech/formats",
    images: ["/logo4-og.png"],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Letter Formats | Swalekhani",
    description:
      "Ready-made letter formats — office order, RTI application, complaint letter, leave application and more.",
    images: ["/logo4-og.png"],
  },
};

export default function FormatsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
