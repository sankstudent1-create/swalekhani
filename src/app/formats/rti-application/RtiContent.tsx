// ─────────────────────────────────────────────
// app/formats/rti-application/RtiContent.tsx
// ─────────────────────────────────────────────
// Client component holding the RTI guide page's translated
// content. The page itself stays a server component so it
// can keep its `metadata` export; only this content needs
// the site-language hook.
//
// NOTE (emphasis loss): guideP1/guideP2 are plain strings
// in the dictionary, so the originals' inline <strong>
// emphasis has no split point and renders as plain text.
"use client";

import React from 'react';
import Link from 'next/link';
import { Scale, ArrowRight, CheckCircle2, FileSearch, FileText, Sparkles, Layers } from 'lucide-react';
import ShareButtons from '@/components/seo/ShareButtons';
import FaqAccordion, { FaqItem } from '@/components/seo/FaqAccordion';
import AdSlot from '@/components/AdSlot';
import { useSiteLang } from '@/lib/site-i18n/context';

export default function RtiContent() {
 const { t } = useSiteLang();
 const s = t.formatRti;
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
 <div className="absolute top-10 left-1/2 -translate-x-1/2 w-[750px] h-[450px] bg-cyan-500/10 blur-[150px] rounded-full"></div>
 </div>

 <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
 {/* Breadcrumb */}
 <nav className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-white/60 mb-6">
 <Link href="/" className="hover:text-slate-900 dark:hover:text-white transition-colors">{t.detailShared.breadcrumbHome}</Link>
 <span>/</span>
 <Link href="/tools" className="hover:text-slate-900 dark:hover:text-white transition-colors">{t.detailShared.breadcrumbFormats}</Link>
 <span>/</span>
 <span className="text-slate-700 dark:text-white/80">{s.breadcrumbCurrent}</span>
 </nav>

 {/* Hero Header */}
 <div className="mb-10">
 <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/25 text-cyan-700 text-xs font-semibold uppercase tracking-wider mb-4">
 <Scale className="w-3.5 h-3.5" />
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
 href="/tools/letterpad-generator?preset=rti&sub=Application%20Seeking%20Information%20Under%20Section%206(1)%20of%20RTI%20Act,%202005&tpl=A"
 className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-500 text-slate-900 dark:text-white font-semibold text-base shadow-[0_10px_30px_rgba(6,182,212,0.25)] hover:shadow-[0_15px_40px_rgba(6,182,212,0.35)] hover:-translate-y-0.5 transition-all"
 >
 <Sparkles className="w-5 h-5" />
 {s.primaryBtn}
 <ArrowRight className="w-4 h-4" />
 </Link>

 <Link
 href="/tools"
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
 <FileSearch className="w-6 h-6 text-cyan-400" />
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
 <CheckCircle2 className="w-5 h-5 text-cyan-400 flex-shrink-0 mt-0.5" />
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
 <FileText className="w-5 h-5 text-cyan-400" />
 {s.sampleTitle}
 </h3>
 <div className="p-6 rounded-2xl bg-white dark:bg-[#0f131d] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-white/90 text-sm leading-relaxed shadow-inner font-serif">
 <div className="text-center border-b border-slate-200 dark:border-white/10 pb-3 mb-4">
 <h4 className="text-base font-bold text-slate-900 dark:text-white tracking-wide">APPLICATION UNDER SECTION 6(1) OF THE RTI ACT, 2005</h4>
 <p className="text-xs text-slate-600 dark:text-white/60">सूचना का अधिकार अधिनियम, 2005 की धारा 6(1) के तहत आवेदन</p>
 </div>

 <div className="flex justify-between text-xs text-slate-600 dark:text-white/60 mb-4 font-mono">
 <span>Date: 23rd September, 2026</span>
 <span>Place: New Delhi</span>
 </div>

 <div className="text-xs space-y-1 mb-4">
 <p className="font-bold text-slate-900 dark:text-white">To,</p>
 <p>The Central Public Information Officer (CPIO),</p>
 <p>Staff Selection Commission (Northern Region),</p>
 <p>Block No. 12, CGO Complex, Lodhi Road, New Delhi - 110003.</p>
 </div>

 <p className="text-xs font-bold text-slate-900 dark:text-white mb-3">
 Subject: Request for Information under Section 6(1) of RTI Act, 2005 regarding CGL Examination 2025.
 </p>

 <div className="text-xs space-y-2 text-slate-700 dark:text-white/80 font-sans leading-relaxed">
 <p>Respected Sir / Madam,</p>
 <p>I, the undersigned, am a citizen of India. Please provide the following information under the RTI Act, 2005:</p>
 <ol className="list-decimal pl-5 space-y-1">
 <li>Certified copy of my evaluated Tier-II answer sheets for Roll No. XXXXXXXXXX.</li>
 <li>Category-wise cut-off marks for final selection under UR and OBC categories.</li>
 <li>Total number of vacancies reported and filled in the final result.</li>
 </ol>
 <p className="pt-2">
 <strong>Fee Details:</strong> An Indian Postal Order (IPO) of ₹10 (IPO No: XX XXXXXX) is attached herewith towards the statutory application fee.
 </p>
 </div>

 <div className="text-right text-xs pt-6 space-y-1">
 <p className="font-bold text-slate-900 dark:text-white">Yours faithfully,</p>
 <p className="text-slate-700 dark:text-white/80">[Applicant's Signature]</p>
 <p className="text-slate-600 dark:text-white/70">Name: Aditya Rao</p>
 <p className="text-slate-600 dark:text-white/60">Address: Flat 101, Sunrise Apartments, New Delhi - 110001</p>
 <p className="text-slate-600 dark:text-white/60">Mobile: +91-98765 43210</p>
 </div>
 </div>
 </section>

 </article>

 {/* Social Share Bar */}
 <ShareButtons
 title="RTI Application Format & Maker - Swalekhani"
 description="Draft legally sound RTI applications under Section 6(1) in seconds."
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
 <div className="mt-14 p-8 sm:p-10 rounded-3xl bg-gradient-to-br from-cyan-500/15 via-white/[0.02] to-blue-500/10 border border-slate-200 dark:border-white/10 text-center">
 <h3 className="text-2xl sm:text-3xl font-heading font-bold text-slate-900 dark:text-white mb-3">
 {s.ctaTitle}
 </h3>
 <p className="text-sm sm:text-base text-slate-600 dark:text-white/60 max-w-xl mx-auto mb-6">
 {s.ctaText}
 </p>
 <Link
 href="/tools/letterpad-generator?preset=rti&sub=Application%20Seeking%20Information%20Under%20Section%206(1)%20of%20RTI%20Act,%202005&tpl=A"
 className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl bg-white text-black font-semibold hover:bg-white/90 hover:scale-105 transition-all shadow-[0_0_25px_rgba(255,255,255,0.2)]"
 >
 <Sparkles className="w-4 h-4 text-cyan-500" />
 <span>{s.ctaBtn}</span>
 </Link>
 </div>

 </div>
 </main>
 );
}
