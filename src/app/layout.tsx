// Polyfill for Promise.withResolvers (needed for Node < 22 and older browsers)
if (typeof Promise.withResolvers === 'undefined') {
 // @ts-ignore
 Promise.withResolvers = function() {
 let resolve, reject;
 const promise = new Promise((res, rej) => {
 resolve = res;
 reject = rej;
 });
 return { promise, resolve, reject };
 };
}

import type { Metadata, Viewport } from "next";
import { Outfit, Poppins, JetBrains_Mono, Yatra_One } from "next/font/google";
import Script from "next/script";
import AdSlot from "@/components/AdSlot";
import GoogleAnalytics from "@/components/GoogleAnalytics";
import PwaRegister from "@/components/PwaRegister";
import EngagementPrompts from "@/components/EngagementPrompts";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import { SiteLangProvider } from "@/lib/site-i18n/context";
import "./globals.css";

export const viewport: Viewport = {
 width: "device-width",
 initialScale: 1,
 // Lets dashboard sticky bars/modals pad for the phone safe areas.
 viewportFit: "cover",
 themeColor: "#faf8f3",
 colorScheme: "light dark",
};


const outfit = Outfit({
 variable: "--font-outfit",
 subsets: ["latin"],
 display: "swap",
});

const poppins = Poppins({
 variable: "--font-poppins",
 weight: ["400", "500", "600", "700"],
 subsets: ["latin", "devanagari"],
 display: "swap",
});

const yatraOne = Yatra_One({
 variable: "--font-yatra",
 weight: "400",
 subsets: ["devanagari"],
 display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
 variable: "--font-jetbrains-mono",
 subsets: ["latin"],
 display: "swap",
});

export const metadata: Metadata = {
 metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://swalekhani.swinfosystems.tech"),
 alternates: {
 canonical: "/",
 },
 title: {
 default: "Swalekhani — Letters That Get Answers | Letterpad, Bulk Letters & Notices",
 template: "%s | Swalekhani",
 },
 description: "Swalekhani by Swinfosystems LLP: free AI letterpad generator in 25 languages, plus a Creative Director dashboard for cooperative banks and businesses — bulk printed letters, email campaigns, databases, birthdays and public notices.",
 keywords: [
 "Swalekhani",
 "Swalekhani letterpad generator",
 "business letter generator",
 "corporate letterhead format",
 "AI letter writer",
 "Hindi letter generator",
 "company letterhead maker",
 "Sanket Wanve Infosystems",
 ],
 icons: {
 icon: [
 { url: "/favicon.ico?v=logo4" },
 { url: "/logo4-favicon-16x16.png", sizes: "16x16", type: "image/png" },
 { url: "/logo4-favicon-32x32.png", sizes: "32x32", type: "image/png" },
 { url: "/logo4-icon-192.png", sizes: "192x192", type: "image/png" },
 { url: "/logo4-og.png", sizes: "512x512", type: "image/png" },
 ],
 shortcut: "/favicon.ico?v=logo4",
 apple: "/logo4-apple-touch-icon.png",
 },
 manifest: "/manifest.webmanifest",
 appleWebApp: {
 capable: true,
 statusBarStyle: "black-translucent",
 title: "Swalekhani",
 },
 openGraph: {
 title: "Swalekhani — Letters That Get Answers",
 description: "Free letterpad generator in 25 languages, bulk letter campaigns for cooperative banks and businesses, and public notices, press releases and circulars.",
 images: ["/logo4-og.png"],
 type: "website",
 },
 twitter: {
 card: "summary_large_image",
 title: "Swalekhani — Letters That Get Answers",
 description: "Letterpad generator, bulk printed letters, email campaigns and public notices for cooperative banks, credit societies and businesses.",
 images: ["/logo4-og.png"],
 },
 other: {
 "google-adsense-account": "ca-pub-4364061213343174",
 },
};

export default function RootLayout({
 children,
}: Readonly<{
 children: React.ReactNode;
}>) {
 const adsEnabled = process.env.NEXT_PUBLIC_ADS_ENABLED === "true";
 const adClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;

 return (
 <html lang="en">
 <head>
 <script
 dangerouslySetInnerHTML={{
 __html: `
 (function() {
 try {
 var stored = null;
 try { stored = localStorage.getItem('swalekhani-theme'); } catch (e) {}
 var theme = stored === 'light' || stored === 'dark'
 ? stored
 : (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
 if (theme === 'dark') document.documentElement.classList.add('dark');
 document.documentElement.style.colorScheme = theme;
 var cdLayout = null;
 try { cdLayout = localStorage.getItem('swalekhani-dashboard-layout'); localStorage.removeItem('swalekhani-dashboard-theme'); } catch (e) {}
 if (cdLayout === 'top' || cdLayout === 'board') {
 cdLayout = 'classic';
 try { localStorage.setItem('swalekhani-dashboard-layout', cdLayout); } catch (e) {}
 }
 if (cdLayout === 'classic' || cdLayout === 'dock' || cdLayout === 'rail' || cdLayout === 'focus' || cdLayout === 'split') {
 document.documentElement.setAttribute('data-cd-layout', cdLayout);
 }
 var cdScheme = null;
 try { cdScheme = localStorage.getItem('swalekhani-dashboard-color-scheme'); } catch (e) {}
 if (cdScheme !== 'saffron' && cdScheme !== 'emerald' && cdScheme !== 'royal' && cdScheme !== 'maroon' && cdScheme !== 'slate' && cdScheme !== 'rose') cdScheme = 'saffron';
 document.documentElement.setAttribute('data-color-scheme', cdScheme);
 } catch (e) {}
 })();
 `
 }}
 />
 <script
 dangerouslySetInnerHTML={{
 __html: `
 (function() {
 try {
 var ua = navigator.userAgent;
 var index = ua.indexOf('Chrome/');
 var isOldChrome = false;
 if (index !== -1) {
 var version = parseInt(ua.substring(index + 7), 10);
 isOldChrome = version < 76;
 }
 var supportsBackdrop = window.CSS && CSS.supports && (CSS.supports('backdrop-filter', 'blur(1px)') || CSS.supports('-webkit-backdrop-filter', 'blur(1px)'));
 if (isOldChrome || !supportsBackdrop) {
 document.documentElement.className += ' no-backdrop-filter';
 }
 } catch (e) {}
 })();
 `
 }}
 />
 </head>
 <body className={`${outfit.variable} ${poppins.variable} ${jetbrainsMono.variable} ${yatraOne.variable} font-sans antialiased text-slate-900 dark:text-white bg-[#faf8f3] dark:bg-[#0a0d13]`}>
 {adsEnabled && adClient ? (
 <Script
 id="adsense-script"
 async
 strategy="afterInteractive"
 crossOrigin="anonymous"
 src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adClient}`}
 />
 ) : null}
 <GoogleAnalytics />
 <PwaRegister />
 <EngagementPrompts />
 <SiteLangProvider>
 <Navigation />
 {adsEnabled ? <AdSlot slotKey="global-top" label="Global Top Banner" /> : null}
 {children}
 {adsEnabled ? <AdSlot slotKey="global-bottom" label="Global Footer Banner" /> : null}
 <Footer />
 </SiteLangProvider>
 </body>
 </html>
 );
}
