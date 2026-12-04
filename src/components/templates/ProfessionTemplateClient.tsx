"use client";

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { 
 Sparkles, Printer, Copy, Check, ArrowRight, 
 Layers, CheckCircle2, FileText, Globe, Palette, Download, Eye, ShieldCheck
} from 'lucide-react';
import type { ProfessionTemplate } from '@/data/profession-templates';
import { PROFESSION_TEMPLATES } from '@/data/profession-templates';
import ShareButtons from '@/components/seo/ShareButtons';
import FaqAccordion from '@/components/seo/FaqAccordion';
import AdSlot from '@/components/AdSlot';
import { useSiteLang } from '@/lib/site-i18n/context';

interface Props {
 template: ProfessionTemplate;
 adsEnabled: boolean;
}

// Per-template dictionary prefixes in t.slugDetail, keyed by slug.
const SLUG_PREFIX: Record<string, string> = {
 'advocate': 'advocate',
 'ca-accountant': 'caAccountant',
 'real-estate-dealer': 'realEstateDealer',
 'coaching-classes': 'coachingClasses',
 'clinic': 'clinic',
 'restaurant-hotel': 'restaurantHotel',
 'ngo-trust': 'ngoTrust',
 'contractor-builder': 'contractorBuilder',
 'housing-society': 'housingSociety',
 'freelancer': 'freelancer',
};

// Shorter prefixes for the badge/shortDesc card keys in t.templatesPage
// (badge + shortDesc are byte-identical there, so they are not duplicated
// in slugDetail).
const TP_PREFIX: Record<string, string> = {
 'advocate': 'advocate',
 'ca-accountant': 'ca',
 'real-estate-dealer': 'realEstate',
 'coaching-classes': 'coaching',
 'clinic': 'clinic',
 'restaurant-hotel': 'restaurant',
 'ngo-trust': 'ngo',
 'contractor-builder': 'contractor',
 'housing-society': 'housing',
 'freelancer': 'freelancer',
};

export default function ProfessionTemplateClient({ template, adsEnabled }: Props) {
 const { t } = useSiteLang();
 const sd = t.slugDetail;
 const tp = t.templatesPage;
 const sdRec = sd as unknown as Record<string, string>;
 const tpRec = tp as unknown as Record<string, string>;

 const sdPrefix = SLUG_PREFIX[template.slug] ?? 'advocate';
 const tpPrefix = TP_PREFIX[template.slug] ?? 'advocate';
 const str = (key: string, fallback: string) => sdRec[key] ?? fallback;

 // Translated identity of this template (fall back to the data values,
 // which are identical in English).
 const tProfession = str(`${sdPrefix}Profession`, template.profession);
 const tTitle = str(`${sdPrefix}Title`, template.title);
 const tIntro = str(`${sdPrefix}Intro`, template.introText);
 const tBadge = tpRec[`${tpPrefix}Badge`] ?? template.badge;

 // {profession} placeholder keys resolve against the translated
 // profession name at render time.
 const withProfession = (s: string) => s.replace('{profession}', tProfession);

 // Indexed per-template strings (dictionary keys are 1-based).
 const fieldLabels = template.fields.map((f, i) => str(`${sdPrefix}Field${i + 1}Label`, f.label));
 const sampleTitles = template.sampleLetters.map((s, i) => str(`${sdPrefix}Sample${i + 1}Title`, s.title));
 const sampleDescs = template.sampleLetters.map((s, i) => str(`${sdPrefix}Sample${i + 1}Desc`, s.description));
 const guideTitles = template.formatGuide.map((g, i) => str(`${sdPrefix}Guide${i + 1}Title`, g.title));
 const guideRules = template.formatGuide.map((g, i) => str(`${sdPrefix}Guide${i + 1}Rule`, g.rule));
 const guideImportance = template.formatGuide.map((g, i) => str(`${sdPrefix}Guide${i + 1}Importance`, g.importance));
 const faqItems = template.faqs.map((f, i) => ({
 question: str(`${sdPrefix}Faq${i + 1}Q`, f.question),
 answer: str(`${sdPrefix}Faq${i + 1}A`, f.answer),
 }));

 // Category label, mirroring the templates listing page.
 const CAT_LABEL: Record<ProfessionTemplate['category'], string> = {
 Legal: tp.catLegal,
 Medical: tp.catMedical,
 Business: tp.catBusiness,
 Public: tp.catPublic,
 Education: tp.catEducation,
 };
 const catLabel = (category: ProfessionTemplate['category']) => CAT_LABEL[category] ?? category;

 // Translated identity of a *related* template (its own slug's keys).
 const relProfession = (relSlug: string) =>
 sdRec[`${SLUG_PREFIX[relSlug] ?? relSlug}Profession`] ?? PROFESSION_TEMPLATES[relSlug]?.profession ?? relSlug;
 const relShortDesc = (relSlug: string) =>
 tpRec[`${TP_PREFIX[relSlug] ?? relSlug}Desc`] ?? PROFESSION_TEMPLATES[relSlug]?.shortDesc ?? '';

 // Field values state
 const [fieldValues, setFieldValues] = useState<Record<string, string>>(() => {
 const initial: Record<string, string> = {};
 template.fields.forEach(f => {
 initial[f.id] = f.defaultValue;
 });
 return initial;
 });

 // Selected sample letter
 const [selectedSampleIndex, setSelectedSampleIndex] = useState(0);
 const currentSample = template.sampleLetters[selectedSampleIndex] || template.sampleLetters[0];

 // Active language
 const [selectedLang, setSelectedLang] = useState<'en' | 'hi' | 'mr'>(template.languages[0] || 'en');

 // Active theme color (default from template)
 const [accentColor, setAccentColor] = useState(template.theme.primaryHex);
 const [copied, setCopied] = useState(false);

 // Field change handler
 const handleFieldChange = (id: string, value: string) => {
 setFieldValues(prev => ({ ...prev, [id]: value }));
 };

 // Language switch handler (updates bilingual headers if available)
 const handleLanguageChange = (lang: 'en' | 'hi' | 'mr') => {
 setSelectedLang(lang);
 if (template.bilingualDefaults) {
 if (lang === 'hi' && template.bilingualDefaults.hi) {
 setFieldValues(prev => ({
 ...prev,
 name: template.bilingualDefaults?.hi?.header1 || prev.name,
 subTitle: template.bilingualDefaults?.hi?.header2 || prev.subTitle,
 devanagariHeader: template.bilingualDefaults?.hi?.header1 || prev.devanagariHeader,
 }));
 } else if (lang === 'mr' && template.bilingualDefaults.mr) {
 setFieldValues(prev => ({
 ...prev,
 name: template.bilingualDefaults?.mr?.header1 || prev.name,
 subTitle: template.bilingualDefaults?.mr?.header2 || prev.subTitle,
 devanagariHeader: template.bilingualDefaults?.mr?.header1 || prev.devanagariHeader,
 }));
 } else {
 // Reset to English defaults
 const initial: Record<string, string> = {};
 template.fields.forEach(f => {
 initial[f.id] = f.defaultValue;
 });
 setFieldValues(initial);
 }
 }
 };

 const handleCopySample = async () => {
 if (!currentSample) return;
 const textToCopy = `${currentSample.recipient}\n\n${currentSample.subject}\n\n${currentSample.body.join('\n\n')}\n\n${currentSample.signoff}`;
 try {
 if (navigator.clipboard) {
 await navigator.clipboard.writeText(textToCopy);
 setCopied(true);
 setTimeout(() => setCopied(false), 2500);
 }
 } catch (e) {
 console.error('Failed to copy', e);
 }
 };

 const handlePrint = () => {
 window.print();
 };

 // Generator pre-fill deep link URL
 const generatorLink = useMemo(() => {
 const params = new URLSearchParams();
 params.set('template', template.slug);
 if (fieldValues.name) params.set('h1', fieldValues.name);
 if (fieldValues.subTitle || fieldValues.qualifications || fieldValues.designation) {
 params.set('h2', fieldValues.subTitle || fieldValues.qualifications || fieldValues.designation || '');
 }
 if (fieldValues.address || fieldValues.chamberAddress || fieldValues.officeAddress) {
 params.set('ofc', fieldValues.address || fieldValues.chamberAddress || fieldValues.officeAddress || '');
 }
 if (fieldValues.phone) params.set('ph', fieldValues.phone);
 if (fieldValues.email) params.set('em', fieldValues.email);
 if (currentSample) {
 params.set('sub', currentSample.subject);
 params.set('body', currentSample.body.join('\n\n'));
 params.set('to', currentSample.recipient);
 }
 return `/tools/letterpad-generator?${params.toString()}`;
 }, [template.slug, fieldValues, currentSample]);

 // Color options for live customizer
 const colorOptions = [
 { name: sd.colorOriginal, hex: template.theme.primaryHex },
 { name: sd.colorRoyalNavy, hex: '#1e40af' },
 { name: sd.colorEmerald, hex: '#059669' },
 { name: sd.colorCrimson, hex: '#e11d48' },
 { name: sd.colorAmberGold, hex: '#d97706' },
 { name: sd.colorSlateDark, hex: '#334155' },
 { name: sd.colorPurple, hex: '#7c3aed' },
 ];

 return (
 <>
 {/* Breadcrumb (moved from the server page so it can translate) */}
 <nav className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-white/60 mb-8">
 <Link href="/" className="hover:text-slate-900 dark:hover:text-white transition-colors">{t.detailShared.breadcrumbHome}</Link>
 <span>/</span>
 <Link href="/templates" className="hover:text-slate-900 dark:hover:text-white transition-colors">{t.detailShared.breadcrumbTemplates}</Link>
 <span>/</span>
 <span className="text-slate-600 dark:text-white/70">{tProfession}</span>
 </nav>

 {/* Hero (moved from the server page so it can translate) */}
 <div className="max-w-3xl mb-10">
 <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-orange/10 border border-brand-orange/25 text-brand-orange text-[11px] font-bold uppercase tracking-wider mb-4">
 <ShieldCheck className="w-3.5 h-3.5" />
 {tBadge}
 </span>
 <h1 className="font-heading font-extrabold text-3xl sm:text-4xl lg:text-[2.9rem] tracking-tight leading-[1.12] mb-4">
 {tTitle}
 </h1>
 <p className="text-slate-600 dark:text-white/50 leading-relaxed mb-7">
 {tIntro}
 </p>
 <div className="flex flex-wrap gap-3">
 <Link
 href={`/tools/letterpad-generator?template=${template.slug}`}
 className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-brand-orange text-white font-bold text-sm shadow-[0_12px_30px_-10px_rgba(232,118,43,0.6)] hover:brightness-95 hover:-translate-y-0.5 transition-all"
 >
 <Sparkles className="w-4 h-4" />
 {sd.customizeBtn}
 <ArrowRight className="w-4 h-4" />
 </Link>
 <Link
 href="/templates"
 className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-bold text-sm hover:border-slate-300 dark:hover:border-white/25 transition-all"
 >
 <Layers className="w-4 h-4 text-brand-orange" />
 {sd.allTemplatesBtn}
 </Link>
 </div>
 </div>

 {/* In-article Ad Slot */}
 {adsEnabled && <AdSlot slotKey="content-top" label="Sponsored Content" />}

 <div className="space-y-12">
 {/* ── LIVE PREVIEW & CUSTOMIZER STUDIO GRID ── */}
 <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start not-prose">
 
 {/* Left / Top: Interactive Live A4 Canvas Preview */}
 <div className="lg:col-span-7 xl:col-span-7 space-y-4">
 <div className="flex items-center justify-between px-2">
 <div className="flex items-center gap-2">
 <Eye className="w-4 h-4 text-brand-orange" />
 <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-white/70">
 {sd.canvasLabel}
 </span>
 </div>
 <div className="text-xs text-slate-500 dark:text-white/60 font-mono">{sd.canvasSize}</div>
 </div>

 {/* Printable Letterpad Canvas Container */}
 <div 
 id="printable-letterpad"
 className="w-full bg-[#fcfcfc] text-slate-900 dark:text-white rounded-2xl shadow-2xl p-6 sm:p-10 border border-white/20 transition-all font-sans relative overflow-hidden"
 style={{ minHeight: '680px' }}
 >
 {/* Optional Tricolor Top Border Ribbon (theme-driven) */}
 {template.theme.headerLayout === 'tricolor' && (
 <div className="absolute top-0 left-0 right-0 h-2.5 flex">
 <div className="flex-1 bg-[#ff9933]"></div>
 <div className="flex-1 bg-[#ffffff] border-y border-slate-200 dark:border-white/10"></div>
 <div className="flex-1 bg-[#138808]"></div>
 </div>
 )}

 {/* Letterhead Header Band */}
 <div className="border-b-2 pb-5 mb-6" style={{ borderColor: accentColor }}>
 
 {/* Devanagari Bilingual Top Line (if applicable) */}
 {fieldValues.devanagariHeader && (
 <div className="text-center font-bold text-lg sm:text-xl text-slate-900 dark:text-white mb-1 tracking-wide">
 {fieldValues.devanagariHeader}
 </div>
 )}

 {/* Main Organization / Person Name */}
 <h2 
 className={`text-xl sm:text-2xl font-bold tracking-tight text-center ${template.theme.font === 'serif' ? 'font-serif' : 'font-sans'}`}
 style={{ color: accentColor }}
 >
 {fieldValues.name || template.profession}
 </h2>

 {/* Sub-header / Qualifications / Designation */}
 {(fieldValues.subTitle || fieldValues.qualifications || fieldValues.designation) && (
 <p className="text-xs sm:text-sm text-slate-700 dark:text-white/80 font-medium text-center mt-1">
 {fieldValues.subTitle || fieldValues.qualifications || fieldValues.designation}
 </p>
 )}

 {/* Statutory Registration IDs / Bar Council / RERA / FRN / FSSAI */}
 {(fieldValues.enrolmentNo || fieldValues.frn || fieldValues.membershipNo || fieldValues.reraNo || fieldValues.ceaNo || fieldValues.fssai || fieldValues.trustReg || fieldValues.darpanId || fieldValues.pwdClass || fieldValues.regNo || fieldValues.panGst) && (
 <div className="text-[11px] font-mono text-slate-600 dark:text-white/70 font-semibold text-center mt-1.5 flex flex-wrap justify-center gap-x-3 gap-y-0.5">
 {fieldValues.enrolmentNo && <span>Enrolment: {fieldValues.enrolmentNo}</span>}
 {fieldValues.membershipNo && <span>{fieldValues.membershipNo}</span>}
 {fieldValues.frn && <span>{fieldValues.frn}</span>}
 {fieldValues.reraNo && <span>{fieldValues.reraNo}</span>}
 {fieldValues.ceaNo && <span>{fieldValues.ceaNo}</span>}
 {fieldValues.fssai && <span>{fieldValues.fssai}</span>}
 {fieldValues.trustReg && <span>{fieldValues.trustReg}</span>}
 {fieldValues.darpanId && <span>{fieldValues.darpanId}</span>}
 {fieldValues.pwdClass && <span>{fieldValues.pwdClass}</span>}
 {fieldValues.regNo && <span>{fieldValues.regNo}</span>}
 {fieldValues.panGst && <span>{fieldValues.panGst}</span>}
 </div>
 )}

 {/* Contact Bar: Address, Phone, Email */}
 <div className="mt-3 pt-2.5 border-t border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between text-[10.5px] text-slate-600 dark:text-white/70 gap-2">
 <div className="max-w-[65%] truncate">
 📍 {fieldValues.address || fieldValues.chamberAddress || fieldValues.officeAddress || fieldValues.branchAddress || fieldValues.location || 'Official Premises Address'}
 </div>
 <div className="flex items-center gap-3">
 {fieldValues.phone && <span>📞 {fieldValues.phone}</span>}
 {fieldValues.email && <span>✉️ {fieldValues.email}</span>}
 </div>
 </div>
 </div>

 {/* Letter Date & Reference Code */}
 <div className="flex justify-between text-xs text-slate-600 dark:text-white/70 mb-6 font-mono">
 <span>{currentSample?.fileNo || 'REF: SW/OFFICIAL/2026/01'}</span>
 <span>Date: {new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })}</span>
 </div>

 {/* Recipient Block */}
 <div className="text-xs text-slate-800 dark:text-white/90 whitespace-pre-line font-medium mb-4 leading-relaxed">
 {currentSample?.recipient || 'To,\nThe Competent Authority,\nOfficial Address, City - 000000.'}
 </div>

 {/* Subject Line */}
 <div className="text-xs font-bold text-slate-900 dark:text-white mb-4 tracking-tight uppercase border-b border-slate-200 dark:border-white/10 pb-1">
 Subject: {currentSample?.subject || 'OFFICIAL COMMUNICATION & DRAFT'}
 </div>

 {/* Letter Body Paragraphs */}
 <div className="text-xs text-slate-800 dark:text-white/90 space-y-3 leading-relaxed text-justify mb-8">
 {currentSample?.body.map((para, idx) => (
 <p key={idx}>{para}</p>
 ))}
 </div>

 {/* Signature & Seal Block */}
 <div className="flex justify-end pt-4">
 <div className="text-right text-xs text-slate-800 dark:text-white/90 space-y-1 font-medium whitespace-pre-line">
 {currentSample?.signoff || 'Yours faithfully,\n\n[Authorized Signatory]'}
 </div>
 </div>

 {/* Letterhead Footer Ribbon */}
 <div className="absolute bottom-4 left-6 right-6 border-t border-slate-200 dark:border-white/10 pt-2 flex justify-between text-[9.5px] text-slate-500 dark:text-white/60 font-mono">
 <span>{sd.canvasFooterPowered}</span>
 <span>{sd.canvasFooterConfidential}</span>
 </div>
 </div>

 {/* Quick Action Toolbar Below Preview */}
 <div className="flex flex-wrap items-center gap-3 pt-2">
 <Link
 href={generatorLink}
 className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-orange-500 via-rose-500 to-amber-500 text-slate-900 dark:text-white font-semibold text-sm shadow-[0_10px_25px_rgba(249,115,22,0.3)] hover:shadow-[0_15px_35px_rgba(249,115,22,0.4)] hover:-translate-y-0.5 transition-all"
 >
 <Sparkles className="w-4 h-4" />
 <span>{sd.useInGenerator}</span>
 <ArrowRight className="w-4 h-4" />
 </Link>

 <button
 onClick={handlePrint}
 className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-50 dark:bg-white/5 hover:bg-white/[0.1] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 text-sm font-medium transition-all"
 >
 <Printer className="w-4 h-4 text-emerald-400" />
 <span>{sd.printA4}</span>
 </button>

 <button
 onClick={handleCopySample}
 className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-50 dark:bg-white/5 hover:bg-white/[0.1] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 text-sm font-medium transition-all"
 >
 {copied ? (
 <>
 <Check className="w-4 h-4 text-emerald-400" />
 <span className="text-emerald-600">{sd.copied}</span>
 </>
 ) : (
 <>
 <Copy className="w-4 h-4" />
 <span>{sd.copyLetterText}</span>
 </>
 )}
 </button>
 </div>
 </div>

 {/* Right / Bottom: Live Customizer Panel */}
 <div className="lg:col-span-5 xl:col-span-5 space-y-6">
 <div className="p-6 rounded-3xl bg-white dark:bg-[#0f131d] border border-slate-200 dark:border-white/10 space-y-6 shadow-xl">
 
 <div className="border-b border-slate-200 dark:border-white/10 pb-4">
 <h3 className="text-lg font-heading font-bold text-slate-900 dark:text-white flex items-center gap-2">
 <Palette className="w-5 h-5 text-brand-orange" />
 {sd.customizeTitle}
 </h3>
 <p className="text-xs text-slate-600 dark:text-white/60 mt-1">
 {sd.customizeSub}
 </p>
 </div>

 {/* Language Switcher (if template supports multilingual) */}
 {template.languages.length > 1 && (
 <div className="space-y-2">
 <label className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-white/70 flex items-center gap-1.5">
 <Globe className="w-3.5 h-3.5 text-cyan-400" />
 Language / भाषा
 </label>
 <div className="flex gap-2">
 {template.languages.map(lang => (
 <button
 key={lang}
 onClick={() => handleLanguageChange(lang)}
 className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-medium border transition-all ${
 selectedLang === lang 
 ? 'bg-white text-black border-white font-semibold' 
 : 'bg-white dark:bg-[#0f131d] text-slate-600 dark:text-white/70 border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10'
 }`}
 >
 {lang === 'en' ? 'English' : lang === 'hi' ? 'हिंदी (Hindi)' : 'मराठी (Marathi)'}
 </button>
 ))}
 </div>
 </div>
 )}

 {/* Theme Color Selector */}
 <div className="space-y-2">
 <label className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-white/70">
 {sd.themeColorLabel}
 </label>
 <div className="flex flex-wrap gap-2">
 {colorOptions.map(c => (
 <button
 key={c.hex}
 onClick={() => setAccentColor(c.hex)}
 className="w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 relative flex items-center justify-center"
 style={{ 
 backgroundColor: c.hex,
 borderColor: accentColor === c.hex ? '#ffffff' : 'rgba(255,255,255,0.2)' 
 }}
 title={c.name}
 >
 {accentColor === c.hex && <span className="w-1.5 h-1.5 rounded-full bg-white dark:bg-[#0f131d]"></span>}
 </button>
 ))}
 </div>
 </div>

 {/* Dynamic Customizer Inputs based on template.fields */}
 <div className="space-y-3.5 max-h-[380px] overflow-y-auto pr-1">
 {template.fields.map((field, idx) => (
 <div key={field.id} className="space-y-1">
 <label className="text-xs font-medium text-slate-700 dark:text-white/80 block">
 {fieldLabels[idx]}
 </label>
 <input
 type={field.type || 'text'}
 value={fieldValues[field.id] || ''}
 onChange={e => handleFieldChange(field.id, e.target.value)}
 placeholder={field.placeholder}
 className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0f131d] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white placeholder-white/30 focus:outline-none focus:border-brand-orange transition-colors"
 />
 </div>
 ))}
 </div>

 {/* Sample Letter Preset Selector */}
 <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-white/10">
 <label className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-white/70 flex items-center gap-1.5">
 <FileText className="w-3.5 h-3.5 text-brand-orange" />
 {sd.sampleSelectLabel}
 </label>
 <div className="space-y-1.5">
 {template.sampleLetters.map((s, idx) => (
 <button
 key={idx}
 onClick={() => setSelectedSampleIndex(idx)}
 className={`w-full text-left p-2.5 rounded-xl border text-xs transition-all ${
 selectedSampleIndex === idx
 ? 'bg-brand-orange/15 border-brand-orange text-white font-medium'
 : 'bg-white dark:bg-[#0f131d] border-slate-200 dark:border-white/10 text-slate-600 dark:text-white/70 hover:bg-white/[0.05]'
 }`}
 >
 <div className="font-semibold text-slate-900 dark:text-white">{sampleTitles[idx]}</div>
 <div className="text-[11px] text-slate-600 dark:text-white/60 truncate mt-0.5">{sampleDescs[idx]}</div>
 </button>
 ))}
 </div>
 </div>

 {/* Direct Link to Open in Full Swalekhani Generator */}
 <div className="pt-2">
 <Link
 href={generatorLink}
 className="w-full py-3 rounded-xl bg-white text-black font-semibold text-xs flex items-center justify-center gap-2 hover:bg-white/90 transition-all shadow-lg"
 >
 <Sparkles className="w-4 h-4 text-brand-orange" />
 <span>{sd.openFullStudioData}</span>
 </Link>
 </div>

 </div>
 </div>

 </div>

 {/* ── 2-3 FULL REALISTIC SAMPLE LETTERS SECTION ── */}
 <section className="space-y-6">
 <div className="flex items-center gap-3">
 <FileText className="w-6 h-6 text-brand-orange" />
 <h2 className="text-2xl font-heading font-bold text-slate-900 dark:text-white">
 {withProfession(sd.samplesTitle)}
 </h2>
 </div>

 <div className="grid grid-cols-1 md:grid-cols-2 gap-6 not-prose">
 {template.sampleLetters.map((sample, idx) => (
 <div key={idx} className="p-6 rounded-2xl bg-white dark:bg-[#0f131d] border border-slate-200 dark:border-white/10 space-y-4 flex flex-col justify-between">
 <div className="space-y-3">
 <div className="inline-block px-2.5 py-1 rounded-lg bg-white/[0.05] dark:bg-[#0f131d]/[0.05] text-brand-orange font-mono text-xs font-semibold">
 {sd.sampleLabel} {idx + 1}: {sampleTitles[idx]}
 </div>
 <p className="text-xs text-slate-600 dark:text-white/60">{sampleDescs[idx]}</p>
 <div className="p-4 rounded-xl bg-black/40 border border-white/[0.05] text-xs font-mono text-slate-700 dark:text-white/80 space-y-2 max-h-48 overflow-y-auto">
 <div className="text-slate-600 dark:text-white/60">Subject: {sample.subject}</div>
 <div className="text-slate-600 dark:text-white/70 text-[11px] whitespace-pre-line">{sample.body[0]}</div>
 </div>
 </div>

 <div className="flex items-center gap-2 pt-2">
 <button
 onClick={() => {
 setSelectedSampleIndex(idx);
 window.scrollTo({ top: 300, behavior: 'smooth' });
 }}
 className="flex-1 py-2 rounded-xl bg-white/[0.05] dark:bg-[#0f131d]/[0.05] hover:bg-white/[0.1] text-slate-900 dark:text-white text-xs font-medium border border-slate-200 dark:border-white/10 transition-all"
 >
 {sd.loadInCanvas}
 </button>
 <Link
 href={`/tools/letterpad-generator?template=${template.slug}&sub=${encodeURIComponent(sample.subject)}&body=${encodeURIComponent(sample.body.join('\n\n'))}`}
 className="flex-1 py-2 rounded-xl bg-brand-orange/20 hover:bg-brand-orange/30 text-brand-orange text-xs font-semibold border border-brand-orange/30 text-center transition-all"
 >
 {sd.editWithAI}
 </Link>
 </div>
 </div>
 ))}
 </div>
 </section>

 {/* ── FORMAT & COMPLIANCE GUIDE (5+ RULES) ── */}
 <section className="space-y-6">
 <h2 className="text-2xl font-heading font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
 <CheckCircle2 className="w-6 h-6 text-emerald-400" />
 {withProfession(sd.guideTitle)}
 </h2>
 
 <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 not-prose">
 {template.formatGuide.map((guide, idx) => (
 <div key={idx} className="p-5 rounded-2xl bg-white dark:bg-[#0f131d] border border-slate-200 dark:border-white/10 space-y-2">
 <div className="flex items-center justify-between">
 <span className="w-6 h-6 rounded-full bg-emerald-500/10 text-emerald-700 text-xs font-bold flex items-center justify-center">
 {idx + 1}
 </span>
 <span className="text-[10px] uppercase tracking-wider font-semibold text-emerald-700/80 bg-emerald-500/10 px-2 py-0.5 rounded-full">
 {guideImportance[idx]}
 </span>
 </div>
 <h3 className="text-sm font-semibold text-slate-900 dark:text-white pt-1">{guideTitles[idx]}</h3>
 <p className="text-xs text-slate-600 dark:text-white/60 leading-relaxed">{guideRules[idx]}</p>
 </div>
 ))}
 </div>
 </section>

 {/* ── SOCIAL SHARE BAR ── */}
 <ShareButtons
 title={`${template.title} - Free Maker on Swalekhani`}
 description={template.shortDesc}
 url={`https://swalekhani.swinfosystems.tech/templates/${template.slug}`}
 />

 {/* ── FAQ ACCORDION WITH FAQPAGESCHEMA ── */}
 <FaqAccordion
 items={faqItems}
 title={withProfession(sd.faqTitle)}
 subtitle={sd.faqSub}
 />

 {/* ── RELATED TEMPLATES SECTION ── */}
 {template.relatedSlugs && template.relatedSlugs.length > 0 && (
 <section className="space-y-6 pt-6 border-t border-slate-200 dark:border-white/10">
 <div className="flex items-center justify-between">
 <h2 className="text-xl font-heading font-bold text-slate-900 dark:text-white flex items-center gap-2">
 <Layers className="w-5 h-5 text-brand-orange" />
 {sd.relatedSectionTitle}
 </h2>
 <Link href="/templates" className="text-xs text-slate-600 dark:text-white/60 hover:text-slate-900 dark:hover:text-white flex items-center gap-1">
 <span>{sd.viewAllTemplates}</span>
 <ArrowRight className="w-3.5 h-3.5" />
 </Link>
 </div>

 <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 not-prose">
 {template.relatedSlugs.map(relSlug => {
 const rel = PROFESSION_TEMPLATES[relSlug];
 if (!rel) return null;
 return (
 <Link
 key={rel.slug}
 href={`/templates/${rel.slug}`}
 className="p-4 rounded-2xl bg-white dark:bg-[#0f131d] hover:bg-slate-50 dark:hover:bg-white/5 border border-slate-200 dark:border-white/10 hover:border-white/[0.15] transition-all group"
 >
 <span className="text-[10px] font-semibold text-brand-orange uppercase tracking-wider block mb-1">
 {catLabel(rel.category)}
 </span>
 <h4 className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-brand-orange transition-colors">
 {relProfession(rel.slug)}
 </h4>
 <p className="text-xs text-slate-600 dark:text-white/60 line-clamp-2 mt-1">
 {relShortDesc(rel.slug)}
 </p>
 </Link>
 );
 })}
 </div>
 </section>
 )}

 {/* ── BOTTOM CTA CARD ── */}
 <div className="p-8 sm:p-10 rounded-3xl bg-gradient-to-br from-orange-500/15 via-white/[0.02] to-amber-500/10 border border-slate-200 dark:border-white/10 text-center not-prose">
 <h3 className="text-2xl sm:text-3xl font-heading font-bold text-slate-900 dark:text-white mb-3">
 {withProfession(sd.ctaTitle)}
 </h3>
 <p className="text-sm sm:text-base text-slate-600 dark:text-white/60 max-w-xl mx-auto mb-6">
 {sd.ctaText}
 </p>
 <Link
 href={generatorLink}
 className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl bg-white text-black font-semibold hover:bg-white/90 hover:scale-105 transition-all shadow-[0_0_25px_rgba(255,255,255,0.2)]"
 >
 <Sparkles className="w-4 h-4 text-brand-orange" />
 <span>{sd.openFullDraftStudio}</span>
 </Link>
 </div>

 </div>

 {/* ── RELATED TEMPLATES (moved from the server page so it can translate) ── */}
 <div className="mt-16">
 <h2 className="font-heading font-bold text-2xl tracking-tight mb-6">{sd.relatedTitle}</h2>
 <div className="grid sm:grid-cols-3 gap-4">
 {template.relatedSlugs.slice(0, 3).map((relSlug) => {
 const rel = PROFESSION_TEMPLATES[relSlug];
 if (!rel) return null;
 return (
 <Link
 key={relSlug}
 href={`/templates/${relSlug}`}
 className="group p-5 rounded-2xl bg-white dark:bg-[#11161f] border border-slate-200 dark:border-white/10 hover:border-brand-orange/40 hover:-translate-y-0.5 transition-all"
 >
 <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-white/60 mb-1.5">{catLabel(rel.category)}</p>
 <h3 className="font-heading font-bold group-hover:text-brand-orange transition-colors">{relProfession(relSlug)}</h3>
 </Link>
 );
 })}
 </div>
 </div>
 </>
 );
}
