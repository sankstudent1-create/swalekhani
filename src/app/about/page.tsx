"use client";

import Link from "next/link";
import { useSiteLang } from "@/lib/site-i18n/context";

function ArrowLeftIcon(props: React.SVGProps<SVGSVGElement>) {
 return (
 <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
 <line x1="19" y1="12" x2="5" y2="12" />
 <polyline points="12 19 5 12 12 5" />
 </svg>
 );
}

function GlobeIcon(props: React.SVGProps<SVGSVGElement>) {
 return (
 <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
 <circle cx="12" cy="12" r="10" />
 <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
 </svg>
 );
}

function UsersIcon(props: React.SVGProps<SVGSVGElement>) {
 return (
 <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
 <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
 <circle cx="9" cy="7" r="4" />
 <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
 <path d="M16 3.13a4 4 0 0 1 0 7.75" />
 </svg>
 );
}

function HeartIcon(props: React.SVGProps<SVGSVGElement>) {
 return (
 <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
 <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
 </svg>
 );
}

function LightbulbIcon(props: React.SVGProps<SVGSVGElement>) {
 return (
 <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
 <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
 </svg>
 );
}

interface TeamMember {
 name: string;
 role: string;
 description: string;
}

const teamMembers: TeamMember[] = [
 {
 name: "SW InfoSystems",
 role: "Technology company",
 description: "Established tech company specializing in practical software products for education, operations, publishing, and enterprise workflows.",
 },
 {
 name: "Swalekhani AI Team",
 role: "Core Engineering",
 description: "Engineers and designers focused on building the most intuitive, bilingual, AI-assisted letterpad and document creator for India and global offices.",
 },
];

export default function AboutPage() {
 const { t } = useSiteLang();
 const websiteUrl = process.env.NEXT_PUBLIC_COMPANY_WEBSITE ?? process.env.NEXT_PUBLIC_SITE_URL ?? "https://swalekhani.swinfosystems.tech";
 const websiteLabel = websiteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");

 // Values + why-choose items live inside the component: their
 // text comes from the translations dictionary (t.aboutBody).
 const values = [
 {
 icon: LightbulbIcon,
 title: t.aboutBody.value1Title,
 description: t.aboutBody.value1Desc,
 },
 {
 icon: HeartIcon,
 title: t.aboutBody.value2Title,
 description: t.aboutBody.value2Desc,
 },
 {
 icon: UsersIcon,
 title: t.aboutBody.value3Title,
 description: t.aboutBody.value3Desc,
 },
 {
 icon: GlobeIcon,
 title: t.aboutBody.value4Title,
 description: t.aboutBody.value4Desc,
 },
 ];

 const whyItems = [
 {
 title: t.aboutBody.why1Title,
 desc: t.aboutBody.why1Desc,
 },
 {
 title: t.aboutBody.why2Title,
 desc: t.aboutBody.why2Desc,
 },
 {
 title: t.aboutBody.why3Title,
 desc: t.aboutBody.why3Desc,
 },
 {
 title: t.aboutBody.why4Title,
 desc: t.aboutBody.why4Desc,
 },
 {
 title: t.aboutBody.why5Title,
 desc: t.aboutBody.why5Desc,
 },
 {
 title: t.aboutBody.why6Title,
 desc: t.aboutBody.why6Desc,
 },
 ];

 return (
 <main className="min-h-screen">
 {/* Hero Section */}
 <section className="relative overflow-hidden pt-20 pb-32 md:pt-32 md:pb-48">
 <div className="absolute inset-0 -z-10 bg-gradient-to-br from-brand-orange/10 via-brand-pink/5 to-brand-sky/10" />
 
 <div className="mx-auto max-w-7xl px-4 md:px-6">
 <div className="space-y-6 animate-fade-in-up">
 <Link href="/" className="inline-flex items-center gap-2 text-sm font-medium hover:opacity-70 transition-opacity">
 <ArrowLeftIcon className="w-4 h-4" />
 {t.aboutBody.backToStudio}
 </Link>

 <div className="space-y-4">
 <h1 className="text-4xl md:text-6xl font-bold tracking-tighter leading-tight">
 {t.about.title}
 </h1>
 <p className="max-w-2xl text-lg md:text-xl text-foreground/75 leading-relaxed">
 {t.about.subtitle}
 </p>
 </div>
 </div>
 </div>
 </section>

 {/* Mission Section */}
 <section className="py-20 md:py-32 border-t border-foreground/10">
 <div className="mx-auto max-w-4xl px-4 md:px-6">
 <div className="space-y-12">
 <div className="space-y-4">
 <h2 className="text-3xl md:text-4xl font-bold">{t.about.missionTitle}</h2>
 <p className="text-lg text-foreground/75 leading-relaxed">
 {t.about.missionText}
 </p>
 </div>

 <div className="grid md:grid-cols-2 gap-8">
 {values.map((value, idx) => (
 <div key={idx} className="space-y-3">
 <value.icon className="w-10 h-10 text-brand-orange" />
 <h3 className="text-lg font-semibold">{value.title}</h3>
 <p className="text-foreground/70">{value.description}</p>
 </div>
 ))}
 </div>
 </div>
 </div>
 </section>

 {/* Company Info */}
 <section className="py-20 md:py-32 bg-gradient-to-br from-brand-orange/5 via-transparent to-brand-sky/5 border-t border-foreground/10">
 <div className="mx-auto max-w-4xl px-4 md:px-6">
 <div className="space-y-12">
 <div className="text-center space-y-4 mb-12">
 <h2 className="text-3xl md:text-4xl font-bold">{t.about.whatTitle}</h2>
 <p className="text-lg text-foreground/70">{t.about.whatText}</p>
 </div>

 <div className="grid md:grid-cols-2 gap-8">
 <div className="space-y-4">
 <h3 className="text-xl font-semibold flex items-center gap-2">
 <span className="text-2xl">🏢</span> {t.aboutBody.heritageTitle}
 </h3>
 <p className="text-foreground/75 leading-relaxed">
 {t.aboutBody.heritageText}
 </p>
 </div>

 <div className="space-y-4">
 <h3 className="text-xl font-semibold flex items-center gap-2">
 <span className="text-2xl">✍️</span> {t.aboutBody.visionTitle}
 </h3>
 <p className="text-foreground/75 leading-relaxed">
 {t.aboutBody.visionText}
 </p>
 </div>
 </div>
 </div>
 </div>
 </section>

 {/* Why Choose Swalekhani */}
 <section className="py-20 md:py-32 border-t border-foreground/10">
 <div className="mx-auto max-w-4xl px-4 md:px-6">
 <div className="space-y-8">
 <div className="space-y-4">
 <h2 className="text-3xl md:text-4xl font-bold">{t.about.promiseTitle}</h2>
 <p className="text-lg text-foreground/70">{t.about.promiseText}</p>
 </div>

 <div className="grid gap-6">
 {whyItems.map((item, idx) => (
 <div key={idx} className="flex gap-4 p-4 rounded-xl border border-foreground/10 hover:border-brand-orange/30 hover:bg-brand-orange/5 transition-all">
 <div className="flex-shrink-0">
 <div className="flex items-center justify-center h-10 w-10 rounded-md bg-gradient-to-r from-brand-orange to-brand-pink text-slate-900 dark:text-white font-semibold">
 {idx + 1}
 </div>
 </div>
 <div>
 <h3 className="font-semibold mb-1">{item.title}</h3>
 <p className="text-sm text-foreground/70">{item.desc}</p>
 </div>
 </div>
 ))}
 </div>
 </div>
 </div>
 </section>

 {/* Contact Section */}
 <section className="py-20 md:py-32 bg-gradient-to-br from-brand-orange/10 via-brand-pink/5 to-brand-sky/10 border-t border-foreground/10">
 <div className="mx-auto max-w-4xl px-4 md:px-6 text-center space-y-8">
 <div className="space-y-4">
 <h2 className="text-3xl md:text-4xl font-bold">{t.aboutBody.contactTitle}</h2>
 <p className="text-lg text-foreground/70">{t.aboutBody.contactText}</p>
 </div>

 <p className="text-base text-foreground/70 max-w-3xl mx-auto">
 Swalekhani by Swinfosystems LLP is SaaS subscription software for cooperative banks, credit societies and businesses — a digital service delivered online, activated on your account immediately after payment. No physical goods are sold or shipped. See <Link href="/pricing" className="underline underline-offset-2 hover:text-brand-orange">Pricing</Link>.
 </p>

 <div className="grid md:grid-cols-2 gap-6 mt-12">
 <div className="p-6 rounded-xl border border-foreground/10 bg-background/50">
 <div className="text-3xl mb-3">🌐</div>
 <h3 className="font-semibold mb-2">{t.aboutBody.websiteLabel}</h3>
 <p className="text-foreground/70">
 <a href={websiteUrl} target="_blank" rel="noopener noreferrer" className="hover:text-brand-orange transition-colors">
 {websiteLabel}
 </a>
 </p>
 </div>

 <div className="p-6 rounded-xl border border-foreground/10 bg-background/50">
 <div className="text-3xl mb-3">✉️</div>
 <h3 className="font-semibold mb-2">{t.aboutBody.emailLabel}</h3>
 <p className="text-foreground/70">
 <a href="mailto:hq@swinfosystems.tech" className="hover:text-brand-orange transition-colors">
 hq@swinfosystems.tech
 </a>
 </p>
 <p className="text-foreground/70 mt-1">
 <a href="mailto:advsanket01@gmail.com" className="hover:text-brand-orange transition-colors">
 advsanket01@gmail.com
 </a>
 </p>
 <address className="not-italic text-sm text-foreground/60 mt-3">
 Swinfosystems HQ, Kalika Nagar, Beed, Maharashtra - 431122
 </address>
 </div>
 </div>
 </div>
 </section>

 {/* CTA Section */}
 <section className="py-20 md:py-32 border-t border-foreground/10">
 <div className="mx-auto max-w-4xl px-4 md:px-6 text-center space-y-8">
 <div className="space-y-4">
 <h2 className="text-3xl md:text-4xl font-bold">{t.aboutBody.ctaTitle}</h2>
 <p className="text-lg text-foreground/70">{t.aboutBody.ctaText}</p>
 </div>
 <Link
 href="/"
 className="inline-flex items-center gap-2 px-10 py-5 text-lg font-semibold rounded-xl bg-gradient-to-r from-brand-orange to-brand-pink text-slate-900 dark:text-white hover:shadow-2xl hover:-translate-y-1 transition-all"
 >
 {t.aboutBody.ctaBtn}
 </Link>
 </div>
 </section>

 {/* Footer */}
 <footer className="border-t border-foreground/10 py-12">
 <div className="mx-auto max-w-7xl px-4 md:px-6 text-center">
 <p className="text-sm text-foreground/60">
 &copy; 2026 Swalekhani. {t.aboutBody.footer}
 </p>
 </div>
 </footer>
 </main>
 );
}
