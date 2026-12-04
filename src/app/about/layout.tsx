import type { Metadata } from 'next';

export const metadata: Metadata = {
 title: 'About | AI Letterpad Studio & Document Creator',
 description: 'Learn about Swalekhani by Swinfosystems LLP — India’s AI-powered Letterpad Studio & Document Creator with bilingual Hindi-English letters.',
 alternates: {
 canonical: '/about',
 },
 openGraph: {
 title: 'About | AI Letterpad Studio',
 description: 'Learn about Swalekhani by Swinfosystems LLP — India’s modern AI-powered Letterpad Studio.',
 url: 'https://swalekhani.swinfosystems.tech/about',
 images: ['/icon-512.png'],
 type: 'website',
 },
 twitter: {
 card: 'summary_large_image',
 title: 'About Swalekhani',
 description: 'Learn about Swalekhani by Swinfosystems LLP.',
 images: ['/icon-512.png'],
 },
};

export default function AboutLayout({ children }: { children: React.ReactNode }) {
 return children;
}
