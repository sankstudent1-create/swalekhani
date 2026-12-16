import type { Metadata } from 'next';
import { jsonLdStringify } from '@/lib/security/json-ld';
import { EN } from '@/lib/site-i18n/lang/en';
import CompanyContent from './CompanyContent';

export const metadata: Metadata = {
 title: 'Company Letterhead Maker Online',
 description: 'Create a modern company letterhead online with logo, CIN/GSTIN and registered office address. Draft business letters with AI and export an A4 PDF.',
 keywords: [
 'company letterhead maker online', 'business letterpad generator', 'corporate letterhead design online', 'free company letterpad maker', 'letterhead design with logo and gstin', 'official business letterhead format'
 ],
 alternates: {
 canonical: '/templates/company-letterpad',
 },
 openGraph: {
 title: 'Company Letterhead Maker Online',
 description: 'Design a professional company letterhead with logo, GSTIN details and AI drafting.',
 url: 'https://swalekhani.swinfosystems.tech/templates/company-letterpad',
 images: ['/og/company-letterpad.png'],
 type: 'article',
 },
 twitter: {
 card: 'summary_large_image',
 title: 'Company Letterhead Maker Online',
 description: 'Create and download a corporate company letterhead with AI drafting.',
 images: ['/og/company-letterpad.png'],
 },
};

// FAQPage + BreadcrumbList JSON-LD. The visible FAQ answers live in the
// English dictionary (EN.templateCompany); structured data stays English, matching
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

export default function CompanyLetterpadPage() {
 const section = EN.templateCompany as unknown as Record<string, string>;
 const faq = faqJsonLd(section);
 const breadcrumb = breadcrumbJsonLd([
 { name: 'Home', url: '/' },
 { name: 'Letterhead Templates', url: '/templates' },
 { name: 'Company Letterhead', url: '/templates/company-letterpad' },
 ]);
 return (
 <>
 <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdStringify(faq) }} />
 <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdStringify(breadcrumb) }} />
 <CompanyContent />
 </>
 );
}
