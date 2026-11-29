// ─────────────────────────────────────────────
// lib/site-i18n/context.tsx
// ─────────────────────────────────────────────
// In-house site language (live 2026-11-28): one language
// for the whole site's content pages, stored in
// localStorage so it survives navigation and reloads.
// The letterpad tool keeps its own aiLang (its header
// switch + the generate route); this context is for the
// content pages only. English is the default.
"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { SiteLang } from "./types";
import { SITE_STRINGS } from "./translations";
import type { SiteStrings } from "./types";

const STORAGE_KEY = "swalekhani-site-lang";

const SiteLangContext = createContext<{
  lang: SiteLang;
  setLang: (l: SiteLang) => void;
  t: SiteStrings;
} | null>(null);

export function SiteLangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<SiteLang>("en");

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored && stored in SITE_STRINGS) setLangState(stored as SiteLang);
    } catch {
      /* storage unavailable — stay on English */
    }
  }, []);

  // Keep the font + language on the <html> element so CSS can
  // pick the best font for the script (see fonts.ts) and the
  // browser knows the page language.
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dataset.siteLang = lang;
  }, [lang]);

  const setLang = useCallback((l: SiteLang) => {
    setLangState(l);
    try {
      window.localStorage.setItem(STORAGE_KEY, l);
    } catch {
      /* storage unavailable — the switch still works in-memory */
    }
  }, []);

  const value = useMemo(
    () => ({ lang, setLang, t: SITE_STRINGS[lang] }),
    [lang, setLang]
  );

  return (
    <SiteLangContext.Provider value={value}>
      {children}
    </SiteLangContext.Provider>
  );
}

export function useSiteLang() {
  const ctx = useContext(SiteLangContext);
  if (!ctx) throw new Error("useSiteLang must be used inside SiteLangProvider");
  return ctx;
}
