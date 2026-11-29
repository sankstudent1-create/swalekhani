import React from 'react';
import type { Metadata } from 'next';
import ContactContent from './ContactContent';

export const metadata: Metadata = {
 title: 'Contact Us',
 description: 'Get in touch with the Swalekhani team for support, feature requests, and enterprise inquiries.',
 alternates: {
 canonical: '/contact',
 },
};

export default function ContactPage() {
 return (
 <div className="min-h-screen bg-[#faf8f3] dark:bg-[#0a0d13] text-slate-900 dark:text-white font-sans py-20 px-6">
 <ContactContent />
 </div>
 );
}
