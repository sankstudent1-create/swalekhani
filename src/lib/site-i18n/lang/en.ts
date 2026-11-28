// English — the source of truth for the in-house site
// translations. Every other language file in this folder
// must have exactly the same keys (TypeScript enforces
// it via the SiteStrings interface).
import type { SiteStrings } from "../types";

export const EN: SiteStrings = {
  chrome: {
    navStudio: "Studio",
    navTemplates: "Templates",
    navFormats: "Formats",
    navAbout: "About",
    navContact: "Contact",
    footerTagline: "AI letterpad studio",
    footerRights: "All rights reserved.",
    footerMadeWith: "Made with care in India",
  },
  home: {
    heroBadge: "AI letterpad studio · English · हिन्दी · मराठी",
    heroTitleA: "Letters that look like you",
    heroTitleB: "mean business.",
    heroSubtitle:
      "Swalekhani drafts, formats, and prints professional letters — corporate, legal, personal, complaints, RTI — in seconds. Free forever, private by design, no sign-up.",
    ctaStart: "Open the Studio",
    ctaBrowseTemplates: "Browse templates",
    heroTrust: "Free forever · No sign-up needed · Runs in your browser",
    professionsTitle: "Letterheads for every profession",
    professionsSub: "Templates",
    stepsTitle: "Blank page to signed PDF in three steps",
    stepsEyebrow: "How it works",
    stepsSub: "No design skills. Nothing to install.",
    step1Title: "Pick a letterhead",
    step1Text: "Choose a profession template or start blank with your own logo and details.",
    step2Title: "Draft with AI",
    step2Text: "Describe the letter in plain words. The AI structures it with subject, reference, and formal tone.",
    step3Title: "Export and print",
    step3Text: "Preview on a live A4 canvas. Export a crisp, unwatermarked vector PDF.",
    studioTitle: "Watch AI draft a real letter",
    studioSub: "Pick a scenario — this is exactly how the Studio structures your draft.",
    formatsTitle: "Official Indian Letter Formats & Drafting Guides",
    formatsSub: "Standardized formats for Corporate applications, RTI, Leave letters, Office Orders, and Complaint letters with instant AI drafting.",
    faqTitle: "Questions, answered",
    faqSub: "FAQ",
    finalTitle: "Your next letter is two minutes away.",
    finalSub: "Pick a letterhead, describe your letter, export the PDF. No account, no watermark, no fuss.",
    finalCta: "Open the Studio",
  },
  about: {
    title: "About Swalekhani",
    subtitle:
      "India's modern AI-powered Letterpad Studio & Official Document Creator, developed by SW InfoSystems.",
    missionTitle: "Our Mission",
    missionText:
      "Drafting formal business correspondence, complaint letters, RTI applications, and professional letterpads shouldn't require complex Word formatting or guesswork. Swalekhani combines AI intelligence with professional Indian business formats to make drafting effortless for companies, professionals, and individuals.",
    whatTitle: "About SW InfoSystems",
    whatText:
      "Building trusted software solutions since 2008",
    promiseTitle: "Why Choose Swalekhani?",
    promiseText:
      "Designed specifically for official, departmental, and personal letter writing",
  },
  contact: {
    title: "Get in touch",
    subtitle: "Questions, feedback, or a template you need? Write to us.",
    emailLabel: "Your email",
    messageLabel: "Your message",
    sendLabel: "Send message",
    note: "We usually reply within two working days.",
  },
  listing: {
    templatesTitle: "Pick your letterhead.",
    templatesSub: "Professionally structured letterheads for advocates, CAs, doctors, businesses, and freelancers — ready to customize in the Studio.",
    formatsTitle: "Ready-made formats, done right",
    formatsSub: "Formats for the letters people write most.",
    useTemplate: "Use template",
  },
  legal: {
    disclaimerTitle: "Disclaimer",
    privacyTitle: "Privacy Policy",
    termsTitle: "Terms of Service",
    intro: "Last updated 28 November 2026.",
  },
};
