// ─────────────────────────────────────────────
// components/SiteLangSwitch.tsx
// ─────────────────────────────────────────────
// In-house site language switch (live 2026-11-28): a
// globe icon + a grouped dropdown in the site header.
// It sets the site language (SiteLangProvider) — every
// content page renders from the in-house translations in
// src/lib/site-i18n. No external translation service.
// The letterpad has its own switch and this header is
// hidden there, so the switch never touches a letter.
"use client";

import { ALL_LANGS, LANG_META } from "@/lib/letterpad/typeProtocols";
import { useSiteLang } from "@/lib/site-i18n/context";
import type { SiteLang } from "@/lib/site-i18n/types";

const INDIAN = ["hi", "mr", "bn", "ta", "te", "gu", "pa", "kn", "ml", "ur", "or", "as"];
const WORLD = ["es", "fr", "de", "pt", "ar", "ru", "zh", "ja", "ko", "it", "tr", "nl"];

export default function SiteLangSwitch() {
  const { lang, setLang, t } = useSiteLang();

  return (
    <label
      className="inline-flex items-center gap-1.5 flex-shrink-0"
      title={t.chrome.langLabel}
    >
      <span aria-hidden="true" className="text-[15px] leading-none">
        🌐
      </span>
      <select
        className="appearance-none bg-white dark:bg-white/[0.03] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-[10px] px-2 py-1.5 font-sans text-xs font-bold cursor-pointer max-w-[132px] sm:max-w-[150px]"
        value={lang}
        onChange={(e) => setLang(e.target.value as SiteLang)}
        aria-label={t.chrome.langLabel}
      >
        <option value="en">
          {LANG_META.en.nativeName} ({LANG_META.en.name})
        </option>
        <optgroup label={t.chrome.langIndian}>
          {ALL_LANGS.filter((c) => INDIAN.includes(c)).map((c) => (
            <option key={c} value={c}>
              {LANG_META[c].nativeName} ({LANG_META[c].name})
            </option>
          ))}
        </optgroup>
        <optgroup label={t.chrome.langWorld}>
          {ALL_LANGS.filter((c) => WORLD.includes(c)).map((c) => (
            <option key={c} value={c}>
              {LANG_META[c].nativeName} ({LANG_META[c].name})
            </option>
          ))}
        </optgroup>
      </select>
    </label>
  );
}
