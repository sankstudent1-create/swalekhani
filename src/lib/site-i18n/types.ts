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
  navLogin: string;
  navDashboard: string;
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
  cookiesTitle: string;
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

// Chrome shared by all 9 template/format detail pages (breadcrumbs,
// share bar, FAQ eyebrow). The "All Formats" secondary button is shared
// by the 4 format pages; template pages each have their own secondary label.
export interface DetailSharedStrings {
  breadcrumbHome: string;
  breadcrumbTemplates: string;
  breadcrumbFormats: string;
  allFormatsBtn: string;
  shareTitle: string;
  shareSub: string;
  shareWhatsApp: string;
  shareTelegram: string;
  shareCopyLink: string;
  shareCopied: string;
  faqEyebrow: string;
}

// Dynamic template detail page (/templates/[slug]) — page chrome, the
// ProfessionTemplateClient customizer/preview strings, and the per-template
// data from src/data/profession-templates.ts (10 templates). shortDesc and
// badge are NOT repeated here — they already live in templatesPage.
// {profession} is a placeholder the wiring step replaces with the template's
// profession name. Sample letter bodies/recipients/subjects are example
// letters and are NOT in the dictionary; only their titles/descriptions are.
export interface SlugDetailStrings {
  customizeBtn: string;
  allTemplatesBtn: string;
  relatedTitle: string;
  howToStep1Name: string;
  howToStep1Text: string;
  howToStep2Name: string;
  howToStep2Text: string;
  howToStep3Name: string;
  howToStep3Text: string;
  howToStep4Name: string;
  howToStep4Text: string;
  canvasLabel: string;
  canvasSize: string;
  canvasFooterPowered: string;
  canvasFooterConfidential: string;
  useInGenerator: string;
  printA4: string;
  copyLetterText: string;
  copied: string;
  customizeTitle: string;
  customizeSub: string;
  themeColorLabel: string;
  sampleSelectLabel: string;
  sampleLabel: string;
  openFullStudioData: string;
  samplesTitle: string;
  loadInCanvas: string;
  editWithAI: string;
  guideTitle: string;
  faqTitle: string;
  faqSub: string;
  relatedSectionTitle: string;
  viewAllTemplates: string;
  ctaTitle: string;
  ctaText: string;
  openFullDraftStudio: string;
  colorOriginal: string;
  colorRoyalNavy: string;
  colorEmerald: string;
  colorCrimson: string;
  colorAmberGold: string;
  colorSlateDark: string;
  colorPurple: string;
  advocateProfession: string;
  advocateTitle: string;
  advocateIntro: string;
  advocateSample1Title: string;
  advocateSample1Desc: string;
  advocateSample2Title: string;
  advocateSample2Desc: string;
  advocateGuide1Title: string;
  advocateGuide1Rule: string;
  advocateGuide1Importance: string;
  advocateGuide2Title: string;
  advocateGuide2Rule: string;
  advocateGuide2Importance: string;
  advocateGuide3Title: string;
  advocateGuide3Rule: string;
  advocateGuide3Importance: string;
  advocateGuide4Title: string;
  advocateGuide4Rule: string;
  advocateGuide4Importance: string;
  advocateGuide5Title: string;
  advocateGuide5Rule: string;
  advocateGuide5Importance: string;
  advocateFaq1Q: string;
  advocateFaq1A: string;
  advocateFaq2Q: string;
  advocateFaq2A: string;
  advocateFaq3Q: string;
  advocateFaq3A: string;
  advocateFaq4Q: string;
  advocateFaq4A: string;
  advocateFaq5Q: string;
  advocateFaq5A: string;
  advocateFaq6Q: string;
  advocateFaq6A: string;
  advocateField1Label: string;
  advocateField2Label: string;
  advocateField3Label: string;
  advocateField4Label: string;
  advocateField5Label: string;
  advocateField6Label: string;
  advocateField7Label: string;
  caAccountantProfession: string;
  caAccountantTitle: string;
  caAccountantIntro: string;
  caAccountantSample1Title: string;
  caAccountantSample1Desc: string;
  caAccountantSample2Title: string;
  caAccountantSample2Desc: string;
  caAccountantGuide1Title: string;
  caAccountantGuide1Rule: string;
  caAccountantGuide1Importance: string;
  caAccountantGuide2Title: string;
  caAccountantGuide2Rule: string;
  caAccountantGuide2Importance: string;
  caAccountantGuide3Title: string;
  caAccountantGuide3Rule: string;
  caAccountantGuide3Importance: string;
  caAccountantGuide4Title: string;
  caAccountantGuide4Rule: string;
  caAccountantGuide4Importance: string;
  caAccountantGuide5Title: string;
  caAccountantGuide5Rule: string;
  caAccountantGuide5Importance: string;
  caAccountantFaq1Q: string;
  caAccountantFaq1A: string;
  caAccountantFaq2Q: string;
  caAccountantFaq2A: string;
  caAccountantFaq3Q: string;
  caAccountantFaq3A: string;
  caAccountantFaq4Q: string;
  caAccountantFaq4A: string;
  caAccountantField1Label: string;
  caAccountantField2Label: string;
  caAccountantField3Label: string;
  caAccountantField4Label: string;
  caAccountantField5Label: string;
  caAccountantField6Label: string;
  caAccountantField7Label: string;
  realEstateDealerProfession: string;
  realEstateDealerTitle: string;
  realEstateDealerIntro: string;
  realEstateDealerSample1Title: string;
  realEstateDealerSample1Desc: string;
  realEstateDealerSample2Title: string;
  realEstateDealerSample2Desc: string;
  realEstateDealerGuide1Title: string;
  realEstateDealerGuide1Rule: string;
  realEstateDealerGuide1Importance: string;
  realEstateDealerGuide2Title: string;
  realEstateDealerGuide2Rule: string;
  realEstateDealerGuide2Importance: string;
  realEstateDealerGuide3Title: string;
  realEstateDealerGuide3Rule: string;
  realEstateDealerGuide3Importance: string;
  realEstateDealerGuide4Title: string;
  realEstateDealerGuide4Rule: string;
  realEstateDealerGuide4Importance: string;
  realEstateDealerFaq1Q: string;
  realEstateDealerFaq1A: string;
  realEstateDealerFaq2Q: string;
  realEstateDealerFaq2A: string;
  realEstateDealerFaq3Q: string;
  realEstateDealerFaq3A: string;
  realEstateDealerField1Label: string;
  realEstateDealerField2Label: string;
  realEstateDealerField3Label: string;
  realEstateDealerField4Label: string;
  realEstateDealerField5Label: string;
  realEstateDealerField6Label: string;
  realEstateDealerField7Label: string;
  coachingClassesProfession: string;
  coachingClassesTitle: string;
  coachingClassesIntro: string;
  coachingClassesSample1Title: string;
  coachingClassesSample1Desc: string;
  coachingClassesSample2Title: string;
  coachingClassesSample2Desc: string;
  coachingClassesGuide1Title: string;
  coachingClassesGuide1Rule: string;
  coachingClassesGuide1Importance: string;
  coachingClassesGuide2Title: string;
  coachingClassesGuide2Rule: string;
  coachingClassesGuide2Importance: string;
  coachingClassesGuide3Title: string;
  coachingClassesGuide3Rule: string;
  coachingClassesGuide3Importance: string;
  coachingClassesFaq1Q: string;
  coachingClassesFaq1A: string;
  coachingClassesFaq2Q: string;
  coachingClassesFaq2A: string;
  coachingClassesField1Label: string;
  coachingClassesField2Label: string;
  coachingClassesField3Label: string;
  coachingClassesField4Label: string;
  coachingClassesField5Label: string;
  coachingClassesField6Label: string;
  clinicProfession: string;
  clinicTitle: string;
  clinicIntro: string;
  clinicSample1Title: string;
  clinicSample1Desc: string;
  clinicSample2Title: string;
  clinicSample2Desc: string;
  clinicGuide1Title: string;
  clinicGuide1Rule: string;
  clinicGuide1Importance: string;
  clinicGuide2Title: string;
  clinicGuide2Rule: string;
  clinicGuide2Importance: string;
  clinicGuide3Title: string;
  clinicGuide3Rule: string;
  clinicGuide3Importance: string;
  clinicFaq1Q: string;
  clinicFaq1A: string;
  clinicFaq2Q: string;
  clinicFaq2A: string;
  clinicField1Label: string;
  clinicField2Label: string;
  clinicField3Label: string;
  clinicField4Label: string;
  clinicField5Label: string;
  clinicField6Label: string;
  clinicField7Label: string;
  restaurantHotelProfession: string;
  restaurantHotelTitle: string;
  restaurantHotelIntro: string;
  restaurantHotelSample1Title: string;
  restaurantHotelSample1Desc: string;
  restaurantHotelSample2Title: string;
  restaurantHotelSample2Desc: string;
  restaurantHotelGuide1Title: string;
  restaurantHotelGuide1Rule: string;
  restaurantHotelGuide1Importance: string;
  restaurantHotelGuide2Title: string;
  restaurantHotelGuide2Rule: string;
  restaurantHotelGuide2Importance: string;
  restaurantHotelGuide3Title: string;
  restaurantHotelGuide3Rule: string;
  restaurantHotelGuide3Importance: string;
  restaurantHotelFaq1Q: string;
  restaurantHotelFaq1A: string;
  restaurantHotelFaq2Q: string;
  restaurantHotelFaq2A: string;
  restaurantHotelField1Label: string;
  restaurantHotelField2Label: string;
  restaurantHotelField3Label: string;
  restaurantHotelField4Label: string;
  restaurantHotelField5Label: string;
  restaurantHotelField6Label: string;
  restaurantHotelField7Label: string;
  ngoTrustProfession: string;
  ngoTrustTitle: string;
  ngoTrustIntro: string;
  ngoTrustSample1Title: string;
  ngoTrustSample1Desc: string;
  ngoTrustSample2Title: string;
  ngoTrustSample2Desc: string;
  ngoTrustGuide1Title: string;
  ngoTrustGuide1Rule: string;
  ngoTrustGuide1Importance: string;
  ngoTrustGuide2Title: string;
  ngoTrustGuide2Rule: string;
  ngoTrustGuide2Importance: string;
  ngoTrustGuide3Title: string;
  ngoTrustGuide3Rule: string;
  ngoTrustGuide3Importance: string;
  ngoTrustFaq1Q: string;
  ngoTrustFaq1A: string;
  ngoTrustFaq2Q: string;
  ngoTrustFaq2A: string;
  ngoTrustField1Label: string;
  ngoTrustField2Label: string;
  ngoTrustField3Label: string;
  ngoTrustField4Label: string;
  ngoTrustField5Label: string;
  ngoTrustField6Label: string;
  ngoTrustField7Label: string;
  contractorBuilderProfession: string;
  contractorBuilderTitle: string;
  contractorBuilderIntro: string;
  contractorBuilderSample1Title: string;
  contractorBuilderSample1Desc: string;
  contractorBuilderSample2Title: string;
  contractorBuilderSample2Desc: string;
  contractorBuilderGuide1Title: string;
  contractorBuilderGuide1Rule: string;
  contractorBuilderGuide1Importance: string;
  contractorBuilderGuide2Title: string;
  contractorBuilderGuide2Rule: string;
  contractorBuilderGuide2Importance: string;
  contractorBuilderGuide3Title: string;
  contractorBuilderGuide3Rule: string;
  contractorBuilderGuide3Importance: string;
  contractorBuilderFaq1Q: string;
  contractorBuilderFaq1A: string;
  contractorBuilderFaq2Q: string;
  contractorBuilderFaq2A: string;
  contractorBuilderField1Label: string;
  contractorBuilderField2Label: string;
  contractorBuilderField3Label: string;
  contractorBuilderField4Label: string;
  contractorBuilderField5Label: string;
  contractorBuilderField6Label: string;
  contractorBuilderField7Label: string;
  housingSocietyProfession: string;
  housingSocietyTitle: string;
  housingSocietyIntro: string;
  housingSocietySample1Title: string;
  housingSocietySample1Desc: string;
  housingSocietySample2Title: string;
  housingSocietySample2Desc: string;
  housingSocietyGuide1Title: string;
  housingSocietyGuide1Rule: string;
  housingSocietyGuide1Importance: string;
  housingSocietyGuide2Title: string;
  housingSocietyGuide2Rule: string;
  housingSocietyGuide2Importance: string;
  housingSocietyGuide3Title: string;
  housingSocietyGuide3Rule: string;
  housingSocietyGuide3Importance: string;
  housingSocietyFaq1Q: string;
  housingSocietyFaq1A: string;
  housingSocietyFaq2Q: string;
  housingSocietyFaq2A: string;
  housingSocietyField1Label: string;
  housingSocietyField2Label: string;
  housingSocietyField3Label: string;
  housingSocietyField4Label: string;
  housingSocietyField5Label: string;
  housingSocietyField6Label: string;
  freelancerProfession: string;
  freelancerTitle: string;
  freelancerIntro: string;
  freelancerSample1Title: string;
  freelancerSample1Desc: string;
  freelancerSample2Title: string;
  freelancerSample2Desc: string;
  freelancerGuide1Title: string;
  freelancerGuide1Rule: string;
  freelancerGuide1Importance: string;
  freelancerGuide2Title: string;
  freelancerGuide2Rule: string;
  freelancerGuide2Importance: string;
  freelancerGuide3Title: string;
  freelancerGuide3Rule: string;
  freelancerGuide3Importance: string;
  freelancerFaq1Q: string;
  freelancerFaq1A: string;
  freelancerFaq2Q: string;
  freelancerFaq2A: string;
  freelancerField1Label: string;
  freelancerField2Label: string;
  freelancerField3Label: string;
  freelancerField4Label: string;
  freelancerField5Label: string;
  freelancerField6Label: string;
  freelancerField7Label: string;
}

// Static template page: /templates/company-letterpad.
export interface TemplateCompanyStrings {
  breadcrumbCurrent: string;
  badge: string;
  h1: string;
  intro: string;
  primaryBtn: string;
  secondaryBtn: string;
  guideH2: string;
  guideP1: string;
  guideP2: string;
  checklistTitle: string;
  sampleTitle: string;
  faqTitle: string;
  faqSub: string;
  ctaTitle: string;
  ctaText: string;
  ctaBtn: string;
  check1Title: string;
  check1Desc: string;
  check2Title: string;
  check2Desc: string;
  check3Title: string;
  check3Desc: string;
  check4Title: string;
  check4Desc: string;
  check5Title: string;
  check5Desc: string;
  check6Title: string;
  check6Desc: string;
  faq1Q: string;
  faq1A: string;
  faq2Q: string;
  faq2A: string;
  faq3Q: string;
  faq3A: string;
  faq4Q: string;
  faq4A: string;
  faq5Q: string;
  faq5A: string;
  faq6Q: string;
  faq6A: string;
  faq7Q: string;
  faq7A: string;
  faq8Q: string;
  faq8A: string;
  faq9Q: string;
  faq9A: string;
  faq10Q: string;
  faq10A: string;
}

// Static template page: /templates/doctor-letterpad.
export interface TemplateDoctorStrings {
  breadcrumbCurrent: string;
  badge: string;
  h1: string;
  intro: string;
  primaryBtn: string;
  secondaryBtn: string;
  guideH2: string;
  guideP1: string;
  guideP2: string;
  checklistTitle: string;
  sampleTitle: string;
  faqTitle: string;
  faqSub: string;
  ctaTitle: string;
  ctaText: string;
  ctaBtn: string;
  check1Title: string;
  check1Desc: string;
  check2Title: string;
  check2Desc: string;
  check3Title: string;
  check3Desc: string;
  check4Title: string;
  check4Desc: string;
  check5Title: string;
  check5Desc: string;
  check6Title: string;
  check6Desc: string;
  faq1Q: string;
  faq1A: string;
  faq2Q: string;
  faq2A: string;
  faq3Q: string;
  faq3A: string;
  faq4Q: string;
  faq4A: string;
  faq5Q: string;
  faq5A: string;
  faq6Q: string;
  faq6A: string;
  faq7Q: string;
  faq7A: string;
  faq8Q: string;
  faq8A: string;
  faq9Q: string;
  faq9A: string;
  faq10Q: string;
  faq10A: string;
}

// Static template page: /templates/school-letterpad.
export interface TemplateSchoolStrings {
  breadcrumbCurrent: string;
  badge: string;
  h1: string;
  intro: string;
  primaryBtn: string;
  secondaryBtn: string;
  guideH2: string;
  guideP1: string;
  guideP2: string;
  checklistTitle: string;
  sampleTitle: string;
  faqTitle: string;
  faqSub: string;
  ctaTitle: string;
  ctaText: string;
  ctaBtn: string;
  check1Title: string;
  check1Desc: string;
  check2Title: string;
  check2Desc: string;
  check3Title: string;
  check3Desc: string;
  check4Title: string;
  check4Desc: string;
  check5Title: string;
  check5Desc: string;
  check6Title: string;
  check6Desc: string;
  faq1Q: string;
  faq1A: string;
  faq2Q: string;
  faq2A: string;
  faq3Q: string;
  faq3A: string;
  faq4Q: string;
  faq4A: string;
  faq5Q: string;
  faq5A: string;
  faq6Q: string;
  faq6A: string;
  faq7Q: string;
  faq7A: string;
  faq8Q: string;
  faq8A: string;
  faq9Q: string;
  faq9A: string;
  faq10Q: string;
  faq10A: string;
}

// Static template page: /templates/shop-letterpad.
export interface TemplateShopStrings {
  breadcrumbCurrent: string;
  badge: string;
  h1: string;
  intro: string;
  primaryBtn: string;
  secondaryBtn: string;
  guideH2: string;
  guideP1: string;
  guideP2: string;
  checklistTitle: string;
  sampleTitle: string;
  faqTitle: string;
  faqSub: string;
  ctaTitle: string;
  ctaText: string;
  ctaBtn: string;
  check1Title: string;
  check1Desc: string;
  check2Title: string;
  check2Desc: string;
  check3Title: string;
  check3Desc: string;
  check4Title: string;
  check4Desc: string;
  check5Title: string;
  check5Desc: string;
  check6Title: string;
  check6Desc: string;
  faq1Q: string;
  faq1A: string;
  faq2Q: string;
  faq2A: string;
  faq3Q: string;
  faq3A: string;
  faq4Q: string;
  faq4A: string;
  faq5Q: string;
  faq5A: string;
  faq6Q: string;
  faq6A: string;
  faq7Q: string;
  faq7A: string;
  faq8Q: string;
  faq8A: string;
  faq9Q: string;
  faq9A: string;
  faq10Q: string;
  faq10A: string;
}

// Format guide page: /formats/rti-application.
export interface FormatRtiStrings {
  breadcrumbCurrent: string;
  badge: string;
  h1: string;
  intro: string;
  primaryBtn: string;
  guideH2: string;
  guideP1: string;
  guideP2: string;
  checklistTitle: string;
  sampleTitle: string;
  faqTitle: string;
  faqSub: string;
  ctaTitle: string;
  ctaText: string;
  ctaBtn: string;
  check1Title: string;
  check1Desc: string;
  check2Title: string;
  check2Desc: string;
  check3Title: string;
  check3Desc: string;
  check4Title: string;
  check4Desc: string;
  check5Title: string;
  check5Desc: string;
  check6Title: string;
  check6Desc: string;
  faq1Q: string;
  faq1A: string;
  faq2Q: string;
  faq2A: string;
  faq3Q: string;
  faq3A: string;
  faq4Q: string;
  faq4A: string;
  faq5Q: string;
  faq5A: string;
  faq6Q: string;
  faq6A: string;
  faq7Q: string;
  faq7A: string;
  faq8Q: string;
  faq8A: string;
  faq9Q: string;
  faq9A: string;
  faq10Q: string;
  faq10A: string;
  faq11Q: string;
  faq11A: string;
}

// Format guide page: /formats/complaint-letter.
export interface FormatComplaintStrings {
  breadcrumbCurrent: string;
  badge: string;
  h1: string;
  intro: string;
  primaryBtn: string;
  guideH2: string;
  guideP1: string;
  guideP2: string;
  checklistTitle: string;
  sampleTitle: string;
  faqTitle: string;
  faqSub: string;
  ctaTitle: string;
  ctaText: string;
  ctaBtn: string;
  check1Title: string;
  check1Desc: string;
  check2Title: string;
  check2Desc: string;
  check3Title: string;
  check3Desc: string;
  check4Title: string;
  check4Desc: string;
  check5Title: string;
  check5Desc: string;
  check6Title: string;
  check6Desc: string;
  faq1Q: string;
  faq1A: string;
  faq2Q: string;
  faq2A: string;
  faq3Q: string;
  faq3A: string;
  faq4Q: string;
  faq4A: string;
  faq5Q: string;
  faq5A: string;
  faq6Q: string;
  faq6A: string;
  faq7Q: string;
  faq7A: string;
  faq8Q: string;
  faq8A: string;
}

// Format guide page: /formats/leave-application.
export interface FormatLeaveStrings {
  breadcrumbCurrent: string;
  badge: string;
  h1: string;
  intro: string;
  primaryBtn: string;
  guideH2: string;
  guideP1: string;
  guideP2: string;
  checklistTitle: string;
  sampleTitle: string;
  faqTitle: string;
  faqSub: string;
  ctaTitle: string;
  ctaText: string;
  ctaBtn: string;
  check1Title: string;
  check1Desc: string;
  check2Title: string;
  check2Desc: string;
  check3Title: string;
  check3Desc: string;
  check4Title: string;
  check4Desc: string;
  check5Title: string;
  check5Desc: string;
  check6Title: string;
  check6Desc: string;
  faq1Q: string;
  faq1A: string;
  faq2Q: string;
  faq2A: string;
  faq3Q: string;
  faq3A: string;
  faq4Q: string;
  faq4A: string;
  faq5Q: string;
  faq5A: string;
  faq6Q: string;
  faq6A: string;
  faq7Q: string;
  faq7A: string;
  faq8Q: string;
  faq8A: string;
  faq9Q: string;
  faq9A: string;
  faq10Q: string;
  faq10A: string;
  faq11Q: string;
  faq11A: string;
}

// Format guide page: /formats/office-order.
export interface FormatOfficeStrings {
  breadcrumbCurrent: string;
  badge: string;
  h1: string;
  intro: string;
  primaryBtn: string;
  guideH2: string;
  guideP1: string;
  guideP2: string;
  checklistTitle: string;
  sampleTitle: string;
  faqTitle: string;
  faqSub: string;
  ctaTitle: string;
  ctaText: string;
  ctaBtn: string;
  check1Title: string;
  check1Desc: string;
  check2Title: string;
  check2Desc: string;
  check3Title: string;
  check3Desc: string;
  check4Title: string;
  check4Desc: string;
  check5Title: string;
  check5Desc: string;
  check6Title: string;
  check6Desc: string;
  faq1Q: string;
  faq1A: string;
  faq2Q: string;
  faq2A: string;
  faq3Q: string;
  faq3A: string;
  faq4Q: string;
  faq4A: string;
  faq5Q: string;
  faq5A: string;
  faq6Q: string;
  faq6A: string;
  faq7Q: string;
  faq7A: string;
  faq8Q: string;
  faq8A: string;
  faq9Q: string;
  faq9A: string;
  faq10Q: string;
  faq10A: string;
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
  detailShared: DetailSharedStrings;
  slugDetail: SlugDetailStrings;
  templateCompany: TemplateCompanyStrings;
  templateDoctor: TemplateDoctorStrings;
  templateSchool: TemplateSchoolStrings;
  templateShop: TemplateShopStrings;
  formatRti: FormatRtiStrings;
  formatComplaint: FormatComplaintStrings;
  formatLeave: FormatLeaveStrings;
  formatOffice: FormatOfficeStrings;
}
