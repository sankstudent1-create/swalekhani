// PDF render harness — renders LetterPdfDocument states to real PDFs
// outside the browser, for measurement with pdftotext -bbox / pdftoppm.
//
// Usage (from the repo root):
//   npx tsx scripts/pdf-harness.mts --list
//   npx tsx scripts/pdf-harness.mts dop dop-logo long
//   npx tsx scripts/pdf-harness.mts --all
// Output: ~/workspace/swalekhani-pdf-check/<scenario>.pdf
//
// This is a local verification tool, not part of the shipped app.
// It exists because nothing in the repo rendered LetterPdfDocument
// outside the browser before (audit 2026-11-28).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildLetterPdfBlob } from '../src/components/letterpad/LetterPdfDocument';
import { DEFAULT_FORM } from '../src/lib/letterpad/constants';
import type { AppState, LetterForm } from '../src/types/letterpad';

const ROOT = process.cwd(); // always run from the repo root (see scripts/render-pdf.sh)
const OUT = resolve(process.env.HOME ?? '~', 'workspace', 'swalekhani-pdf-check');
mkdirSync(OUT, { recursive: true });

const DOP_BODY = [
  'We are pleased to extend our cordial invitation to you for the Postal Stamps Conclave, a distinguished gathering of philatelists and postal officials.',
  'The conclave is scheduled to be held on 25 dec 2026 from 2:00 to 10:00 hrs at Gangamasla Arts College, Gangamasla.',
  'Your esteemed presence as the Chief Minister of Maharashtra would greatly honor the event and inspire participants, reflecting the government\u2019s support for the postal heritage.',
  'We would be deeply grateful if you could grace the occasion with your presence and kindly confirm your participation at your earliest convenience.',
].join('\n\n');

const DOP_FORM: LetterForm = {
  ...DEFAULT_FORM,
  e1: 'Department of Posts',
  e2: 'Government of India',
  e3: 'Ministry of Communications',
  dept: 'Office of the Branch Postmaster',
  ofc: 'Gangamasla Branch Post Office',
  city: 'Gangamasla',
  pin: '431131',
  ph: '98765 43210',
  em: 'bpm.gangamasla@indiapost.gov.in',
  wb: 'www.indiapost.gov.in',
  sn: 'Shri Sanket S Wanve',
  sd: 'Branch Postmaster',
  fno: '',
  dt: '28 November 2026',
  toD: 'Hon Shri Devendra Fadnavis, Chief Minister, Maharashtra',
  toA: 'Mantralay\nMumbai',
  sub: 'INVITATION TO POSTAL STAMPS CONCLAVE \u2013 25 DECEMBER 2026',
  sal: 'Respected Sir',
  cls: 'Yours faithfully',
  body: DOP_BODY,
};

const LOGO_DATA_URI = `data:image/png;base64,${readFileSync(
  resolve(ROOT, 'scripts', 'test-logo-dop.png'),
).toString('base64')}`;

function baseState(overrides: Partial<AppState> = {}): AppState {
  return {
    tpl: 'A',
    font: '',
    officeType: 'corporate',
    logoL: null,
    logoR: null,
    posL: { x: 42, y: 48, w: 68, placed: false },
    posR: { x: 656, y: 48, w: 68, placed: false },
    sigUrl: null,
    sigMode: 'type',
    showEncl: true,
    showCopy: true,
    showEndorse: true,
    showFooter: true,
    footerDesign: 'classic',
    form: DOP_FORM,
    userEditedFields: [],
    ...overrides,
  };
}

const LONG_BODY = Array.from({ length: 14 }, (_, i) =>
  `This is paragraph ${i + 1} of a long letter body written to push the letter onto a second page, so that footer placement, page breaks and multi-page behaviour can be measured rather than assumed. The quick brown fox jumps over the lazy dog.`,
).join('\n\n');

const MARATHI_BODY = [
  'आपणांस कळविण्यात येते की, दिनांक २५ डिसेंबर २०२६ रोजी गंगामसला कला महाविद्यालय, गंगामसला येथे टपाल तिकीट संमेलनाचे आयोजन करण्यात आले आहे.',
  'या संमेलनास आपली उपस्थिती लाभावी ही नम्र विनंती आहे. आपल्या उपस्थितीने हा कार्यक्रम यशस्वी होईल असा आम्हाला विश्वास आहे.',
  'कृपया आपली उपस्थिती कळवावी ही विनंती.',
].join('\n\n');

const HINDI_BODY = [
  'आपको सूचित किया जाता है कि दिनांक २५ दिसंबर २०२६ को गंगामसला कला महाविद्यालय, गंगामसला में डाक टिकट सम्मेलन का आयोजन किया जा रहा है।',
  'इस सम्मेलन में आपकी उपस्थिति हमारे लिए सम्मान की बात होगी। कृपया अपनी उपस्थिति की पुष्टि करें।',
].join('\n\n');

// Marathi body with NO marker words (no विनंती / आपला नम्र /
// मुख्याध्यापक / प्राचार्य) — the marker detector returns 'en'
// for this text, so it proves the L8 stored-aiLang path: with
// aiLang 'mr' the labels must still be Marathi.
const MARATHI_NO_MARKER_BODY = [
  'दिनांक २५ डिसेंबर २०२६ रोजी गंगामसला कला महाविद्यालय, गंगामसला येथे टपाल तिकीट संमेलनाचे आयोजन करण्यात आले आहे.',
  'या संमेलनास आपली उपस्थिती लाभावी ही आमची इच्छा आहे. आपल्या उपस्थितीने हा कार्यक्रम यशस्वी होईल असा आम्हाला विश्वास आहे.',
  'कृपया आपली उपस्थिती कळवावी.',
].join('\n\n');

type Scenario = { name: string; state: AppState };

const scenarios: Record<string, () => AppState> = {
  dop: () => baseState(),
  // Munde letter footer (2026-11-28): a short city + empty contact,
  // so the whole footer easily fits on one line — yet the dept
  // wrapped, because each footer cell is capped at ~1/3 of the row.
  'munde-footer': () => baseState({
    form: {
      ...DOP_FORM,
      e1: 'Beed Municipal Corporation', e2: '', e3: '',
      dept: 'Office of the Member, Environment Committee',
      ofc: '', city: 'Beed', pin: '',
      ph: '', em: '', wb: '',
      sn: 'Achyut Singh', sd: 'Member, Environment Committee',
    },
  }),
  'dop-logo': () => baseState({ logoL: LOGO_DATA_URI, logoR: LOGO_DATA_URI }),
  long: () => baseState({ form: { ...DOP_FORM, body: LONG_BODY } }),
  marathi: () => baseState({
    form: {
      ...DOP_FORM,
      e1: 'टपाल विभाग', e2: 'भारत सरकार', e3: 'संचार मंत्रालय',
      dept: 'शाखा डाकघराचे कार्यालय',
      sn: 'श्री संकेत एस वानवे', sd: 'शाखा डाकपाल',
      toD: 'माननीय श्री देवेंद्र फडणवीस, मुख्यमंत्री, महाराष्ट्र',
      toA: 'मंत्रालय\nमुंबई',
      sub: 'टपाल तिकीट संमेलनाचे निमंत्रण \u2013 २५ डिसेंबर २०२६',
      sal: 'महोदय', cls: 'आपला नम्र',
      body: MARATHI_BODY,
    },
  }),
  // Multi-language PDF scenarios (live 2026-11-28): each renders a
  // full letter in that language so the embedded script font and the
  // localised labels can be checked with pdftotext. aiLang is set so
  // the labels localise even without marker words in the body.
  'lang-bengali': () => baseState({
    aiLang: 'bn',
    form: {
      ...DOP_FORM,
      e1: 'ডাক বিভাগ', e2: 'ভারত সরকার', e3: 'যোগাযোগ মন্ত্রণালয়',
      dept: 'শাখা ডাকঘরের কার্যালয়',
      ofc: 'গঙ্গামসলা শাখা ডাকঘর', city: 'গঙ্গামসলা', pin: '431131',
      sn: 'শ্রী সংকেত এস ওয়ানভে', sd: 'শাখা ডাকপাল',
      toD: 'মাননীয় শ্রী দেবেন্দ্র ফড়নবীস, মুখ্যমন্ত্রী, মহারাষ্ট্র',
      toA: 'মন্ত্রালয়\nমুম্বাই',
      sub: 'ডাক টিকিট সম্মেলনের আমন্ত্রণ – ২৫ ডিসেম্বর ২০২৬',
      sal: 'মাননীয় মহাশয়', cls: 'বিনীত',
      dt: '২৮ নভেম্বর ২০২৬',
      body: 'আমি আপনাকে ২৫ ডিসেম্বর ২০২৬ তারিখে গঙ্গামসলা আর্টস কলেজে অনুষ্ঠিতব্য ডাক টিকিট সম্মেলনে আমন্ত্রণ জানাচ্ছি।\n\nআপনার উপস্থিতি এই অনুষ্ঠানকে সফল করবে। অনুগ্রহ করে আপনার উপস্থিতি নিশ্চিত করুন।',
    },
  }),
  'lang-tamil': () => baseState({
    aiLang: 'ta',
    form: {
      ...DOP_FORM,
      e1: 'அஞ்சல் துறை', e2: 'இந்திய அரசு', e3: 'தகவல் தொடர்பு அமைச்சகம்',
      dept: 'கிளை அஞ்சல் அலுவலகம்',
      ofc: 'கங்கமஸ்லா கிளை அஞ்சல் அலுவலகம்', city: 'கங்கமஸ்லா', pin: '431131',
      sn: 'திரு சங்கேத் எஸ் வான்வே', sd: 'கிளை அஞ்சல் அதிகாரி',
      toD: 'மாண்புமிகு திரு தேவேந்திர பட்னாவிஸ், முதலமைச்சர், மகாராஷ்டிரா',
      toA: 'தலைமைச் செயலகம்\nமும்பை',
      sub: 'அஞ்சல் தலை மாநாட்டிற்கு அழைப்பு – 25 டிசம்பர் 2026',
      sal: 'மதிப்பிற்குரிய ஐயா', cls: 'தங்கள் உண்மையுள்ள',
      dt: '28 நவம்பர் 2026',
      body: '25 டிசம்பர் 2026 அன்று கங்கமஸ்லா கலைக் கல்லூரியில் நடைபெறும் அஞ்சல் தலை மாநாட்டிற்கு உங்களை அழைக்கிறேன்.\n\nஉங்கள் வருகை இந்த நிகழ்ச்சியை வெற்றியடையச் செய்யும். தயவுசெய்து உங்கள் வருகையை உறுதி செய்யவும்.',
    },
  }),
  'lang-spanish': () => baseState({
    aiLang: 'es',
    form: {
      ...DOP_FORM,
      e1: 'Departamento de Correos', e2: 'Gobierno de la India', e3: 'Ministerio de Comunicaciones',
      dept: 'Oficina del Jefe de Correos',
      ofc: 'Oficina de Correos de Gangamasla', city: 'Gangamasla', pin: '431131',
      sn: 'Sr. Sanket S. Wanve', sd: 'Jefe de Correos',
      toD: 'Hon. Sr. Devendra Fadnavis, Ministro Principal, Maharashtra',
      toA: 'Mantralaya\nMumbai',
      sub: 'INVITACIÓN AL CONGRESO DE SELLOS POSTALES – 25 DE DICIEMBRE DE 2026',
      sal: 'Estimado señor', cls: 'Atentamente',
      dt: '28 de noviembre de 2026',
      body: 'Le invito cordialmente al Congreso de Sellos Postales que se celebrará el 25 de diciembre de 2026 en el Colegio de Artes de Gangamasla.\n\nSu presencia hará que este evento sea un éxito. Le ruego que confirme su asistencia.',
    },
  }),
  'lang-arabic': () => baseState({
    aiLang: 'ar',
    form: {
      ...DOP_FORM,
      e1: 'إدارة البريد', e2: 'حكومة الهند', e3: 'وزارة الاتصالات',
      dept: 'مكتب رئيس مكتب البريد',
      ofc: 'مكتب بريد غانغاماسلا', city: 'غانغاماسلا', pin: '431131',
      sn: 'السيد سانكيت إس وانفي', sd: 'رئيس مكتب البريد',
      toD: 'معالي السيد ديفيندرا فادنافيس، رئيس وزراء ماهاراشترا',
      toA: 'مانترالايا\nمومباي',
      sub: 'دعوة إلى مؤتمر الطوابع البريدية – 25 ديسمبر 2026',
      sal: 'السيد المحترم', cls: 'وتفضلوا بقبول فائق الاحترام',
      dt: '28 نوفمبر 2026',
      body: 'أدعوكم لحضور مؤتمر الطوابع البريدية الذي سيعقد في 25 ديسمبر 2026 في كلية غانغاماسلا للفنون.\n\nإن حضوركم سيجعل هذا الحدث ناجحًا. يرجى تأكيد حضوركم.',
    },
  }),
  'lang-russian': () => baseState({
    aiLang: 'ru',
    form: {
      ...DOP_FORM,
      e1: 'Департамент почты', e2: 'Правительство Индии', e3: 'Министерство связи',
      dept: 'Отделение почтового отделения',
      ofc: 'Почтовое отделение Гангамаслы', city: 'Гангамасла', pin: '431131',
      sn: 'Г-н Санкет С. Ванве', sd: 'Начальник почтового отделения',
      toD: 'Достопочтенный г-н Девендра Фаднавис, главный министр, Махараштра',
      toA: 'Мантралая\nМумбаи',
      sub: 'ПРИГЛАШЕНИЕ НА КОНГРЕСС ПОЧТОВЫХ МАРОК – 25 ДЕКАБРЯ 2026 Г.',
      sal: 'Уважаемый господин', cls: 'С уважением',
      dt: '28 ноября 2026 г.',
      body: 'Приглашаю вас на Конгресс почтовых марок, который состоится 25 декабря 2026 года в Колледже искусств Гангамаслы.\n\nВаше присутствие сделает это мероприятие успешным. Прошу подтвердить ваше участие.',
    },
  }),
  'lang-hindi': () => baseState({
    aiLang: 'hi',
    form: {
      ...DOP_FORM,
      e1: 'डाक विभाग', e2: 'भारत सरकार', e3: 'संचार मंत्रालय',
      dept: 'शाखा डाकघर का कार्यालय',
      ofc: 'गंगामसला शाखा डाकघर', city: 'गंगामसला', pin: '431131',
      sn: 'श्री संकेत एस वानवे', sd: 'शाखा डाकपाल',
      toD: 'माननीय श्री देवेंद्र फड़णवीस, मुख्यमंत्री, महाराष्ट्र',
      toA: 'मंत्रालय\nमुंबई',
      sub: 'डाक टिकट सम्मेलन का निमंत्रण – 25 दिसंबर 2026',
      sal: 'आदरणीय महोदय', cls: 'भवदीय',
      dt: '28 नवंबर 2026',
      body: 'मैं आपको 25 दिसंबर 2026 को गंगामसला आर्ट्स कॉलेज में आयोजित डाक टिकट सम्मेलन में आमंत्रित करता हूँ।\n\nआपकी उपस्थिति इस कार्यक्रम को सफल बनाएगी। कृपया अपनी उपस्थिति की पुष्टि करें।',
    },
  }),
  'marathi-encl': () => baseState({
    form: {
      ...DOP_FORM,
      e1: 'टपाल विभाग', e2: 'भारत सरकार', e3: 'संचार मंत्रालय',
      dept: 'शाखा डाकघराचे कार्यालय',
      sn: 'श्री संकेत एस वानवे', sd: 'शाखा डाकपाल',
      toD: 'माननीय श्री देवेंद्र फडणवीस, मुख्यमंत्री, महाराष्ट्र',
      toA: 'मंत्रालय\nमुंबई',
      sub: 'टपाल तिकीट संमेलनाचे निमंत्रण \u2013 २५ डिसेंबर २०२६',
      sal: 'महोदय', cls: 'आपला नम्र',
      body: MARATHI_BODY,
      encl: '1. निमंत्रण पत्रिका\n2. कार्यक्रम पत्रिका\n3. स्थळ नकाशा',
      copyTo: ['जिल्हाधिकारी, बीड', 'डाकघर अधीक्षक, बीड विभाग'],
      endorsement: 'माहितीसाठी व आवश्यक कार्यवाहीसाठी प्रत पाठविण्यात येत आहे.',
    },
  }),
  // Audit L8: stored aiLang 'mr' + a Marathi body with no marker
  // words. The labels must be Marathi (दिनांक:/विषय:) even though
  // the marker detector alone would say English.
  'marathi-ailang': () => baseState({
    aiLang: 'mr',
    form: {
      ...DOP_FORM,
      e1: 'टपाल विभाग', e2: 'भारत सरकार', e3: 'संचार मंत्रालय',
      dept: 'शाखा डाकघराचे कार्यालय',
      sn: 'श्री संकेत एस वानवे', sd: 'शाखा डाकपाल',
      toD: 'माननीय श्री देवेंद्र फडणवीस, मुख्यमंत्री, महाराष्ट्र',
      toA: 'मंत्रालय\nमुंबई',
      sub: 'टपाल तिकीट संमेलन \u2013 २५ डिसेंबर २०२६',
      sal: 'Respected Sir', cls: 'Yours faithfully',
      body: MARATHI_NO_MARKER_BODY,
    },
  }),
  // Control for the above: the same marker-free Marathi body with
  // no stored aiLang. The detector says English, so the labels
  // stay English — the L8 fix is what flips them to Marathi.
  'marathi-no-marker': () => baseState({
    form: {
      ...DOP_FORM,
      e1: 'टपाल विभाग', e2: 'भारत सरकार', e3: 'संचार मंत्रालय',
      dept: 'शाखा डाकघराचे कार्यालय',
      sn: 'श्री संकेत एस वानवे', sd: 'शाखा डाकपाल',
      toD: 'माननीय श्री देवेंद्र फडणवीस, मुख्यमंत्री, महाराष्ट्र',
      toA: 'मंत्रालय\nमुंबई',
      sub: 'टपाल तिकीट संमेलन \u2013 २५ डिसेंबर २०२६',
      sal: 'Respected Sir', cls: 'Yours faithfully',
      body: MARATHI_NO_MARKER_BODY,
    },
  }),
  hindi: () => baseState({
    form: {
      ...DOP_FORM,
      e1: 'डाक विभाग', e2: 'भारत सरकार', e3: 'संचार मंत्रालय',
      dept: 'शाखा डाकघर का कार्यालय',
      sn: 'श्री संकेत एस वानवे', sd: 'शाखा डाकपाल',
      toD: 'माननीय श्री देवेंद्र फडणवीस, मुख्यमंत्री, महाराष्ट्र',
      toA: 'मंत्रालय\nमुंबई',
      sub: 'डाक टिकट सम्मेलन का निमंत्रण \u2013 २५ दिसंबर २०२६',
      sal: 'महोदय', cls: 'भवदीय',
      body: HINDI_BODY,
    },
  }),
  'mixed-en-dev': () => baseState({
    form: { ...DOP_FORM, sn: 'श्री संकेत वानवे', sd: 'Branch Postmaster' },
  }),
  'mixed-hi-lat': () => baseState({
    form: {
      ...DOP_FORM,
      e1: 'डाक विभाग', e2: 'भारत सरकार',
      sn: 'श्री संकेत एस वानवे', sd: 'शाखा डाकपाल',
      sal: 'महोदय', cls: 'भवदीय',
      body: `The conclave will be held on 25 December 2026 at Gangamasla Arts College.\n\nकृपया अपनी उपस्थिति की पुष्टि करें।`,
    },
  }),
  personal: () => baseState({
    tpl: 'D',
    officeType: 'personal',
    logoL: LOGO_DATA_URI,
    form: {
      ...DEFAULT_FORM,
      sn: 'Sanket Wanve',
      sd: '',
      dt: '28 November 2026',
      toD: 'Dear Friend',
      toA: '',
      sub: '',
      sal: 'Dear Friend',
      cls: 'With love',
      body: 'Wishing you a very happy birthday. May this year bring you health, happiness and success in everything you do.\n\nWith warm regards,',
    },
  }),
  // S24: personal letter with an attached logo — the paper renders
  // DraggableLogo unconditionally; the PDF used to drop it.
  // S3: the paper's real fonts in the PDF — EB Garamond (fg),
  // Source Serif 4 (fs), DM Sans (fn), Tiro Devanagari Hindi (ft).
  'dop-fg': () => baseState({ font: 'fg' }),
  'dop-fs': () => baseState({ font: 'fs' }),
  'dop-fn': () => baseState({ font: 'fn' }),
  'dop-ft': () => baseState({ font: 'ft' }),
  'personal-logo': () => baseState({
    officeType: 'personal',
    logoL: LOGO_DATA_URI,
    form: {
      ...DEFAULT_FORM,
      sn: 'Sanket Wanve', sd: '',
      dt: '28 November 2026',
      toD: 'Dear Friend', sub: '',
      sal: 'Dear Friend,', cls: 'Yours sincerely',
      body: 'I hope this letter finds you in good health.',
    },
  }),
  doctor: () => baseState({
    officeType: 'doctor',
    form: {
      ...DEFAULT_FORM,
      e1: 'Shree Clinic', e2: 'Dr. A. B. Sharma, MBBS, MD',
      dept: 'General Physician',
      ofc: 'Shree Clinic', city: 'Beed', pin: '431122',
      ph: '9876543210', em: 'clinic@example.com',
      sn: 'Dr. A. B. Sharma', sd: 'General Physician',
      dt: '28 November 2026',
      toD: 'The Patient', toA: 'Beed',
      sub: 'Medical Certificate',
      sal: 'Dear Sir/Madam', cls: 'Yours faithfully',
      body: 'This is to certify that Mr. X was examined by me today and is advised rest for two days.\n\nHe may resume duty from 1 December 2026.',
    },
  }),
  advocate: () => baseState({
    officeType: 'advocate',
    form: {
      ...DEFAULT_FORM,
      e1: 'Sharma & Associates', e2: 'Advocates & Legal Consultants',
      dept: 'Office of the Advocate',
      ofc: 'Sharma & Associates', city: 'Mumbai', pin: '400001',
      enrolmentNo: 'MAH/1234/2015',
      sn: 'Adv. R. K. Sharma', sd: 'Advocate',
      dt: '28 November 2026',
      toD: 'The Registrar', toA: 'Bombay High Court\nMumbai',
      sub: 'Legal Notice',
      sal: 'Respected Sir', cls: 'Yours faithfully',
      body: 'On behalf of my client, I hereby serve upon you this legal notice calling upon you to settle the outstanding dues within fifteen days of receipt of this notice.',
    },
  }),
  ngo: () => baseState({
    officeType: 'ngo-trust',
    form: {
      ...DEFAULT_FORM,
      e1: 'Seva Foundation', e2: 'Regd. Charitable Public Trust',
      dept: 'Office of the Secretary',
      ofc: 'Seva Foundation', city: 'Pune', pin: '411001',
      sn: 'S. R. Patil', sd: 'Secretary',
      dt: '28 November 2026',
      toD: 'The District Collector', toA: 'Pune',
      sub: 'Request for Support',
      sal: 'Respected Sir', cls: 'Yours faithfully',
      body: 'Our trust has been working for the education of underprivileged children in the district for the last ten years. We request your support for our upcoming scholarship programme.',
    },
  }),
  encl: () => baseState({
    form: {
      ...DOP_FORM,
      encl: '1. Invitation card\n2. Programme schedule\n3. Venue map',
      copyTo: ['The District Collector, Beed', 'The Superintendent of Post Offices, Beed Division', 'The Principal, Gangamasla Arts College'],
      endorsement: 'Copy forwarded for information and necessary action.',
    },
  }),
  'long-subject': () => baseState({
    form: {
      ...DOP_FORM,
      sub: 'INVITATION TO POSTAL STAMPS CONCLAVE AND PHILATELIC EXHIBITION BEING ORGANISED ON 25 DECEMBER 2026 AT GANGAMASLA ARTS COLLEGE, GANGAMASLA \u2013 REQUEST FOR YOUR GRACIOUS PRESENCE',
    },
  }),
  fno: () => baseState({
    form: { ...DOP_FORM, fno: 'F.No. DOP/BPM/GMS/2773/2026' },
  }),
  short: () => baseState({
    form: { ...DOP_FORM, body: 'Thank you for your letter dated 20 November 2026.' },
  }),
  'b-e3': () => baseState({
    tpl: 'B',
    form: { ...DEFAULT_FORM, e3: 'Ministry of Communications', ofc: 'Gangamasla Branch Post Office', city: 'Gangamasla', pin: '431131', sn: 'Shri Sanket S Wanve', sd: 'Branch Postmaster', dt: '28 November 2026', toD: 'Hon Shri Devendra Fadnavis', sub: 'Invitation', body: DOP_BODY },
  }),
  'c-dept': () => baseState({
    tpl: 'C',
    form: { ...DEFAULT_FORM, e1: 'Seva Foundation', dept: 'Seva Foundation', ofc: 'Seva Foundation', city: 'Pune', pin: '411001', sn: 'S. R. Patil', sd: 'Secretary', dt: '28 November 2026', toD: 'The District Collector', sub: 'Request', body: 'This is the body of a Type-C letter.' },
  }),
  'd-logo': () => baseState({
    tpl: 'D',
    logoL: LOGO_DATA_URI,
    form: { ...DEFAULT_FORM, sn: 'Sanket Wanve', sd: 'Branch Postmaster', sc: 'Beed Constituency', dept: 'Office of the Branch Postmaster', ofc: 'Gangamasla Branch Post Office', city: 'Gangamasla', pin: '431131', dt: '28 November 2026', toD: 'Hon Shri Devendra Fadnavis', sub: 'Invitation', body: DOP_BODY },
  }),
  'f-empty-dept': () => baseState({
    tpl: 'F',
    form: { ...DOP_FORM, dept: '' },
  }),
  // A3: dept filled, dept == ofc (dup), no org lines at all — the
  // paper still renders the dept line; the PDF used to hide it.
  'a3-dept': () => baseState({
    form: {
      ...DEFAULT_FORM,
      dept: 'Office of the Manager', ofc: 'Office of the Manager',
      city: 'Bengaluru', pin: '560001',
      sn: 'Rahul Sharma', sd: 'Manager',
      dt: '28 November 2026', toD: 'The Supplier', sub: 'Order',
      sal: 'Dear Sir', cls: 'Yours faithfully', body: 'Please supply the items listed below.',
    },
  }),
  // F1: blank F letter (no org lines, dept empty) — the paper still
  // renders the dept div with its CIRCULAR badge.
  'f-blank': () => baseState({
    tpl: 'F',
    form: {
      ...DEFAULT_FORM,
      sn: 'Rahul Sharma', sd: 'Manager',
      dt: '28 November 2026', toD: 'The Supplier', sub: 'Order',
      sal: 'Dear Sir', cls: 'Yours faithfully', body: 'Please supply the items listed below.',
    },
  }),
  // B2: advocate letter on template B — the scales emblem in its
  // 54pt slot at the top of the centred block. officeType 'legal'
  // (the Sidebar's only advocate option; 'advocate' is not offered).
  'b-advocate': () => baseState({
    tpl: 'B',
    officeType: 'legal',
    form: {
      ...DEFAULT_FORM,
      e1: 'Sharma & Associates', e2: 'Advocates & Legal Consultants',
      dept: 'Office of the Advocate',
      ofc: 'Sharma & Associates', city: 'Mumbai', pin: '400001',
      enrolmentNo: 'MAH/1234/2015',
      sn: 'Adv. R. K. Sharma', sd: 'Advocate',
      dt: '28 November 2026',
      toD: 'The Registrar', toA: 'Bombay High Court\nMumbai',
      sub: 'Legal Notice',
      sal: 'Respected Sir', cls: 'Yours faithfully',
      body: 'On behalf of my client, I hereby serve upon you this legal notice.',
    },
  }),
  'exec-footer': () => baseState({ footerDesign: 'executive' }),
  'minimal-footer': () => baseState({ footerDesign: 'minimal' }),
  'tricolor-footer': () => baseState({ footerDesign: 'tricolor' }),
  'modern-footer': () => baseState({ footerDesign: 'modern' }),
};

for (const tpl of ['B', 'C', 'D', 'E', 'F'] as const) {
  scenarios[`dop-${tpl.toLowerCase()}`] = () => baseState({ tpl });
}

async function render(name: string): Promise<string> {
  const build = scenarios[name];
  if (!build) throw new Error(`unknown scenario: ${name}`);
  const blob = await buildLetterPdfBlob({
    state: build(),
    fontsBase: resolve(ROOT, 'public'),
  });
  const buf = Buffer.from(await blob.arrayBuffer());
  const out = resolve(OUT, `${name}.pdf`);
  writeFileSync(out, buf);
  return out;
}

const args = process.argv.slice(2);
if (args.includes('--list')) {
  console.log(Object.keys(scenarios).sort().join('\n'));
  process.exit(0);
}
const names = args.includes('--all')
  ? Object.keys(scenarios)
  : args.filter((a) => !a.startsWith('-'));
if (names.length === 0) {
  console.log('usage: npx tsx scripts/pdf-harness.mts [--list|--all|scenario ...]');
  process.exit(1);
}
for (const name of names) {
  const out = await render(name);
  console.log(`${name} -> ${out}`);
}
