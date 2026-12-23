// ─────────────────────────────────────────────
// app/contact/ContactContent.tsx
// ─────────────────────────────────────────────
// Client component holding the contact page's translated
// content. The page itself stays a server component so it
// can keep its `metadata` export; only this content needs
// the site-language hook.
"use client";

import React from 'react';
import { Mail, MessageSquare, Globe } from 'lucide-react';
import { useSiteLang } from '@/lib/site-i18n/context';

const SUPPORT_EMAIL = 'advsanket01@gmail.com';

export default function ContactContent() {
 const { t } = useSiteLang();
 const c = t.contactPage;
 // help1Text embeds the support address as plain text; keep
 // it a clickable mailto link by splitting on the address
 // (it never translates). Falls back to plain text if a
 // translation ever omits it.
 const help1Parts = c.help1Text.split(SUPPORT_EMAIL);

 return (
 <div className="max-w-4xl mx-auto bg-slate-50 dark:bg-white/5 backdrop-blur-xl rounded-3xl p-8 border border-slate-200 dark:border-white/10">
 <h1 className="text-4xl font-bold mb-8 bg-clip-text text-transparent bg-gradient-to-r from-orange-400 to-rose-400 text-center">
 {c.title}
 </h1>
 <p className="text-center text-slate-600 dark:text-white/60 mb-12 text-lg">
 {c.subtitle}
 </p>

 <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
 <div className="bg-slate-50 dark:bg-white/5 p-6 rounded-2xl border border-slate-200 dark:border-white/10 text-center hover:bg-slate-100 dark:hover:bg-white/10 transition-colors">
 <div className="w-12 h-12 bg-indigo-500/20 rounded-xl flex items-center justify-center mx-auto mb-4">
 <Mail className="text-indigo-400 w-6 h-6" />
 </div>
 <h3 className="font-semibold mb-2">{c.methodEmail}</h3>
 <p className="text-sm text-slate-600 dark:text-white/60">
 <a href="mailto:hq@swinfosystems.tech" className="underline decoration-slate-300 dark:decoration-white/25 underline-offset-2">hq@swinfosystems.tech</a>
 </p>
 <p className="text-sm text-slate-600 dark:text-white/60 mt-1">advsanket01@gmail.com</p>
 </div>

 <div className="bg-slate-50 dark:bg-white/5 p-6 rounded-2xl border border-slate-200 dark:border-white/10 text-center hover:bg-slate-100 dark:hover:bg-white/10 transition-colors">
 <div className="w-12 h-12 bg-fuchsia-500/20 rounded-xl flex items-center justify-center mx-auto mb-4">
 <MessageSquare className="text-fuchsia-400 w-6 h-6" />
 </div>
 <h3 className="font-semibold mb-2">{c.methodSupport}</h3>
 <p className="text-sm text-slate-600 dark:text-white/60">{c.methodSupportText}</p>
 </div>

 <div className="bg-slate-50 dark:bg-white/5 p-6 rounded-2xl border border-slate-200 dark:border-white/10 text-center hover:bg-slate-100 dark:hover:bg-white/10 transition-colors">
 <div className="w-12 h-12 bg-cyan-500/20 rounded-xl flex items-center justify-center mx-auto mb-4">
 <Globe className="text-cyan-400 w-6 h-6" />
 </div>
 <h3 className="font-semibold mb-2">{c.methodWebsite}</h3>
 <p className="text-sm text-slate-600 dark:text-white/60">swalekhani.swinfosystems.tech</p>
 </div>
 </div>

 {/* HQ address — email-only contact, no phone */}
 <div className="mt-8 p-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 text-center">
 <h2 className="text-lg font-semibold mb-2">Swinfosystems HQ</h2>
 <address className="not-italic text-sm leading-relaxed text-slate-600 dark:text-white/60">
 Swinfosystems HQ, Kalika Nagar, Beed, Maharashtra - 431122
 </address>
 <p className="text-sm text-slate-600 dark:text-white/60 mt-2">
 Email: <a href="mailto:hq@swinfosystems.tech" className="underline decoration-slate-300 dark:decoration-white/25 underline-offset-2">hq@swinfosystems.tech</a>
 </p>
 </div>

 {/* Support details — what we help with */}
 <div className="mt-12 p-8 bg-white/[0.03] dark:bg-[#0f131d]/[0.03] rounded-2xl border border-white/[0.07] text-left">
 <h2 className="text-2xl font-semibold mb-6 text-center">{c.helpTitle}</h2>
 <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm leading-relaxed">
 <div>
 <h3 className="font-semibold text-slate-900 dark:text-white mb-2">{c.help1Title}</h3>
 <p className="text-slate-600 dark:text-white/60">
 {help1Parts.length === 2 ? (
 <>
 {help1Parts[0]}
 <a href="mailto:advsanket01@gmail.com" className="text-slate-700 dark:text-white/80 underline decoration-slate-300 dark:decoration-white/25 underline-offset-2 hover:text-slate-900 dark:hover:text-white ">advsanket01@gmail.com</a>
 {help1Parts[1]}
 </>
 ) : (
 c.help1Text
 )}
 </p>
 </div>
 <div>
 <h3 className="font-semibold text-slate-900 dark:text-white mb-2">{c.help2Title}</h3>
 <p className="text-slate-600 dark:text-white/60">
 {c.help2Text}
 </p>
 </div>
 <div>
 <h3 className="font-semibold text-slate-900 dark:text-white mb-2">{c.help3Title}</h3>
 <p className="text-slate-600 dark:text-white/60">
 {c.help3Text}
 </p>
 </div>
 <div>
 <h3 className="font-semibold text-slate-900 dark:text-white mb-2">{c.help4Title}</h3>
 <p className="text-slate-600 dark:text-white/60">
 {c.help4Text}
 </p>
 </div>
 </div>
 </div>

 <div className="mt-16 p-8 bg-slate-50 dark:bg-white/5 rounded-2xl border border-slate-200 dark:border-white/10 text-center">
 <h2 className="text-2xl font-semibold mb-4">{c.connectTitle}</h2>
 <p className="text-slate-600 dark:text-white/60 mb-6">{c.connectText}</p>
 <a
 href="mailto:advsanket01@gmail.com"
 className="inline-flex items-center px-8 py-3 rounded-xl bg-white text-black font-semibold hover:bg-white/90 transition-all shadow-[0_0_20px_rgba(255,255,255,0.2)]"
 >
 {c.connectBtn}
 </a>
 </div>
 </div>
 );
}
