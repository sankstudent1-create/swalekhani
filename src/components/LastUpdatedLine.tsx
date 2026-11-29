// ─────────────────────────────────────────────
// components/LastUpdatedLine.tsx
// ─────────────────────────────────────────────
// Client component for the "Last updated:" line on the
// legal pages. The legal pages are server components (they
// keep their `metadata` exports) and the label comes from
// the site translations dictionary, so only this one line
// needs the site-language hook. The date itself is computed
// on the server and passed in as a plain string. The legal
// body paragraphs stay in English by design.
"use client";

import { useSiteLang } from "@/lib/site-i18n/context";

export default function LastUpdatedLine({ date }: { date: string }) {
 const { t } = useSiteLang();
 return (
 <p className="mb-4">
 {t.legal.lastUpdated} {date}
 </p>
 );
}
