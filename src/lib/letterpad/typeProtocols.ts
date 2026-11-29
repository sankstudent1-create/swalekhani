// ─────────────────────────────────────────────
//  lib/letterpad/typeProtocols.ts – Single source of truth for AI
//  letter-type protocols, used by the generate-letter route (the
//  prompt the model actually receives). Server-safe: no React, no DOM.
//  No government emblem/seal logic lives here – "official" means a
//  properly formatted organisation letterhead, user-uploaded logo only.
// ─────────────────────────────────────────────

export type AILang =
  | 'en' | 'bi'
  | 'hi' | 'mr' | 'bn' | 'ta' | 'te' | 'gu' | 'pa' | 'kn' | 'ml' | 'ur' | 'or' | 'as'
  | 'es' | 'fr' | 'de' | 'pt' | 'ar' | 'ru' | 'zh' | 'ja' | 'ko' | 'it' | 'tr' | 'nl';

// ── Language catalogue (live 2026-11-28) ──
// Every Indian language and popular world language the letterpad
// supports. `script` is the Unicode range used to detect a direct
// prompt written in that language; `needsRepair` means the letter's
// header/signatory fields must be transliterated into this script
// (Latin-script languages need no repair — the model writes them
// directly). `rtl` marks right-to-left scripts (Arabic, Urdu).
// `salutation` / `closing` are the formal defaults used when a
// letter type has no override for this language.
export interface LangMeta {
  code: AILang;
  name: string;
  nativeName: string;
  script: RegExp | null;
  needsRepair: boolean;
  rtl: boolean;
  salutation: string;
  closing: string;
}

export const LANG_META: Record<AILang, LangMeta> = {
  en: { code: 'en', name: 'English', nativeName: 'English', script: null, needsRepair: false, rtl: false, salutation: 'Respected Sir', closing: 'Yours faithfully' },
  bi: { code: 'bi', name: 'Bilingual', nativeName: 'Bilingual', script: null, needsRepair: false, rtl: false, salutation: 'Respected Sir', closing: 'Yours faithfully' },
  hi: { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', script: /[\u0900-\u097F]/, needsRepair: true, rtl: false, salutation: 'आदरणीय महोदय', closing: 'भवदीय' },
  mr: { code: 'mr', name: 'Marathi', nativeName: 'मराठी', script: /[\u0900-\u097F]/, needsRepair: true, rtl: false, salutation: 'आदरणीय महोदय', closing: 'आपला नम्र' },
  bn: { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', script: /[\u0980-\u09FF]/, needsRepair: true, rtl: false, salutation: 'মাননীয় মহাশয়', closing: 'বিনীত' },
  ta: { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', script: /[\u0B80-\u0BFF]/, needsRepair: true, rtl: false, salutation: 'மதிப்பிற்குரிய ஐயா', closing: 'தங்கள் உண்மையுள்ள' },
  te: { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', script: /[\u0C00-\u0C7F]/, needsRepair: true, rtl: false, salutation: 'గౌరవనీయ మహాశయ', closing: 'మీ విధేయుడు' },
  gu: { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી', script: /[\u0A80-\u0AFF]/, needsRepair: true, rtl: false, salutation: 'માનનીય મહાશય', closing: 'આપનો વિશ્વાસુ' },
  pa: { code: 'pa', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', script: /[\u0A00-\u0A7F]/, needsRepair: true, rtl: false, salutation: 'ਸਤਿਕਾਰਯੋਗ ਮਹੋਦਯ', closing: 'ਆਪਦਾ ਵਫ਼ਾਦਾਰ' },
  kn: { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', script: /[\u0C80-\u0CFF]/, needsRepair: true, rtl: false, salutation: 'ಗೌರವಾನ್ವಿತ ಮಹೋದಯರೇ', closing: 'ತಮ್ಮ ವಿಶ್ವಾಸಿ' },
  ml: { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം', script: /[\u0D00-\u0D7F]/, needsRepair: true, rtl: false, salutation: 'ബഹുമാനപ്പെട്ട മഹോദയ', closing: 'വിശ്വസ്തതയോടെ' },
  ur: { code: 'ur', name: 'Urdu', nativeName: 'اردو', script: /[\u0600-\u06FF]/, needsRepair: true, rtl: true, salutation: 'محترم جناب', closing: 'آپ کا مخلص' },
  or: { code: 'or', name: 'Odia', nativeName: 'ଓଡ଼ିଆ', script: /[\u0B00-\u0B7F]/, needsRepair: true, rtl: false, salutation: 'ମାନ୍ୟବର ମହାଶୟ', closing: 'ଆପଣଙ୍କର ବିଶ୍ୱସ୍ତ' },
  as: { code: 'as', name: 'Assamese', nativeName: 'অসমীয়া', script: /[\u0980-\u09FF]/, needsRepair: true, rtl: false, salutation: 'মাননীয় মহাশয়', closing: 'বিনীত' },
  es: { code: 'es', name: 'Spanish', nativeName: 'Español', script: null, needsRepair: false, rtl: false, salutation: 'Estimado señor', closing: 'Atentamente' },
  fr: { code: 'fr', name: 'French', nativeName: 'Français', script: null, needsRepair: false, rtl: false, salutation: 'Madame, Monsieur', closing: 'Veuillez agréer, Madame, Monsieur, mes salutations distinguées' },
  de: { code: 'de', name: 'German', nativeName: 'Deutsch', script: null, needsRepair: false, rtl: false, salutation: 'Sehr geehrte Damen und Herren', closing: 'Mit freundlichen Grüßen' },
  pt: { code: 'pt', name: 'Portuguese', nativeName: 'Português', script: null, needsRepair: false, rtl: false, salutation: 'Exmo. Senhor', closing: 'Atenciosamente' },
  ar: { code: 'ar', name: 'Arabic', nativeName: 'العربية', script: /[\u0600-\u06FF]/, needsRepair: true, rtl: true, salutation: 'السيد المحترم', closing: 'وتفضلوا بقبول فائق الاحترام' },
  ru: { code: 'ru', name: 'Russian', nativeName: 'Русский', script: /[\u0400-\u04FF]/, needsRepair: true, rtl: false, salutation: 'Уважаемый господин', closing: 'С уважением' },
  zh: { code: 'zh', name: 'Chinese', nativeName: '中文', script: /[\u4E00-\u9FFF]/, needsRepair: true, rtl: false, salutation: '尊敬的先生', closing: '此致敬礼' },
  ja: { code: 'ja', name: 'Japanese', nativeName: '日本語', script: /[\u3040-\u30FF\u4E00-\u9FFF]/, needsRepair: true, rtl: false, salutation: '拝啓', closing: '敬具' },
  ko: { code: 'ko', name: 'Korean', nativeName: '한국어', script: /[\uAC00-\uD7AF\u1100-\u11FF]/, needsRepair: true, rtl: false, salutation: '존경하는 귀하께', closing: '올림' },
  it: { code: 'it', name: 'Italian', nativeName: 'Italiano', script: null, needsRepair: false, rtl: false, salutation: 'Egregio Signore', closing: 'Distinti saluti' },
  tr: { code: 'tr', name: 'Turkish', nativeName: 'Türkçe', script: null, needsRepair: false, rtl: false, salutation: 'Sayın Yetkili', closing: 'Saygılarımla' },
  nl: { code: 'nl', name: 'Dutch', nativeName: 'Nederlands', script: null, needsRepair: false, rtl: false, salutation: 'Geachte heer/mevrouw', closing: 'Met vriendelijke groet' },
};

/** All letter languages in UI order: English, Indian, then world. */
export const ALL_LANGS: AILang[] = ['en', 'hi', 'mr', 'bn', 'ta', 'te', 'gu', 'pa', 'kn', 'ml', 'ur', 'or', 'as', 'es', 'fr', 'de', 'pt', 'ar', 'ru', 'zh', 'ja', 'ko', 'it', 'tr', 'nl'];

/** True when the language's script is not Latin (needs the transliteration repair). */
export function langNeedsRepair(lang: string | undefined): boolean {
  const m = lang ? LANG_META[lang as AILang] : undefined;
  return !!m?.needsRepair;
}

/** True when the language reads right-to-left. */
export function langIsRtl(lang: string | undefined): boolean {
  const m = lang ? LANG_META[lang as AILang] : undefined;
  return !!m?.rtl;
}

// ── PDF static labels (live 2026-11-28) ──
// The PDF's fixed labels (date, copy-to head, enclosures head) are
// localised with the letter language, like the paper's. Languages
// not listed here fall back to the English labels.
export const LANG_LABELS: Partial<Record<AILang, { date: string; copy: string; enclosures: string; to: string; sub: string; ref: string }>> = {
  en: { date: 'Dated: ', copy: 'Copy forwarded for information and necessary action to:', enclosures: 'Enclosures: ', to: 'To', sub: 'Sub: ', ref: 'Ref: ' },
  hi: { date: 'दिनांक: ', copy: 'प्रतिलिपि सूचनार्थ एवं आवश्यक कार्यवाही हेतु:', enclosures: 'संलग्नक: ', to: 'प्रति', sub: 'विषय: ', ref: 'संदर्भ: ' },
  mr: { date: 'दिनांक: ', copy: 'प्रत माहितीसाठी व आवश्यक कार्यवाहीसाठी:', enclosures: 'संलग्नके: ', to: 'प्रति', sub: 'विषय: ', ref: 'संदर्भ: ' },
  bn: { date: 'তারিখ: ', copy: 'অনুলিপি:', enclosures: 'সংযুক্তি: ', to: 'প্রতি', sub: 'বিষয়: ', ref: 'সূত্র: ' },
  ta: { date: 'தேதி: ', copy: 'நகல்:', enclosures: 'இணைப்புகள்: ', to: 'பெறுநர்', sub: 'பொருள்: ', ref: 'குறிப்பு: ' },
  te: { date: 'తేదీ: ', copy: 'ప్రతి:', enclosures: 'జతపరచినవి: ', to: 'గ్రహీత', sub: 'విషయం: ', ref: 'సూచన: ' },
  gu: { date: 'તારીખ: ', copy: 'નકલ:', enclosures: 'બિડાણ: ', to: 'પ્રતિ', sub: 'વિષય: ', ref: 'સંદર્ભ: ' },
  pa: { date: 'ਮਿਤੀ: ', copy: 'ਕਾਪੀ:', enclosures: 'ਨੱਥੀ: ', to: 'ਪ੍ਰਤੀ', sub: 'ਵਿਸ਼ਾ: ', ref: 'ਹਵਾਲਾ: ' },
  kn: { date: 'ದಿನಾಂಕ: ', copy: 'ಪ್ರತಿ:', enclosures: 'ಲಗತ್ತುಗಳು: ', to: 'ಗೆ', sub: 'ವಿಷಯ: ', ref: 'ಉಲ್ಲೇಖ: ' },
  ml: { date: 'തീയതി: ', copy: 'പകർപ്പ്:', enclosures: 'അനുബന്ധങ്ങൾ: ', to: 'സ്വീകർത്താവ്', sub: 'വിഷയം: ', ref: 'സൂചന: ' },
  ur: { date: 'تاریخ: ', copy: 'نقل:', enclosures: 'منسلکات: ', to: 'بخدمت', sub: 'موضوع: ', ref: 'حوالہ: ' },
  or: { date: 'ତାରିଖ: ', copy: 'ନକଲ:', enclosures: 'ସଂଲଗ୍ନ: ', to: 'ପ୍ରତି', sub: 'ବିଷୟ: ', ref: 'ସନ୍ଦର୍ଭ: ' },
  as: { date: 'তাৰিখ: ', copy: 'প্ৰতিলিপি:', enclosures: 'সংলগ্ন: ', to: 'প্ৰতি', sub: 'বিষয়: ', ref: 'প্ৰসংগ: ' },
  es: { date: 'Fecha: ', copy: 'Copia a:', enclosures: 'Anexos: ', to: 'A', sub: 'Asunto: ', ref: 'Ref.: ' },
  fr: { date: 'Date : ', copy: 'Copie à :', enclosures: 'Pièces jointes : ', to: 'À', sub: 'Objet : ', ref: 'Réf. : ' },
  de: { date: 'Datum: ', copy: 'Kopie an:', enclosures: 'Anlagen: ', to: 'An', sub: 'Betreff: ', ref: 'Az.: ' },
  pt: { date: 'Data: ', copy: 'Cópia para:', enclosures: 'Anexos: ', to: 'A', sub: 'Assunto: ', ref: 'Ref.: ' },
  ar: { date: 'التاريخ: ', copy: 'نسخة إلى:', enclosures: 'المرفقات: ', to: 'إلى', sub: 'الموضوع: ', ref: 'المرجع: ' },
  ru: { date: 'Дата: ', copy: 'Копия:', enclosures: 'Приложения: ', to: 'Кому', sub: 'Тема: ', ref: 'Исх.: ' },
  zh: { date: '日期：', copy: '抄送：', enclosures: '附件：', to: '致', sub: '主题：', ref: '编号：' },
  ja: { date: '日付：', copy: '写し：', enclosures: '添付書類：', to: '宛', sub: '件名：', ref: '参照：' },
  ko: { date: '날짜: ', copy: '사본:', enclosures: '첨부: ', to: '받는 사람', sub: '제목: ', ref: '참조: ' },
  it: { date: 'Data: ', copy: 'Copia a:', enclosures: 'Allegati: ', to: 'A', sub: 'Oggetto: ', ref: 'Rif.: ' },
  tr: { date: 'Tarih: ', copy: 'Kopya:', enclosures: 'Ekler: ', to: 'Kime', sub: 'Konu: ', ref: 'Ref.: ' },
  nl: { date: 'Datum: ', copy: 'Kopie aan:', enclosures: 'Bijlagen: ', to: 'Aan', sub: 'Onderwerp: ', ref: 'Ref.: ' },
};

export function langLabels(lang: string | undefined): { date: string; copy: string; enclosures: string; to: string; sub: string; ref: string } {
  return (lang && LANG_LABELS[lang as AILang]) || LANG_LABELS.en!;
}

export const KNOWN_LETTER_TYPES = [
  'corporate', 'invitation', 'complaint', 'rti', 'rti_reply', 'notice', 'circular',
  'reminder', 'scn', 'noc', 'appreciation', 'advisory', 'forwarding',
  'student_app', 'heritage_personal', 'romantic', 'personal', 'custom',
] as const;

export type KnownLetterType = (typeof KNOWN_LETTER_TYPES)[number];

export interface TypeProtocol {
  label: string;
  isPersonal: boolean;
  /** Generic designation used only when no recipient can be inferred. */
  recipientFallback: string;
  /** Body structure the model must follow, in order. */
  structure: string[];
  /** Fields/details the body must contain (from the brief, never invented). */
  required: string[];
  /** What the model must NOT invent for this type. */
  mustNot: string[];
  /** Short subject prefix used only by the server-side fallback. */
  subjectPrefix: string;
  /** Salutation override by language ('' = use the language default). */
  salutation: Partial<Record<AILang, string>>;
  closing: Partial<Record<AILang, string>>;
}

const COMMON_MUST_NOT = [
  'ministries, departments, officials, phone numbers, emails, dates, amounts, or page counts the user did not give',
  'a fake @nic.in / @gov.in email or a government seal/emblem',
  // Material facts are brief-only: a diagnosis, medical condition,
  // legal ground, or allegation the brief does not state must never
  // appear (live QA: a medical certificate invented "mild viral
  // infection", a legal notice invented rent-default grounds, a Hindi
  // complaint invented a bill date and a deadline).
  'a diagnosis, medical condition, legal ground, allegation, date, amount, or deadline the brief does not give',
];

export const TYPE_PROTOCOLS: Record<KnownLetterType, TypeProtocol> = {
  corporate: {
    label: 'Corporate Business Letter',
    isPersonal: false,
    recipientFallback: 'The Manager',
    structure: ['Purpose of writing', 'Facts / background', 'Specific request or proposal', 'Expected action and timeline', 'Courteous close'],
    required: ['subject', 'recipient designation', 'numbered paragraphs, one point each'],
    mustNot: COMMON_MUST_NOT,
    subjectPrefix: 'Request',
    salutation: { en: 'Respected Sir', mr: 'आदरणीय महोदय', hi: 'आदरणीय महोदय', bi: 'Respected Sir' },
    closing: { en: 'Yours faithfully', mr: 'आपला नम्र', hi: 'भवदीय', bi: 'Yours faithfully' },
  },
  invitation: {
    label: 'Official Invitation Letter',
    isPersonal: false,
    recipientFallback: 'The Honourable Chief Guest',
    structure: ['Warm invitation and the occasion / event', 'Date, time and venue exactly as given in the brief', 'Why the recipient is invited / what their presence means', 'Request to grace the occasion and confirm participation'],
    required: ['event / occasion', 'date, time and venue exactly as given in the brief'],
    mustNot: [...COMMON_MUST_NOT, 'a date, time, or venue other than the one in the brief', 'an RSVP / reply-by date the brief does not give (ask for confirmation "at your earliest convenience", never "preferably by ______")'],
    subjectPrefix: 'Invitation to',
    salutation: { en: 'Respected Sir', mr: 'आदरणीय महोदय', hi: 'आदरणीय महोदय', bi: 'Respected Sir' },
    closing: { en: 'Yours faithfully', mr: 'आपला नम्र', hi: 'भवदीय', bi: 'Yours faithfully' },
  },
  complaint: {
    label: 'Complaint Letter',
    isPersonal: false,
    recipientFallback: 'The Customer Service Manager',
    structure: ['Grievance with dates and facts', 'Reference / ticket / order details given in the brief (______ if not given)', 'Resolution sought (replacement, refund, repair)', 'Deadline for resolution (______ if not given)', 'Courteous but firm close'],
    required: ['grievance', 'resolution sought'],
    mustNot: [...COMMON_MUST_NOT, 'an order number, ticket number, purchase date, bill date, or deadline not in the brief'],
    subjectPrefix: 'Complaint Regarding',
    salutation: { en: 'Respected Sir', mr: 'आदरणीय महोदय', hi: 'आदरणीय महोदय', bi: 'Respected Sir' },
    closing: { en: 'Yours faithfully', mr: 'आपला नम्र', hi: 'भवदीय', bi: 'Yours faithfully' },
  },
  rti: {
    label: 'RTI Application',
    isPersonal: false,
    recipientFallback: 'The Public Information Officer',
    structure: ['Request under Section 6(1) of the RTI Act, 2005', 'Information sought, in numbered points', 'Application fee payment mode (Rs 10 where applicable; BPL exemption only if stated)', 'Request for reply within 30 days under Section 7(1)', 'Applicant address and signature block'],
    required: ['Section 6(1) citation', 'numbered information points', 'fee mode', '30-day period'],
    mustNot: [...COMMON_MUST_NOT, 'a fee amount other than the one stated (Central fee is Rs 10; state fees vary)'],
    subjectPrefix: 'Application under Section 6(1) of the RTI Act, 2005',
    // An RTI application is addressed to the PIO in service — the
    // salutation is सेवा में, not the generic महोदय (audit L5).
    salutation: { en: 'Respected Sir', mr: 'सेवा में', hi: 'सेवा में', bi: 'Respected Sir' },
    closing: { en: 'Yours faithfully', mr: 'आपला नम्र', hi: 'भवदीय', bi: 'Yours faithfully' },
  },
  rti_reply: {
    label: 'RTI Reply / PIO Response',
    isPersonal: false,
    recipientFallback: 'The Applicant',
    structure: ['Point-by-point reply matching the application', 'Information enclosed under Section 7, with a page-count enclosure list', 'Any withholding, with the Section 8 ground ONLY if the brief states it', 'First-appeal information under Section 19(1): appeal within 30 days of receipt, First Appellate Authority named by designation', 'PIO signature block with designation and office'],
    required: ['Section 7 enclosure list', 'Section 19(1) appeal information'],
    mustNot: [...COMMON_MUST_NOT, 'a Section 8 exemption ground the brief does not state', 'facts, dates, or page counts the brief does not give'],
    subjectPrefix: 'Reply to RTI Application',
    salutation: { en: 'Dear Applicant', mr: 'प्रिय अर्जदार', hi: 'प्रिय आवेदक', bi: 'Dear Applicant' },
    closing: { en: 'Yours faithfully', mr: 'आपला नम्र', hi: 'भवदीय', bi: 'Yours faithfully' },
  },
  notice: {
    label: 'Notice Announcement',
    isPersonal: false,
    recipientFallback: 'All Concerned',
    structure: ['Announcement / decision', 'Effective date (______ if not given)', 'Who it applies to', 'Action required, if any'],
    required: ['announcement', 'audience'],
    // A legal notice to a named recipient is generated under this
    // type when the brief says "legal notice": its grounds must come
    // only from the brief, and the route enforces the formal
    // Dear Sir/Madam + Yours faithfully pair for a specific
    // recipient (never the warm appreciation pair).
    mustNot: [...COMMON_MUST_NOT, 'legal grounds, allegations, or rent-default claims not in the brief'],
    subjectPrefix: 'Notice',
    salutation: { en: 'All Concerned', mr: 'सर्व संबंधित', hi: 'सभी संबंधित', bi: 'All Concerned' },
    closing: { en: 'Yours faithfully', mr: 'आपला नम्र', hi: 'भवदीय', bi: 'Yours faithfully' },
  },
  circular: {
    label: 'Circular / Internal Directive',
    isPersonal: false,
    recipientFallback: 'All Department Heads',
    // Timings are the point of an office-timings circular: state them
    // exactly as given, or as a ______ blank — never vague prose in
    // place of timings, and never derive an office or designation
    // from a date in the brief (live QA: "from 1st November" became
    // the fake office "Office of the St November").
    structure: ['Directive / policy', 'Who it applies to', 'Effective date and timings exactly as given in the brief (______ if not given)', 'Compliance required and consequence of non-compliance, if stated'],
    required: ['directive', 'audience', 'timings exactly as given in the brief, or ______ if not given'],
    mustNot: [...COMMON_MUST_NOT, 'an office, department, or designation derived from a date, month, or ordinal in the brief'],
    subjectPrefix: 'Circular',
    salutation: { en: 'All Concerned', mr: 'सर्व संबंधित', hi: 'सभी संबंधित', bi: 'All Concerned' },
    // A circular to a group never takes "Sir / Yours faithfully":
    // the salutation is the group address and the closing is the
    // distinct formal "Yours sincerely", enforced at route level.
    closing: { en: 'Yours sincerely', mr: 'आपला नम्र', hi: 'भवदीय', bi: 'Yours sincerely' },
  },
  reminder: {
    label: 'Reminder Letter (Urgent / Pending)',
    isPersonal: false,
    recipientFallback: 'The Manager',
    structure: ['Reference to the earlier communication (number and date; ______ if not given)', 'Statement that a reply is still awaited', 'Restated request', 'New deadline for reply'],
    required: ['prior reference', 'restated request'],
    mustNot: [...COMMON_MUST_NOT, 'a prior letter number or date not in the brief'],
    subjectPrefix: 'Reminder',
    salutation: { en: 'Respected Sir', mr: 'आदरणीय महोदय', hi: 'आदरणीय महोदय', bi: 'Respected Sir' },
    closing: { en: 'Yours faithfully', mr: 'आपला नम्र', hi: 'भवदीय', bi: 'Yours faithfully' },
  },
  scn: {
    label: 'Show Cause Notice',
    isPersonal: false,
    recipientFallback: '______ (Name and designation of the person called upon to show cause)',
    structure: ['WHEREAS allegations, each in a separate paragraph', 'AND WHEREAS the conduct / rule relied on', 'NOW THEREFORE the undersigned hereby calls upon the recipient to show cause within ______ days', 'Consequence if no reply is received'],
    required: ['allegation', 'days to reply (______ if not given)'],
    mustNot: [...COMMON_MUST_NOT, 'an allegation, rule, or deadline not in the brief'],
    subjectPrefix: 'Show Cause Notice',
    salutation: { en: 'Dear Sir/Madam', mr: 'महोदय/महोदया', hi: 'महोदय/महोदया', bi: 'Dear Sir/Madam' },
    closing: { en: 'Yours faithfully', mr: 'आपला नम्र', hi: 'भवदीय', bi: 'Yours faithfully' },
  },
  noc: {
    label: 'No Objection Certificate (NOC)',
    isPersonal: false,
    recipientFallback: 'To Whom It May Concern',
    structure: ['Certification that the issuing office has no objection', 'Purpose of the NOC (passport, higher studies, event, etc.)', 'Name of the person concerned (______ if not given)', 'Validity period (______ if not given)'],
    required: ['purpose of the NOC', 'person concerned'],
    mustNot: [...COMMON_MUST_NOT, 'a purpose or validity period not in the brief'],
    subjectPrefix: 'No Objection Certificate',
    salutation: { en: 'To Whom It May Concern', mr: 'ज्यांना लागू आहे त्यांना', hi: 'जिसे भी संबंधित हो', bi: 'To Whom It May Concern' },
    closing: { en: 'Yours faithfully', mr: 'आपला नम्र', hi: 'भवदीय', bi: 'Yours faithfully' },
  },
  appreciation: {
    label: 'Letter of Appreciation',
    isPersonal: false,
    recipientFallback: '______ (Name of the person being appreciated)',
    // Congratulatory letters (birthday wishes, felicitations) use a
    // warmer salutation/closing than the generic formal default. The
    // route only applies these when neither the model nor an explicit
    // user choice supplies a different, non-generic value — see
    // route.ts. Marathi/Hindi values stay in their own language and
    // never cross (Marathi closing is never Hindi भवदीय).
    structure: ['Warm congratulations / good wishes, naming the occasion', 'Commendation and the specific achievement or service (or, for a birthday, good wishes for health and success)', 'Encouragement / thanks'],
    required: ['occasion (birthday, felicitation, achievement)', 'specific achievement or good wishes'],
    mustNot: [...COMMON_MUST_NOT, 'an achievement, award, or date not in the brief'],
    subjectPrefix: 'Letter of Appreciation',
    salutation: { en: 'Respected Sir', mr: 'आदरणीय महोदय', hi: 'आदरणीय महोदय', bi: 'Respected Sir' },
    closing: { en: 'With warm regards', mr: 'सस्नेह', hi: 'सस्नेह', bi: 'With warm regards' },
  },
  advisory: {
    label: 'Advisory / Guidelines',
    isPersonal: false,
    recipientFallback: 'All Concerned',
    structure: ['Guidance / advisory', 'Who it applies to', 'Steps to follow', 'Contact for clarification (only if given)'],
    required: ['guidance', 'audience'],
    mustNot: COMMON_MUST_NOT,
    subjectPrefix: 'Advisory',
    salutation: { en: 'All Concerned', mr: 'सर्व संबंधित', hi: 'सभी संबंधित', bi: 'All Concerned' },
    closing: { en: 'Yours faithfully', mr: 'आपला नम्र', hi: 'भवदीय', bi: 'Yours faithfully' },
  },
  forwarding: {
    label: 'Forwarding / Endorsement Note',
    isPersonal: false,
    recipientFallback: 'The Officer concerned',
    structure: ['What is being forwarded (document, with reference)', 'Why it is forwarded', 'Action requested (information / necessary action)'],
    required: ['document forwarded', 'action requested'],
    mustNot: COMMON_MUST_NOT,
    subjectPrefix: 'Forwarding Letter',
    salutation: { en: 'Respected Sir', mr: 'आदरणीय महोदय', hi: 'आदरणीय महोदय', bi: 'Respected Sir' },
    closing: { en: 'Yours faithfully', mr: 'आपला नम्र', hi: 'भवदीय', bi: 'Yours faithfully' },
  },
  student_app: {
    label: 'Student Application (To Principal / College)',
    isPersonal: true,
    recipientFallback: 'The Principal',
    structure: ['Respectful request', 'Class, Roll No., and reason (______ for any not given)', 'Period / dates (______ if not given)', 'Humble close'],
    required: ['class / roll number if given', 'reason'],
    mustNot: [...COMMON_MUST_NOT, 'a class, roll number, or date not in the brief'],
    subjectPrefix: 'Application',
    salutation: { en: 'Respected Sir/Madam', mr: 'आदरणीय महोदय', hi: 'आदरणीय महोदय', bi: 'Respected Sir/Madam' },
    closing: { en: 'Yours obediently', mr: 'आपला नम्र', hi: 'आपका आज्ञाकारी', bi: 'Yours obediently' },
  },
  heritage_personal: {
    label: 'Heritage / Traditional Family Letter',
    isPersonal: true,
    recipientFallback: '______ (Family member addressed)',
    structure: ['Affectionate greeting and enquiry about wellbeing', 'Family news / purpose of writing', 'Warm close'],
    required: ['wellbeing enquiry'],
    mustNot: [...COMMON_MUST_NOT, 'bureaucratic headers, file numbers, or administrative jargon'],
    subjectPrefix: 'Family Letter',
    salutation: { en: 'Dear ______', mr: 'सस्नेह नमस्कार', hi: 'सादर प्रणाम', bi: 'Dear ______' },
    closing: { en: 'Yours affectionately', mr: 'आपला स्नेही', hi: 'आपका स्नेही', bi: 'Yours affectionately' },
  },
  romantic: {
    label: 'Romantic / Heartfelt Personal Letter',
    isPersonal: true,
    recipientFallback: '______ (Beloved)',
    structure: ['Affectionate opening', 'Feelings / memories', 'Loving close'],
    required: [],
    mustNot: [...COMMON_MUST_NOT, 'bureaucratic headers, file numbers, or administrative jargon'],
    subjectPrefix: 'Personal Letter',
    salutation: { en: 'My Dearest', mr: 'प्रिय', hi: 'प्रिय', bi: 'My Dearest' },
    closing: { en: 'Yours lovingly', mr: 'सस्नेह', hi: 'सस्नेह', bi: 'Yours lovingly' },
  },
  personal: {
    label: 'General Personal Letter',
    isPersonal: true,
    recipientFallback: '______ (Recipient)',
    structure: ['Purpose of writing', 'Details', 'Courteous close'],
    required: [],
    mustNot: COMMON_MUST_NOT,
    subjectPrefix: 'Personal Letter',
    salutation: { en: 'Dear ______', mr: 'प्रिय', hi: 'प्रिय', bi: 'Dear ______' },
    closing: { en: 'Yours affectionately', mr: 'आपला स्नेही', hi: 'आपका स्नेही', bi: 'Yours affectionately' },
  },
  custom: {
    label: 'Custom Letter',
    isPersonal: false,
    recipientFallback: '______ (Recipient)',
    structure: ['Purpose of writing', 'Facts / background', 'Request or statement', 'Close'],
    required: [],
    mustNot: COMMON_MUST_NOT,
    subjectPrefix: 'Letter',
    // A custom letter has no type-specific pair, so it states the
    // language defaults explicitly rather than relying on the
    // fallback (audit L5).
    salutation: { en: 'Sir/Madam', mr: 'महोदय', hi: 'महोदय', bi: 'Sir/Madam' },
    closing: { en: 'Yours faithfully', mr: 'आपला नम्र', hi: 'भवदीय', bi: 'Yours faithfully' },
  },
};

// ── Language defaults ──────────────────────────
const LANG_SAL: Record<AILang, string> = Object.fromEntries(
  (Object.keys(LANG_META) as AILang[]).map((c) => [c, LANG_META[c].salutation]),
) as Record<AILang, string>;
const LANG_CLS: Record<AILang, string> = Object.fromEntries(
  (Object.keys(LANG_META) as AILang[]).map((c) => [c, LANG_META[c].closing]),
) as Record<AILang, string>;
// Marathi closing is NEVER Hindi भवदीय; Hindi closing is भवदीय.

export function salutationFor(type: KnownLetterType, lang: AILang): string {
  return TYPE_PROTOCOLS[type].salutation[lang] ?? LANG_SAL[lang];
}
export function closingFor(type: KnownLetterType, lang: AILang): string {
  return TYPE_PROTOCOLS[type].closing[lang] ?? LANG_CLS[lang];
}

// ── Female-recipient salutation (live 2026-11-28) ─────────
// The route forced "Respected Sir" for Smt Pankaja Munde, a woman
// minister. A recipient addressed with an explicit female honorific
// (Smt/Shrimati/Mrs/Ms/Miss/Madam) is addressed "Respected Madam"
// (mr/hi: आदरणीय महोदया). Only an explicit honorific counts — a
// bare name never guesses a gender. A type-specific salutation that
// is already gender-neutral (RTI's "सेवा में", "Dear Applicant") is
// left alone; only the generic Sir salutations flip.
const FEMALE_HONORIFICS = /\b(smt\.?|shrimati|shreemati|mrs\.?|ms\.?|miss|madam|mahila|kumari)\b/i;
export function isFemaleRecipient(text: string): boolean {
  return FEMALE_HONORIFICS.test(text || '');
}
export function salutationForRecipient(type: KnownLetterType, lang: AILang, recipientText: string): string {
  if (!isFemaleRecipient(recipientText)) return salutationFor(type, lang);
  const base = salutationFor(type, lang);
  if (lang === 'en' || lang === 'bi') {
    if (/^respected sir$/i.test(base)) return 'Respected Madam';
    if (/^dear sir\/madam$/i.test(base)) return 'Dear Madam';
    if (/^sir\/madam$/i.test(base)) return 'Madam';
    if (/^sir$/i.test(base)) return 'Madam';
  }
  if (lang === 'mr' || lang === 'hi') {
    if (/^आदरणीय महोदय$/.test(base)) return 'आदरणीय महोदया';
  }
  return base;
}

// ── Brief language detection (audit L3) ──────────────
// Scores the brief against romanised word lists for Marathi and
// Hindi instead of a single yes/no regex — the old lists missed a
// Hindi brief written in Roman script with no listed word, so it
// fell back to English. The lists hold only words that do not
// occur in ordinary English, so an English brief scores zero on
// both. Bilingual is auto-detected only from an explicit marker —
// a mixed Devanagari + English brief is the normal case for a
// Marathi/Hindi letter with an English name or place in it, so
// mixing alone must not flip the letter to bilingual.
const ROMANISED_MARATHI = /\b(liha|patra|arja|pahije|baddal|karave|krupa|krupaya|vinanti|sutti|shala|mukhyadhyapak|pracharya|jilha|taluka|gav|sarpanch|mahoday|aadarniya|namra|aapla|aapli|kela|kele|dili|dile|magani|takrar|nivedan|aavedan|pramanpatra|praman|parvangi|sanga|sangave|kalvave|kalva|hawa|nakki|udya|divas|mahina|varsh|paisa|rupaye|kharch|vetan|pagar|nokri|shikshan|pariksha|nikal|pravesh|shulk)\b/gi;
const ROMANISED_HINDI = /\b(likhe|likhna|kripya|chahiye|aavedan|patra|chhutti|shikayat|bijli|paani|sadak|kaam|naukri|vetan|tankhwah|avkash|prarthana|nivedan|anurodh|mahoday|aadarniya|pitaji|mataji|shikshak|pradhanacharya|jila|gaon|sarpanch|mukhya|mantri|sarkar|vibhag|karyalaya|adhikari|prabandhak|vyavasthapak|grahak|khata|udhar|nikasi|shulk|jurmana|dand|kanuni|nyayalaya|adalat|vakil|mukadma|aadesh|niyam|kanoon)\b/gi;

export function detectBriefLang(
  description: string,
  language?: string
): { targetLang: AILang; secondLang: 'mr' | 'hi' } {
  const desc = description || '';
  // A provided language code wins — the user picked it in the
  // language bar. But 'auto' (or no code at all) must NOT be
  // treated as an explicit 'en': the old `(language || 'en')`
  // default made every Auto prompt return English immediately,
  // so the script/word detection below never ran and a Hindi
  // prompt typed in the modal still came out in English
  // (2026-11-28 browser test). 'auto'/missing now falls through
  // to detection, and English is only the fallback at the end.
  const langParam = (language || '').toLowerCase();
  const descLower = desc.toLowerCase();
  const countWords = (re: RegExp) => (desc.match(re) || []).length;
  const marathiScore = countWords(ROMANISED_MARATHI);
  const hindiScore = countWords(ROMANISED_HINDI);

  // An explicit, supported language code always wins — the user
  // picked it in the language bar. This is how every Indian and
  // world language is selected; detection below is only the
  // fallback for a direct prompt with no explicit choice.
  const explicit = (Object.keys(LANG_META) as AILang[]).find((c) => c === langParam);
  if (explicit && explicit !== 'bi') {
    return { targetLang: explicit, secondLang: 'mr' };
  }

  // Script detection: a direct prompt written in a non-Latin script
  // names its language. Bengali and Assamese share a script; the
  // explicit code (or the word অসমীয়া / Assamese) disambiguates.
  // Devanagari is shared by Hindi and Marathi — the romanised word
  // lists below disambiguate those two.
  const scriptLang = (Object.keys(LANG_META) as AILang[]).find((c) => {
    const m = LANG_META[c];
    return m.script && m.script.test(desc);
  });

  const isMarathi =
    langParam === 'mr' ||
    descLower.includes('marathi') ||
    /(मराठी|मध्ये|पत्र लिहा|विनंती अर्ज|रजा अर्ज|महोदय)/.test(desc) ||
    marathiScore > hindiScore;
  const isHindi =
    !isMarathi && (
      langParam === 'hi' ||
      descLower.includes('hindi') ||
      /(आवेदन|पत्र लिखें|शिकायत|बिजली|छुट्टी)/.test(desc) ||
      hindiScore > 0
    );

  const wantsBilingual =
    langParam === 'bi' ||
    /\b(bilingual|bi-lingual|two languages|both languages|द्विभाषिक|दो भाषाओं|दोनों भाषाओं)\b/i.test(desc) ||
    /english\s*\+\s*(marathi|hindi)|(marathi|hindi)\s*\+\s*english/i.test(desc);

  // The second language of a bilingual letter comes from the brief
  // when it names one, else from the detected language.
  const secondLang: 'mr' | 'hi' =
    /marathi|मराठी/.test(desc) ? 'mr'
    : /hindi|हिन्दी|हिंदी/.test(desc) ? 'hi'
    : isMarathi ? 'mr' : 'hi';

  let targetLang: AILang;
  if (wantsBilingual) targetLang = 'bi';
  else if (isMarathi) targetLang = 'mr';
  else if (isHindi) targetLang = 'hi';
  else if (scriptLang && scriptLang !== 'hi' && scriptLang !== 'mr') targetLang = scriptLang;
  else targetLang = 'en';
  return { targetLang, secondLang };
}

// ── Auto-detection ─────────────────────────────
export function detectLetterType(
  brief: string,
  officeType?: string
): KnownLetterType {
  const b = (brief || '').toLowerCase();
  const has = (...res: RegExp[]) => res.some((r) => r.test(b));
  if (has(/rti.*(reply|response|jawab)|reply.*rti|pio.*reply/)) return 'rti_reply';
  if (has(/\brti\b/, /right to information/, /माहिती.*अधिकार/, /सूचना.*अधिकार/)) return 'rti';
  if (has(/show cause/, /\bscn\b/, /कारण.*दाखवा/)) return 'scn';
  if (has(/\bnoc\b/, /no objection/, /ना-हरकत/)) return 'noc';
  // An invitation is an official letter, not a student application —
  // even when the venue is a college/school ("invite him to the
  // conclave in Gangamasla Arts College"). This must run BEFORE the
  // student check below, or the venue word hijacks the type. The
  // trigger needs an event word, so a reminder's stock phrase
  // "invite your attention to our earlier letter" does NOT match.
  if (has(/chief guest/, /grace the (occasion|event|function|ceremony)/,
    /invit\w*\s+(him|her|them|you|shri|hon|the)\b[^.]{0,60}(conclave|function|event|ceremony|programme|program|celebration|inauguration|seminar|conference|exhibition|festival|wedding|reception|occasion)/,
    /invitation to (a|an|the)?\s*(conclave|function|event|ceremony|programme|program|celebration|inauguration|seminar|conference|exhibition|festival|occasion)/,
    /निमंत्रण/, /आमंत्रण/)) return 'invitation';
  // Student application ONLY when the brief is actually a student's
  // application: a student/principal/roll-number/admission/leave
  // request. A bare "school" or "college" word must NOT trigger it —
  // it is usually the venue ("conclave in Gangamasla Arts College")
  // or the recipient's institution, not the sender being a student.
  if (has(/student/, /roll\s*(no\.?|number)/, /admission/, /bonafide/, /transfer certificate/,
    /class\s+\d{1,2}/, /principal/, /headmaster/, /प्राचार्य/, /विद्यार्थी/, /शाळा/, /महाविद्यालय/)
    && has(/leave/, /application/, /request/, /permission/, /certificate/, /admission/, /bonafide/, /transfer/, /class/, /रजा/, /अर्ज/)) return 'student_app';
  if (has(/sick leave/, /leave application/)) return 'student_app';
  if (has(/complaint/, /defective/, /refund/, /तक्रार/, /शिकायत/)) return 'complaint';
  if (has(/reminder/, /follow[- ]?up/, /pending.*(payment|invoice|reply)/, /अनुस्मरण/)) return 'reminder';
  if (has(/circular/, /all department/, /all staff/, /परिपत्रक/)) return 'circular';
  if (has(/notice/, /announcement/, /सूचना/)) return 'notice';
  if (has(/advisory/, /guidelines/, /मार्गदर्शक/)) return 'advisory';
  // Congratulatory / birthday letters are appreciation letters, not
  // generic corporate letters. This must run before romantic /
  // heritage / personal, so "happy birthday wishes" from an office
  // holder to another office holder is not silently reported as a
  // Corporate Business Letter. The chat modal sends letterType='auto',
  // so without these keywords it fell back to corporate — that was
  // the live birthday-test defect, not a sidebar-type leak (the modal
  // never receives the sidebar's Letter Type; it only sends 'auto').
  if (has(/birthday/, /birth day/, /congratulat/, /felicitat/, /\bwishes\b/, /best wishes/, /greetings/, /वाढदिवस/, /जन्मदिन/, /बधाई/, /शुभकामना/, /शुभेच्छा/)) return 'appreciation';
  if (has(/appreciation/, /commend/, /congrat/, /अभिनंदन/)) return 'appreciation';
  if (has(/forward/, /endorsement/, /पृष्ठांकन/)) return 'forwarding';
  if (has(/love/, /sweetheart/, /beloved/, /प्रेमपत्र/)) return 'romantic';
  if (has(/father/, /mother/, /family/, /वडील/, /आई/, /आप्त/, /भावस्पर्शी/, /कुटुंब/)) return 'heritage_personal';
  if (has(/personal letter/)) return 'personal';
  // A bare leave request from a school context is a student application;
  // otherwise it is an employee (corporate) leave application.
  if (has(/leave/) && officeType === 'school') return 'student_app';
  return 'corporate';
}

export function resolveLetterType(
  requested: string | undefined,
  brief: string,
  officeType?: string
): { resolved: KnownLetterType; detected: string } {
  const req = (requested || '').toLowerCase().trim();
  if ((KNOWN_LETTER_TYPES as readonly string[]).includes(req)) {
    // Stale-type override (live 2026-11-27 case): the sidebar's Letter
    // Type is restored from the previous letter's draft, so a new
    // prompt can arrive under the OLD type — an invitation to the
    // Chief Minister generated as a Student Application ("Yours
    // obediently", no header) because the draft still said
    // student_app. A personal type the brief contradicts is not an
    // explicit choice: when the brief strongly matches a specific
    // official type (invitation, RTI, complaint, …), that detection
    // wins. The same holds for 'corporate': it is the generic
    // default/first dropdown option, so most prompts arrive under
    // it without the user ever choosing it — a specific detection
    // (invitation, RTI, …) wins over it too. 'custom' is never
    // overridden: picking Custom is a deliberate choice. A generic
    // corporate detection never overrides anything — a vague brief
    // under an explicitly chosen student type stays a student
    // application.
    const OVERRIDABLE_TYPES = ['personal', 'romantic', 'student_app', 'heritage_personal', 'corporate'];
    const STRONG_OFFICIAL = ['invitation', 'rti', 'rti_reply', 'scn', 'noc', 'complaint', 'reminder', 'circular', 'notice', 'advisory', 'forwarding', 'appreciation'];
    if (OVERRIDABLE_TYPES.includes(req)) {
      const detected = detectLetterType(brief, officeType);
      if (STRONG_OFFICIAL.includes(detected)) {
        return { resolved: detected, detected };
      }
    }
    return { resolved: req as KnownLetterType, detected: req };
  }
  if (req === 'citizen_app') {
    // Legacy chat-modal type: no separate protocol; use the corporate
    // protocol but keep the original label for the UI.
    return { resolved: 'corporate', detected: 'citizen_app' };
  }
  // 'auto', '' or any unknown value: detect from the brief, never
  // silently fall back to corporate.
  return { resolved: detectLetterType(brief, officeType), detected: detectLetterType(brief, officeType) };
}

// ── Legal-notice detection (Defect 1/2) ───────────
// A legal notice is NOT only the 'notice' letter type. The live
// retest used Letter Type = Custom with the Legal preset, so
// notice-protocol enforcement keyed on letterType missed it entirely
// and the body invented grounds with a "Sir," salutation. A brief is
// a legal notice when it says "legal notice", or when it says
// "notice" in a legal/advocate context (tenant, vacate, evict) or
// under the Legal/Advocate preset. SCN/RTI types are never overridden
// by this — they have their own protocols.
export function isLegalNotice(
  brief: string,
  officeType?: string,
  requestedType?: string
): boolean {
  const b = (brief || '').toLowerCase();
  if (!b) return false;
  if (/legal notice/.test(b)) return true;
  const legalPreset = officeType === 'legal' || officeType === 'advocate';
  if (/notice/.test(b) && (legalPreset || /tenant|vacat|evict|advocate|legal/.test(b))) return true;
  return false;
}

// ── Token helpers for the ungrounded-value guard ──
const GENERIC_FILLER_TOKENS = new Set([
  'office', 'department', 'dept', 'division', 'section', 'team',
  'branch', 'headquarters', 'hq', 'group', 'unit', 'centre', 'center',
  'services', 'bureau', 'cell', 'desk', 'wing', 'of', 'the', 'and', 'for',
]);

export function tokensOf(text: string): string[] {
  return (text || '').toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

/**
 * True when a model-supplied department/designation is grounded in
 * nothing the user gave: none of its substantive (non-filler) words
 * appears in the allowed vocabulary (brief + typed-field values +
 * preset-field values). A value made only of filler words ("Office",
 * "Corporate Office" with no "corporate" in the brief) is ungrounded.
 * Callers exempt typed, preset, and brief-sender values — this guard
 * is for model inventions only.
 */
export function isUngroundedValue(value: string, allowedTokens: Set<string>): boolean {
  const substantive = tokensOf(value).filter((t) => !GENERIC_FILLER_TOKENS.has(t) && t.length >= 2);
  if (substantive.length === 0) return true;
  return !substantive.some((t) => allowedTokens.has(t));
}

// ── Invented legal-grounds sanitizer (Defect 1) ───
// Model "example" grounds ("e.g. non-payment of rent, unauthorised
// sub-letting, damage") smuggle invented allegations into a legal
// notice even when the prompt-level ban is present. This is a
// deterministic backstop, applied only to legal notices: any sentence
// asserting an allegation whose trigger words do not appear in the
// brief is replaced by a ______ grounds blank (first one per
// paragraph) or dropped (subsequent ones). A ground the brief DOES
// state (e.g. "for non-payment of rent") survives untouched.
const ALLEGATION_GROUPS: Array<{ re: RegExp; triggers: string[] }> = [
  { re: /non[\s-]?payment|unpaid|rent[^.]{0,30}due|arrears|fail(?:ed|ure) to pay|default(?:ed)? in (?:payment|rent)/i,
    triggers: ['non-payment', 'nonpayment', 'unpaid', 'arrears', 'failed to pay', 'failure to pay', 'rent due', 'default'] },
  { re: /sub[\s-]?let|subleas/i,
    triggers: ['sub-let', 'sublet', 'sub-letting', 'subletting', 'sub-lease', 'sublease'] },
  { re: /damage(?:d)? to|caused damage/i,
    triggers: ['damage', 'damaged'] },
  { re: /breach|violat|contravention/i,
    triggers: ['breach', 'violation', 'violated', 'contravention'] },
  { re: /nuisance|illegal (?:use|activity)/i,
    triggers: ['nuisance', 'illegal'] },
  { re: /unauthori[sz]ed (?:occupation|use|construction)/i,
    triggers: ['unauthorised', 'unauthorized'] },
];

export function stripInventedLegalGrounds(body: string, brief: string): string {
  const briefLower = (brief || '').toLowerCase();
  const hasTrigger = (triggers: string[]) => triggers.some((t) => briefLower.includes(t));
  // Protect abbreviations from the sentence splitter: without this,
  // "Rs. 50,000" splits after "Rs" and "e.g. non-payment..." splits
  // after "e", leaving stray fragments behind after replacement.
  const protect = (t: string) => t
    .replace(/\bRs\./g, 'Rs\u0001')
    .replace(/\be\.g\./gi, 'eg\u0001')
    .replace(/\bi\.e\./gi, 'ie\u0001')
    .replace(/\bDr\./g, 'Dr\u0001')
    .replace(/\bAdv\./g, 'Adv\u0001')
    .replace(/\bMr\./g, 'Mr\u0001')
    .replace(/\bMrs\./g, 'Mrs\u0001')
    .replace(/\bMs\./g, 'Ms\u0001');
  const restore = (t: string) => t.replace(/\u0001/g, '.');
  const splitSentences = (text: string): string[] => {
    const protectedText = protect(text);
    const out = protectedText.match(/[^.!?]+[.!?]+["')\]]*\s*/g);
    if (!out) return text ? [text] : [];
    const joined = out.join('');
    if (joined.length < protectedText.length) out.push(protectedText.slice(joined.length));
    return out.map(restore);
  };
  return (body || '').split('\n\n').map((para) => {
    let replaced = false;
    const sentences = splitSentences(para);
    const kept: string[] = [];
    for (const sent of sentences) {
      const group = ALLEGATION_GROUPS.find((g) => g.re.test(sent));
      if (group && !hasTrigger(group.triggers)) {
        if (!replaced) {
          const num = sent.match(/^\s*\d+[.)]\s*/)?.[0] || '';
          const trail = sent.match(/\s*$/)?.[0] || '';
          kept.push(`${num}The grounds for this notice are: ______.${trail}`);
          replaced = true;
        }
        // Subsequent invented-ground sentences are dropped, not blanked.
        continue;
      }
      kept.push(sent);
    }
    return kept.join('').trim();
  }).filter(Boolean).join('\n\n');
}

// ── Trailing-closing stripper (Defect 3) ──────────
// The paper always renders the Closing field, so a generated body
// that itself ends with a closing ("Yours faithfully,") prints TWO
// closings. Strip trailing closing-only lines/paragraphs from the
// body (and trailing signature lines matching the signatory, which
// the paper also renders separately). A closing inside the body text
// (not at the end) is untouched.
const CLOSING_PHRASES = [
  'yours faithfully', 'yours sincerely', 'yours obediently',
  'yours affectionately', 'yours lovingly', 'yours truly',
  'with warm regards', 'with warmest regards', 'warm regards',
  'regards', 'sincerely', 'faithfully',
  'भवदीय', 'भवदीया', 'आपला नम्र', 'आपली नम्र', 'सस्नेह',
  'आपका आज्ञाकारी', 'आपला विश्वासू', 'कळावे, आपला नम्र',
];

// ── List-marker stripper (live 2026-11-28) ───────────────
// A formal letter body is flowing prose paragraphs, not a list of
// points — but the model nondeterministically numbers paragraphs
// ("1. I am writing…", "2. As a member…") or bullets them ("• …").
// The prompt now bans lists, and this is the deterministic backstop:
// strip a leading number/bullet marker from every paragraph. The
// paragraph text itself is kept verbatim, so nothing is lost — the
// "1. … 2. … 3. …" body becomes the same five paragraphs as prose.
// (An earlier, appreciation-only version of this strip lived in the
// route as Defect 9; it is now shared and applied to every type.)
// Devanagari digits (०-९) and the danda (।) are markers too: a
// Marathi body comes back numbered "१. … २. …" and the ASCII-only
// \d+ never matched them, so the numbered Marathi body survived
// (live 2026-11-28).
export function stripListMarkers(body: string): string {
  return (body || '')
    .split(/\n\n+/)
    .map((para) => para.replace(/^\s*(?:[\d०-९]+[.)।]\s+|•\s+|[-*]\s+|\([\d०-९]+\)\s+)/, ''))
    .join('\n\n');
}

export function stripTrailingClosing(body: string, signatureLines: string[] = []): string {
  const norm = (s: string) => s.trim().replace(/[,.\s]+$/, '').toLowerCase();
  const sigNorms = new Set(signatureLines.map(norm).filter(Boolean));
  let paras = (body || '').trim().split(/\n\n+/);
  let changed = true;
  while (changed && paras.length) {
    changed = false;
    const last = paras[paras.length - 1];
    const lines = last.split('\n');
    // Pop trailing lines that are a closing phrase or a signature line.
    while (lines.length) {
      const tail = norm(lines[lines.length - 1]);
      if (CLOSING_PHRASES.includes(tail) || (tail && sigNorms.has(tail))) {
        lines.pop();
        changed = true;
      } else break;
    }
    if (lines.length === 0) {
      paras.pop();
      changed = true;
      continue;
    }
    const rejoined = lines.join('\n').trim();
    if (rejoined !== last.trim()) paras[paras.length - 1] = rejoined;
    // Trailing closing as a final sentence ("... . Yours faithfully,").
    const m = paras[paras.length - 1].match(/^(.*?[.!?])\s*([A-Za-z\u0900-\u097f][^.]*?)[,\s]*$/);
    if (m && CLOSING_PHRASES.includes(norm(m[2]))) {
      paras[paras.length - 1] = m[1].trim();
      changed = true;
    }
  }
  return paras.join('\n\n').trim();
}

// ── Recipient inference ────────────────────────
export interface RecipientCtx {
  toD?: string;
  officeType?: string;
  dept?: string;
  e1?: string;
  ofc?: string;
}

export function inferRecipient(type: KnownLetterType, ctx: RecipientCtx): string {
  if (ctx.toD && ctx.toD.trim()) return ctx.toD.trim();
  // School context overrides generic corporate recipients.
  if (ctx.officeType === 'school' &&
    ['corporate', 'custom', 'reminder', 'forwarding', 'complaint'].includes(type)) {
    return 'The Principal';
  }
  return TYPE_PROTOCOLS[type].recipientFallback;
}

// ── Sender extraction from the brief (Full-letterhead mode only) ──
// When a user writes "Write a letter from deputy chief minister,
// Government of Maharashtra to the Prime Minister for birthday
// wishes", the sender office and designation ARE given — in the brief,
// not in the form. The model was previously not told to derive a
// header from the brief, so Entire Letterhead mode returned a blank
// header (placeholders only) despite promising to replace headers.
// This deterministic fallback fills sd/dept/e1 from the brief's own
// words only: no person name, no phone, no email, no address, no
// city/PIN, no emblem/seal, and nothing not present in the brief.
// It is used only in Full mode, after the model output and after any
// user-filled form value, so it can never overwrite real user data
// or a model value with an invention.
const DESIGNATION_SPELLING: Record<string, string> = {
  minster: 'minister',
  ministar: 'minister',
  cheif: 'chief',
  goverment: 'government',
  prim: 'prime',
};

function titleCaseDesignation(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => DESIGNATION_SPELLING[w] || w)
    .map((w) => (w === 'of' ? 'of' : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ')
    .replace(/\s+Of\s+/g, ' of ')
    .trim();
}

// ── Date-fragment guard (Defect 1) ───────────────────────
// A department or designation must never be a date. The live circular
// case proves why: "new office timings from 1st November" was parsed
// as a sender segment, title-cased ("1st" → "St") into the fake office
// "Office of the St November" and designation "St November", which
// then rendered in the header, signature, and footer. Any value whose
// tokens contain a month name, or which starts with an ordinal
// (1st/2nd/3rd…), or which is just an ordinal + one word ("St
// November"), is a date fragment, not an office. Token-exact month
// matching keeps real names safe: "St. Mary's Hospital" has no month
// token, and "Mayfair" is one token, not the month "May".
const MONTH_TOKENS = [
  'january', 'february', 'march', 'april', 'may', 'june', 'july',
  'august', 'september', 'october', 'november', 'december',
  'jan', 'feb', 'mar', 'apr', 'jun', 'jul', 'aug', 'sep', 'sept',
  'oct', 'nov', 'dec',
];

export function looksLikeDateFragment(v?: string | null): boolean {
  const t = (v || '').toLowerCase().trim();
  if (!t) return false;
  const tokens = t.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
  if (tokens.some((tok) => MONTH_TOKENS.includes(tok))) return true;
  if (/^\d{1,2}\s*(st|nd|rd|th)\b/.test(t)) return true;
  if (tokens.length <= 2 && /^(st|nd|rd|th)$/.test(tokens[0] || '')) return true;
  return false;
}

export interface BriefSender {
  sd?: string;
  dept?: string;
  e1?: string;
  e2?: string;
  e3?: string;
  /** Person name when the brief names one ("Shri Sanket S Wanve"). */
  sn?: string;
  /** Office name when the brief names one ("Gangamasla Branch Post Office"). */
  ofc?: string;
  /** Town/city derived from the office name, when it carries one. */
  city?: string;
  /** 6-digit PIN when the brief gives one. */
  pin?: string;
}

const DESIGNATION_WORDS =
  /(chief minister|prime minister|minister|governor|collector|postmaster|manager|principal|secretary|director|mayor|chairman|chairperson|president|commissioner|officer|head|clerk|inspector|superintendent)/i;

export function extractSenderFromBrief(brief: string): BriefSender {
  const text = (brief || '').trim();
  if (!text) return {};
  // "by <sender> from <office>" — the brief names the sender with
  // "by" and the office with "from" ("by member for environment
  // committee Achyut Singh from Beed municipal corporation office").
  // The "from"-only patterns below would take just the office as the
  // sender and lose the name and the role entirely.
  const byFrom = text.match(/by\s+(.+?)\s+from\s+(.+?)(?:\s+to\s+|$)/i);
  let segmentRaw = '';
  let officeFromBy = '';
  if (byFrom) {
    segmentRaw = byFrom[1].trim();
    officeFromBy = byFrom[2].trim();
  } else {
    // "from <sender> to <recipient>" is the clearest pattern; fall back
    // to "from <sender> for ..." / end of brief.
    const fromTo = text.match(/from\s+(.+?)\s+to\s+/i);
    const fromFor = text.match(/from\s+(.+?)\s+for\s+/i);
    const fromEnd = text.match(/from\s+(.+?)\s*$/i);
    segmentRaw = (fromTo?.[1] || fromFor?.[1] || fromEnd?.[1] || '').trim();
  }
  if (!segmentRaw || segmentRaw.length > 80) return {};
  // A PIN in the sender segment ("…Post Office 431131") is an
  // address field, not part of the designation — pull it out first,
  // or the whole segment title-cases into one long designation line.
  const pinMatch = segmentRaw.match(/\b(\d{6})\b/);
  const pin = pinMatch ? pinMatch[1] : undefined;
  if (pinMatch) segmentRaw = segmentRaw.replace(/\b\d{6}\b/, '').replace(/,\s*,/g, ',').replace(/,\s*$/, '').trim();
  // Date-fragment guard: a "from <date>" phrase ("from 1st November")
  // is a date, never a sender office. Without this, title-casing
  // turns "1st November" into the fake designation "St November".
  if (looksLikeDateFragment(segmentRaw)) return {};
  // Split off "Government of X" / "gov of X" / "of X" at the end.
  const govMatch = segmentRaw.match(/^(.*?)[,\s]+(?:gov(?:ernment)?|govt)\s+of\s+(.+)$/i)
    || segmentRaw.match(/^(.*?)[,\s]+government\s+of\s+(.+)$/i);
  let designationRaw = segmentRaw;
  let govPlace = '';
  if (govMatch) {
    designationRaw = govMatch[1];
    govPlace = govMatch[2];
  } else {
    const ofMatch = segmentRaw.match(/^(.*?)\s+of\s+([A-Za-z][A-Za-z\s]+)$/);
    if (ofMatch) {
      designationRaw = ofMatch[1];
      govPlace = ofMatch[2];
    }
  }
  designationRaw = designationRaw.replace(/^the\s+/i, '').trim();
  govPlace = govPlace.replace(/,+$/, '').trim();
  if (!designationRaw) return {};
  // A comma inside the sender segment separates NAME, DESIGNATION
  // and OFFICE — keep them as separate fields, never run together
  // into one designation line. "Shri Sanket S Wanve, Branch
  // Postmaster, Gangamasla Branch Post Office" is a name + a
  // designation + an office; the old code joined them into a single
  // sd ("…Wanve, Branch Postmaster Gangamasla Branch Post Office")
  // and a dept of "Office of the Shri Sanket S Wanve", and the PIN
  // never became a pin field at all.
  const commaParts = designationRaw.split(',').map((p) => p.trim()).filter(Boolean);
  let name = '';
  let designation = '';
  let office = '';
  if (commaParts.length > 1 && !DESIGNATION_WORDS.test(commaParts[0]) && DESIGNATION_WORDS.test(commaParts[1])) {
    name = titleCaseDesignation(commaParts[0]);
    designation = titleCaseDesignation(commaParts[1]);
    office = commaParts.slice(2).join(', ');
  } else if (commaParts.length > 1 && DESIGNATION_WORDS.test(commaParts[0])) {
    designation = titleCaseDesignation(commaParts[0]);
    office = commaParts.slice(1).join(', ');
  } else {
    designation = commaParts.length > 1 && !govPlace
      ? `${titleCaseDesignation(commaParts[0])}, ${titleCaseDesignation(commaParts.slice(1).join(' '))}`
      : titleCaseDesignation(designationRaw);
  }
  // A role phrase followed by a person name, with no comma between
  // them ("member for environment committee Achyut Singh"): the
  // trailing two capitalised words are the signatory, the role
  // phrase is the designation. Only when the leading part holds a
  // role word — a bare designation ("Branch Postmaster") never
  // splits, and a name alone never becomes a designation.
  if (!name && designation) {
    const words = designation.split(/\s+/);
    if (words.length >= 3) {
      const lastTwo = words.slice(-2).join(' ');
      const rest = words.slice(0, -2).join(' ');
      if (/^[A-Z][a-z]+ [A-Z][a-z]+$/.test(lastTwo)
        && /\b(member|chairman|chairperson|president|secretary|convenor|coordinator|treasurer|director|manager|officer|head|chief|principal)\b/i.test(rest)) {
        name = lastTwo;
        designation = titleCaseDesignation(rest);
      }
    }
  }
  // The "by … from <office>" pattern already captured the office
  // separately — it wins over anything parsed out of the sender
  // segment itself.
  if (officeFromBy && !office) office = officeFromBy;
  if (!designation) return {};
  // Only trust the segment if it looks like a designation/office:
  // a known designation word, or a short office phrase. Anything
  // longer or vaguer is left blank rather than guessed.
  if (!DESIGNATION_WORDS.test(designation) && designation.split(' ').length > 4) return {};
  const govName = govPlace ? `Government of ${titleCaseDesignation(govPlace)}` : '';
  const sd = govName ? `${designation}, ${govName}` : designation;
  // Office name is NOT the letterhead line: the header already
  // prints ofc in its address block, so e1 = ofc printed the office
  // name twice ("Gangamasla Branch Post Office" as heading AND in
  // the address line). Only a government name heads the letter.
  const ofc = office ? titleCaseDesignation(office) : undefined;
  // Department of Posts branding (live 2026-11-27 ask): a letter
  // from a post office / postmaster carries the full DOP letterhead
  // — Department of Posts / Government of India / Ministry of
  // Communications — as three stacked heading lines (e1/e2/e3). The
  // ministry line needs its own field: e1/e2 only hold two lines.
  // DOP wins the e1 slot over a state government name; the state
  // government, when the brief names one, still rides on sd.
  const isDop = /post\s*office|postmaster|india post|department of posts|\bpostal\b/i.test(`${designation} ${office}`);
  // Try the "Branch Post Office" form first: the place name is the
  // word(s) before "Branch", not "Gangamasla Branch" — a greedy
  // capture would swallow "Branch" into the city.
  const cityMatch = ofc?.match(/^([A-Za-z]+(?: [A-Za-z]+)?)\s+Branch\s+Post Office$/i)
    || ofc?.match(/^([A-Za-z]+(?: [A-Za-z]+)?)\s+Post Office$/i);
  // The dept line is "Office of the <designation>" — unless the
  // designation IS an office name already ("Beed Municipal
  // Corporation Office"), in which case prepending "Office of the"
  // produced the doubled "Office of the Beed Municipal Corporation
  // Office". An office name stands on its own.
  const deptBase = designation.split(',')[0].trim();
  const dept = /^office of the/i.test(deptBase) || /\boffice$/i.test(deptBase)
    ? deptBase
    : `Office of the ${deptBase}`;
  return {
    sd,
    dept,
    e1: isDop ? 'Department of Posts' : (govName || undefined),
    e2: isDop ? 'Government of India' : undefined,
    e3: isDop ? 'Ministry of Communications' : undefined,
    sn: name || undefined,
    ofc,
    city: cityMatch ? titleCaseDesignation(cityMatch[1]) : undefined,
    pin,
  };
}

// ── Recipient address extraction from the brief ──
// The model routinely crams the whole recipient into toD ("Hon Shri
// Devendra Fadnavis, Chief Minister, Maharashtra") and leaves toA
// empty — so "Mantralay Mumbai" from the brief vanished entirely
// (live 2026-11-27 retest). This deterministic fallback recovers the
// address from the brief's own "to <recipient>" segment: its last
// comma-part is the address (office + city); earlier parts are
// name/designation/state and stay in toD. Used only when the model
// (and the form) give no toA at all, so it never overwrites a real
// address — and it returns lines, never a comma-joined one-liner.
const RECIPIENT_OFFICE_WORDS =
  /(mantralay|mantralaya|secretariat|vidhan|bhavan|bhawan|office|nagar|road|marg|chamber|headquarters|niwas|house)/i;
const RECIPIENT_CITIES = [
  'mumbai', 'delhi', 'new delhi', 'pune', 'nagpur', 'nashik',
  'chhatrapati sambhajinagar', 'aurangabad', 'kolhapur', 'satara',
  'beed', 'latur', 'thane', 'kalyan', 'jalgaon', 'amravati',
  'solapur', 'sangli', 'ahmednagar', 'ahilyanagar',
];

export function extractRecipientFromBrief(brief: string): { toA?: string } {
  const text = (brief || '').trim();
  if (!text) return {};
  const m = text.match(/to\s+(.+?)\s+and\s+(?:invite|request|inform|ask|write|send|convey)/i)
    || text.match(/to\s+(.+?)\s+for\s+/i)
    || text.match(/to\s+(.+?)\s*$/i);
  const segment = (m?.[1] || '').trim();
  if (!segment) return {};
  const parts = segment.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return {};
  const last = parts[parts.length - 1];
  const secondLast = parts.length >= 3 ? parts[parts.length - 2] : '';
  // The address is the last part when it looks like a place/office —
  // never a designation ("Chief Minister") or a bare state that the
  // model already put in toD.
  const looksAddress = (p: string) =>
    RECIPIENT_OFFICE_WORDS.test(p) ||
    RECIPIENT_CITIES.some((c) => p.toLowerCase() === c || p.toLowerCase().endsWith(` ${c}`));
  if (!looksAddress(last)) return {};
  // "Mantralay, Mumbai": office part + city part, one line each.
  if (secondLast && RECIPIENT_OFFICE_WORDS.test(secondLast) && !DESIGNATION_WORDS.test(secondLast)) {
    return { toA: `${secondLast}\n${last}` };
  }
  // "Mantralay Mumbai" (two place words, no comma): split into two
  // lines when the first word is an office/building word or the
  // second is a known city — but never split "New Delhi" (one city).
  const toks = last.split(/\s+/).filter(Boolean);
  if (toks.length === 2 && last.toLowerCase() !== 'new delhi'
    && (/^(mantralay|mantralaya|secretariat|vidhan|raj|rashtrapati)$/i.test(toks[0])
      || RECIPIENT_CITIES.includes(toks[1].toLowerCase()))) {
    return { toA: toks.join('\n') };
  }
  return { toA: last };
}

// ── Placeholder preset values (not real data) ──
const PLACEHOLDER_VALUES = [
  'your company name', 'your startup name', 'your full name', 'advocate name',
  'registered office address', 'office address', 'chamber address',
  'hospital address', 'residential address', 'tagline / pvt. ltd.',
  'info@company.com', 'hello@startup.com', 'you@email.com',
  'www.company.com', 'www.startup.com',
  '+91-22-0000 0000', '+91-80-0000 0000', '+91-00000 00000',
];

export function isPlaceholderValue(v?: string | null): boolean {
  if (!v) return true;
  const t = v.trim().toLowerCase();
  if (!t) return true;
  if (PLACEHOLDER_VALUES.includes(t)) return true;
  if (/^your\s/.test(t)) return true;
  if (/^\+91-0+/.test(t)) return true;
  return false;
}

/** Ground truth with preset placeholder values stripped to ''. */
export function stripPlaceholders(form: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(form || {})) {
    const s = typeof v === 'string' ? v : '';
    out[k] = isPlaceholderValue(s) ? '' : s;
  }
  return out;
}

// ── Topic matching: does a new brief belong to a previous subject? ──
// Subject and recipient are TOPIC-DEPENDENT, unlike sender/office
// identity (name, department, address), which is stable across letters.
// A previous subject must only be reused when the new brief is empty,
// generic ("Draft a complete formal letter"), or about the same topic.
// Otherwise reusing it produces the live bug where a complaint letter
// kept the previous sick-leave subject above a phone-complaint body.
const STOPWORDS = new Set([
  'a', 'an', 'the', 'for', 'to', 'of', 'on', 'in', 'about', 'regarding',
  'please', 'write', 'draft', 'generate', 'prepare', 'letter', 'formal',
  'application', 'request', 'reply', 'response',
]);

function briefTokens(text: string): string[] {
  return (text || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/).filter((w) => w.length >= 3 && !STOPWORDS.has(w));
}

export function briefMatchesSubject(brief: string, subject?: string): boolean {
  const b = (brief || '').trim();
  if (!b) return true;
  if (/^draft a complete formal letter$/i.test(b)) return true;
  const sub = (subject || '').trim();
  if (!sub) return false;
  const bTokens = briefTokens(b);
  const sTokens = new Set(briefTokens(sub));
  if (bTokens.length === 0) return true;
  // Same topic if every substantive brief word appears in the subject,
  // or at least one substantive word overlaps (e.g. "sick leave" vs
  // "Application for Sick Leave" overlaps on sick + leave).
  if (bTokens.every((t) => sTokens.has(t))) return true;
  return bTokens.some((t) => sTokens.has(t));
}

export function isDevanagari(v?: string | null): boolean {
  return /[\u0900-\u097F]/.test(v || '');
}

/** True when the value is written in the target language's script.
 * For a Latin-script language the script cannot distinguish it from
 * English, so any non-empty value counts (the model's language
 * instruction is the guard there). For a non-Latin script, the value
 * must contain at least one character of that script. */
export function isTargetScript(v: string | null | undefined, lang: AILang): boolean {
  const val = (v || '').trim();
  if (!val) return false;
  const meta = LANG_META[lang];
  if (!meta || !meta.script) return true;
  return meta.script.test(val);
}

// ── Localisation for Hindi/Marathi letters (Defect 8) ─────
// The model is told to write everything in the target language, but
// it still returns English generic recipients ("The Customer Service
// Manager", "The Principal") and the client seeds the date in English
// ("27 October 2026"). Exact-match translation of GENERIC designations
// only — a real name or a specific organisation is never translated,
// and nothing is ever crossed between Marathi and Hindi.
const RECIPIENT_LOCALISATION: Record<string, { mr: string; hi: string }> = {
  'the customer service manager': { mr: 'ग्राहक सेवा व्यवस्थापक', hi: 'ग्राहक सेवा प्रबंधक' },
  'the principal': { mr: 'प्राचार्य', hi: 'प्राचार्य' },
  'the manager': { mr: 'व्यवस्थापक', hi: 'प्रबंधक' },
  'the public information officer': { mr: 'जन माहिती अधिकारी', hi: 'लोक सूचना अधिकारी' },
  'the applicant': { mr: 'अर्जदार', hi: 'आवेदक' },
  'all concerned': { mr: 'सर्व संबंधित', hi: 'सभी संबंधित' },
  'all department heads': { mr: 'सर्व विभाग प्रमुख', hi: 'सभी विभाग प्रमुख' },
  'all staff': { mr: 'सर्व कर्मचारी', hi: 'सभी कर्मचारी' },
  'to whom it may concern': { mr: 'ज्यांना लागू आहे त्यांना', hi: 'जिसे भी संबंधित हो' },
  // Audit L6: the common designations a letter is actually
  // addressed to. Exact-match only — a real name or a specific
  // organisation is never translated.
  'the branch manager': { mr: 'शाखा व्यवस्थापक', hi: 'शाखा प्रबंधक' },
  'the bank manager': { mr: 'बँक व्यवस्थापक', hi: 'बैंक प्रबंधक' },
  'the branch postmaster': { mr: 'शाखा डाकपाल', hi: 'शाखा डाकपाल' },
  'the postmaster general': { mr: 'पोस्टमास्टर जनरल', hi: 'पोस्टमास्टर जनरल' },
  'the superintendent of post offices': { mr: 'डाकघर अधीक्षक', hi: 'डाकघर अधीक्षक' },
  'the district collector': { mr: 'जिल्हाधिकारी', hi: 'जिलाधिकारी' },
  'the tehsildar': { mr: 'तहसीलदार', hi: 'तहसीलदार' },
  'the sub-divisional officer': { mr: 'उपविभागीय अधिकारी', hi: 'अनुमंडल अधिकारी' },
  'the chief minister': { mr: 'मुख्यमंत्री', hi: 'मुख्यमंत्री' },
  'the prime minister': { mr: 'पंतप्रधान', hi: 'प्रधानमंत्री' },
  'the president': { mr: 'राष्ट्रपती', hi: 'राष्ट्रपति' },
  'the governor': { mr: 'राज्यपाल', hi: 'राज्यपाल' },
  'the chief secretary': { mr: 'मुख्य सचिव', hi: 'मुख्य सचिव' },
  'the principal secretary': { mr: 'प्रधान सचिव', hi: 'प्रधान सचिव' },
  'the mayor': { mr: 'महापौर', hi: 'महापौर' },
  'the sarpanch': { mr: 'सरपंच', hi: 'सरपंच' },
  'the headmaster': { mr: 'मुख्याध्यापक', hi: 'प्रधानाध्यापक' },
  'the registrar': { mr: 'कुलसचिव', hi: 'कुलसचिव' },
  'the director': { mr: 'संचालक', hi: 'निदेशक' },
  'the chairman': { mr: 'अध्यक्ष', hi: 'अध्यक्ष' },
  'the secretary': { mr: 'सचिव', hi: 'सचिव' },
  'the commissioner': { mr: 'आयुक्त', hi: 'आयुक्त' },
  'the municipal commissioner': { mr: 'महानगरपालिका आयुक्त', hi: 'नगर आयुक्त' },
  'the police commissioner': { mr: 'पोलीस आयुक्त', hi: 'पुलिस आयुक्त' },
  'the superintendent of police': { mr: 'पोलीस अधीक्षक', hi: 'पुलिस अधीक्षक' },
  'the station house officer': { mr: 'ठाणे अंमलदार', hi: 'थाना प्रभारी' },
  'the general manager': { mr: 'महाव्यवस्थापक', hi: 'महाप्रबंधक' },
  'the regional manager': { mr: 'प्रादेशिक व्यवस्थापक', hi: 'क्षेत्रीय प्रबंधक' },
  'the divisional head': { mr: 'विभागीय प्रमुख', hi: 'विभागीय प्रमुख' },
  'the human resources manager': { mr: 'मानव संसाधन व्यवस्थापक', hi: 'मानव संसाधन प्रबंधक' },
  'the accounts officer': { mr: 'लेखा अधिकारी', hi: 'लेखा अधिकारी' },
  'the income tax officer': { mr: 'आयकर अधिकारी', hi: 'आयकर अधिकारी' },
  'the editor': { mr: 'संपादक', hi: 'संपादक' },
  'the librarian': { mr: 'ग्रंथपाल', hi: 'पुस्तकालयाध्यक्ष' },
  'the station master': { mr: 'स्थानक प्रमुख', hi: 'स्टेशन मास्टर' },
  'the officer concerned': { mr: 'संबंधित अधिकारी', hi: 'संबंधित अधिकारी' },
};

export function localiseRecipient(toD: string, lang: AILang): string {
  if (lang !== 'mr' && lang !== 'hi') return toD;
  const key = (toD || '').trim().replace(/,+\s*$/, '').toLowerCase();
  const hit = RECIPIENT_LOCALISATION[key];
  return hit ? hit[lang] : toD;
}

const DEVANAGARI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];
const toDevanagariDigits = (s: string) => s.replace(/[0-9]/g, (d) => DEVANAGARI_DIGITS[Number(d)]);
const MONTH_NAMES: Record<string, { mr: string; hi: string }> = {
  january: { mr: 'जानेवारी', hi: 'जनवरी' },
  february: { mr: 'फेब्रुवारी', hi: 'फ़रवरी' },
  march: { mr: 'मार्च', hi: 'मार्च' },
  april: { mr: 'एप्रिल', hi: 'अप्रैल' },
  may: { mr: 'मे', hi: 'मई' },
  june: { mr: 'जून', hi: 'जून' },
  july: { mr: 'जुलै', hi: 'जुलाई' },
  august: { mr: 'ऑगस्ट', hi: 'अगस्त' },
  september: { mr: 'सप्टेंबर', hi: 'सितंबर' },
  october: { mr: 'ऑक्टोबर', hi: 'अक्टूबर' },
  november: { mr: 'नोव्हेंबर', hi: 'नवंबर' },
  december: { mr: 'डिसेंबर', hi: 'दिसंबर' },
};
const MONTH_ABBREV: Record<string, string> = {
  jan: 'january', feb: 'february', mar: 'march', apr: 'april',
  jun: 'june', jul: 'july', aug: 'august', sep: 'september',
  sept: 'september', oct: 'october', nov: 'november', dec: 'december',
};
// Numeric month (1–12) → the same mr/hi month names, for ISO and
// DD/MM/YYYY dates (audit L7).
const MONTH_NAMES_BY_NUM: Record<number, { mr: string; hi: string }> = {
  1: MONTH_NAMES.january, 2: MONTH_NAMES.february, 3: MONTH_NAMES.march,
  4: MONTH_NAMES.april, 5: MONTH_NAMES.may, 6: MONTH_NAMES.june,
  7: MONTH_NAMES.july, 8: MONTH_NAMES.august, 9: MONTH_NAMES.september,
  10: MONTH_NAMES.october, 11: MONTH_NAMES.november, 12: MONTH_NAMES.december,
};

/** "27 October 2026" → "२७ ऑक्टोबर २०२६" (mr) / "२७ अक्टूबर २०२६" (hi).
 * Also handles "October 27, 2026", ISO "2026-10-27", Indian
 * "27/10/2026", hyphenated "27-Oct-2026", ordinal "27th October
 * 2026" and a comma after the month ("27 October, 2026"). The
 * slash form is read as DD/MM/YYYY (Indian convention). Unmatched
 * values pass through untouched. The VALUE is converted, not just
 * the label: an earlier pass localised only "दिनांक:" while the value stayed in English
 * digits, because the client never applied the route's dt at all. */
export function localiseDate(dt: string, lang: AILang): string {
  if (lang !== 'mr' && lang !== 'hi') return dt;
  const raw = (dt || '').trim();
  // ISO: 2026-10-27. Month is numeric, so look it up by number.
  const iso = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) {
    const month = MONTH_NAMES_BY_NUM[Number(iso[2])];
    if (month) return `${toDevanagariDigits(iso[3])} ${month[lang]} ${toDevanagariDigits(iso[1])}`;
    return dt;
  }
  // Indian DD/MM/YYYY: 27/10/2026.
  const slash = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slash) {
    const month = MONTH_NAMES_BY_NUM[Number(slash[2])];
    if (month) return `${toDevanagariDigits(slash[1])} ${month[lang]} ${toDevanagariDigits(slash[3])}`;
    return dt;
  }
  const m = raw.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+),?\s+(\d{4})$/)
    || raw.match(/^([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s*(\d{4})$/)
    || raw.match(/^(\d{1,2})(?:st|nd|rd|th)?-([A-Za-z]+)-(\d{4})$/);
  if (!m) return dt;
  // m[1]/m[2] are day/month in the first and third forms, month/day
  // in the second.
  const isMonthFirst = /^[A-Za-z]/.test(raw);
  const day = isMonthFirst ? m[2] : m[1];
  const monthWord = isMonthFirst ? m[1] : m[2];
  const year = m[3];
  const monthKey = MONTH_ABBREV[monthWord.toLowerCase()] || monthWord.toLowerCase();
  const month = MONTH_NAMES[monthKey];
  if (!month) return dt;
  return `${toDevanagariDigits(day)} ${month[lang]} ${toDevanagariDigits(year)}`;
}

// ── Subject fallback (server-side, model output is primary) ──
// NOTE: existingSub is the PREVIOUS letter's subject, not ground truth
// for this generation. It is reused only when the brief matches it
// (see briefMatchesSubject); otherwise a fresh subject is synthesized
// from the new brief. The AI-supplied subject, when present, always
// wins over both — the route passes it before calling this.
export function synthesizeSubject(type: KnownLetterType, brief: string, existingSub?: string): string {
  if (existingSub && existingSub.trim() && briefMatchesSubject(brief, existingSub)) {
    return existingSub.trim();
  }
  let b = (brief || '').trim().replace(/\s+/g, ' ');
  b = b.replace(/^(please\s+)?(write|draft|generate|prepare)\s+(a\s+)?(formal\s+)?(letter\s+)?(about|for|regarding|on)\s+/i, '');
  // "Write letter from <sender> to <recipient> and <topic>" — the
  // from/to routing is not the topic. Strip it so a fallback subject
  // reads "Invitation to — Invite him to … conclave …" instead of
  // dumping the whole sender/recipient preamble into the subject.
  b = b.replace(/^(write|draft|generate|prepare)\s+(a\s+)?(formal\s+)?letter\s+from\s+.+?\s+to\s+.+?\s+and\s+/i, '');
  // Avoid "Complaint Regarding — Complaint defective…" duplication:
  // strip a leading type word the user already typed.
  const stripLead: Partial<Record<KnownLetterType, RegExp>> = {
    invitation: /^invitation\s+(to\s+)?/i,
    rti: /^rti\s+/i,
    rti_reply: /^rti\s+(reply|response)\s+/i,
    scn: /^show\s+cause\s+notice\s+/i,
    noc: /^noc\s+(for\s+)?/i,
    circular: /^circular\s+/i,
    complaint: /^complaint\s+/i,
    reminder: /^reminder\s+/i,
    notice: /^notice\s+/i,
    advisory: /^advisory\s+/i,
    appreciation: /^(letter\s+of\s+)?appreciation\s+/i,
    forwarding: /^forwarding\s+/i,
  };
  const strip = stripLead[type];
  if (strip) b = b.replace(strip, '');
  b = b.replace(/[.\s]+$/, '');
  if (!b) return TYPE_PROTOCOLS[type].label;
  const titled = b.charAt(0).toUpperCase() + b.slice(1);
  const sub = `${TYPE_PROTOCOLS[type].subjectPrefix} — ${titled}`;
  return sub.length > 120 ? sub.slice(0, 117).replace(/\s+\S*$/, '') : sub;
}

// ── Body fallback (only when the model body is missing/too short) ──
export function buildFallbackBody(
  type: KnownLetterType,
  brief: string,
  lang: AILang,
  secondLang: 'mr' | 'hi'
): string {
  const topic = (brief || 'this matter').trim().replace(/\s+/g, ' ');
  const p = TYPE_PROTOCOLS[type];
  // Personal letters must never fall back to a formal request template.
  if (type === 'romantic' || type === 'heritage_personal') {
    if (lang === 'mr') {
      return type === 'romantic'
        ? 'प्रिय,\n\nमी तुला हे पत्र प्रेमाने लिहीत आहे. तुझ्या आठवणी मनात नेहमी असतात.\n\nतुझी काळजी घे, लवकर भेटू.'
        : 'सस्नेह नमस्कार,\n\nतुम्ही सर्वजण सुखरूप असाल अशी आशा करतो. घरातील सर्वांची खुशाली कळवावी.\n\nतुमची काळजी घ्या.';
    }
    if (lang === 'hi') {
      return type === 'romantic'
        ? 'प्रिय,\n\nमैं यह पत्र तुम्हें प्रेम से लिख रहा हूँ। तुम्हारी यादें हमेशा मन में रहती हैं।\n\nअपना ख्याल रखना।'
        : 'सादर प्रणाम,\n\nआप सभी कुशल होंगे, ऐसी आशा करता हूँ। घर के सभी लोगों की कुशलता बताना।\n\nअपना ख्याल रखना।';
    }
    const en = type === 'romantic'
      ? `My dearest,\n\nI am writing to you with all my love, thinking of ${topic}.\n\nTake care of yourself, and know that you are always in my thoughts.`
      : `Dear family,\n\nI hope you are all in good health and happiness. I am writing regarding ${topic}.\n\nPlease write back with everyone's news. Take care.`;
    if (lang === 'bi') {
      return `${en}\n\n${secondLang === 'mr' ? 'प्रिय, मी तुला हे पत्र प्रेमाने लिहीत आहे.' : 'प्रिय, मैं यह पत्र तुम्हें प्रेम से लिख रहा हूँ।'}`;
    }
    return en;
  }
  if (lang === 'mr') {
    return [
      `${topic} या विषयासंदर्भात हे पत्र लिहीत आहे.`,
      `या प्रकरणी आवश्यक ती माहिती / कार्यवाही पुढीलप्रमाणे अपेक्षित आहे: ______ (तारीख, संदर्भ किंवा रक्कम येथे नमूद करावी).`,
      `कृपया या विषयी आवश्यक कार्यवाही करावी आणि कळवावे. आपल्या सहकार्याबद्दल धन्यवाद.`,
    ].join('\n\n');
  }
  if (lang === 'hi') {
    return [
      `${topic} के विषय में यह पत्र लिखा जा रहा है।`,
      `इस प्रकरण में आवश्यक जानकारी / कार्रवाई इस प्रकार अपेक्षित है: ______ (तारीख, संदर्भ या राशि यहाँ लिखें)।`,
      `कृपया इस विषय में आवश्यक कार्रवाई करें और सूचित करें। आपके सहयोग के लिए धन्यवाद।`,
    ].join('\n\n');
  }
  const en = [
    `I am writing regarding ${topic}.`,
    `The details of this matter are as follows: ______ (please fill in the date, reference number, or amount, as applicable). ${p.structure.slice(1).join('. ')}.`,
    `I request you to take the necessary action in this regard and inform me accordingly. Thank you for your cooperation.`,
  ].join('\n\n');
  if (lang === 'bi') {
    const second = secondLang === 'mr'
      ? `${topic} या विषयासंदर्भात हे पत्र लिहीत आहे. कृपया या विषयी आवश्यक कार्यवाही करावी.`
      : `${topic} के विषय में यह पत्र लिखा जा रहा है। कृपया इस विषय में आवश्यक कार्रवाई करें।`;
    return `${en}\n\n${second}`;
  }
  return en;
}

// ── Offline letter (audit F6) ──────────────────────────────
// A complete letter built without any model — subject, recipient,
// salutation, closing and body, all from the type protocol and
// the brief. The route returns this when every Groq model fails
// (network down, all models exhausted), so the user still gets a
// usable letter instead of an error. It is labelled offline by
// the caller (model 'offline-template'); the body itself is the
// same deterministic text buildFallbackBody already produced.
export function buildOfflineLetter(
  type: KnownLetterType,
  brief: string,
  lang: AILang,
  secondLang: 'mr' | 'hi',
  recipientFallback: string
): { sub: string; toD: string; sal: string; cls: string; body: string } {
  const topic = (brief || 'this matter').trim().replace(/\s+/g, ' ');
  // Subject: the brief's topic, shortened and uppercased for a
  // formal letter. Bilingual/Marathi/Hindi keep the topic as-is
  // (uppercasing Devanagari is meaningless).
  const shortTopic = topic.length > 80 ? topic.slice(0, 80).replace(/\s+\S*$/, '') + '…' : topic;
  const sub = lang === 'en' ? shortTopic.toUpperCase() : shortTopic;
  return {
    sub,
    toD: recipientFallback,
    sal: salutationForRecipient(type, lang, `${recipientFallback} ${brief}`),
    cls: closingFor(type, lang),
    body: buildFallbackBody(type, brief, lang, secondLang),
  };
}

// ── Missing fields (for the UI warning) ────────
export function computeMissingFields(
  args: {
    type: KnownLetterType;
    toD: string;
    sn: string;
    sd: string;
    sal: string;
    body: string;
    brief: string;
  }
): string[] {
  const missing: string[] = [];
  const { type, toD, sn, sd, sal, body, brief } = args;
  if (!toD.trim() || toD.includes('______')) missing.push('toD');
  // An RTI reply addressed only to the generic "The Applicant" is not
  // a complete reply — a real reply goes to a named applicant. Flag it
  // so the UI warns instead of presenting it as finished.
  if (type === 'rti_reply' && toD.trim() === TYPE_PROTOCOLS.rti_reply.recipientFallback) {
    if (!missing.includes('toD')) missing.push('toD');
  }
  if (!sn.trim()) missing.push('sn');
  if (!TYPE_PROTOCOLS[type].isPersonal &&
    ['corporate', 'invitation', 'complaint', 'circular', 'notice', 'advisory', 'forwarding', 'scn', 'noc', 'appreciation', 'reminder', 'rti_reply'].includes(type) &&
    !sd.trim()) {
    missing.push('sd');
  }
  if (!sal.trim() || sal.includes('______')) missing.push('sal');
  if (!body.trim() || body.trim().length < 150) missing.push('body');
  const words = (brief || '').trim().split(/\s+/).filter(Boolean).length;
  if (words > 0 && words <= 5 && !TYPE_PROTOCOLS[type].isPersonal && type !== 'romantic') {
    missing.push('details');
  }
  // A body that still contains ______ blanks is not finished, whatever
  // the model was or however long the brief was. This is the fix for
  // the live RTI-reply case: its brief was long (so the ≤5-word rule
  // did not fire), yet its body contained a blank — and no warning
  // appeared. The warning must not depend on which model generated it.
  if (body.includes('______') && !TYPE_PROTOCOLS[type].isPersonal) {
    if (!missing.includes('details')) missing.push('details');
  }
  return missing;
}

/** Human-readable labels for missing_fields, used by the UI warning. */
export const MISSING_FIELD_LABELS: Record<string, string> = {
  toD: 'recipient',
  sn: 'signatory name',
  sd: 'signatory designation',
  sal: 'salutation',
  body: 'letter body',
  details: 'dates / amounts / reference details (some details are still blank)',
};

export function protocolPrompt(type: KnownLetterType, lang: AILang, secondLang: 'mr' | 'hi', recipientText = ''): string {
  const p = TYPE_PROTOCOLS[type];
  const meta = LANG_META[lang];
  // Language note: Marathi and Hindi keep their detailed notes
  // (formal terminology, never-mix rule). Every other language gets
  // the same rule in generic form — write EVERYTHING in that
  // language, letterhead included, transliterated from the brief,
  // never left in English. A letter whose body is in the target
  // language but whose letterhead stays English is a mixed-language
  // letter, not a letter in that language.
  const langNote =
    lang === 'mr' ? 'MANDATORY: Write EVERYTHING in pure, authentic, grammatically flawless formal Marathi (मराठी - Devanagari script). Use standard formal administrative Marathi terminology (प्रति, विषय, संदर्भ, महोदय, आपला नम्र, इत्यादी). Marathi closing is NEVER Hindi भवदीय. The letterhead fields MUST be Marathi too — the organisation lines (e1/e2/e3), department (dept), office (ofc), city, and the signatory name (sn) and designation (sd) are transliterated into Devanagari from the brief, never left in English (e.g. "Beed Municipal Corporation" becomes "बीड महानगरपालिका", "Achyut Singh" becomes "अच्युत सिंह"). A letter whose body is Marathi but whose letterhead stays English is a mixed-language letter, not a Marathi letter.' :
    lang === 'hi' ? 'MANDATORY: Write EVERYTHING in pure, formal Hindi (हिन्दी - Devanagari script). Use formal Rajbhasha Hindi terminology (सेवा में, विषय, संदर्भ, महोदय, भवदीय/भवदीया). The letterhead fields MUST be Hindi too — the organisation lines (e1/e2/e3), department (dept), office (ofc), city, and the signatory name (sn) and designation (sd) are transliterated into Devanagari from the brief, never left in English. A letter whose body is Hindi but whose letterhead stays English is a mixed-language letter, not a Hindi letter.' :
    lang === 'bi' ? `BILINGUAL: Write the body in bilingual format — every English paragraph followed immediately by its ${secondLang === 'mr' ? 'Marathi (मराठी)' : 'Hindi (हिन्दी)'} equivalent, in the same order. Salutation and closing stay in English.` :
    lang === 'en' ? 'Write in formal English.' :
    `MANDATORY: Write EVERYTHING in ${meta.name} (${meta.nativeName}). Use formal, grammatically flawless ${meta.name} for an official letter. The letterhead fields MUST be in ${meta.name} too — the organisation lines (e1/e2/e3), department (dept), office (ofc), city, and the signatory name (sn) and designation (sd) are transliterated into ${meta.name} from the brief, never left in English. A letter whose body is in ${meta.name} but whose letterhead stays English is a mixed-language letter, not a ${meta.name} letter.`;
  const rtiReplyMust = type === 'rti_reply'
    ? `\nMANDATORY CITATION: The appeal paragraph MUST contain the exact text 'Section 19(1)' — a paraphrase like 'first appeal within 30 days' without the section number is NOT sufficient. Name the First Appellate Authority by designation.`
    : '';
  // A female recipient (Smt/Mrs/Ms/Madam in the brief or the
  // recipient line) is addressed "Respected Madam", never "Sir" —
  // the model and the route both used to force "Respected Sir".
  const sal = salutationForRecipient(type, lang, recipientText);
  return `LETTER TYPE: ${p.label}
${langNote}${rtiReplyMust}
PREFERRED SALUTATION (use this unless the brief or the user explicitly chose another): ${sal}.
PREFERRED CLOSING (use this unless the brief or the user explicitly chose another): ${closingFor(type, lang)}.
ADDRESS FORMAT: "toA" (recipient address) must put each address part on its own line, separated by a newline (\\n) — e.g. "Mantralaya\\nMumbai, Maharashtra" — NEVER return the whole recipient address as one comma-joined line. The sender's office, city and PIN stay in their separate fields (ofc / city / pin), never crammed into one field.
BODY STRUCTURE (follow in order): ${p.structure.join(' → ')}.
REQUIRED IN THIS LETTER: ${p.required.length ? p.required.join('; ') : 'none beyond a complete body'}.
NEVER INVENT: ${p.mustNot.join('; ')}.
SHORT-PROMPT RULE: The brief may be only 2–5 words. Expand it into a COMPLETE letter anyway — subject, recipient, salutation, closing, and a body of several paragraphs. Number paragraphs ONLY where the type protocol calls for numbered structure (formal office letters, RTI points, notices); appreciation/congratulatory letters and medical certificates use FLOWING PROSE, never numbered paragraphs, unless the brief explicitly asks for numbering. Use ______ blanks ONLY for a specific missing FACT — a date, an amount, a reference number, a person's name. NEVER leave a ______ blank for a phrase, a timeframe, or a request: write it in general words instead (e.g. "at the earliest" / "लवकरात लवकर", "within a reasonable time"), never "______ कालावधीत" or "in ______ days". Never invent a person, company, ministry, phone number, email, date, amount, or page count to fill a gap. If the recipient cannot be determined from the brief or the sender context, return toD as a clearly fillable placeholder (see recipient fallback), not a fake name.
ANTI-HALLUCINATION (MATERIAL FACTS): Diagnosis, medical conditions, treatments, legal grounds, allegations, dates, amounts, and deadlines come ONLY from the brief — otherwise use ______ blanks. A medical certificate is flowing prose unless the brief asks otherwise, and must NEVER state a diagnosis the brief does not give. An office, department, or designation must come from a NAMED sender in the brief or a user-filled field — NEVER derive one from a date, month, or ordinal in the brief (e.g. "1st November" is a date, not an office). NEVER invent a department or designation the brief does not name (do NOT invent "Corporate Office", "HR Department", or any similar office — if the brief names no department/designation, leave it blank). A LEGAL NOTICE with no grounds in the brief must state its grounds as ______ — NEVER list example grounds ("e.g. non-payment of rent, unauthorised sub-letting, damage") to fill the gap; an example list is still an invented allegation. DATES: reproduce every date EXACTLY as given in the brief — never append a year, month, or day the brief does not give (a brief saying "1st November" must never become "1st November 2026"). CLOSING: the body must NOT end with a closing phrase — the paper renders the Closing field separately, so a body ending in "Yours faithfully," would print two closings.`;
}
