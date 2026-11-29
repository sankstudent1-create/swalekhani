import type { Metadata } from 'next';
import ShopContent from './ShopContent';

export const metadata: Metadata = {
 title: 'Shop Letterpad Design & Retail Business Letterhead Format',
 description: 'Create professional Shop Letterpad Designs and Retail Business Letterheads online. Ideal for wholesale traders, retail stores, GST estimates, customer bills, and vendor agreements with Swalekhani.',
 keywords: [
 'shop letterpad design',
 'retail business letterhead format',
 'shop bill letterhead format',
 'gst shop letter pad design',
 'commercial trading letterhead maker',
 'kirana store letterhead format'
 ],
 alternates: {
 canonical: '/templates/shop-letterpad',
 },
 openGraph: {
 title: 'Shop Letterpad Design & Retail Business Letterhead Format',
 description: 'Design GST-compliant shop letterheads and commercial business pads with instant PDF export.',
 url: 'https://swalekhani.vercel.app/templates/shop-letterpad',
 images: ['/og/shop-letterpad.svg'],
 type: 'article',
 },
 twitter: {
 card: 'summary_large_image',
 title: 'Shop Letterpad Design & Retail Business Letterhead Format',
 description: 'Create standardized shop letterpads and commercial retail letterheads online.',
 images: ['/og/shop-letterpad.svg'],
 },
};

export default function ShopLetterpadPage() {
 return <ShopContent />;
}
