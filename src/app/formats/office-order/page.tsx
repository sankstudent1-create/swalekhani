import React from 'react';
import type { Metadata } from 'next';
import OfficeContent from './OfficeContent';

export const metadata: Metadata = {
 title: 'Office Order Format & Corporate Administrative Order Maker',
 description: 'Download and create Office Order Formats online. Standard formats for corporate companies and organizations for Employee Transfers, Postings, Sanctions, and Promotions.',
 keywords: [
 'office order format',
 'office order format for employee transfer',
 'office order format for employee promotion',
 'office order format in hindi and english',
 'sample office order format pdf'
 ],
 alternates: {
 canonical: '/formats/office-order',
 },
 openGraph: {
 title: 'Office Order Format & Corporate Administrative Order Maker',
 description: 'Create standardized corporate office orders with endorsement copies and AI drafting.',
 url: 'https://swalekhani.vercel.app/formats/office-order',
 images: ['/og/office-order.svg'],
 type: 'article',
 },
 twitter: {
 card: 'summary_large_image',
 title: 'Office Order Format & Corporate Administrative Order Maker',
 description: 'Office order format generator for corporate offices and organizations.',
 images: ['/og/office-order.svg'],
 },
};

export default function OfficeOrderPage() {
 return <OfficeContent />;
}
