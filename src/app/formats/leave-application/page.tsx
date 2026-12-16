import type { Metadata } from 'next';
import { jsonLdStringify } from '@/lib/security/json-ld';
import { EN } from '@/lib/site-i18n/lang/en';
import LeaveContent from './LeaveContent';

export const metadata: Metadata = {
 title: 'Leave Application Format for Employees',
 description: 'Leave application format for casual, earned, medical and maternity leave. Create a standard HR-ready leave letter and export a clean A4 PDF.',
 keywords: [
 'leave application format', 'casual leave application format', 'earned leave application format', 'medical leave application format', 'sick leave application format', 'leave letter format for office'
 ],
 alternates: {
 canonical: '/formats/leave-application',
 },
 openGraph: {
 title: 'Leave Application Format for Employees',
 description: 'Create a standard leave application for casual, earned, medical and maternity leave.',
 url: 'https://swalekhani.swinfosystems.tech/formats/leave-application',
 images: ['/og/leave-application.png'],
 type: 'article',
 },
 twitter: {
 card: 'summary_large_image',
 title: 'Leave Application Format for Employees',
 description: 'Leave application format for casual, earned and medical leave.',
 images: ['/og/leave-application.png'],
 },
};

// FAQPage + BreadcrumbList JSON-LD. The visible FAQ answers live in the
// English dictionary (EN.formatLeave); structured data stays English, matching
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

export default function LeaveApplicationPage() {
 const section = EN.formatLeave as unknown as Record<string, string>;
 const faq = faqJsonLd(section);
 const breadcrumb = breadcrumbJsonLd([
 { name: 'Home', url: '/' },
 { name: 'Letter Formats', url: '/formats' },
 { name: 'Leave Application Format', url: '/formats/leave-application' },
 ]);
 return (
 <>
 <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdStringify(faq) }} />
 <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdStringify(breadcrumb) }} />
 <LeaveContent />
 </>
 );
}
