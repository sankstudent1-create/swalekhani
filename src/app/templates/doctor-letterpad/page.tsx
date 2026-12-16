import type { Metadata } from 'next';
import { jsonLdStringify } from '@/lib/security/json-ld';
import { EN } from '@/lib/site-i18n/lang/en';
import DoctorContent from './DoctorContent';

export const metadata: Metadata = {
 title: 'Doctor Letterhead & Prescription Pad',
 description: 'Create an NMC-compliant doctor letterhead and prescription pad online, with medical council registration number, clinic timings and Rx header.',
 keywords: [
 'doctor letterhead', 'prescription pad format', 'medical letterhead maker online', 'doctor prescription design format', 'clinic letterpad maker', 'medical council registration letterhead'
 ],
 alternates: {
 canonical: '/templates/doctor-letterpad',
 },
 openGraph: {
 title: 'Doctor Letterhead & Prescription Pad',
 description: 'Design an NMC-compliant doctor letterhead and prescription pad with clinic timings.',
 url: 'https://swalekhani.swinfosystems.tech/templates/doctor-letterpad',
 images: ['/og/doctor-letterpad.png'],
 type: 'article',
 },
 twitter: {
 card: 'summary_large_image',
 title: 'Doctor Letterhead & Prescription Pad',
 description: 'Create a standard doctor letterhead and prescription pad online.',
 images: ['/og/doctor-letterpad.png'],
 },
};

// FAQPage + BreadcrumbList JSON-LD. The visible FAQ answers live in the
// English dictionary (EN.templateDoctor); structured data stays English, matching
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

export default function DoctorLetterpadPage() {
 const section = EN.templateDoctor as unknown as Record<string, string>;
 const faq = faqJsonLd(section);
 const breadcrumb = breadcrumbJsonLd([
 { name: 'Home', url: '/' },
 { name: 'Letterhead Templates', url: '/templates' },
 { name: 'Doctor Letterhead', url: '/templates/doctor-letterpad' },
 ]);
 return (
 <>
 <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdStringify(faq) }} />
 <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdStringify(breadcrumb) }} />
 <DoctorContent />
 </>
 );
}
