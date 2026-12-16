import type { Metadata } from 'next';
import { jsonLdStringify } from '@/lib/security/json-ld';
import { EN } from '@/lib/site-i18n/lang/en';
import SchoolContent from './SchoolContent';

export const metadata: Metadata = {
 title: 'School Letterhead Format & Letterpad',
 description: 'Create an official school letterhead format online for bonafide certificates, character certificates, NOCs and principal letters. Export an A4 PDF.',
 keywords: [
 'school letterhead format', 'principal letterpad format', 'college letterhead maker online', 'bonafide certificate letterhead', 'school transfer certificate letterhead format', 'cbse school letter pad design'
 ],
 alternates: {
 canonical: '/templates/school-letterpad',
 },
 openGraph: {
 title: 'School Letterhead Format & Letterpad',
 description: 'Design an official school letterhead with affiliation number, motto and AI drafting.',
 url: 'https://swalekhani.swinfosystems.tech/templates/school-letterpad',
 images: ['/og/school-letterpad.png'],
 type: 'article',
 },
 twitter: {
 card: 'summary_large_image',
 title: 'School Letterhead Format & Letterpad',
 description: 'School letterhead format for bonafide, NOC and principal letters.',
 images: ['/og/school-letterpad.png'],
 },
};

// FAQPage + BreadcrumbList JSON-LD. The visible FAQ answers live in the
// English dictionary (EN.templateSchool); structured data stays English, matching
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

export default function SchoolLetterpadPage() {
 const section = EN.templateSchool as unknown as Record<string, string>;
 const faq = faqJsonLd(section);
 const breadcrumb = breadcrumbJsonLd([
 { name: 'Home', url: '/' },
 { name: 'Letterhead Templates', url: '/templates' },
 { name: 'School Letterhead', url: '/templates/school-letterpad' },
 ]);
 return (
 <>
 <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdStringify(faq) }} />
 <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdStringify(breadcrumb) }} />
 <SchoolContent />
 </>
 );
}
