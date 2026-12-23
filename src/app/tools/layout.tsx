import type { Metadata } from "next";
import AdSlot from "@/components/AdSlot";

export const metadata: Metadata = {
 title: "Free Letterpad Generator — Create Letterheads in 25 Languages",
 description: "Free online letterpad and letterhead generator in 25 languages. Add logo, address and signature, draft with AI, and export print-ready A4 PDFs.",
 keywords: [
 "letterpad templates",
 "corporate letterhead format library",
 "bilingual letterhead presets",
 "business letterhead maker",
 "corporate letterhead maker"
 ],
 alternates: {
 canonical: "/tools/letterpad-generator",
 },
 openGraph: {
 title: "Free Letterpad Generator | Swalekhani",
 description: "Create professional letterheads in 25 languages, draft with AI, export print-ready A4 PDFs.",
 url: "https://swalekhani.swinfosystems.tech/tools/letterpad-generator",
 images: ["/icon-512.png"],
 type: "website",
 },
 twitter: {
 card: "summary_large_image",
 title: "Free Letterpad Generator | Swalekhani",
 description: "Create professional letterheads in 25 languages and export print-ready A4 PDFs.",
 images: ["/icon-512.png"],
 },
};

export default function ToolsLayout({
 children,
}: Readonly<{
 children: React.ReactNode;
}>) {
 return (
 <>
 <AdSlot slotKey="tools-top" label="Tools Top Banner" />
 {children}
 <AdSlot slotKey="tools-bottom" label="Tools Bottom Banner" variant="inline" />
 </>
 );
}
