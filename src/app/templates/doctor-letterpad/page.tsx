import type { Metadata } from 'next';
import DoctorContent from './DoctorContent';

export const metadata: Metadata = {
 title: 'Doctor Letterhead & Prescription Pad Format (NMC Compliant)',
 description: 'Download and create official Doctor Letterheads and Prescription Pads online. Standard National Medical Commission (NMC) compliant medical letterpads with Medical Council Registration Numbers, Clinic timings, and Rx headers.',
 keywords: [
 'doctor letterhead',
 'prescription pad format',
 'medical letterhead maker online',
 'doctor prescription design format',
 'clinic letterpad maker',
 'medical council registration letterhead'
 ],
 alternates: {
 canonical: '/templates/doctor-letterpad',
 },
 openGraph: {
 title: 'Doctor Letterhead & Prescription Pad Format (NMC Compliant)',
 description: 'Design NMC-compliant doctor letterheads and prescription pads with clinic timings and medical registration details.',
 url: 'https://swalekhani.vercel.app/templates/doctor-letterpad',
 images: ['/og/doctor-letterpad.svg'],
 type: 'article',
 },
 twitter: {
 card: 'summary_large_image',
 title: 'Doctor Letterhead & Prescription Pad Format (NMC Compliant)',
 description: 'Create standardized doctor letterheads and clinic prescription pads online.',
 images: ['/og/doctor-letterpad.svg'],
 },
};

export default function DoctorLetterpadPage() {
 return <DoctorContent />;
}
