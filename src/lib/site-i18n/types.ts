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
  // Header controls.
  menuOpen: string;
  menuClose: string;
  langLabel: string;
  langIndian: string;
  langWorld: string;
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
  // Final CTA button (the page renders "Start drafting — it's
  // free", not finalCta).
  finalBtn: string;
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
// lastUpdated is the label before the dynamic date
// ("Last updated: 28/11/2026").
export interface LegalStrings {
  disclaimerTitle: string;
  privacyTitle: string;
  termsTitle: string;
  intro: string;
  lastUpdated: string;
}

// ─────────────────────────────────────────────
// Audit 2026-11-28 — every remaining hardcoded English
// UI string, grouped by page. The letter previews and
// the LetterVisual mock letter are example letters, not
// UI, and are NOT in this dictionary. Ad-slot labels
// ("Sponsored Content", "Advertisement") are ad-network
// disclosures, not site content — also excluded. Tag
// chips on template/format cards double as search
// keywords and are not translated. The "No templates /
// No formats matched" keys are the sentence prefix only;
// the page appends the quoted search query.
// ─────────────────────────────────────────────

// Homepage FAQ (4 questions + answers).
export interface HomeFaqStrings {
  q1: string;
  a1: string;
  q2: string;
  a2: string;
  q3: string;
  a3: string;
  q4: string;
  a4: string;
}

// Homepage profession template cards (6 × name + desc).
export interface HomeTemplateCardsStrings {
  corporateName: string;
  corporateDesc: string;
  advocateName: string;
  advocateDesc: string;
  clinicName: string;
  clinicDesc: string;
  caName: string;
  caDesc: string;
  contractorName: string;
  contractorDesc: string;
  freelancerName: string;
  freelancerDesc: string;
}

// Homepage format cards (4 × name + desc).
export interface HomeFormatCardsStrings {
  rtiName: string;
  rtiDesc: string;
  complaintName: string;
  complaintDesc: string;
  leaveName: string;
  leaveDesc: string;
  officeOrderName: string;
  officeOrderDesc: string;
}

// Homepage AI-playground sample prompts (4 × lang, category,
// title, prompt, subject). Preview letter bodies excluded.
export interface HomePromptStrings {
  p1Lang: string;
  p1Category: string;
  p1Title: string;
  p1Prompt: string;
  p1Subject: string;
  p2Lang: string;
  p2Category: string;
  p2Title: string;
  p2Prompt: string;
  p2Subject: string;
  p3Lang: string;
  p3Category: string;
  p3Title: string;
  p3Prompt: string;
  p3Subject: string;
  p4Lang: string;
  p4Category: string;
  p4Title: string;
  p4Prompt: string;
  p4Subject: string;
}

// Homepage AI playground + section links + preview labels.
export interface HomePlaygroundStrings {
  viewAllTemplates: string;
  allFormats: string;
  describeOwn: string;
  describePlaceholder: string;
  draftBtn: string;
  livePreview: string;
  copyText: string;
  copied: string;
  subjectLabel: string;
  openInStudio: string;
  privateNote: string;
}

// Templates gallery page — filters, cards, bottom strip, CTA.
export interface TemplatesPageStrings {
  eyebrow: string;
  searchPlaceholder: string;
  catAll: string;
  catLegal: string;
  catMedical: string;
  catBusiness: string;
  catPublic: string;
  catEducation: string;
  noMatch: string;
  resetFilters: string;
  viewFormat: string;
  useIt: string;
  strip1Title: string;
  strip1Desc: string;
  strip2Title: string;
  strip2Desc: string;
  strip3Title: string;
  strip3Desc: string;
  ctaTitle: string;
  ctaText: string;
  ctaBtn: string;
  advocateName: string;
  advocateDesc: string;
  advocateBadge: string;
  companyName: string;
  companyDesc: string;
  companyBadge: string;
  schoolName: string;
  schoolDesc: string;
  schoolBadge: string;
  doctorName: string;
  doctorDesc: string;
  doctorBadge: string;
  shopName: string;
  shopDesc: string;
  shopBadge: string;
  caName: string;
  caDesc: string;
  caBadge: string;
  realEstateName: string;
  realEstateDesc: string;
  realEstateBadge: string;
  coachingName: string;
  coachingDesc: string;
  coachingBadge: string;
  clinicName: string;
  clinicDesc: string;
  clinicBadge: string;
  restaurantName: string;
  restaurantDesc: string;
  restaurantBadge: string;
  ngoName: string;
  ngoDesc: string;
  ngoBadge: string;
  contractorName: string;
  contractorDesc: string;
  contractorBadge: string;
  housingName: string;
  housingDesc: string;
  housingBadge: string;
  freelancerName: string;
  freelancerDesc: string;
  freelancerBadge: string;
}

// Formats library page — filters, cards, FAQ.
export interface FormatsPageStrings {
  breadcrumbHome: string;
  breadcrumbCurrent: string;
  eyebrow: string;
  searchPlaceholder: string;
  catAll: string;
  catCorporate: string;
  catHr: string;
  catLegal: string;
  catBanking: string;
  noMatch: string;
  resetFilters: string;
  readGuide: string;
  draft: string;
  openInStudioDraft: string;
  faqTitle: string;
  faqSub: string;
  faq1Q: string;
  faq1A: string;
  faq2Q: string;
  faq2A: string;
  faq3Q: string;
  faq3A: string;
  leaveTitle: string;
  leaveDesc: string;
  leaveBadge: string;
  policeTitle: string;
  policeDesc: string;
  policeBadge: string;
  legalNoticeTitle: string;
  legalNoticeDesc: string;
  legalNoticeBadge: string;
  officeOrderTitle: string;
  officeOrderDesc: string;
  officeOrderBadge: string;
  rtiTitle: string;
  rtiDesc: string;
  rtiBadge: string;
  consumerTitle: string;
  consumerDesc: string;
  consumerBadge: string;
  bankTitle: string;
  bankDesc: string;
  bankBadge: string;
  electricityTitle: string;
  electricityDesc: string;
  electricityBadge: string;
  bonafideTitle: string;
  bonafideDesc: string;
  bonafideBadge: string;
}

// Contact page — the actual page content (the older
// ContactStrings keys are generic and do not match the
// page; they are kept untouched).
export interface ContactPageStrings {
  title: string;
  subtitle: string;
  methodEmail: string;
  methodSupport: string;
  methodSupportText: string;
  methodWebsite: string;
  helpTitle: string;
  help1Title: string;
  help1Text: string;
  help2Title: string;
  help2Text: string;
  help3Title: string;
  help3Text: string;
  help4Title: string;
  help4Text: string;
  connectTitle: string;
  connectText: string;
  connectBtn: string;
}

// About page body — values, heritage/vision, why-choose
// items, contact block, final CTA, local footer line.
export interface AboutBodyStrings {
  backToStudio: string;
  value1Title: string;
  value1Desc: string;
  value2Title: string;
  value2Desc: string;
  value3Title: string;
  value3Desc: string;
  value4Title: string;
  value4Desc: string;
  heritageTitle: string;
  heritageText: string;
  visionTitle: string;
  visionText: string;
  why1Title: string;
  why1Desc: string;
  why2Title: string;
  why2Desc: string;
  why3Title: string;
  why3Desc: string;
  why4Title: string;
  why4Desc: string;
  why5Title: string;
  why5Desc: string;
  why6Title: string;
  why6Desc: string;
  contactTitle: string;
  contactText: string;
  websiteLabel: string;
  emailLabel: string;
  ctaTitle: string;
  ctaText: string;
  ctaBtn: string;
  footer: string;
}

// Offline page.
export interface OfflineStrings {
  eyebrow: string;
  title: string;
  text: string;
  openStudio: string;
  about: string;
}

export interface SiteStrings {
  chrome: SiteChromeStrings;
  home: HomeStrings;
  about: AboutStrings;
  contact: ContactStrings;
  listing: ListingStrings;
  legal: LegalStrings;
  faq: HomeFaqStrings;
  templateCards: HomeTemplateCardsStrings;
  formatCards: HomeFormatCardsStrings;
  prompts: HomePromptStrings;
  playground: HomePlaygroundStrings;
  templatesPage: TemplatesPageStrings;
  formatsPage: FormatsPageStrings;
  contactPage: ContactPageStrings;
  aboutBody: AboutBodyStrings;
  offline: OfflineStrings;
}
