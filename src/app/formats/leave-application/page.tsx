import React from 'react';
import type { Metadata } from 'next';
import LeaveContent from './LeaveContent';

export const metadata: Metadata = {
 title: 'Leave Application Format | Corporate HR & Office Leave Letter Maker',
 description: 'Download and generate Leave Application Formats online. Standard formats for Casual Leave (CL), Earned Leave (EL), Medical Leave, Maternity Leave, and Sick Leave for corporate staff and professionals.',
 keywords: [
 'leave application format',
 'leave application format for office employees',
 'casual leave application format in english',
 'earned leave application format for employees',
 'medical leave application letter',
 'office leave application format'
 ],
 alternates: {
 canonical: '/formats/leave-application',
 },
 openGraph: {
 title: 'Leave Application Format | Corporate HR & Office Leave Letter Maker',
 description: 'Create standard Casual Leave, Earned Leave, and Medical Leave applications for corporate and private offices.',
 url: 'https://swalekhani.vercel.app/formats/leave-application',
 images: ['/og/leave-application.svg'],
 type: 'article',
 },
 twitter: {
 card: 'summary_large_image',
 title: 'Leave Application Format | Corporate HR & Office Leave Letter Maker',
 description: 'Leave application letter generator with charge handover and AI drafting.',
 images: ['/og/leave-application.svg'],
 },
};

export default function LeaveApplicationPage() {
 return <LeaveContent />;
}
