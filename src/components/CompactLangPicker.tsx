// ─────────────────────────────────────────────
// components/CompactLangPicker.tsx
// ─────────────────────────────────────────────
// Compact language picker (2026-12-11): a new-age pill —
// globe + short label + chevron — instead of a wide native
// <select> that ate header space and squeezed the other
// controls on a phone. On a small screen the label shrinks
// to the language code (EN / HI / MR …), so the header
// never wraps or pushes buttons off-screen. The menu is
// grouped (Indian / World), shows native + English names,
// and closes on outside click or Escape.
// Used by BOTH headers: the site header (SiteLangSwitch)
// and the studio Appbar, so the language bar looks and
// behaves the same on every page.
"use client";

import React, { useEffect, useRef, useState } from "react";
import { Globe, ChevronDown, Check } from "lucide-react";
import { ALL_LANGS, LANG_META } from "@/lib/letterpad/typeProtocols";
import styles from "./CompactLangPicker.module.css";

const INDIAN = ["hi", "mr", "bn", "ta", "te", "gu", "pa", "kn", "ml", "ur", "or", "as"];
const WORLD = ["es", "fr", "de", "pt", "ar", "ru", "zh", "ja", "ko", "it", "tr", "nl"];

interface CompactLangPickerProps {
  /** Current language code ('en', 'hi', …, or 'bi' in the studio). */
  value: string;
  onChange: (code: string) => void;
  /** Accessible name for the button, in the current language. */
  ariaLabel: string;
  indianLabel: string;
  worldLabel: string;
  /** Studio only: offer the Bilingual letter language too. */
  includeBilingual?: boolean;
  bilingualLabel?: string;
}

export default function CompactLangPicker({
  value,
  onChange,
  ariaLabel,
  indianLabel,
  worldLabel,
  includeBilingual = false,
  bilingualLabel = "Bilingual (English + मराठी / हिन्दी)",
}: CompactLangPickerProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  // Outside click / Escape closes; focus returns to the pill.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open ]);

  const isBi = value === "bi";
  const meta = !isBi && value in LANG_META ? LANG_META[value as keyof typeof LANG_META] : LANG_META.en;
  const fullLabel = isBi ? "Bilingual" : meta.nativeName;
  const codeLabel = isBi ? "BI" : value.toUpperCase();

  const pick = (code: string) => {
    onChange(code);
    setOpen(false);
    btnRef.current?.focus();
  };

  const item = (code: string, native: string, english: string) => (
    <button
      key={code}
      type="button"
      role="option"
      aria-selected={value === code}
      className={`${styles.item} ${value === code ? styles.itemActive : ""}`}
      onClick={() => pick(code)}
    >
      <span className={styles.itemNative}>{native}</span>
      <span className={styles.itemEnglish}>{english}</span>
      {value === code && <Check size={15} strokeWidth={3} className={styles.itemCheck} aria-hidden="true" />}
    </button>
  );

  return (
    <div ref={rootRef} className={styles.root}>
      <button
        ref={btnRef}
        type="button"
        className={styles.pill}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={ariaLabel}
        onClick={() => setOpen((o) => !o)}
      >
        <Globe size={15} strokeWidth={2.2} aria-hidden="true" className={styles.globe} />
        <span className={styles.labelFull}>{fullLabel}</span>
        <span className={styles.labelCode} aria-hidden="true">{codeLabel}</span>
        <ChevronDown
          size={13}
          strokeWidth={2.6}
          aria-hidden="true"
          className={`${styles.chevron} ${open ? styles.chevronOpen : ""}`}
        />
      </button>
      {open && (
        <div className={styles.menu} role="listbox" aria-label={ariaLabel}>
          {item("en", LANG_META.en.nativeName, LANG_META.en.name)}
          <div className={styles.groupLabel}>{indianLabel}</div>
          {ALL_LANGS.filter((c) => INDIAN.includes(c)).map((c) =>
            item(c, LANG_META[c].nativeName, LANG_META[c].name)
          )}
          <div className={styles.groupLabel}>{worldLabel}</div>
          {ALL_LANGS.filter((c) => WORLD.includes(c)).map((c) =>
            item(c, LANG_META[c].nativeName, LANG_META[c].name)
          )}
          {includeBilingual && (
            <>
              <div className={styles.groupLabel}>🌐</div>
              {item("bi", bilingualLabel, "")}
            </>
          )}
        </div>
      )}
    </div>
  );
}
