// ── UI strings for the AI chrome (audit L1) ──
// The sidebar and the AI modal used to be English-only, even when
// the letter itself was Marathi or Hindi. This table renders the
// AI-facing chrome (the Sidebar's AI section and the modal) in the
// user's chosen language. It is keyed by the UI language —
// 'mr' | 'hi' | 'en'. Bilingual ('bi') is a LETTER language, not a
// UI language, so it uses the English chrome.
//   uiLangFor(aiLang) maps a letter language to its UI language.
// The letterhead field labels (Department, City, PIN, ...) are not
// in this table: they label a fixed layout, not a conversation,
// and translating them is a separate, larger job if wanted.
export type UiLang = 'en' | 'mr' | 'hi';

export function uiLangFor(aiLang: string | undefined): UiLang {
  return aiLang === 'mr' ? 'mr' : aiLang === 'hi' ? 'hi' : 'en';
}

export interface UiStrings {
  // Sidebar AI section
  letterType: string;
  generationMode: string;
  modeContent: string;
  modeFull: string;
  describe: string;
  describePlaceholder: string;
  language: string;
  generate: string;
  generating: string;
  // AI modal
  greeting: string;
  langLabel: string;
  tryExample: string;
  inputPlaceholder: string;
  newBtn: string;
  newBtnTitle: string;
  editBtn: string;
}

const EN: UiStrings = {
  letterType: 'Letter Type',
  generationMode: 'AI Generation Mode',
  modeContent: 'Body & Content Only (Keep my Logo/Headers)',
  modeFull: 'Entire Letterhead (Fully AI, replaces headers & logos)',
  describe: 'Describe what you need',
  describePlaceholder: 'e.g. Follow-up with a client on pending invoice #1234 due last week. Mention late-fee clause. From Accounts Manager.',
  language: 'Language',
  generate: 'Generate Complete Letter',
  generating: 'Generating complete letter…',
  greeting: 'Hi! I can help you edit this letter or write a completely new one in English, मराठी (Marathi), or हिन्दी (Hindi). Type your request below.',
  langLabel: '🌐 भाषा / Lang:',
  tryExample: 'Try an example:',
  inputPlaceholder: 'e.g. Write a letter to the District Collector requesting an NOC for our high-tech project',
  newBtn: '✨ Generate new',
  newBtnTitle: 'Generate completely new letter',
  editBtn: '✏️ Edit',
};

const MR: UiStrings = {
  letterType: 'पत्राचा प्रकार',
  generationMode: 'AI निर्मिती पद्धत',
  modeContent: 'फक्त मजकूर (माझा लोगो/मथळा कायम ठेवा)',
  modeFull: 'संपूर्ण पत्रशीर्ष (पूर्ण AI, मथळे व लोगो बदलते)',
  describe: 'तुम्हाला काय हवे ते वर्णन करा',
  describePlaceholder: 'उदा. गेल्या आठवड्यात देय असलेल्या #1234 क्रमांकाच्या थकबाकीबद्दल ग्राहकाकडे पाठपुरावा करा. विलंब शुल्काचा उल्लेख करा. लेखा व्यवस्थापकांकडून.',
  language: 'भाषा',
  generate: 'संपूर्ण पत्र तयार करा',
  generating: 'संपूर्ण पत्र तयार होत आहे…',
  greeting: 'नमस्कार! मी हे पत्र संपादित करण्यास किंवा इंग्रजी, मराठी किंवा हिन्दीमध्ये पूर्णपणे नवीन पत्र लिहिण्यास मदत करू शकतो. तुमची विनंती खाली लिहा.',
  langLabel: '🌐 भाषा:',
  tryExample: 'उदाहरण वापरून पहा:',
  inputPlaceholder: 'उदा. आमच्या उच्च-तंत्रज्ञान प्रकल्पासाठी ना-हरकत प्रमाणपत्र मागणारे पत्र जिल्हाधिकाऱ्यांना लिहा',
  newBtn: '✨ नवीन तयार करा',
  newBtnTitle: 'पूर्णपणे नवीन पत्र तयार करा',
  editBtn: '✏️ संपादित करा',
};

const HI: UiStrings = {
  letterType: 'पत्र का प्रकार',
  generationMode: 'AI निर्माण मोड',
  modeContent: 'केवल मुख्य भाग (मेरा लोगो/शीर्षक रखें)',
  modeFull: 'पूरा लेटरहेड (पूर्ण AI, शीर्षक व लोगो बदलता है)',
  describe: 'आपको क्या चाहिए, वर्णन करें',
  describePlaceholder: 'उदा. पिछले सप्ताह देय चालान #1234 पर ग्राहक से अनुवर्ती करें। विलंब शुल्क का उल्लेख करें। लेखा प्रबंधक की ओर से।',
  language: 'भाषा',
  generate: 'पूरा पत्र तैयार करें',
  generating: 'पूरा पत्र तैयार हो रहा है…',
  greeting: 'नमस्ते! मैं इस पत्र को संपादित करने या अंग्रेज़ी, मराठी या हिन्दी में पूरी तरह नया पत्र लिखने में मदद कर सकता हूँ। अपना अनुरोध नीचे लिखें।',
  langLabel: '🌐 भाषा:',
  tryExample: 'उदाहरण आज़माएँ:',
  inputPlaceholder: 'उदा. हमारी उच्च-तकनीक परियोजना के लिए अनापत्ति प्रमाणपत्र हेतु जिलाधिकारी को पत्र लिखें',
  newBtn: '✨ नया बनाएँ',
  newBtnTitle: 'पूरी तरह नया पत्र तैयार करें',
  editBtn: '✏️ संपादित करें',
};

export function uiStrings(lang: UiLang): UiStrings {
  return lang === 'mr' ? MR : lang === 'hi' ? HI : EN;
}
