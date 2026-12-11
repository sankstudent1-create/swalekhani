// ─────────────────────────────────────────────
// components/SiteLangSwitch.tsx
// ─────────────────────────────────────────────
// In-house site language switch: the compact globe pill
// (CompactLangPicker, 2026-12-11) in the site header.
// It sets the site language (SiteLangProvider) — every
// content page renders from the in-house translations in
// src/lib/site-i18n. No external translation service.
// The letterpad has its own switch and this header is
// hidden there, so the switch never touches a letter.
"use client";

import CompactLangPicker from "./CompactLangPicker";
import { useSiteLang } from "@/lib/site-i18n/context";
import type { SiteLang } from "@/lib/site-i18n/types";

export default function SiteLangSwitch() {
  const { lang, setLang, t } = useSiteLang();

  return (
    <CompactLangPicker
      value={lang}
      onChange={(code) => setLang(code as SiteLang)}
      ariaLabel={t.chrome.langLabel}
      indianLabel={t.chrome.langIndian}
      worldLabel={t.chrome.langWorld}
    />
  );
}
