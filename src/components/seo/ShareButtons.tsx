"use client";

import React, { useState } from 'react';
import { Share2, Copy, Check, Send } from 'lucide-react';
import { useSiteLang } from '@/lib/site-i18n/context';

interface ShareButtonsProps {
 title: string;
 url?: string;
 description?: string;
}

export default function ShareButtons({ title, url, description }: ShareButtonsProps) {
 const { t } = useSiteLang();
 const [copied, setCopied] = useState(false);

 const shareUrl = typeof window !== 'undefined' 
 ? (url || window.location.href) 
 : (url || 'https://swalekhani.swinfosystems.tech');

 const shareText = `${title} - Free format & generator on Swalekhani:\n${shareUrl}`;
 const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`;
 const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(title)}`;

 const handleCopy = async () => {
 try {
 if (typeof navigator !== 'undefined' && navigator.clipboard) {
 await navigator.clipboard.writeText(shareUrl);
 setCopied(true);
 setTimeout(() => setCopied(false), 2500);
 }
 } catch (err) {
 console.error('Failed to copy link', err);
 }
 };

 return (
 <div className="p-4 sm:p-5 rounded-2xl bg-white/[0.03] dark:bg-[#0f131d]/[0.03] border border-slate-200 dark:border-white/10 backdrop-blur-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 my-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
 <div className="flex items-center gap-2.5">
 <div className="w-9 h-9 rounded-xl bg-brand-orange/10 border border-brand-orange/20 flex items-center justify-center">
 <Share2 className="w-4 h-4 text-brand-orange" />
 </div>
 <div>
 <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{t.detailShared.shareTitle}</h4>
 <p className="text-xs text-slate-600 dark:text-white/60">{t.detailShared.shareSub}</p>
 </div>
 </div>

 <div className="flex items-center gap-2 w-full sm:w-auto">
 {/* WhatsApp */}
 <a
 href={whatsappUrl}
 target="_blank"
 rel="noopener noreferrer"
 className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-[#25D366]/15 hover:bg-[#25D366]/25 text-[#25D366] border border-[#25D366]/30 text-xs font-medium transition-all"
 >
 <span>{t.detailShared.shareWhatsApp}</span>
 </a>

 {/* Telegram */}
 <a
 href={telegramUrl}
 target="_blank"
 rel="noopener noreferrer"
 className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-[#0088cc]/15 hover:bg-[#0088cc]/25 text-[#29b6f6] border border-[#0088cc]/30 text-xs font-medium transition-all"
 >
 <Send className="w-3.5 h-3.5" />
 <span>{t.detailShared.shareTelegram}</span>
 </a>

 {/* Copy Link */}
 <button
 onClick={handleCopy}
 className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-white/[0.05] dark:bg-[#0f131d]/[0.05] hover:bg-white/[0.1] text-slate-700 dark:text-white/80 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-white/10 text-xs font-medium transition-all"
 >
 {copied ? (
 <>
 <Check className="w-3.5 h-3.5 text-emerald-600" />
 <span className="text-emerald-600">{t.detailShared.shareCopied}</span>
 </>
 ) : (
 <>
 <Copy className="w-3.5 h-3.5" />
 <span>{t.detailShared.shareCopyLink}</span>
 </>
 )}
 </button>
 </div>
 </div>
 );
}
