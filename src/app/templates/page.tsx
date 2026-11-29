"use client";

import React, { useState, useMemo } from 'react';
import { useSiteLang } from '@/lib/site-i18n/context';
import Link from 'next/link';
import { 
 Search, Sparkles, Building, Scale, Briefcase, 
 Stethoscope, GraduationCap, Home, Users, ArrowRight, CheckCircle2,
 FileText, UtensilsCrossed, HardHat, Code2
} from 'lucide-react';
import AdSlot from '@/components/AdSlot';

interface GalleryTemplate {
 slug: string;
 name: string;
 category: 'Legal' | 'Medical' | 'Business' | 'Public' | 'Education';
 badge: string;
 description: string;
 href: string;
 generatorHref: string;
 icon: any;
 image?: string;
 accentColor: string;
 bgGlow: string;
 tags: string[];
}

export default function TemplatesGalleryPage() {
  const { t } = useSiteLang();
 const [searchQuery, setSearchQuery] = useState("");
 const [selectedCategory, setSelectedCategory] = useState("All");

 const adsEnabled = process.env.NEXT_PUBLIC_ADS_ENABLED === "true";

 // Category filter values stay English (they match tpl.category);
 // only the displayed labels are translated.
 const CATEGORIES = useMemo(() => [
 { value: "All", label: t.templatesPage.catAll },
 { value: "Legal", label: t.templatesPage.catLegal },
 { value: "Medical", label: t.templatesPage.catMedical },
 { value: "Business", label: t.templatesPage.catBusiness },
 { value: "Public", label: t.templatesPage.catPublic },
 { value: "Education", label: t.templatesPage.catEducation },
 ], [t]);

 // Built inside the component from t so search/filter works on the
 // translated name / description / badge. Tags stay English as
 // search keywords.
 const ALL_GALLERY_TEMPLATES: GalleryTemplate[] = useMemo(() => [
 // 4 Core Established Templates
 {
 slug: 'advocate',
 name: t.templatesPage.advocateName,
 category: 'Legal',
 badge: t.templatesPage.advocateBadge,
 description: t.templatesPage.advocateDesc,
 href: '/templates/advocate',
 generatorHref: '/tools/letterpad-generator?template=advocate',
 icon: Scale,
 image: '/illustrations/advocate-3d.jpg',
 accentColor: '#d97706',
 bgGlow: 'bg-amber-500/10',
 tags: ['Advocate', 'Legal Notice', 'Bar Council', 'High Court', 'Law Chambers']
 },
 {
 slug: 'company-letterpad',
 name: t.templatesPage.companyName,
 category: 'Business',
 badge: t.templatesPage.companyBadge,
 description: t.templatesPage.companyDesc,
 href: '/templates/company-letterpad',
 generatorHref: '/tools/letterpad-generator?preset=company&tpl=B',
 icon: Building,
 accentColor: '#818cf8',
 bgGlow: 'bg-indigo-500/10',
 tags: ['Corporate', 'CIN', 'GSTIN', 'Private Limited', 'LLP']
 },
 {
 slug: 'school-letterpad',
 name: t.templatesPage.schoolName,
 category: 'Education',
 badge: t.templatesPage.schoolBadge,
 description: t.templatesPage.schoolDesc,
 href: '/templates/school-letterpad',
 generatorHref: '/tools/letterpad-generator?preset=school&tpl=D',
 icon: GraduationCap,
 accentColor: '#34d399',
 bgGlow: 'bg-emerald-500/10',
 tags: ['School', 'College', 'Affiliation', 'Bonafide', 'Academic']
 },
 {
 slug: 'doctor-letterpad',
 name: t.templatesPage.doctorName,
 category: 'Medical',
 badge: t.templatesPage.doctorBadge,
 description: t.templatesPage.doctorDesc,
 href: '/templates/doctor-letterpad',
 generatorHref: '/tools/letterpad-generator?preset=doctor&tpl=C',
 icon: Stethoscope,
 accentColor: '#22d3ee',
 bgGlow: 'bg-cyan-500/10',
 tags: ['Doctor', 'Prescription', 'NMC', 'Rx Pad', 'Medical']
 },
 {
 slug: 'shop-letterpad',
 name: t.templatesPage.shopName,
 category: 'Business',
 badge: t.templatesPage.shopBadge,
 description: t.templatesPage.shopDesc,
 href: '/templates/shop-letterpad',
 generatorHref: '/tools/letterpad-generator?preset=shop&tpl=B',
 icon: Briefcase,
 accentColor: '#fb923c',
 bgGlow: 'bg-orange-500/10',
 tags: ['Shop', 'Retail', 'GSTIN', 'Quotation', 'MSME']
 },
 {
 slug: 'ca-accountant',
 name: t.templatesPage.caName,
 category: 'Legal',
 badge: t.templatesPage.caBadge,
 description: t.templatesPage.caDesc,
 href: '/templates/ca-accountant',
 generatorHref: '/tools/letterpad-generator?template=ca-accountant',
 icon: FileText,
 accentColor: '#2563eb',
 bgGlow: 'bg-blue-500/10',
 tags: ['CA', 'Chartered Accountant', 'ICAI', 'FRN', 'UDIN', 'Audit']
 },
 {
 slug: 'real-estate-dealer',
 name: t.templatesPage.realEstateName,
 category: 'Business',
 badge: t.templatesPage.realEstateBadge,
 description: t.templatesPage.realEstateDesc,
 href: '/templates/real-estate-dealer',
 generatorHref: '/tools/letterpad-generator?template=real-estate-dealer',
 icon: Home,
 accentColor: '#059669',
 bgGlow: 'bg-emerald-500/10',
 tags: ['Real Estate', 'RERA', 'Property Broker', 'Realtor', 'Housing']
 },
 {
 slug: 'coaching-classes',
 name: t.templatesPage.coachingName,
 category: 'Education',
 badge: t.templatesPage.coachingBadge,
 description: t.templatesPage.coachingDesc,
 href: '/templates/coaching-classes',
 generatorHref: '/tools/letterpad-generator?template=coaching-classes',
 icon: GraduationCap,
 accentColor: '#6366f1',
 bgGlow: 'bg-indigo-500/10',
 tags: ['Coaching', 'Tuition', 'IIT-JEE', 'NEET', 'Academy']
 },
 {
 slug: 'clinic',
 name: t.templatesPage.clinicName,
 category: 'Medical',
 badge: t.templatesPage.clinicBadge,
 description: t.templatesPage.clinicDesc,
 href: '/templates/clinic',
 generatorHref: '/tools/letterpad-generator?template=clinic',
 icon: Stethoscope,
 accentColor: '#0891b2',
 bgGlow: 'bg-cyan-500/10',
 tags: ['Clinic', 'Polyclinic', 'Diagnostics', 'Medical Centre', 'Doctors']
 },
 {
 slug: 'restaurant-hotel',
 name: t.templatesPage.restaurantName,
 category: 'Business',
 badge: t.templatesPage.restaurantBadge,
 description: t.templatesPage.restaurantDesc,
 href: '/templates/restaurant-hotel',
 generatorHref: '/tools/letterpad-generator?template=restaurant-hotel',
 icon: UtensilsCrossed,
 accentColor: '#e11d48',
 bgGlow: 'bg-rose-500/10',
 tags: ['Restaurant', 'Hotel', 'FSSAI', 'Banquet', 'Hospitality', 'Cafe']
 },
 {
 slug: 'ngo-trust',
 name: t.templatesPage.ngoName,
 category: 'Public',
 badge: t.templatesPage.ngoBadge,
 description: t.templatesPage.ngoDesc,
 href: '/templates/ngo-trust',
 generatorHref: '/tools/letterpad-generator?template=ngo-trust',
 icon: Users,
 accentColor: '#0d9488',
 bgGlow: 'bg-teal-500/10',
 tags: ['NGO', 'Trust', 'Charity', '80G', '12A', 'DARPAN', 'CSR']
 },
 {
 slug: 'contractor-builder',
 name: t.templatesPage.contractorName,
 category: 'Business',
 badge: t.templatesPage.contractorBadge,
 description: t.templatesPage.contractorDesc,
 href: '/templates/contractor-builder',
 generatorHref: '/tools/letterpad-generator?template=contractor-builder',
 icon: HardHat,
 accentColor: '#b45309',
 bgGlow: 'bg-amber-500/10',
 tags: ['Contractor', 'Civil Works', 'PWD', 'Builder', 'Tender', 'Infra']
 },
 {
 slug: 'housing-society',
 name: t.templatesPage.housingName,
 category: 'Public',
 badge: t.templatesPage.housingBadge,
 description: t.templatesPage.housingDesc,
 href: '/templates/housing-society',
 generatorHref: '/tools/letterpad-generator?template=housing-society',
 icon: Building,
 accentColor: '#2563eb',
 bgGlow: 'bg-blue-500/10',
 tags: ['Housing Society', 'CHS', 'RWA', 'Apartment', 'Society NOC']
 },
 {
 slug: 'freelancer',
 name: t.templatesPage.freelancerName,
 category: 'Business',
 badge: t.templatesPage.freelancerBadge,
 description: t.templatesPage.freelancerDesc,
 href: '/templates/freelancer',
 generatorHref: '/tools/letterpad-generator?template=freelancer',
 icon: Code2,
 accentColor: '#7c3aed',
 bgGlow: 'bg-violet-500/10',
 tags: ['Freelancer', 'Consultant', 'Software', 'Designer', 'Remote', 'Invoice']
 }
 ], [t]);

 const filteredTemplates = useMemo(() => {
 return ALL_GALLERY_TEMPLATES.filter((tpl) => {
 const matchesSearch = 
 tpl.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
 tpl.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
 tpl.badge.toLowerCase().includes(searchQuery.toLowerCase()) ||
 tpl.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()));

 const matchesCategory = selectedCategory === "All" || tpl.category === selectedCategory;

 return matchesSearch && matchesCategory;
 });
 }, [searchQuery, selectedCategory, ALL_GALLERY_TEMPLATES]);

 return (
 <main className="min-h-screen bg-[#faf8f3] dark:bg-[#0a0d13] text-slate-900 dark:text-white pt-28 pb-20">
 <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

 {/* Header */}
 <div className="text-center max-w-2xl mx-auto mb-10">
 <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-orange mb-2">{t.templatesPage.eyebrow}</p>
 <h1 className="font-heading font-extrabold text-4xl sm:text-5xl tracking-tight mb-4">{t.listing.templatesTitle}</h1>
 <p className="text-slate-600 dark:text-white/50 leading-relaxed">
 {t.listing.templatesSub}
 </p>
 </div>

 {/* In-article Ad Slot */}
 {adsEnabled && <AdSlot slotKey="gallery-top" label="Sponsored Content" />}

 {/* Search & Filter */}
 <div className="mb-10 max-w-2xl mx-auto">
 <div className="relative mb-4">
 <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
 <input
 type="text"
 value={searchQuery}
 onChange={(e) => setSearchQuery(e.target.value)}
 placeholder={t.templatesPage.searchPlaceholder}
 className="w-full pl-12 pr-4 py-3.5 rounded-2xl bg-white dark:bg-[#11161f] border border-slate-200 dark:border-white/10 text-sm placeholder-slate-400 dark:placeholder-white/30 focus:outline-none focus:border-brand-orange shadow-sm transition-colors"
 />
 </div>
 <div className="flex flex-wrap justify-center gap-2">
 {CATEGORIES.map((cat) => (
 <button
 key={cat.value}
 onClick={() => setSelectedCategory(cat.value)}
 className={`px-4 py-2 rounded-full text-xs font-bold border transition-all ${
 selectedCategory === cat.value
 ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
 : 'bg-white dark:bg-white/5 text-slate-600 dark:text-white/60 border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/25'
 }`}
 >
 {cat.label}
 </button>
 ))}
 </div>
 </div>

 {/* Cards */}
 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
 {filteredTemplates.map((tpl) => {
 const Icon = tpl.icon;
 return (
 <div
 key={tpl.slug}
 className="group rounded-2xl bg-white dark:bg-[#11161f] border border-slate-200 dark:border-white/10 hover:border-brand-orange/40 hover:shadow-[0_20px_50px_-20px_rgba(232,118,43,0.35)] hover:-translate-y-1 transition-all flex flex-col overflow-hidden"
 >
 <div className="p-6 pb-0 flex items-start justify-between">
 <div
 className="w-12 h-12 rounded-2xl flex items-center justify-center"
 style={{ backgroundColor: `${tpl.accentColor}18` }}
 >
 <Icon className="w-6 h-6" style={{ color: tpl.accentColor }} />
 </div>
 <span
 className="text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider"
 style={{ color: tpl.accentColor, backgroundColor: `${tpl.accentColor}14` }}
 >
 {tpl.badge}
 </span>
 </div>
 <div className="p-6 pt-4 flex-1 flex flex-col">
 <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-white/60 mb-1">{tpl.category}</p>
 <h3 className="font-heading font-bold text-lg mb-2 group-hover:text-brand-orange transition-colors">{tpl.name}</h3>
 <p className="text-[13px] text-slate-600 dark:text-white/50 leading-relaxed line-clamp-2 mb-4">{tpl.description}</p>
 <div className="flex flex-wrap gap-1.5 mb-5">
 {tpl.tags.slice(0, 3).map((tag, idx) => (
 <span key={idx} className="text-[10px] font-medium text-slate-500 dark:text-white/60 bg-slate-100 dark:bg-white/5 px-2 py-0.5 rounded-md">#{tag}</span>
 ))}
 </div>
 <div className="mt-auto pt-4 border-t border-slate-100 dark:border-white/10 flex gap-2.5">
 <Link
 href={tpl.href}
 className="flex-1 py-2.5 rounded-xl text-[13px] font-bold text-center border border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/25 transition-colors"
 >
 {t.templatesPage.viewFormat}
 </Link>
 <Link
 href={tpl.generatorHref}
 className="flex-1 py-2.5 rounded-xl text-[13px] font-bold text-center bg-brand-orange text-white hover:brightness-95 transition-all inline-flex items-center justify-center gap-1.5"
 >
 <Sparkles className="w-3.5 h-3.5" /> {t.templatesPage.useIt}
 </Link>
 </div>
 </div>
 </div>
 );
 })}
 </div>

 {/* Empty State */}
 {filteredTemplates.length === 0 && (
 <div className="text-center py-16 px-8 rounded-3xl bg-white dark:bg-[#11161f] border border-slate-200 dark:border-white/10">
 <p className="text-slate-600 dark:text-white/50 text-sm mb-4">{t.templatesPage.noMatch} &ldquo;{searchQuery}&rdquo;.</p>
 <button
 onClick={() => { setSearchQuery(""); setSelectedCategory("All"); }}
 className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold"
 >
 {t.templatesPage.resetFilters}
 </button>
 </div>
 )}

 {/* Bottom strip */}
 <div className="mt-16 grid sm:grid-cols-3 gap-5">
 {[
 { title: t.templatesPage.strip1Title, desc: t.templatesPage.strip1Desc },
 { title: t.templatesPage.strip2Title, desc: t.templatesPage.strip2Desc },
 { title: t.templatesPage.strip3Title, desc: t.templatesPage.strip3Desc },
 ].map((b) => (
 <div key={b.title} className="p-6 rounded-2xl bg-white dark:bg-[#11161f] border border-slate-200 dark:border-white/10">
 <CheckCircle2 className="w-5 h-5 text-emerald-600 mb-3" />
 <h4 className="font-bold text-sm mb-1.5">{b.title}</h4>
 <p className="text-xs text-slate-600 dark:text-white/50 leading-relaxed">{b.desc}</p>
 </div>
 ))}
 </div>

 {/* Request CTA */}
 <div className="mt-8 p-8 sm:p-10 rounded-[2rem] bg-slate-900 dark:bg-white text-center relative overflow-hidden">
 <div className="absolute -top-20 -right-20 w-64 h-64 bg-brand-orange/20 rounded-full blur-3xl" aria-hidden />
 <div className="relative">
 <h3 className="font-heading font-bold text-2xl text-white dark:text-slate-900 mb-2">{t.templatesPage.ctaTitle}</h3>
 <p className="text-sm text-white/60 dark:text-slate-600 max-w-md mx-auto mb-6">{t.templatesPage.ctaText}</p>
 <a
 href="/contact"
 className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-bold hover:scale-[1.03] transition-transform"
 >
 {t.templatesPage.ctaBtn} <ArrowRight className="w-4 h-4" />
 </a>
 </div>
 </div>

 </div>
 </main>
 );
}
