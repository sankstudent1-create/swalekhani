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
//
// Fallback (live 2026-11-28): Google bot-checks some
// networks (datacenter / VPN / shared IPs) and serves its
// "unusual traffic" page instead of the widget script, so
// the dropdown never renders there. If the widget has not
// rendered after 8 seconds, a fallback language select is
// shown instead: picking a language opens the current page
// in Google Translate's web translator
// (translate.google.com/translate?sl=..&tl=..&u=..), which
// is a normal page navigation and works even where the
// script is blocked.
"use client";

import { useEffect, useState } from "react";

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

// The site's 25 languages: [Google code, English name, native name].
// Chinese is zh-CN in Google Translate.
const FALLBACK_LANGS: [string, string, string][] = [
  ["hi", "Hindi", "हिन्दी"],
  ["mr", "Marathi", "मराठी"],
  ["bn", "Bengali", "বাংলা"],
  ["ta", "Tamil", "தமிழ்"],
  ["te", "Telugu", "తెలుగు"],
  ["gu", "Gujarati", "ગુજરાતી"],
  ["pa", "Punjabi", "ਪੰਜਾਬੀ"],
  ["kn", "Kannada", "ಕನ್ನಡ"],
  ["ml", "Malayalam", "മലയാളം"],
  ["ur", "Urdu", "اردو"],
  ["or", "Odia", "ଓଡ଼ିଆ"],
  ["as", "Assamese", "অসমীয়া"],
  ["es", "Spanish", "Español"],
  ["fr", "French", "Français"],
  ["de", "German", "Deutsch"],
  ["pt", "Portuguese", "Português"],
  ["ar", "Arabic", "العربية"],
  ["ru", "Russian", "Русский"],
  ["zh-CN", "Chinese", "中文"],
  ["ja", "Japanese", "日本語"],
  ["ko", "Korean", "한국어"],
  ["it", "Italian", "Italiano"],
  ["tr", "Turkish", "Türkçe"],
  ["nl", "Dutch", "Nederlands"],
];

const INCLUDED = FALLBACK_LANGS.map(([c]) => c).join(",");

export default function GoogleTranslate() {
  const [widgetFailed, setWidgetFailed] = useState(false);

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

    // If the widget never renders (its script was blocked by
    // Google's bot check on this network), fall back to the
    // Google Translate web proxy after 8 seconds.
    const t = window.setTimeout(() => {
      if (!document.querySelector(".goog-te-combo")) setWidgetFailed(true);
    }, 8000);
    return () => window.clearTimeout(t);
  }, []);

  // Fallback: open the current page in Google Translate's web
  // translator. This is the standard "translate this page" link
  // (translate.google.com/translate?sl=..&tl=..&u=..) — a normal
  // page navigation, so it works even where the widget script
  // itself is blocked. (An earlier version used the
  // <host>.translate.goog proxy, but that host is intercepted on
  // some networks and returns a certificate error.)
  const openTranslated = (code: string) => {
    const page = encodeURIComponent(window.location.href);
    window.location.href = `https://translate.google.com/translate?sl=en&tl=${encodeURIComponent(code)}&u=${page}`;
  };

  return (
    <div
      className="google-translate-wrap"
      title="Translate this site — free, automatic"
    >
      <span aria-hidden="true" className="google-translate-globe">
        🌐
      </span>
      {widgetFailed ? (
        <select
          className="google-translate-fallback"
          aria-label="Translate this site"
          defaultValue=""
          onChange={(e) => {
            if (e.target.value) openTranslated(e.target.value);
          }}
        >
          <option value="" disabled>
            Translate
          </option>
          {FALLBACK_LANGS.map(([code, name, native]) => (
            <option key={code} value={code}>
              {native} ({name})
            </option>
          ))}
        </select>
      ) : (
        <div id="google_translate_element" />
      )}
    </div>
  );
}
