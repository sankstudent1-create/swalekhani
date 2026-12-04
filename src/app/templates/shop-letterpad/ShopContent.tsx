// ─────────────────────────────────────────────
// app/templates/shop-letterpad/ShopContent.tsx
// ─────────────────────────────────────────────
// Client component holding the shop letterpad page's
// translated content. The page itself stays a server
// component so it can keep its `metadata` export; only
// this content needs the site-language hook.
//
// NOTE: guide paragraphs render as plain text — the
// dictionary holds them as plain strings, so the
// originals' inline <strong> emphasis has no split
// point and is intentionally not reproduced here.
// Sample letter bodies stay English by design.
"use client";

import React from 'react';
import Link from 'next/link';
import { Store, ArrowRight, CheckCircle2, ShoppingBag, FileText, Sparkles, Layers } from 'lucide-react';
import ShareButtons from '@/components/seo/ShareButtons';
import FaqAccordion, { FaqItem } from '@/components/seo/FaqAccordion';
import AdSlot from '@/components/AdSlot';
import { useSiteLang } from '@/lib/site-i18n/context';

export default function ShopContent() {
 const { t } = useSiteLang();
 const s = t.templateShop;
 const d = t.detailShared;
 const adsEnabled = process.env.NEXT_PUBLIC_ADS_ENABLED === "true";

 const faqItems: FaqItem[] = [
 { question: s.faq1Q, answer: s.faq1A },
 { question: s.faq2Q, answer: s.faq2A },
 { question: s.faq3Q, answer: s.faq3A },
 { question: s.faq4Q, answer: s.faq4A },
 { question: s.faq5Q, answer: s.faq5A },
 { question: s.faq6Q, answer: s.faq6A },
 { question: s.faq7Q, answer: s.faq7A },
 { question: s.faq8Q, answer: s.faq8A },
 { question: s.faq9Q, answer: s.faq9A },
 { question: s.faq10Q, answer: s.faq10A },
 ];

 const checklist = [
 { title: s.check1Title, desc: s.check1Desc },
 { title: s.check2Title, desc: s.check2Desc },
 { title: s.check3Title, desc: s.check3Desc },
 { title: s.check4Title, desc: s.check4Desc },
 { title: s.check5Title, desc: s.check5Desc },
 { title: s.check6Title, desc: s.check6Desc },
 ];

 return (
 <main className="min-h-screen bg-[#faf8f3] dark:bg-[#0a0d13] text-slate-900 dark:text-white pt-24 pb-20 selection:bg-brand-pink/30">
 {/* Background Glow */}
 <div className="fixed inset-0 pointer-events-none z-0">
 <div className="absolute top-10 left-1/2 -translate-x-1/2 w-[750px] h-[450px] bg-amber-500/10 blur-[150px] rounded-full"></div>
 </div>

 <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
 {/* Breadcrumb */}
 <nav className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-white/60 mb-6">
 <Link href="/" className="hover:text-slate-900 dark:hover:text-white transition-colors">{d.breadcrumbHome}</Link>
 <span>/</span>
 <Link href="/templates" className="hover:text-slate-900 dark:hover:text-white transition-colors">{d.breadcrumbTemplates}</Link>
 <span>/</span>
 <span className="text-slate-700 dark:text-white/80">{s.breadcrumbCurrent}</span>
 </nav>

 {/* Hero Header */}
 <div className="mb-10">
 <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-700 text-xs font-semibold uppercase tracking-wider mb-4">
 <Store className="w-3.5 h-3.5" />
 <span>{s.badge}</span>
 </div>

 <h1 className="text-3xl sm:text-4xl lg:text-5xl font-heading font-bold text-slate-900 dark:text-white tracking-tight mb-4 leading-tight">
 {s.h1}
 </h1>

 <p className="text-base sm:text-lg text-slate-600 dark:text-white/70 leading-relaxed">
 {s.intro}
 </p>

 {/* Main Action Bar */}
 <div className="mt-8 flex flex-wrap items-center gap-4">
 <Link
 href="/tools/letterpad-generator?preset=shop&tpl=A"
 className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-slate-900 dark:text-white font-semibold text-base shadow-[0_10px_30px_rgba(245,158,11,0.25)] hover:shadow-[0_15px_40px_rgba(245,158,11,0.35)] hover:-translate-y-0.5 transition-all"
 >
 <Sparkles className="w-5 h-5" />
 {s.primaryBtn}
 <ArrowRight className="w-4 h-4" />
 </Link>

 <Link
 href="/templates"
 className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white dark:bg-[#0f131d] hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-white/80 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-white/10 text-sm font-medium transition-all"
 >
 <Layers className="w-4 h-4" />
 {s.secondaryBtn}
 </Link>
 </div>
 </div>

 {/* In-article Ad Slot */}
 {adsEnabled && <AdSlot slotKey="content-top" label="Sponsored Content" />}

 {/* Core Guide Content (300-500 words) */}
 <article className="prose prose max-w-none space-y-8 my-10 text-slate-700 dark:text-white/80 leading-relaxed">

 <section className="space-y-4">
 <h2 className="text-2xl font-heading font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
 <ShoppingBag className="w-6 h-6 text-amber-400" />
 {s.guideH2}
 </h2>
 <p>
 {s.guideP1}
 </p>
 <p>
 {s.guideP2}
 </p>
 </section>

 {/* Key Checklist */}
 <section className="space-y-4">
 <h3 className="text-xl font-heading font-semibold text-slate-900 dark:text-white">
 {s.checklistTitle}
 </h3>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 not-prose">
 {checklist.map((item, idx) => (
 <div key={idx} className="p-4 rounded-xl bg-white dark:bg-[#0f131d] border border-slate-200 dark:border-white/10 flex items-start gap-3">
 <CheckCircle2 className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
 <div>
 <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{item.title}</h4>
 <p className="text-xs text-slate-600 dark:text-white/60 mt-0.5">{item.desc}</p>
 </div>
 </div>
 ))}
 </div>
 </section>

 {/* Formatted Sample */}
 <section className="space-y-4">
 <h3 className="text-xl font-heading font-semibold text-slate-900 dark:text-white flex items-center gap-2">
 <FileText className="w-5 h-5 text-amber-400" />
 {s.sampleTitle}
 </h3>
 <div className="p-6 rounded-2xl bg-white dark:bg-[#0f131d] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-white/90 text-sm leading-relaxed shadow-inner font-sans">
 <div className="text-center border-b border-slate-200 dark:border-white/10 pb-4 mb-4">
 <p className="text-xs text-amber-700 font-mono tracking-widest">|| श्री गणेशाय नमः ||</p>
 <h4 className="text-lg font-bold text-slate-900 dark:text-white tracking-wide">SHREE GANESH COMMERCIAL TRADING CO.</h4>
 <p className="text-xs text-slate-600 dark:text-white/60">Wholesale & Retail Distributors | Electrical & Hardware Supplies</p>
 <p className="text-xs text-slate-600 dark:text-white/60">Shop No. 18, Central Market Yard, Pune - 411002 | GSTIN: 27AAAAA0000A1Z5</p>
 <p className="text-xs text-amber-700/80">Ph: +91-20-4000 0000 | Mob: +91-98765 43210</p>
 </div>

 <div className="flex justify-between text-xs text-slate-600 dark:text-white/60 mb-4 font-mono">
 <span>Ref: SGT/QTN/2026/412</span>
 <span>Date: 23-Sep-2026</span>
 </div>

 <div className="text-xs space-y-1 mb-4">
 <p className="font-semibold text-slate-900 dark:text-white">To: M/s Urban BuildCon Pvt Ltd</p>
 <p>Site Office: Sector 4, Hinjewadi, Pune</p>
 </div>

 <p className="text-xs font-bold text-slate-900 dark:text-white mb-2">
 Subject: Formal Price Quotation for Electrical Conduits & Heavy Wiring Cables
 </p>

 <div className="text-xs space-y-2 text-slate-700 dark:text-white/80">
 <p>Respected Sir,</p>
 <p>With reference to your inquiry dated 20th Sept 2026, we are pleased to submit our most competitive wholesale rates for the required electrical supplies...</p>
 </div>

 <div className="flex justify-between items-end text-xs pt-6">
 <p className="text-slate-500 dark:text-white/60">Terms: 18% GST Extra | Delivery within 48 Hrs</p>
 <div className="text-right">
 <p className="font-semibold text-slate-900 dark:text-white">For Shree Ganesh Commercial Trading Co.</p>
 <p className="text-slate-600 dark:text-white/60">Authorized Proprietor</p>
 </div>
 </div>
 </div>
 </section>

 </article>

 {/* Social Share Bar */}
 <ShareButtons
 title="Shop Letterpad Design & Maker - Swalekhani"
 description="Create commercial shop letterheads with GSTIN in seconds."
 />

 {/* In-article Ad Slot */}
 {adsEnabled && <AdSlot slotKey="content-mid" label="Advertisement" />}

 {/* FAQ Section */}
 <FaqAccordion
 items={faqItems}
 title={s.faqTitle}
 subtitle={s.faqSub}
 />

 {/* Bottom CTA Card */}
 <div className="mt-14 p-8 sm:p-10 rounded-3xl bg-gradient-to-br from-amber-500/15 via-white/[0.02] to-orange-500/10 border border-slate-200 dark:border-white/10 text-center">
 <h3 className="text-2xl sm:text-3xl font-heading font-bold text-slate-900 dark:text-white mb-3">
 {s.ctaTitle}
 </h3>
 <p className="text-sm sm:text-base text-slate-600 dark:text-white/60 max-w-xl mx-auto mb-6">
 {s.ctaText}
 </p>
 <Link
 href="/tools/letterpad-generator?preset=shop&tpl=A"
 className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl bg-white text-black font-semibold hover:bg-white/90 hover:scale-105 transition-all shadow-[0_0_25px_rgba(255,255,255,0.2)]"
 >
 <Sparkles className="w-4 h-4 text-amber-500" />
 <span>{s.ctaBtn}</span>
 </Link>
 </div>

 </div>
 </main>
 );
}
