import type { Metadata } from 'next';
import { jsonLdStringify } from '@/lib/security/json-ld';
import { EN } from '@/lib/site-i18n/lang/en';
import ComplaintContent from './ComplaintContent';

export const metadata: Metadata = {
 title: 'Complaint Letter Format for Consumers',
 description: 'Complaint letter format for defective products, deficient services and billing disputes. Write a firm, professional complaint and export an A4 PDF.',
 keywords: [
 'complaint letter format', 'consumer complaint letter format', 'formal complaint letter sample', 'complaint letter to company', 'service complaint letter format', 'how to write a complaint letter'
 ],
 alternates: {
 canonical: '/formats/complaint-letter',
 },
 openGraph: {
 title: 'Complaint Letter Format for Consumers',
 description: 'Draft a firm, professional complaint letter for products, services and billing disputes.',
 url: 'https://swalekhani.swinfosystems.tech/formats/complaint-letter',
 images: ['/icon-512.png'],
 type: 'article',
 },
 twitter: {
 card: 'summary_large_image',
 title: 'Complaint Letter Format for Consumers',
 description: 'Complaint letter format for defective products and deficient services.',
 images: ['/icon-512.png'],
 },
};

// FAQPage + BreadcrumbList JSON-LD. The visible FAQ answers live in the
// English dictionary (EN.formatComplaint); structured data stays English, matching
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

export default function ComplaintLetterPage() {
 const section = EN.formatComplaint as unknown as Record<string, string>;
 const faq = faqJsonLd(section);
 const breadcrumb = breadcrumbJsonLd([
 { name: 'Home', url: '/' },
 { name: 'Letter Formats', url: '/formats' },
 { name: 'Complaint Letter Format', url: '/formats/complaint-letter' },
 ]);
 return (
 <>
 <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdStringify(faq) }} />
 <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdStringify(breadcrumb) }} />
 <ComplaintContent />
 </>
 );
}
