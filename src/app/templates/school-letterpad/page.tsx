import type { Metadata } from 'next';
import SchoolContent from './SchoolContent';

export const metadata: Metadata = {
 title: 'School Letterhead Format & Principal Academic Letterpad',
 description: 'Download and create official School Letterhead Formats online. Standard CBSE/ICSE/State Board school and college letterpads for Bonafide Certificates, Character Certificates, NOC, and Principal letters.',
 keywords: [
 'school letterhead format',
 'principal letterpad format',
 'college letterhead maker online',
 'bonafide certificate letterhead',
 'school transfer certificate letterhead format',
 'cbse school letter pad design'
 ],
 alternates: {
 canonical: '/templates/school-letterpad',
 },
 openGraph: {
 title: 'School Letterhead Format & Principal Academic Letterpad',
 description: 'Design official school and college letterheads with affiliation numbers, school motto, and AI drafting.',
 url: 'https://swalekhani.vercel.app/templates/school-letterpad',
 images: ['/og/school-letterpad.svg'],
 type: 'article',
 },
 twitter: {
 card: 'summary_large_image',
 title: 'School Letterhead Format & Principal Academic Letterpad',
 description: 'Official academic letterpad generator for schools, colleges, and university departments.',
 images: ['/og/school-letterpad.svg'],
 },
};

export default function SchoolLetterpadPage() {
 return <SchoolContent />;
}
