// ─────────────────────────────────────────────
// app/offline/OfflineContent.tsx
// ─────────────────────────────────────────────
// Client component holding the offline page's translated
// content. The page itself stays a server component so it
// can keep its `metadata` export; only this content needs
// the site-language hook.
"use client";

import Link from "next/link";
import { useSiteLang } from "@/lib/site-i18n/context";

export default function OfflineContent() {
 const { t } = useSiteLang();
 const o = t.offline;
 return (
 <section className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-white/10 bg-white/[0.03] dark:bg-[#0f131d]/[0.03] p-8 text-center">
 <p className="text-xs uppercase tracking-[0.2em] text-foreground/50">{o.eyebrow}</p>
 <h1 className="mt-3 text-3xl font-bold">{o.title}</h1>
 <p className="mt-3 text-foreground/70">
 {o.text}
 </p>
 <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
 <Link href="/" className="ui-btn-primary">{o.openStudio}</Link>
 <Link href="/about" className="ui-btn-secondary">{o.about}</Link>
 </div>
 </section>
 );
}
