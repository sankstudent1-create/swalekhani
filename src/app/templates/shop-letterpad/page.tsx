import type { Metadata } from 'next';
import { jsonLdStringify } from '@/lib/security/json-ld';
import { EN } from '@/lib/site-i18n/lang/en';
import ShopContent from './ShopContent';

export const metadata: Metadata = {
 title: 'Shop Letterpad Design & Letterhead',
 description: 'Create a professional shop letterpad and retail business letterhead online — ideal for GST estimates, bills and vendor agreements. Export an A4 PDF.',
 keywords: [
 'shop letterpad design', 'retail business letterhead format', 'shop bill letterhead format', 'gst shop letter pad design', 'commercial trading letterhead maker', 'kirana store letterhead format'
 ],
 alternates: {
 canonical: '/templates/shop-letterpad',
 },
 openGraph: {
 title: 'Shop Letterpad Design & Letterhead',
 description: 'Design a GST-ready shop letterhead and retail business pad with instant PDF export.',
 url: 'https://swalekhani.swinfosystems.tech/templates/shop-letterpad',
 images: ['/og/shop-letterpad.png'],
 type: 'article',
 },
 twitter: {
 card: 'summary_large_image',
 title: 'Shop Letterpad Design & Letterhead',
 description: 'Create a standard shop letterpad and retail business letterhead online.',
 images: ['/og/shop-letterpad.png'],
 },
};

// FAQPage + BreadcrumbList JSON-LD. The visible FAQ answers live in the
// English dictionary (EN.templateShop); structured data stays English, matching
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

export default function ShopLetterpadPage() {
 const section = EN.templateShop as unknown as Record<string, string>;
 const faq = faqJsonLd(section);
 const breadcrumb = breadcrumbJsonLd([
 { name: 'Home', url: '/' },
 { name: 'Letterhead Templates', url: '/templates' },
 { name: 'Shop Letterpad', url: '/templates/shop-letterpad' },
 ]);
 return (
 <>
 <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdStringify(faq) }} />
 <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdStringify(breadcrumb) }} />
 <ShopContent />
 </>
 );
}
