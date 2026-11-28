// ─────────────────────────────────────────────
// components/GoogleTranslate.tsx
// ─────────────────────────────────────────────
// Free automatic translation for the whole site (live
// 2026-11-28, at the user's ask): the Google Translate
// website widget. It is free, needs no API key and no
// manual translation of any string — it translates the
// page in the browser, on every page it is shown on.
// The letterpad tool page has its own language system
// (the header globe dropdown + uiStrings + the generate
// route), so this widget is NOT loaded there: it lives
// inside Navigation, which returns null on the letterpad
// page, so the script never loads on that page and
// Google Translate cannot touch a generated letter.
// The widget sets a googtrans cookie when the user picks
// a language; it only translates pages that load this
// script, so the letterpad stays untouched.
"use client";

import { useEffect } from "react";

declare global {
  interface Window {
    googleTranslateElementInit?: () => void;
    google?: {
      translate: {
        TranslateElement: new (
          options: {
            pageLanguage: string;
            includedLanguages: string;
            layout?: unknown;
            autoDisplay?: boolean;
          },
          elementId: string
        ) => unknown;
      };
    };
  }
}

// The site's 25 languages, in Google Translate codes
// (Chinese is zh-CN there). English is the source.
const INCLUDED = [
  "hi", "mr", "bn", "ta", "te", "gu", "pa", "kn", "ml", "ur", "or", "as",
  "es", "fr", "de", "pt", "ar", "ru", "zh-CN", "ja", "ko", "it", "tr", "nl",
].join(",");

export default function GoogleTranslate() {
  useEffect(() => {
    // The widget script calls this global once it loads.
    window.googleTranslateElementInit = () => {
      if (!window.google?.translate) return;
      new window.google.translate.TranslateElement(
        {
          pageLanguage: "en",
          includedLanguages: INCLUDED,
          autoDisplay: false,
        },
        "google_translate_element"
      );
    };

    // Load the (free) Google Translate widget script once.
    const id = "google-translate-script";
    if (!document.getElementById(id)) {
      const s = document.createElement("script");
      s.id = id;
      s.src =
        "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
      s.async = true;
      document.body.appendChild(s);
    } else if (window.google?.translate) {
      // Script already loaded (e.g. client-side navigation):
      // re-initialise the widget for this page.
      window.googleTranslateElementInit?.();
    }
  }, []);

  return (
    <div
      className="google-translate-wrap"
      title="Translate this site — free, automatic"
    >
      <span aria-hidden="true" className="google-translate-globe">
        🌐
      </span>
      <div id="google_translate_element" />
    </div>
  );
}
