import { Metadata } from 'next';
import GeneratorGuide from './GeneratorGuide';

export const metadata: Metadata = {
 title: 'Free AI Letterpad Generator in 25 Languages',
 description: 'Free AI letterpad generator by Swinfosystems LLP in 25 languages. Draft corporate, complaint, RTI and personal letters on your letterhead and export print-ready A4 PDFs — no sign-up. Bulk letters for banks and businesses in the dashboard.',
 keywords: [
 "swalekhani",
 "letterpad generator",
 "business letter format maker",
 "ai letter writer",
 "bilingual hindi letter generator",
 "company letterhead maker",
 "sw infosystems"
 ],
 alternates: {
 canonical: '/tools/letterpad-generator'
 },
 openGraph: {
 title: 'Professional AI Letterpad Studio & Generator',
 description: 'AI-powered letterpad and document generator. Draft perfectly formatted corporate, business, and bilingual letters instantly.',
 url: 'https://swalekhani.swinfosystems.tech/tools/letterpad-generator',
 images: ['/icon-512.png'],
 type: 'website'
 },
 twitter: {
 card: 'summary_large_image',
 title: 'Professional AI Letterpad Studio & Generator',
 description: 'AI-powered letterpad and document generator with print-ready PDF export.',
 images: ['/icon-512.png']
 }
};

export default function Layout({ children }: { children: React.ReactNode }) {
 return (
 <>
 {children}
 <GeneratorGuide />
 </>
 );
}
