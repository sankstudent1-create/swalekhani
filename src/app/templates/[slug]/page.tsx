import React from 'react';
import { jsonLdStringify } from '@/lib/security/json-ld';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PROFESSION_TEMPLATES, ALL_PROFESSION_SLUGS } from '@/data/profession-templates';
import ProfessionTemplateClient from '@/components/templates/ProfessionTemplateClient';

interface PageProps {
 params: Promise<{
 slug: string;
 }>;
}

export async function generateStaticParams() {
 return ALL_PROFESSION_SLUGS.map((slug) => ({
 slug,
 }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
 const { slug } = await params;
 const template = PROFESSION_TEMPLATES[slug];

 if (!template) {
 return {
 title: 'Template Not Found',
 };
 }

 // Data titles run 50–63 chars; the root layout appends " | Swalekhani",
 // which pushed every rendered title to 63–76 chars (truncated in SERPs).
 // Shorten to "<Profession> Letterhead Format" and set it absolute so the
 // rendered title stays ≤ 50 chars. Data file itself is untouched.
 const shortBase = (() => {
 const base = template.title.split(" | ")[0];
 return base.includes("Pad Maker") || base.includes("Maker")
 ? base.split(" & ")[0]
 : base;
 })();
 const shortTitle = `${shortBase} | Swalekhani`;

 return {
 title: { absolute: shortTitle },
 description: template.shortDesc,
 keywords: [
 template.targetKeyword,
 `${template.profession.toLowerCase()} letterhead format`,
 `${template.profession.toLowerCase()} letterhead maker online`,
 `sample ${template.profession.toLowerCase()} letterhead format in english`,
 'swalekhani letterpad templates',
 'professional letterhead maker'
 ],
 alternates: {
 canonical: `/templates/${slug}`,
 },
 openGraph: {
 title: shortTitle,
 description: template.shortDesc,
 url: `https://swalekhani.swinfosystems.tech/templates/${slug}`,
 images: ['/icon-512.png'],
 type: 'article',
 },
 twitter: {
 card: 'summary_large_image',
 title: shortTitle,
 description: template.shortDesc,
 images: ['/icon-512.png'],
 },
 };
}

export default async function ProfessionTemplatePage({ params }: PageProps) {
 const { slug } = await params;
 const template = PROFESSION_TEMPLATES[slug];

 if (!template) {
 notFound();
 }

 const adsEnabled = process.env.NEXT_PUBLIC_ADS_ENABLED === "true";

 // HowTo JSON-LD Structured Data Schema — intentionally left in
 // English: this page is a server component and cannot read the
 // client-side site language, so the structured data stays English.
 const howToSchema = {
 "@context": "https://schema.org",
 "@type": "HowTo",
 "name": `How to Create and Format a Professional ${template.profession} Letterhead`,
 "description": `Step-by-step procedure to generate, customize, and print compliant ${template.profession} letterheads with Swalekhani.`,
 "step": [
 {
 "@type": "HowToStep",
 "name": "Select Letterhead Template & Theme",
 "text": `Choose the official ${template.profession} format preset and customize your brand theme color.`
 },
 {
 "@type": "HowToStep",
 "name": "Enter Statutory Credentials",
 "text": "Fill in your official registration number, chamber/office address, and contact details."
 },
 {
 "@type": "HowToStep",
 "name": "Draft Content with AI",
 "text": "Select a pre-built realistic sample letter or generate custom formal text using AI."
 },
 {
 "@type": "HowToStep",
 "name": "Export Vector PDF or Print",
 "text": "Export a crisp, print-ready vector A4 PDF or print directly onto executive bond letterhead paper."
 }
 ]
 };

 const breadcrumbSchema = {
 "@context": "https://schema.org",
 "@type": "BreadcrumbList",
 itemListElement: [
 { "@type": "ListItem", position: 1, name: "Home", item: "https://swalekhani.swinfosystems.tech/" },
 { "@type": "ListItem", position: 2, name: "Letterhead Templates", item: "https://swalekhani.swinfosystems.tech/templates" },
 { "@type": "ListItem", position: 3, name: template.profession, item: `https://swalekhani.swinfosystems.tech/templates/${slug}` },
 ],
 };

 // All visible page chrome (breadcrumb, hero, related templates) now
 // lives in ProfessionTemplateClient, which reads the in-house
 // translation dictionary via useSiteLang(). This shell keeps only
 // the server-side concerns: metadata, the JSON-LD above, and the
 // ads flag passed down so the in-article slot keeps its position.
 return (
 <main className="min-h-screen bg-[#faf8f3] dark:bg-[#0a0d13] text-slate-900 dark:text-white pt-28 pb-20">
 <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">

 {/* HowTo JSON-LD Injection */}
 <script
 type="application/ld+json"
 dangerouslySetInnerHTML={{ __html: jsonLdStringify(howToSchema) }}
 />

 {/* BreadcrumbList JSON-LD Injection */}
 <script
 type="application/ld+json"
 dangerouslySetInnerHTML={{ __html: jsonLdStringify(breadcrumbSchema) }}
 />

 <ProfessionTemplateClient template={template} adsEnabled={adsEnabled} />

 </div>
 </main>
 );
}
