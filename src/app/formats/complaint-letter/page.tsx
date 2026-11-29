import React from 'react';
import type { Metadata } from 'next';
import ComplaintContent from './ComplaintContent';

export const metadata: Metadata = {
 title: 'Complaint Letter Format | Consumer & Service Complaint Draft Maker',
 description: 'Write powerful formal complaint letters for defective products, deficient services, billing disputes, and warranty claims. Consumer Protection Act 2019 aligned format with AI drafting.',
 keywords: [
 'complaint letter format',
 'consumer complaint letter format',
 'formal complaint letter sample',
 'complaint letter to company',
 'service complaint letter format',
 'how to write a complaint letter'
 ],
 alternates: {
 canonical: '/formats/complaint-letter',
 },
 openGraph: {
 title: 'Complaint Letter Format | Consumer & Service Complaint Draft Maker',
 description: 'Draft firm, professional complaint letters for products, services, and billing disputes with instant AI drafting.',
 url: 'https://swalekhani.vercel.app/formats/complaint-letter',
 images: ['/og/complaint-letter.svg'],
 type: 'article',
 },
 twitter: {
 card: 'summary_large_image',
 title: 'Complaint Letter Format | Consumer & Service Complaint Draft Maker',
 description: 'Formal complaint letter generator for defective products and deficient services.',
 images: ['/og/complaint-letter.svg'],
 },
};

export default function ComplaintLetterPage() {
 return <ComplaintContent />;
}
