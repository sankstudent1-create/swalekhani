import type { Metadata } from 'next';

export const metadata: Metadata = {
 title: 'Letterhead Templates for Every Profession',
 description: 'Professional letterhead templates for companies, cooperative banks, credit societies, advocates, CAs, doctors, schools, shops and NGOs. Customise free and export print-ready A4 PDFs, or send bulk letters from the dashboard.',
 keywords: [
 'letterhead templates',
 'advocate letterhead format',
 'chartered accountant letterhead format',
 'company letterhead format',
 'doctor letterhead format',
 'real estate letterhead format',
 'swalekhani profession templates'
 ],
 alternates: {
 canonical: '/templates',
 },
 openGraph: {
 title: 'Professional Letterhead & Profession Template Library',
 description: 'Browse 12+ authentic, professionally structured letterheads for Indian professions and businesses.',
 url: 'https://swalekhani.swinfosystems.tech/templates',
 images: ['/icon-512.png'],
 type: 'website',
 },
 twitter: {
 card: 'summary_large_image',
 title: 'Professional Letterhead & Profession Template Library',
 description: '12+ authentic letterhead templates for Advocates, CAs, Doctors, NGOs, and Companies.',
 images: ['/icon-512.png'],
 },
};

export default function TemplatesLayout({ children }: { children: React.ReactNode }) {
 return children;
}
