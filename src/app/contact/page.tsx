import React from 'react';
import type { Metadata } from 'next';
import ContactContent from './ContactContent';

export const metadata: Metadata = {
 title: 'Contact Swalekhani — Support & Enquiries',
 description: 'Contact the Swalekhani team for support, feature requests, or enterprise enquiries. Write to advsanket01@gmail.com — we usually reply within a few working days.',
 alternates: {
 canonical: '/contact',
 },
 openGraph: {
 title: 'Contact Swalekhani — Support & Enquiries',
 description: 'Get help with Swalekhani letters, templates, and PDF export, or send a feature request.',
 url: 'https://swalekhani.swinfosystems.tech/contact',
 images: ['/icon-512.png'],
 type: 'website',
 },
 twitter: {
 card: 'summary_large_image',
 title: 'Contact Swalekhani',
 description: 'Support, feature requests, and enterprise enquiries for Swalekhani.',
 images: ['/icon-512.png'],
 },
};

export default function ContactPage() {
 return (
 <div className="min-h-screen bg-[#faf8f3] dark:bg-[#0a0d13] text-slate-900 dark:text-white font-sans py-20 px-6">
 <ContactContent />
 </div>
 );
}
