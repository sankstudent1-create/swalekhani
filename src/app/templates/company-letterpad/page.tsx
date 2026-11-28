import type { Metadata } from 'next';
import CompanyContent from './CompanyContent';

export const metadata: Metadata = {
 title: 'Company Letterhead Maker Online & Business Letterpad Format',
 description: 'Create modern corporate letterheads with Swalekhani, India’s top Company Letterhead Maker Online. Add company logo, CIN/GSTIN numbers, registered office address, and draft official business proposals with AI.',
 keywords: [
 'company letterhead maker online',
 'business letterpad generator',
 'corporate letterhead design online',
 'free company letterpad maker',
 'letterhead design with logo and gstin',
 'official business letterhead format'
 ],
 alternates: {
 canonical: '/templates/company-letterpad',
 },
 openGraph: {
 title: 'Company Letterhead Maker Online & Business Letterpad Format',
 description: 'Design and export professional corporate letterheads with logos, GSTIN details, and AI text composition.',
 url: 'https://swalekhani.vercel.app/templates/company-letterpad',
 images: ['/og/company-letterpad.svg'],
 type: 'article',
 },
 twitter: {
 card: 'summary_large_image',
 title: 'Company Letterhead Maker Online & Business Letterpad Format',
 description: 'Create and download corporate business letterheads with AI-assisted drafting.',
 images: ['/og/company-letterpad.svg'],
 },
};

export default function CompanyLetterpadPage() {
 return <CompanyContent />;
}
