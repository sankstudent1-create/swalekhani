// ─────────────────────────────────────────────
// app/formats/complaint-letter/ComplaintContent.tsx
// ─────────────────────────────────────────────
// Client component holding the complaint-letter guide
// page's translated content. The page itself stays a
// server component so it can keep its `metadata` export;
// only this content needs the site-language hook.
//
// NOTE (emphasis loss): guideP1/guideP2 are plain strings
// in the dictionary, so the originals' inline <strong>
// emphasis has no split point and renders as plain text.
"use client";

import React from 'react';
import Link from 'next/link';
import { Megaphone, ArrowRight, CheckCircle2, FileText, Sparkles, Layers, PenLine } from 'lucide-react';
import ShareButtons from '@/components/seo/ShareButtons';
import FaqAccordion, { FaqItem } from '@/components/seo/FaqAccordion';
import AdSlot from '@/components/AdSlot';
import { useSiteLang } from '@/lib/site-i18n/context';

export default function ComplaintContent() {
 const { t } = useSiteLang();
 const s = t.formatComplaint;
 const adsEnabled = process.env.NEXT_PUBLIC_ADS_ENABLED === "true";

 const FAQ_ITEMS: FaqItem[] = [
  { question: s.faq1Q, answer: s.faq1A },
  { question: s.faq2Q, answer: s.faq2A },
  { question: s.faq3Q, answer: s.faq3A },
  { question: s.faq4Q, answer: s.faq4A },
  { question: s.faq5Q, answer: s.faq5A },
  { question: s.faq6Q, answer: s.faq6A },
  { question: s.faq7Q, answer: s.faq7A },
  { question: s.faq8Q, answer: s.faq8A },
 ];

 const CHECKLIST = [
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
 <div className="absolute top-10 left-1/2 -translate-x-1/2 w-[750px] h-[450px] bg-orange-500/10 blur-[150px] rounded-full"></div>
 </div>

 <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
 {/* Breadcrumb */}
 <nav className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-white/60 mb-6">
 <Link href="/" className="hover:text-slate-900 dark:hover:text-white transition-colors">{t.detailShared.breadcrumbHome}</Link>
 <span>/</span>
 <Link href="/formats" className="hover:text-slate-900 dark:hover:text-white transition-colors">{t.detailShared.breadcrumbFormats}</Link>
 <span>/</span>
 <span className="text-slate-700 dark:text-white/80">{s.breadcrumbCurrent}</span>
 </nav>

 {/* Hero Header */}
 <div className="mb-10">
 <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-orange-500/10 border border-orange-500/25 text-orange-700 text-xs font-semibold uppercase tracking-wider mb-4">
 <Megaphone className="w-3.5 h-3.5" />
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
 href="/tools/letterpad-generator?preset=complaint&sub=Complaint%20Regarding%20Defective%20Product%20/%20Deficient%20Service&tpl=B"
 className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-xl bg-gradient-to-r from-orange-500 via-amber-500 to-yellow-500 text-white font-semibold text-base shadow-[0_10px_30px_rgba(249,115,22,0.25)] hover:shadow-[0_15px_40px_rgba(249,115,22,0.35)] hover:-translate-y-0.5 transition-all"
 >
 <Sparkles className="w-5 h-5" />
 {s.primaryBtn}
 <ArrowRight className="w-4 h-4" />
 </Link>

 <Link
 href="/formats"
 className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white dark:bg-[#0f131d] hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-white/80 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-white/10 text-sm font-medium transition-all"
 >
 <Layers className="w-4 h-4" />
 {t.detailShared.allFormatsBtn}
 </Link>
 </div>
 </div>

 {/* In-article Ad Slot */}
 {adsEnabled && <AdSlot slotKey="content-top" label="Sponsored Content" />}

 {/* Core Guide Content */}
 <article className="prose max-w-none space-y-8 my-10 text-slate-700 dark:text-white/80 leading-relaxed">

 <section className="space-y-4">
 <h2 className="text-2xl font-heading font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
 <PenLine className="w-6 h-6 text-orange-500" />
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
 {CHECKLIST.map((item, idx) => (
 <div key={idx} className="p-4 rounded-xl bg-white dark:bg-[#0f131d] border border-slate-200 dark:border-white/10 flex items-start gap-3 shadow-sm">
 <CheckCircle2 className="w-5 h-5 text-orange-500 flex-shrink-0 mt-0.5" />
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
 <FileText className="w-5 h-5 text-orange-500" />
 {s.sampleTitle}
 </h3>
 <div className="p-6 rounded-2xl bg-white dark:bg-[#0f131d] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-white/90 text-sm leading-relaxed shadow-sm font-serif">
 <div className="flex justify-between text-xs text-slate-600 dark:text-white/60 mb-4 font-mono">
 <span>Date: 7th October, 2026</span>
 <span>Place: Pune</span>
 </div>

 <div className="text-xs space-y-1 mb-4">
 <p className="font-bold text-slate-900 dark:text-white">To,</p>
 <p>The Customer Service Manager,</p>
 <p>VoltEdge Home Appliances Pvt. Ltd.,</p>
 <p>Plot 42, MIDC Industrial Area, Chakan, Pune - 410501.</p>
 </div>

 <p className="text-xs font-bold text-slate-900 dark:text-white mb-3">
 Subject: Complaint regarding defective 1.5-ton split air conditioner (Invoice No. VE/2026/XXXXX) — request for replacement.
 </p>

 <div className="text-xs space-y-2 text-slate-700 dark:text-white/80 font-sans leading-relaxed">
 <p>Respected Sir / Madam,</p>
 <p>I purchased a 1.5-ton split air conditioner (Model: VE-CoolPro 18K, Serial No. SNXXXXXXXX) from your authorised dealer, Shree Electronics, Pune, on 14th August 2026 vide Invoice No. VE/2026/XXXXX for ₹38,500. The unit carries a 5-year comprehensive warranty.</p>
 <p>Within three weeks of installation, the unit stopped cooling and began leaking water indoors. Your service engineer visited on 20th September 2026 (Service Ticket No. ST-XXXXX) and confirmed a manufacturing defect in the cooling coil, assuring replacement within 10 days. No replacement has been provided to date despite two follow-up calls.</p>
 <p>I request a <strong>complete replacement of the unit within 10 days</strong> of receiving this letter. Copies of the invoice, warranty card, and service ticket are enclosed. If the matter is not resolved, I shall be constrained to approach the District Consumer Disputes Redressal Commission.</p>
 </div>

 <div className="text-right text-xs pt-6 space-y-1">
 <p className="font-bold text-slate-900 dark:text-white">Yours faithfully,</p>
 <p className="text-slate-700 dark:text-white/80">[Signature]</p>
 <p className="text-slate-600 dark:text-white/70">Name: Rahul Desai</p>
 <p className="text-slate-600 dark:text-white/60">Address: Flat 101, Green Residency, Baner, Pune - 411045</p>
 <p className="text-slate-600 dark:text-white/60">Mobile: +91-98765 43210</p>
 </div>
 </div>
 </section>

 </article>

 {/* Social Share Bar */}
 <ShareButtons
 title="Complaint Letter Format & Maker - Swalekhani"
 description="Draft firm, professional complaint letters for products and services in seconds."
 />

 {/* In-article Ad Slot */}
 {adsEnabled && <AdSlot slotKey="content-mid" label="Advertisement" />}

 {/* FAQ Section */}
 <FaqAccordion
 items={FAQ_ITEMS}
 title={s.faqTitle}
 subtitle={s.faqSub}
 />

 {/* Bottom CTA Card */}
 <div className="mt-14 p-8 sm:p-10 rounded-3xl bg-gradient-to-br from-orange-500/15 via-white to-amber-500/10 border border-slate-200 dark:border-white/10 text-center">
 <h3 className="text-2xl sm:text-3xl font-heading font-bold text-slate-900 dark:text-white mb-3">
 {s.ctaTitle}
 </h3>
 <p className="text-sm sm:text-base text-slate-600 dark:text-white/60 max-w-xl mx-auto mb-6">
 {s.ctaText}
 </p>
 <Link
 href="/tools/letterpad-generator?preset=complaint&sub=Complaint%20Regarding%20Defective%20Product%20/%20Deficient%20Service&tpl=B"
 className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold hover:bg-slate-800 hover:scale-105 transition-all shadow-lg"
 >
 <Sparkles className="w-4 h-4 text-orange-400" />
 <span>{s.ctaBtn}</span>
 </Link>
 </div>

 </div>
 </main>
 );
}
