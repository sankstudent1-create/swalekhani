"use client";

import React, { useState } from 'react';
import { jsonLdStringify } from '@/lib/security/json-ld';
import { useSiteLang } from '@/lib/site-i18n/context';
import Link from 'next/link';
import {
  Sparkles, Scale, Building2, Stethoscope, Calculator, HardHat, Briefcase,
  ArrowRight, CheckCircle2, ShieldCheck, Printer, Zap, Layers,
  HelpCircle, ChevronRight, Copy, Check, FileText, Megaphone, Clock, Award, Send
} from 'lucide-react';
import AdSlot from '@/components/AdSlot';

interface SamplePrompt {
  id: string;
  lang: string;
  category: string;
  title: string;
  prompt: string;
  subject: string;
  preset: string;
  template?: string;
  preview: string;
}

function LetterVisual() {
  return (
    <div className="relative">
      <div className="absolute -inset-4 bg-gradient-to-br from-brand-orange/15 via-transparent to-brand-sky/15 rounded-[2rem] blur-2xl" aria-hidden />
      <div className="relative bg-white dark:bg-[#11161f] rounded-2xl border border-slate-200 dark:border-white/10 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.18)] p-6 sm:p-8 rotate-1 hover:rotate-0 transition-transform duration-500">
        <div className="text-center border-b-2 border-slate-900 dark:border-white pb-4 mb-4">
          <p className="font-heading font-bold text-lg text-slate-900 dark:text-white tracking-wide">VOLTEDGE HOME APPLIANCES</p>
          <p className="text-[10px] text-slate-600 dark:text-white/50 tracking-[0.2em] uppercase mt-1">Private Limited · Pune · Mumbai</p>
        </div>
        <p className="text-[11px] font-semibold text-slate-900 dark:text-white mb-3">Subject: Offer of Employment — Software Engineer.</p>
        <div className="space-y-2" aria-hidden>
          {[92, 100, 88, 96, 70].map((w, i) => (
            <div key={i} className="h-2 rounded-full bg-slate-100 dark:bg-white/10" style={{ width: `${w}%` }} />
          ))}
        </div>
        <div className="flex justify-between items-end mt-6">
          <div className="flex gap-1.5">
            <span className="w-2 h-2 rounded-full bg-brand-orange" />
            <span className="w-2 h-2 rounded-full bg-brand-pink" />
            <span className="w-2 h-2 rounded-full bg-brand-sky" />
          </div>
          <p className="text-[10px] text-slate-500 dark:text-white/60 font-medium">A4 · Vector PDF</p>
        </div>
      </div>
      <div className="absolute -bottom-5 -left-5 bg-white dark:bg-[#11161f] rounded-xl border border-slate-200 dark:border-white/10 shadow-lg px-4 py-3 flex items-center gap-2.5 -rotate-2">
        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
        <div>
          <p className="text-xs font-bold text-slate-900 dark:text-white">PDF exported</p>
          <p className="text-[10px] text-slate-600 dark:text-white/50">No watermark · Print-ready</p>
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  const { t } = useSiteLang();
  const [activePromptIdx, setActivePromptIdx] = useState(0);
  const [copied, setCopied] = useState(false);
  const [customPrompt, setCustomPrompt] = useState('');
  const [showAllPrompts, setShowAllPrompts] = useState(false);

  const SAMPLE_PROMPTS: SamplePrompt[] = [
    {
      id: 'corporate-hr',
      lang: t.prompts.p1Lang,
      category: t.prompts.p1Category,
      title: t.prompts.p1Title,
      prompt: t.prompts.p1Prompt,
      subject: t.prompts.p1Subject,
      preset: 'corporate',
      preview: 'Dear Candidate, We are pleased to offer you the position of Software Engineer at our organisation. Your annual cost-to-company (CTC) will be as per the annexure, with a probation period of six months from your date of joining. Please confirm your acceptance by signing and returning a copy of this letter.'
    },
    {
      id: 'client-complaint',
      lang: t.prompts.p2Lang,
      category: t.prompts.p2Category,
      title: t.prompts.p2Title,
      prompt: t.prompts.p2Prompt,
      subject: t.prompts.p2Subject,
      preset: 'complaint',
      preview: 'Dear Sir/Madam, I am writing to bring to your attention that the appliance delivered to my address on the above date stopped working within three days of installation. As the product is under warranty, I request an immediate replacement or a full refund of the purchase amount.'
    },
    {
      id: 'vendor-payment',
      lang: t.prompts.p3Lang,
      category: t.prompts.p3Category,
      title: t.prompts.p3Title,
      prompt: t.prompts.p3Prompt,
      subject: t.prompts.p3Subject,
      preset: 'corporate',
      preview: 'Dear Sir/Madam, This is to follow up on our invoice No. 4821 dated last month, which remains unpaid despite two earlier reminders. We request you to release the outstanding payment within seven working days to avoid any disruption in ongoing supplies.'
    },
    {
      id: 'legal-notice',
      lang: t.prompts.p4Lang,
      category: t.prompts.p4Category,
      title: t.prompts.p4Title,
      prompt: t.prompts.p4Prompt,
      subject: t.prompts.p4Subject,
      preset: 'legal',
      template: 'advocate',
      preview: 'Under instructions from and on behalf of my client, I hereby serve upon you this formal legal notice calling upon you to make payment of the cheque amount within 15 days of receipt of this notice, failing which criminal proceedings will be instituted.'
    },
  ];

  const TEMPLATE_CARDS = [
    {
      name: t.templateCards.corporateName,
      desc: t.templateCards.corporateDesc,
      href: '/tools/letterpad-generator?preset=corporate&tpl=A',
      Icon: Building2,
    },
    {
      name: t.templateCards.advocateName,
      desc: t.templateCards.advocateDesc,
      href: '/tools/letterpad-generator?template=advocate',
      Icon: Scale,
    },
    {
      name: t.templateCards.clinicName,
      desc: t.templateCards.clinicDesc,
      href: '/tools/letterpad-generator?template=clinic',
      Icon: Stethoscope,
    },
    {
      name: t.templateCards.caName,
      desc: t.templateCards.caDesc,
      href: '/tools/letterpad-generator?template=ca-accountant',
      Icon: Calculator,
    },
    {
      name: t.templateCards.contractorName,
      desc: t.templateCards.contractorDesc,
      href: '/tools/letterpad-generator?template=contractor-builder',
      Icon: HardHat,
    },
    {
      name: t.templateCards.freelancerName,
      desc: t.templateCards.freelancerDesc,
      href: '/tools/letterpad-generator?template=freelancer',
      Icon: Briefcase,
    },
  ];

  const FORMAT_CARDS = [
    {
      name: t.formatCards.rtiName,
      desc: t.formatCards.rtiDesc,
      href: '/formats/rti-application',
      Icon: FileText,
    },
    {
      name: t.formatCards.complaintName,
      desc: t.formatCards.complaintDesc,
      href: '/formats/complaint-letter',
      Icon: Megaphone,
    },
    {
      name: t.formatCards.leaveName,
      desc: t.formatCards.leaveDesc,
      href: '/formats/leave-application',
      Icon: Clock,
    },
    {
      name: t.formatCards.officeOrderName,
      desc: t.formatCards.officeOrderDesc,
      href: '/formats/office-order',
      Icon: Award,
    },
  ];

  const FAQS = [
    { q: t.faq.q1, a: t.faq.a1 },
    { q: t.faq.q2, a: t.faq.a2 },
    { q: t.faq.q3, a: t.faq.a3 },
    { q: t.faq.q4, a: t.faq.a4 },
  ];

  const currentPrompt = SAMPLE_PROMPTS[activePromptIdx];
  const adsEnabled = process.env.NEXT_PUBLIC_ADS_ENABLED === "true";

  const handleCopy = () => {
    navigator.clipboard.writeText(currentPrompt.preview);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Organization + WebSite JSON-LD. Kept in English: this is a client
  // component and cannot read the server-side language; the home title /
  // description live in the root layout, which is outside this pass.
  const orgSchema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Swalekhani",
    url: "https://swalekhani.swinfosystems.tech/",
    logo: "https://swalekhani.swinfosystems.tech/logo4-og.png",
    description:
      "Swalekhani by Swinfosystems LLP is a letter platform in 25 languages: a free AI letterpad generator, a dashboard for cooperative banks, credit societies and businesses to send bulk printed letters and email campaigns, and public notices, press releases, advisories and circulars.",
    email: "hq@swinfosystems.tech",
    parentOrganization: { "@type": "Organization", name: "Swinfosystems LLP" },
    sameAs: [],
  };
  const webSiteSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Swalekhani",
    url: "https://swalekhani.swinfosystems.tech/",
    inLanguage: ["en","hi","mr","bn","ta","te","kn","ml","gu","pa","or","as","ur","ar","de","es","fr","it","ja","ko","nl","pt","ru","tr","zh"],
    publisher: { "@type": "Organization", name: "Swalekhani" },
  };

  return (
    <main className="min-h-screen bg-[#faf8f3] dark:bg-[#0a0d13] text-slate-900 dark:text-white font-sans overflow-x-hidden">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdStringify(orgSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdStringify(webSiteSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdStringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: FAQS.map((f) => ({
              "@type": "Question",
              name: f.q,
              acceptedAnswer: { "@type": "Answer", text: f.a },
            })),
          }),
        }}
      />

      {/* ── HERO ── */}
      <section className="relative pt-32 pb-16 sm:pt-40 sm:pb-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            <div>
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-600 dark:text-white/70 mb-6 shadow-sm">
                <Sparkles className="w-3.5 h-3.5 text-brand-orange" />
                {t.home.heroBadge}
              </div>
              <h1 className="font-heading font-extrabold tracking-tight text-4xl sm:text-5xl lg:text-[3.6rem] leading-[1.08] mb-6">
                {t.home.heroTitleA}{' '}
                <span className="text-brand-orange ms-[0.22em]">{t.home.heroTitleB}</span>
              </h1>
              <p className="text-base sm:text-lg text-slate-600 dark:text-white/60 leading-relaxed max-w-lg mb-8">
                {t.home.heroSubtitle}
              </p>
              <div className="flex flex-wrap gap-3.5 mb-10">
                <Link
                  href="/tools/letterpad-generator"
                  className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold text-[15px] shadow-[0_10px_30px_-8px_rgba(0,0,0,0.4)] hover:-translate-y-0.5 transition-all"
                >
                  <Sparkles className="w-4 h-4" />
                  {t.home.ctaStart}
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/pricing"
                  className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-teal-700 text-white font-semibold text-[15px] shadow-[0_10px_30px_-8px_rgba(15,118,110,0.55)] hover:-translate-y-0.5 transition-all"
                >
                  <Layers className="w-4 h-4" />
                  Bulk letters for banks &amp; businesses
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
              <div className="mt-8 flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/mascots/gajju-lekhu-duo.webp"
                  alt="Gajju the Creative Director elephant with Lekhu the envelope assistant"
                  className="h-28 sm:h-36 w-auto object-contain drop-shadow-[0_12px_20px_rgba(120,53,15,0.18)]"
                />
                <p className="text-sm font-semibold text-slate-600 dark:text-white/60 max-w-[220px]">
                  Meet Gajju, your Creative Director, and Lekhu, your letter assistant.
                </p>
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-2 mt-6">
                {t.home.heroTrust.split('·').map((s) => s.trim()).map((t) => (
                  <span key={t} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-white/50">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    {t}
                  </span>
                ))}
              </div>
            </div>
            <div className="hidden md:block">
              <LetterVisual />
            </div>
          </div>
        </div>
      </section>

      {adsEnabled && <AdSlot slotKey="home-top" label="Sponsored Content" />}

      {/* ── DASHBOARD STRIP (institutions) ── */}
      <section id="bulk-letters" className="pb-4 scroll-mt-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row items-center gap-5 rounded-3xl border-2 border-teal-700/25 bg-teal-50/70 dark:bg-white/5 dark:border-white/10 px-6 py-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/mascots/section-plan.webp"
              alt=""
              className="h-20 w-auto object-contain shrink-0"
            />
            <div className="flex-1 text-center sm:text-left">
              <h2 className="font-heading font-bold text-xl sm:text-2xl tracking-tight">
                For cooperative banks, SACCOs and businesses
              </h2>
              <p className="mt-1 text-sm sm:text-base text-slate-600 dark:text-white/60 leading-relaxed">
                Bulk member letters with outward numbers, branch sender profiles,
                notices and team logins — the Swalekhani Dashboard.
              </p>
              <p className="mt-2 text-sm font-bold text-teal-800 dark:text-teal-200">Free to start · Pro ₹499/month · No card needed</p>
            </div>
            <div className="flex flex-wrap justify-center gap-3 shrink-0">
              <Link
                href="/pricing"
                className="inline-flex items-center gap-1.5 px-5 py-3 rounded-xl bg-teal-700 text-white font-semibold text-sm hover:bg-teal-800 transition-colors"
              >
                See dashboard pricing <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/international"
                className="inline-flex items-center gap-1.5 px-5 py-3 rounded-xl bg-white dark:bg-white/5 border-2 border-teal-700/30 font-semibold text-sm text-teal-800 dark:text-teal-200 hover:border-teal-600 transition-colors"
              >
                Outside India?
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── TEMPLATES ── */}
      <section className="py-16 sm:py-20 border-t border-slate-200/70 dark:border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-orange mb-2">{t.home.professionsSub}</p>
              <h2 className="font-heading font-bold text-3xl sm:text-4xl tracking-tight">{t.home.professionsTitle}</h2>
            </div>
            <Link href="/templates" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-white/60 hover:text-slate-900 dark:hover:text-white transition-colors">
              {t.playground.viewAllTemplates} <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {TEMPLATE_CARDS.map((t) => (
              <Link
                key={t.name}
                href={t.href}
                className="group p-6 rounded-2xl bg-white dark:bg-[#11161f] border border-slate-200 dark:border-white/10 hover:border-brand-orange/50 hover:shadow-[0_16px_40px_-16px_rgba(232,118,43,0.35)] hover:-translate-y-1 transition-all"
              >
                <div className="w-11 h-11 rounded-xl bg-brand-orange/10 border border-brand-orange/20 flex items-center justify-center mb-4 group-hover:bg-brand-orange group-hover:border-brand-orange transition-colors">
                  <t.Icon className="w-5 h-5 text-brand-orange group-hover:text-white transition-colors" />
                </div>
                <h3 className="font-heading font-bold text-lg mb-1.5">{t.name}</h3>
                <p className="text-sm text-slate-600 dark:text-white/50 leading-relaxed mb-4">{t.desc}</p>
                <span className="inline-flex items-center gap-1 text-sm font-semibold text-brand-orange">
                  Write this letter <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ── */}
      <section className="py-16 sm:py-20 bg-white dark:bg-[#0d1117] border-y border-slate-200/70 dark:border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-orange mb-2">{t.home.stepsEyebrow}</p>
            <h2 className="font-heading font-bold text-3xl sm:text-4xl tracking-tight mb-3">{t.home.stepsTitle}</h2>
            <p className="text-slate-600 dark:text-white/50">{t.home.stepsSub}</p>
          </div>
          <div className="grid sm:grid-cols-3 gap-5 max-w-5xl mx-auto">
            {[
              { n: '01', Icon: Layers, title: t.home.step1Title, desc: t.home.step1Text },
              { n: '02', Icon: Sparkles, title: t.home.step2Title, desc: t.home.step2Text },
              { n: '03', Icon: Printer, title: t.home.step3Title, desc: t.home.step3Text },
            ].map((s) => (
              <div key={s.n} className="relative p-7 rounded-2xl bg-[#faf8f3] dark:bg-white/[0.03] border border-slate-200 dark:border-white/10">
                <span className="font-heading font-extrabold text-5xl text-slate-200 dark:text-white/10 absolute top-5 right-6 select-none">{s.n}</span>
                <s.Icon className="w-6 h-6 text-brand-orange mb-4" />
                <h3 className="font-heading font-bold text-lg mb-2">{s.title}</h3>
                <p className="text-sm text-slate-600 dark:text-white/50 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── AI PLAYGROUND ── */}
      <section id="ai-studio-section" className="py-16 sm:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-orange mb-2">{t.home.studioSub}</p>
            <h2 className="font-heading font-bold text-3xl sm:text-4xl tracking-tight mb-3">{t.home.studioTitle}</h2>
            <p className="text-slate-600 dark:text-white/50">{t.home.studioSub}</p>
          </div>
          <div className="grid lg:grid-cols-12 gap-6 max-w-6xl mx-auto items-start">
            <div className="lg:col-span-5 space-y-3">
              {SAMPLE_PROMPTS.map((sample, idx) => (
                <button
                  key={sample.id}
                  onClick={() => setActivePromptIdx(idx)}
                  className={`${idx >= 2 && !showAllPrompts ? 'hidden sm:block ' : ''}w-full text-left p-4 rounded-2xl border transition-all ${
                    activePromptIdx === idx
                      ? 'bg-white dark:bg-[#11161f] border-brand-orange/60 shadow-[0_8px_30px_-12px_rgba(232,118,43,0.4)]'
                      : 'bg-white/60 dark:bg-white/[0.02] border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-white/70 font-mono">{sample.lang}</span>
                    <span className="text-[11px] font-semibold text-brand-orange">{sample.category}</span>
                  </div>
                  <h4 className="text-sm font-bold mb-1">{sample.title}</h4>
                  <p className="text-xs text-slate-600 dark:text-white/50 line-clamp-2">&ldquo;{sample.prompt}&rdquo;</p>
                </button>
              ))}
              {!showAllPrompts && (
                <button type="button" onClick={() => setShowAllPrompts(true)} className="sm:hidden w-full py-3 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-sm font-semibold">
                  See more letter examples
                </button>
              )}
              <div className="p-4 rounded-2xl bg-white dark:bg-[#11161f] border border-slate-200 dark:border-white/10">
                <label className="text-xs font-bold text-slate-600 dark:text-white/70 block mb-2">{t.playground.describeOwn}</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customPrompt}
                    onChange={(e) => setCustomPrompt(e.target.value)}
                    placeholder={t.playground.describePlaceholder}
                    className="flex-1 bg-[#faf8f3] dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs placeholder-slate-400 dark:placeholder-white/30 focus:outline-none focus:border-brand-orange"
                  />
                  <Link
                    href={`/tools/letterpad-generator?sub=${encodeURIComponent(customPrompt || 'Letter')}`}
                    className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-xs flex items-center gap-1.5 hover:opacity-90 transition-opacity"
                  >
                    {t.playground.draftBtn} <Send className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            </div>
            <div className="lg:col-span-7">
              <div className="rounded-2xl bg-white dark:bg-[#11161f] border border-slate-200 dark:border-white/10 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.25)] overflow-hidden">
                <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-white/10">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    <span className="text-[11px] text-slate-500 dark:text-white/60 font-mono ml-2">{t.playground.livePreview}</span>
                  </div>
                  <button
                    onClick={handleCopy}
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-white/60 hover:text-slate-900 dark:hover:text-white px-3 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 transition-all"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? t.playground.copied : t.playground.copyText}
                  </button>
                </div>
                <div className="p-6 sm:p-8">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-white/60 mb-1">{t.playground.subjectLabel}</p>
                  <p className="text-sm font-bold mb-5">{currentPrompt.subject}</p>
                  <p className="text-sm text-slate-600 dark:text-white/70 leading-[1.9]">{currentPrompt.preview}</p>
                  <div className="mt-6 pt-5 border-t border-slate-100 dark:border-white/10 flex flex-wrap gap-3">
                    <Link
                      href={`/tools/letterpad-generator?preset=${currentPrompt.preset}${currentPrompt.template ? `&template=${currentPrompt.template}` : ''}&sub=${encodeURIComponent(currentPrompt.subject)}`}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-orange text-white text-sm font-bold hover:brightness-95 transition-all"
                    >
                      <Sparkles className="w-4 h-4" /> {t.playground.openInStudio}
                    </Link>
                    <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-white/60 font-medium self-center">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> {t.playground.privateNote}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── FORMATS ── */}
      <section className="py-16 sm:py-20 bg-white dark:bg-[#0d1117] border-y border-slate-200/70 dark:border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-orange mb-2">{t.home.formatsSub}</p>
              <h2 className="font-heading font-bold text-3xl sm:text-4xl tracking-tight">{t.home.formatsTitle}</h2>
            </div>
            <Link href="/formats" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-white/60 hover:text-slate-900 dark:hover:text-white transition-colors">
              {t.playground.allFormats} <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {FORMAT_CARDS.map((f) => (
              <Link
                key={f.name}
                href={f.href}
                className="group p-6 rounded-2xl bg-[#faf8f3] dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 hover:border-brand-orange/50 hover:-translate-y-1 transition-all"
              >
                <f.Icon className="w-6 h-6 text-brand-orange mb-4" />
                <h3 className="font-heading font-bold mb-1.5">{f.name}</h3>
                <p className="text-sm text-slate-600 dark:text-white/50 leading-relaxed">{f.desc}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── CREATIVE DIRECTOR: CO-OP BANKS, DASHBOARD, NOTICES ── */}
      <section className="py-16 sm:py-20 border-t border-slate-200/70 dark:border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-12">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-orange mb-2">Swalekhani Dashboard</p>
            <h2 className="font-heading font-bold text-3xl sm:text-4xl tracking-tight mb-3">
              Built for cooperative banks, credit societies and businesses
            </h2>
            <p className="text-slate-600 dark:text-white/50">
              One letter, personalised for every customer. Import your people, write once,
              and reach everyone — printed letters on your letterhead with outward numbers,
              email through your own SMTP, birthday letters, and public notices.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                title: 'Bulk letter campaigns',
                desc: 'Loan reminders, KYC, recovery and general letters for hundreds of customers — print, PDF or email, each with name, amount and outward number filled in.',
                href: '/dashboard/signup', cta: 'Start free dashboard',
              },
              {
                title: 'Member / customer lists',
                desc: 'Import customers from CSV, Excel, SQL or Google Sheets. Departments, team logins and sender profiles with your letterhead.',
                href: '/dashboard/signup', cta: 'Import your people',
              },
              {
                title: 'Public notices & press releases',
                desc: 'Public Notice, Press Release, Advisory, Statement, Circular and Announcement in bank-style designs — A4 PDF, DOCX, poster and QR.',
                href: '/notices', cta: 'See notices',
              },
              {
                title: 'Simple letter pricing',
                desc: 'Free: 1 branch, 1 user, 25 letters/month. Pro ₹499/month (1 branch, 3 users, 5,000 letters, 2,000 emails), Business ₹999/month (5 branches, 15 users, unlimited print/PDF letters, 20,000 emails) and Multi-Branch ₹1,999/month (10 branches, 30 users, unlimited letters, 50,000 emails). Every paid plan includes all features. Extra branch ₹199/month, extra user ₹49/month — 25 branches = ₹4,984/month.',
                href: '/dashboard/signup', cta: 'Create free account',
              },
            ].map((c) => (
              <Link
                key={c.title}
                href={c.href}
                className="group p-6 rounded-2xl bg-white dark:bg-[#11161f] border border-slate-200 dark:border-white/10 hover:border-brand-orange/50 hover:shadow-[0_16px_40px_-16px_rgba(232,118,43,0.35)] hover:-translate-y-1 transition-all"
              >
                <h3 className="font-heading font-bold text-lg mb-2">{c.title}</h3>
                <p className="text-sm text-slate-600 dark:text-white/50 leading-relaxed mb-4">{c.desc}</p>
                <span className="inline-flex items-center gap-1 text-sm font-semibold text-brand-orange">
                  {c.cta} <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </span>
              </Link>
            ))}
          </div>
          <p className="text-center text-sm text-slate-500 dark:text-white/50 mt-8">
            New to letter writing? Read our <Link href="/guides" className="font-semibold text-brand-orange">letter writing guides</Link>,
            pick a <Link href="/templates" className="font-semibold text-brand-orange">letterhead template</Link>, or open the{' '}
            <Link href="/tools/letterpad-generator" className="font-semibold text-brand-orange">free letterpad generator</Link>.
          </p>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section className="py-16 sm:py-24">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-orange mb-2">{t.home.faqSub}</p>
            <h2 className="font-heading font-bold text-3xl sm:text-4xl tracking-tight">{t.home.faqTitle}</h2>
          </div>
          <div className="space-y-3.5">
            {FAQS.map((faq, i) => (
              <div key={i} className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#11161f] border border-slate-200 dark:border-white/10">
                <h3 className="font-bold text-[15px] mb-2 flex items-start gap-2.5">
                  <HelpCircle className="w-5 h-5 text-brand-orange flex-shrink-0 mt-0.5" />
                  {faq.q}
                </h3>
                <p className="text-sm text-slate-600 dark:text-white/50 leading-relaxed pl-[30px]">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="pb-20 sm:pb-28">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-[2rem] bg-slate-900 dark:bg-white px-8 py-14 sm:p-16 text-center">
            <div className="absolute -top-24 -right-24 w-72 h-72 bg-brand-orange/25 rounded-full blur-3xl" aria-hidden />
            <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-brand-sky/20 rounded-full blur-3xl" aria-hidden />
            <div className="relative">
              <h2 className="font-heading font-extrabold text-3xl sm:text-4xl tracking-tight text-white dark:text-slate-900 mb-4">
                {t.home.finalTitle}
              </h2>
              <p className="text-white/60 dark:text-slate-600 max-w-xl mx-auto mb-8">
                {t.home.finalSub}
              </p>
              <Link
                href="/tools/letterpad-generator"
                className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold hover:scale-[1.03] transition-transform shadow-xl"
              >
                <Sparkles className="w-5 h-5 text-brand-orange" />
                {t.home.finalBtn}
                <ArrowRight className="w-4 h-4" />
              </Link>
              <p className="mt-5 text-sm font-medium text-white/70 dark:text-slate-600">No card · Cancel anytime · Your data stays yours · Export anytime</p>
            </div>
          </div>
        </div>
      </section>

    </main>
  );
}
