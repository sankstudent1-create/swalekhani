import type { Metadata } from 'next';
import { jsonLdStringify } from '@/lib/security/json-ld';
import { EN } from '@/lib/site-i18n/lang/en';
import OfficeContent from './OfficeContent';

export const metadata: Metadata = {
 title: 'Office Order Format for Companies',
 description: 'Office order format for employee transfers, postings, promotions and sanctions. Create a standard corporate office order and export a clean A4 PDF.',
 keywords: [
 'office order format', 'office order format for employee transfer', 'office order format for employee promotion', 'office order format in hindi and english', 'sample office order format pdf'
 ],
 alternates: {
 canonical: '/formats/office-order',
 },
 openGraph: {
 title: 'Office Order Format for Companies',
 description: 'Create a standard corporate office order for transfers, postings, promotions and sanctions.',
 url: 'https://swalekhani.swinfosystems.tech/formats/office-order',
 images: ['/og/office-order.png'],
 type: 'article',
 },
 twitter: {
 card: 'summary_large_image',
 title: 'Office Order Format for Companies',
 description: 'Office order format for corporate transfers, postings and promotions.',
 images: ['/og/office-order.png'],
 },
};

// FAQPage + BreadcrumbList JSON-LD. The visible FAQ answers live in the
// English dictionary (EN.formatOffice); structured data stays English, matching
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

export default function OfficeOrderPage() {
 const section = EN.formatOffice as unknown as Record<string, string>;
 const faq = faqJsonLd(section);
 const breadcrumb = breadcrumbJsonLd([
 { name: 'Home', url: '/' },
 { name: 'Letter Formats', url: '/formats' },
 { name: 'Office Order Format', url: '/formats/office-order' },
 ]);
 return (
 <>
 <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdStringify(faq) }} />
 <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdStringify(breadcrumb) }} />
 <OfficeContent />
 </>
 );
}
