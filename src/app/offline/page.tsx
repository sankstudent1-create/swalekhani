import type { Metadata } from "next";
import OfflineContent from "./OfflineContent";

export const metadata: Metadata = {
 title: 'Offline Mode',
 description: 'Swalekhani offline application mode.',
 alternates: {
 canonical: '/offline',
 },
};

export default function OfflinePage() {
 return (
 <main className="min-h-screen grid place-items-center px-4">
 <OfflineContent />
 </main>
 );
}
