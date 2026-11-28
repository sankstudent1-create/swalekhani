import React from 'react';
import type { Metadata } from 'next';
import RtiContent from './RtiContent';

export const metadata: Metadata = {
 title: 'RTI Application Format | Section 6(1) Right to Information Draft Maker',
 description: 'Download and generate legally sound RTI Application Formats under Section 6(1) of RTI Act 2005. Sample RTI drafts for exam marks, answer sheet copies, government recruitment status, and road/tender inquiries with AI.',
 keywords: [
 'RTI application format',
 'RTI act 2005 application format',
 'sample RTI format in english',
 'RTI application format in hindi',
 'RTI format for exam answer sheet',
 'how to write RTI application format'
 ],
 alternates: {
 canonical: '/formats/rti-application',
 },
 openGraph: {
 title: 'RTI Application Format | Section 6(1) Right to Information Draft Maker',
 description: 'Draft legally compliant RTI Applications under Section 6(1) of RTI Act 2005 with instant AI drafting.',
 url: 'https://swalekhani.vercel.app/formats/rti-application',
 images: ['/og/rti-application.svg'],
 type: 'article',
 },
 twitter: {
 card: 'summary_large_image',
 title: 'RTI Application Format | Section 6(1) Right to Information Draft Maker',
 description: 'Standard RTI Application generator for Central and State Public Information Officers.',
 images: ['/og/rti-application.svg'],
 },
};

export default function RtiApplicationPage() {
 return <RtiContent />;
}
