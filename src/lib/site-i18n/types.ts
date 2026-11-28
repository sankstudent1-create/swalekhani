// ─────────────────────────────────────────────
// lib/site-i18n/types.ts
// ─────────────────────────────────────────────
// In-house site translations (live 2026-11-28, at the
// user's ask): every word of the site's content pages is
// translated in-house and stored here — no external
// translation service, no Google Translate. The letterpad
// tool has its own system (uiStrings + the generate route);
// this dictionary covers the site chrome (Navigation,
// Footer) and the content pages (home, about, templates,
// formats, contact, legal).
//
// The dictionary is one object per language, keyed by the
// same SiteLang codes as the letterpad (25 languages).
// English is the source of truth; every other language
// must have every key (TypeScript enforces it — a missing
// key is a compile error, so a page can never render a
// blank string for a language).
import type { AILang } from "../letterpad/typeProtocols";

export type SiteLang = Exclude<AILang, "bi">;

// The site chrome — Navigation links + Footer. These appear
// on every page, so they are the first strings a visitor
// reads in their own language.
export interface SiteChromeStrings {
  navStudio: string;
  navTemplates: string;
  navFormats: string;
  navAbout: string;
  navContact: string;
  footerTagline: string;
  footerRights: string;
  footerMadeWith: string;
}

// Homepage — hero + sections + FAQ. The sample prompts and
// the letter previews stay in their original language (they
// are examples of letters, not site chrome).
export interface HomeStrings {
  heroBadge: string;
  heroTitleA: string;
  heroTitleB: string;
  heroSubtitle: string;
  ctaStart: string;
  ctaBrowseTemplates: string;
  heroTrust: string;
  professionsTitle: string;
  professionsSub: string;
  stepsTitle: string;
  stepsEyebrow: string;
  stepsSub: string;
  step1Title: string;
  step1Text: string;
  step2Title: string;
  step2Text: string;
  step3Title: string;
  step3Text: string;
  studioTitle: string;
  studioSub: string;
  formatsTitle: string;
  formatsSub: string;
  faqTitle: string;
  faqSub: string;
  finalTitle: string;
  finalSub: string;
  finalCta: string;
}

// About page.
export interface AboutStrings {
  title: string;
  subtitle: string;
  missionTitle: string;
  missionText: string;
  whatTitle: string;
  whatText: string;
  promiseTitle: string;
  promiseText: string;
}

// Contact page.
export interface ContactStrings {
  title: string;
  subtitle: string;
  emailLabel: string;
  messageLabel: string;
  sendLabel: string;
  note: string;
}

// Templates + Formats listing pages (shared heading shape).
export interface ListingStrings {
  templatesTitle: string;
  templatesSub: string;
  formatsTitle: string;
  formatsSub: string;
  useTemplate: string;
}

// Legal pages — short headings only; the legal body stays
// in English (it is a legal text, and a machine-quality
// translation of legal wording would be worse than the
// original). The headings and the intro line are translated.
export interface LegalStrings {
  disclaimerTitle: string;
  privacyTitle: string;
  termsTitle: string;
  intro: string;
}

export interface SiteStrings {
  chrome: SiteChromeStrings;
  home: HomeStrings;
  about: AboutStrings;
  contact: ContactStrings;
  listing: ListingStrings;
  legal: LegalStrings;
}
