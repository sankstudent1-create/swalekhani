import type { Metadata } from 'next';
import { jsonLdStringify } from '@/lib/security/json-ld';
import { EN } from '@/lib/site-i18n/lang/en';
import RtiContent from './RtiContent';

export const metadata: Metadata = {
 title: 'RTI Application Format — Section 6(1)',
 description: 'RTI application format under Section 6(1) of the RTI Act 2005. Draft a clear information request and export it as a print-ready A4 PDF.',
 keywords: [
 'RTI application format', 'RTI act 2005 application format', 'sample RTI format in english', 'RTI application format in hindi', 'RTI format for exam answer sheet', 'how to write RTI application format'
 ],
 alternates: {
 canonical: '/formats/rti-application',
 },
 openGraph: {
 title: 'RTI Application Format — Section 6(1)',
 description: 'Draft an RTI application under Section 6(1) of the RTI Act 2005 with AI drafting.',
 url: 'https://swalekhani.swinfosystems.tech/formats/rti-application',
 images: ['/og/rti-application.png'],
 type: 'article',
 },
 twitter: {
 card: 'summary_large_image',
 title: 'RTI Application Format — Section 6(1)',
 description: 'RTI application format under Section 6(1) of the RTI Act 2005.',
 images: ['/og/rti-application.png'],
 },
};

// FAQPage + BreadcrumbList JSON-LD. The visible FAQ answers live in the
// English dictionary (EN.formatRti); structured data stays English, matching
// the HowTo JSON-LD precedent on the profession template pages.
function faqJsonLd(section: Record<string, string>) {
 const mainEntity = [];
 for (let i = 1; i <= 12; i++) {
 const q = section[`faq${i}Q`];
 const a = section[`faq${i}A`];
 if (q && a) mainEntity.push({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } });
 }
 return { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity };
}

function breadcrumbJsonLd(items: { name: string; url: string }[]) {
 return {
 '@context': 'https://schema.org',
 '@type': 'BreadcrumbList',
 itemListElement: items.map((item, i) => ({ '@type': 'ListItem', position: i + 1, name: item.name, item: `https://swalekhani.swinfosystems.tech${item.url}` })),
 };
}

export default function RtiApplicationPage() {
 const section = EN.formatRti as unknown as Record<string, string>;
 const faq = faqJsonLd(section);
 const breadcrumb = breadcrumbJsonLd([
 { name: 'Home', url: '/' },
 { name: 'Letter Formats', url: '/formats' },
 { name: 'RTI Application Format', url: '/formats/rti-application' },
 ]);
 return (
 <>
 <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdStringify(faq) }} />
 <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdStringify(breadcrumb) }} />
 <RtiContent />
 </>
 );
}
