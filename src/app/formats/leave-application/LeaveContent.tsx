// ─────────────────────────────────────────────
// app/formats/leave-application/LeaveContent.tsx
// ─────────────────────────────────────────────
// Client component holding the leave-application guide
// page's translated content. The page itself stays a
// server component so it can keep its `metadata` export;
// only this content needs the site-language hook.
//
// NOTE (emphasis loss): guideP2 is a plain string in the
// dictionary, so the original's inline <strong> emphasis
// has no split point and renders as plain text.
"use client";

import React from 'react';
import Link from 'next/link';
import { Calendar, ArrowRight, CheckCircle2, UserCheck, FileText, Sparkles, Layers } from 'lucide-react';
import ShareButtons from '@/components/seo/ShareButtons';
import FaqAccordion, { FaqItem } from '@/components/seo/FaqAccordion';
import AdSlot from '@/components/AdSlot';
import { useSiteLang } from '@/lib/site-i18n/context';

export default function LeaveContent() {
 const { t } = useSiteLang();
 const s = t.formatLeave;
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
  { question: s.faq9Q, answer: s.faq9A },
  { question: s.faq10Q, answer: s.faq10A },
  { question: s.faq11Q, answer: s.faq11A },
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
 <div className="absolute top-10 left-1/2 -translate-x-1/2 w-[750px] h-[450px] bg-emerald-500/10 blur-[150px] rounded-full"></div>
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
 <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 text-xs font-semibold uppercase tracking-wider mb-4">
 <Calendar className="w-3.5 h-3.5" />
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
 href="/tools/letterpad-generator?preset=personal&sub=Application%20for%20Sanction%20of%20Earned%20Leave%20(EL)&tpl=A"
 className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 text-slate-900 dark:text-white font-semibold text-base shadow-[0_10px_30px_rgba(16,185,129,0.25)] hover:shadow-[0_15px_40px_rgba(16,185,129,0.35)] hover:-translate-y-0.5 transition-all"
 >
 <Sparkles className="w-5 h-5" />
 {s.primaryBtn}
 <ArrowRight className="w-4 h-4" />
 </Link>

 <Link
 href="/formats"
 className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white dark:bg-[#0f131d] hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-white/80 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-white/10 text-sm font-medium transition-all"
 >
 <Layers className="w-4 h-4" />
 {t.detailShared.allFormatsBtn}
 </Link>
 </div>
 </div>

 {/* In-article Ad Slot */}
 {adsEnabled && <AdSlot slotKey="content-top" label="Sponsored Content" />}

 {/* Core Guide Content (300-500 words) */}
 <article className="prose prose max-w-none space-y-8 my-10 text-slate-700 dark:text-white/80 leading-relaxed">

 <section className="space-y-4">
 <h2 className="text-2xl font-heading font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
 <UserCheck className="w-6 h-6 text-emerald-400" />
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
 <div key={idx} className="p-4 rounded-xl bg-white dark:bg-[#0f131d] border border-slate-200 dark:border-white/10 flex items-start gap-3">
 <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" />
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
 <FileText className="w-5 h-5 text-emerald-400" />
 {s.sampleTitle}
 </h3>
 <div className="p-6 rounded-2xl bg-white dark:bg-[#0f131d] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-white/90 text-sm leading-relaxed shadow-inner font-serif">
 <div className="flex justify-between text-xs text-slate-600 dark:text-white/60 mb-4 font-mono">
 <span>Station: Nagpur</span>
 <span>Date: 23rd September, 2026</span>
 </div>

 <div className="text-xs space-y-1 mb-4">
 <p className="font-bold text-slate-900 dark:text-white">To,</p>
 <p>The Senior Superintendent of Post Offices,</p>
 <p>Nagpur City Division, Nagpur - 440001.</p>
 </div>

 <p className="text-xs font-bold text-slate-900 dark:text-white mb-3">
 Subject: Application for Sanction of 05 Days Earned Leave (EL) on Private Affairs — Regarding.
 </p>

 <div className="text-xs space-y-2 text-slate-700 dark:text-white/80 font-sans leading-relaxed">
 <p>Respected Sir,</p>
 <p>
 1. I have the honor to submit that due to urgent domestic affairs at my native place, I am unable to attend official duties from <strong>28th September 2026 to 02nd October 2026 (05 days)</strong> with permission to prefix Sunday (27th Sept) and suffix National Holiday (2nd Oct).
 </p>
 <p>
 2. I also request kind permission to leave the headquarters during the said period. My contact address during leave will be: <em>At/Post: [Native Place], Dist: [District] (Mob: 98765 43210)</em>.
 </p>
 <p>
 3. Shri T. S. Rao, Postal Assistant, has kindly agreed to look after my routine branch duties during my absence.
 </p>
 </div>

 <div className="text-right text-xs pt-6 space-y-1">
 <p className="font-bold text-slate-900 dark:text-white">Yours faithfully,</p>
 <p className="text-slate-700 dark:text-white/80">[Signature]</p>
 <p className="text-slate-600 dark:text-white/70">Name: Suresh P. Jadhav</p>
 <p className="text-slate-600 dark:text-white/60">Designation: Postal Assistant, Estt. Branch</p>
 <p className="text-slate-600 dark:text-white/60">Employee ID: 00000</p>
 </div>
 </div>
 </section>

 </article>

 {/* Social Share Bar */}
 <ShareButtons
 title="Leave Application Format & Maker - Swalekhani"
 description="Draft official leave letters (CL, EL, Medical) in seconds."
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
 <div className="mt-14 p-8 sm:p-10 rounded-3xl bg-gradient-to-br from-emerald-500/15 via-white/[0.02] to-cyan-500/10 border border-slate-200 dark:border-white/10 text-center">
 <h3 className="text-2xl sm:text-3xl font-heading font-bold text-slate-900 dark:text-white mb-3">
 {s.ctaTitle}
 </h3>
 <p className="text-sm sm:text-base text-slate-600 dark:text-white/60 max-w-xl mx-auto mb-6">
 {s.ctaText}
 </p>
 <Link
 href="/tools/letterpad-generator?preset=personal&sub=Application%20for%20Sanction%20of%20Earned%20Leave%20(EL)&tpl=A"
 className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl bg-white text-black font-semibold hover:bg-white/90 hover:scale-105 transition-all shadow-[0_0_25px_rgba(255,255,255,0.2)]"
 >
 <Sparkles className="w-4 h-4 text-emerald-500" />
 <span>{s.ctaBtn}</span>
 </Link>
 </div>

 </div>
 </main>
 );
}
