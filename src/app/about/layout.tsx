import type { Metadata } from 'next';

export const metadata: Metadata = {
 title: 'About Swalekhani — Letters That Get Answers',
 description: 'About Swalekhani by Swinfosystems LLP: a 25-language letter platform — free letterpad generator, Swalekhani Dashboard for cooperative banks and businesses, bulk printed letters, and public notices.',
 alternates: {
 canonical: '/about',
 },
 openGraph: {
 title: 'About | AI Letterpad Studio',
 description: 'Learn about Swalekhani by Swinfosystems LLP — India’s modern AI-powered Letterpad Studio.',
 url: 'https://swalekhani.swinfosystems.tech/about',
 images: ['/logo4-og.png'],
 type: 'website',
 },
 twitter: {
 card: 'summary_large_image',
 title: 'About Swalekhani',
 description: 'Learn about Swalekhani by Swinfosystems LLP.',
 images: ['/logo4-og.png'],
 },
};

export default function AboutLayout({ children }: { children: React.ReactNode }) {
 return children;
}
