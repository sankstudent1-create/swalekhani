// ─────────────────────────────────────────────
// lib/site-i18n/fonts.ts
// ─────────────────────────────────────────────
// Best font per language (live 2026-11-28, in-house):
// the bundled Noto Sans fonts in public/fonts/ (the same
// files the PDF uses), served via @font-face in
// globals.css — no external font service, no Google Fonts
// dependency. Each language gets the font made for its
// script. Latin + Cyrillic use the site's Outfit/Poppins
// (already loaded). CJK (Chinese/Japanese/Korean) has no
// bundled font — each is ~8MB, too big to ship — so those
// three fall back to the device's system CJK fonts, which
// render correctly on phones and desktops.
import type { SiteLang } from "./types";

// The @font-face family name for a language's script font,
// or null when the site font already covers it.
export function siteFontFamily(lang: SiteLang): string | null {
  switch (lang) {
    case "hi":
    case "mr":
      // Poppins first for Devanagari — it ships a Devanagari
      // subset (loaded in layout.tsx) and matches the site's
      // heading font; Noto Sans Devanagari is the fallback.
      return "'Poppins', 'Noto Sans Devanagari', sans-serif";
    case "bn":
    case "as":
      return "'Noto Sans Bengali', sans-serif";
    case "ta":
      return "'Noto Sans Tamil', sans-serif";
    case "te":
      return "'Noto Sans Telugu', sans-serif";
    case "gu":
      return "'Noto Sans Gujarati', sans-serif";
    case "pa":
      return "'Noto Sans Gurmukhi', sans-serif";
    case "kn":
      return "'Noto Sans Kannada', sans-serif";
    case "ml":
      return "'Noto Sans Malayalam', sans-serif";
    case "ur":
    case "ar":
      return "'Noto Naskh Arabic', sans-serif";
    case "or":
      return "'Noto Sans Oriya', sans-serif";
    case "ru":
      return "'Noto Sans', 'Outfit', sans-serif";
    case "zh":
      return "'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', sans-serif";
    case "ja":
      return "'Hiragino Sans', 'Yu Gothic', 'Noto Sans JP', sans-serif";
    case "ko":
      return "'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', sans-serif";
    default:
      return null;
  }
}
