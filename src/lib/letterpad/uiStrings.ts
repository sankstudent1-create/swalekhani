// ── UI strings for the AI chrome (audit L1) ──
// The sidebar and the AI modal used to be English-only, even when
// the letter itself was Marathi or Hindi. This table renders the
// AI-facing chrome (the Sidebar's AI section and the modal) in the
// user's chosen language. It is keyed by the UI language — every
// code in ALL_LANGS (25: English, 12 Indian, 12 world languages).
// Bilingual ('bi') is a LETTER language, not a UI language, so it
// uses the English chrome. The language list lives in
// typeProtocols.ts (LANG_META / ALL_LANGS) and is imported here,
// never duplicated.
//   uiLangFor(aiLang) maps a letter language to its UI language.
// The letterhead field labels (Department, City, PIN, ...) are not
// in this table: they label a fixed layout, not a conversation,
// and translating them is a separate, larger job if wanted.
import { ALL_LANGS, type AILang } from './typeProtocols';

export type UiLang = Exclude<AILang, 'bi'>;

export function uiLangFor(aiLang: string | undefined): UiLang {
  if (!aiLang) return 'en';
  return (ALL_LANGS as string[]).includes(aiLang) ? (aiLang as UiLang) : 'en';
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
  // Appbar (header) — the site-language switch lives in the
  // header, so the header's own labels must translate too.
  // PDF/PNG are file-format names and stay the same everywhere.
  print: string;
  font: string;
  endorse: string;
  copyTo: string;
}

const EN: UiStrings = {
  letterType: 'Letter Type',
  generationMode: 'AI Generation Mode',
  modeContent: 'Body & Content Only',
  modeFull: 'Entire Letterhead',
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
  print: 'Print',
  font: 'Font',
  endorse: '+ Endorse',
  copyTo: '+ Copy To',
};

const MR: UiStrings = {
  letterType: 'पत्राचा प्रकार',
  generationMode: 'AI निर्मिती पद्धत',
  modeContent: 'फक्त मजकूर',
  modeFull: 'संपूर्ण पत्रशीर्ष',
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
  print: 'प्रिंट करा',
  font: 'फॉन्ट',
  endorse: '+ समर्थन',
  copyTo: '+ प्रत',
};

const HI: UiStrings = {
  letterType: 'पत्र का प्रकार',
  generationMode: 'AI निर्माण मोड',
  modeContent: 'केवल मुख्य भाग',
  modeFull: 'पूरा लेटरहेड',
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
  print: 'प्रिंट करें',
  font: 'फ़ॉन्ट',
  endorse: '+ समर्थन',
  copyTo: '+ प्रति',
};

const BN: UiStrings = {
  letterType: 'পত্রের ধরন',
  generationMode: 'AI তৈরির পদ্ধতি',
  modeContent: 'শুধুমাত্র মূল অংশ',
  modeFull: 'সম্পূর্ণ লেটারহেড',
  describe: 'আপনার যা প্রয়োজন তা বর্ণনা করুন',
  describePlaceholder: 'যেমন: গত সপ্তাহে দেয় #1234 নম্বর বকেয়া চালানের বিষয়ে ক্লায়েন্টের কাছে ফলো-আপ করুন। বিলম্ব ফি ধারার উল্লেখ করুন। অ্যাকাউন্টস ম্যানেজারের পক্ষ থেকে।',
  language: 'ভাষা',
  generate: 'সম্পূর্ণ পত্র তৈরি করুন',
  generating: 'সম্পূর্ণ পত্র তৈরি হচ্ছে…',
  greeting: 'নমস্কার! আমি এই পত্রটি সম্পাদনা করতে বা বাংলা (Bengali)-তে সম্পূর্ণ নতুন পত্র লিখতে সাহায্য করতে পারি। আপনার অনুরোধ নিচে লিখুন।',
  langLabel: '🌐 ভাষা:',
  tryExample: 'উদাহরণ চেষ্টা করুন:',
  inputPlaceholder: 'যেমন: আমাদের উচ্চ-প্রযুক্তি প্রকল্পের জন্য এনওসি চেয়ে জেলা কালেক্টরকে পত্র লিখুন',
  newBtn: '✨ নতুন তৈরি করুন',
  newBtnTitle: 'সম্পূর্ণ নতুন পত্র তৈরি করুন',
  editBtn: '✏️ সম্পাদনা করুন',
  print: 'প্রিন্ট করুন',
  font: 'ফন্ট',
  endorse: '+ সমর্থন',
  copyTo: '+ অনুলিপি',
};

const TA: UiStrings = {
  letterType: 'கடித வகை',
  generationMode: 'AI உருவாக்க முறை',
  modeContent: 'உடல் மற்றும் உள்ளடக்கம் மட்டும்',
  modeFull: 'முழு கடிதத் தலைப்பு',
  describe: 'உங்களுக்கு என்ன தேவை என்பதை விவரிக்கவும்',
  describePlaceholder: 'எ.கா. கடந்த வாரம் செலுத்த வேண்டிய #1234 எண் நிலுவை விலைப்பட்டியல் குறித்து வாடிக்கையாளரிடம் தொடர்பு கொள்ளவும். தாமதக் கட்டண விதியைக் குறிப்பிடவும். கணக்கு மேலாளரிடமிருந்து.',
  language: 'மொழி',
  generate: 'முழு கடிதத்தையும் உருவாக்கவும்',
  generating: 'முழு கடிதம் உருவாக்கப்படுகிறது…',
  greeting: 'வணக்கம்! இந்தக் கடிதத்தைத் திருத்தவோ அல்லது தமிழ் (Tamil) மொழியில் முற்றிலும் புதிய கடிதம் எழுதவோ நான் உதவ முடியும். உங்கள் கோரிக்கையை கீழே எழுதுங்கள்.',
  langLabel: '🌐 மொழி:',
  tryExample: 'உதாரணத்தை முயற்சிக்கவும்:',
  inputPlaceholder: 'எ.கா. எங்கள் உயர் தொழில்நுட்பத் திட்டத்திற்கு NOC கோரி மாவட்ட ஆட்சியருக்கு கடிதம் எழுதவும்',
  newBtn: '✨ புதியது உருவாக்கவும்',
  newBtnTitle: 'முற்றிலும் புதிய கடிதத்தை உருவாக்கவும்',
  editBtn: '✏️ திருத்து',
  print: 'அச்சிடுக',
  font: 'எழுத்துரு',
  endorse: '+ ஆதரவு',
  copyTo: '+ நகல்',
};

const TE: UiStrings = {
  letterType: 'లేఖ రకం',
  generationMode: 'AI రూపొందే విధానం',
  modeContent: 'ముఖ్య భాగం మాత్రమే',
  modeFull: 'పూర్తి లెటర్‌హెడ్',
  describe: 'మీకు ఏమి కావాలో వివరించండి',
  describePlaceholder: 'ఉదా. గత వారం చెల్లించాల్సిన #1234 నంబర్ బకాయి ఇన్‌వాయిస్ గురించి క్లయింట్‌ను సంప్రదించండి. ఆలస్య రుసుము నిబంధనను పేర్కొనండి. అకౌంట్స్ మేనేజర్ తరపున.',
  language: 'భాష',
  generate: 'పూర్తి లేఖను రూపొందించండి',
  generating: 'పూర్తి లేఖ రూపొందుతోంది…',
  greeting: 'నమస్కారం! ఈ లేఖను సవరించడంలో లేదా తెలుగు (Telugu) లో పూర్తిగా కొత్త లేఖ రాయడంలో నేను సహాయం చేయగలను. మీ అభ్యర్థనను క్రింద రాయండి.',
  langLabel: '🌐 భాష:',
  tryExample: 'ఉదాహరణ ప్రయత్నించండి:',
  inputPlaceholder: 'ఉదా. మా హైటెక్ ప్రాజెక్టుకు ఎన్‌ఓసీ కోరుతూ జిల్లా కలెక్టర్‌కు లేఖ రాయండి',
  newBtn: '✨ కొత్తది రూపొందించండి',
  newBtnTitle: 'పూర్తిగా కొత్త లేఖ రూపొందించండి',
  editBtn: '✏️ సవరించండి',
  print: 'ముద్రించు',
  font: 'ఫాంట్',
  endorse: '+ మద్దతు',
  copyTo: '+ నకలు',
};

const GU: UiStrings = {
  letterType: 'પત્રનો પ્રકાર',
  generationMode: 'AI બનાવવાની રીત',
  modeContent: 'ફક્ત મુખ્ય ભાગ',
  modeFull: 'સંપૂર્ણ લેટરહેડ',
  describe: 'તમને શું જોઈએ છે તે વર્ણવો',
  describePlaceholder: 'દા.ત. ગયા અઠવાડિયે દેય #1234 નંબરના બાકી ઇન્વોઇસ અંગે ક્લાયન્ટ સાથે ફોલો-અપ કરો. વિલંબ ફીની કલમનો ઉલ્લેખ કરો. એકાઉન્ટ્સ મેનેજર તરફથી.',
  language: 'ભાષા',
  generate: 'સંપૂર્ણ પત્ર બનાવો',
  generating: 'સંપૂર્ણ પત્ર બની રહ્યો છે…',
  greeting: 'નમસ્તે! હું આ પત્ર સંપાદિત કરવામાં અથવા ગુજરાતી (Gujarati) માં સંપૂર્ણપણે નવો પત્ર લખવામાં મદદ કરી શકું છું. તમારી વિનંતી નીચે લખો.',
  langLabel: '🌐 ભાષા:',
  tryExample: 'ઉદાહરણ અજમાવો:',
  inputPlaceholder: 'દા.ત. અમારા હાઇ-ટેક પ્રોજેક્ટ માટે એનઓસી માંગતો પત્ર જિલ્લા કલેક્ટરને લખો',
  newBtn: '✨ નવું બનાવો',
  newBtnTitle: 'સંપૂર્ણપણે નવો પત્ર બનાવો',
  editBtn: '✏️ સંપાદિત કરો',
  print: 'પ્રિન્ટ કરો',
  font: 'ફોન્ટ',
  endorse: '+ સમર્થન',
  copyTo: '+ નકલ',
};

const PA: UiStrings = {
  letterType: 'ਪੱਤਰ ਦੀ ਕਿਸਮ',
  generationMode: 'AI ਬਣਾਉਣ ਦਾ ਢੰਗ',
  modeContent: 'ਸਿਰਫ਼ ਮੁੱਖ ਭਾਗ',
  modeFull: 'ਪੂਰਾ ਲੈਟਰਹੈੱਡ',
  describe: 'ਤੁਹਾਨੂੰ ਕੀ ਚਾਹੀਦਾ ਹੈ, ਦੱਸੋ',
  describePlaceholder: 'ਉਦਾ. ਪਿਛਲੇ ਹਫ਼ਤੇ ਦੇਣ ਵਾਲੇ #1234 ਨੰਬਰ ਦੇ ਬਕਾਇਆ ਚਲਾਨ ਬਾਰੇ ਗਾਹਕ ਨਾਲ ਫ਼ਾਲੋ-ਅੱਪ ਕਰੋ। ਦੇਰੀ ਫ਼ੀਸ ਦੀ ਧਾਰਾ ਦਾ ਜ਼ਿਕਰ ਕਰੋ। ਅਕਾਊਂਟਸ ਮੈਨੇਜਰ ਵੱਲੋਂ।',
  language: 'ਭਾਸ਼ਾ',
  generate: 'ਪੂਰਾ ਪੱਤਰ ਤਿਆਰ ਕਰੋ',
  generating: 'ਪੂਰਾ ਪੱਤਰ ਤਿਆਰ ਹੋ ਰਿਹਾ ਹੈ…',
  greeting: 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਮੈਂ ਇਸ ਪੱਤਰ ਨੂੰ ਸੋਧਣ ਜਾਂ ਪੰਜਾਬੀ (Punjabi) ਵਿੱਚ ਬਿਲਕੁਲ ਨਵਾਂ ਪੱਤਰ ਲਿਖਣ ਵਿੱਚ ਮਦਦ ਕਰ ਸਕਦਾ ਹਾਂ। ਆਪਣੀ ਬੇਨਤੀ ਹੇਠਾਂ ਲਿਖੋ।',
  langLabel: '🌐 ਭਾਸ਼ਾ:',
  tryExample: 'ਉਦਾਹਰਨ ਅਜ਼ਮਾਓ:',
  inputPlaceholder: 'ਉਦਾ. ਸਾਡੇ ਹਾਈ-ਟੈਕ ਪ੍ਰੋਜੈਕਟ ਲਈ ਐੱਨਓਸੀ ਮੰਗਦਿਆਂ ਜ਼ਿਲ੍ਹਾ ਕੁਲੈਕਟਰ ਨੂੰ ਪੱਤਰ ਲਿਖੋ',
  newBtn: '✨ ਨਵਾਂ ਬਣਾਓ',
  newBtnTitle: 'ਬਿਲਕੁਲ ਨਵਾਂ ਪੱਤਰ ਤਿਆਰ ਕਰੋ',
  editBtn: '✏️ ਸੋਧੋ',
  print: 'ਪ੍ਰਿੰਟ ਕਰੋ',
  font: 'ਫੌਂਟ',
  endorse: '+ ਸਮਰਥਨ',
  copyTo: '+ ਕਾਪੀ',
};

const KN: UiStrings = {
  letterType: 'ಪತ್ರದ ಪ್ರಕಾರ',
  generationMode: 'AI ರಚನೆಯ ವಿಧಾನ',
  modeContent: 'ಮುಖ್ಯ ಭಾಗ ಮಾತ್ರ',
  modeFull: 'ಸಂಪೂರ್ಣ ಲೆಟರ್‌ಹೆಡ್',
  describe: 'ನಿಮಗೆ ಏನು ಬೇಕು ಎಂದು ವಿವರಿಸಿ',
  describePlaceholder: 'ಉದಾ. ಕಳೆದ ವಾರ ಪಾವತಿಸಬೇಕಿದ್ದ #1234 ಸಂಖ್ಯೆಯ ಬಾಕಿ ಇನ್‌ವಾಯ್ಸ್ ಕುರಿತು ಗ್ರಾಹಕರೊಂದಿಗೆ ಅನುಸರಣೆ ಮಾಡಿ. ವಿಳಂಬ ಶುಲ್ಕದ ಷರತ್ತನ್ನು ಉಲ್ಲೇಖಿಸಿ. ಖಾತೆ ವ್ಯವಸ್ಥಾಪಕರಿಂದ.',
  language: 'ಭಾಷೆ',
  generate: 'ಸಂಪೂರ್ಣ ಪತ್ರವನ್ನು ರಚಿಸಿ',
  generating: 'ಸಂಪೂರ್ಣ ಪತ್ರ ರಚನೆಯಾಗುತ್ತಿದೆ…',
  greeting: 'ನಮಸ್ಕಾರ! ಈ ಪತ್ರವನ್ನು ಸಂಪಾದಿಸಲು ಅಥವಾ ಕನ್ನಡ (Kannada) ದಲ್ಲಿ ಸಂಪೂರ್ಣವಾಗಿ ಹೊಸ ಪತ್ರ ಬರೆಯಲು ನಾನು ಸಹಾಯ ಮಾಡಬಲ್ಲೆ. ನಿಮ್ಮ ವಿನಂತಿಯನ್ನು ಕೆಳಗೆ ಬರೆಯಿರಿ.',
  langLabel: '🌐 ಭಾಷೆ:',
  tryExample: 'ಉದಾಹರಣೆ ಪ್ರಯತ್ನಿಸಿ:',
  inputPlaceholder: 'ಉದಾ. ನಮ್ಮ ಹೈಟೆಕ್ ಯೋಜನೆಗೆ ಎನ್‌ಒಸಿ ಕೋರಿ ಜಿಲ್ಲಾಧಿಕಾರಿಗಳಿಗೆ ಪತ್ರ ಬರೆಯಿರಿ',
  newBtn: '✨ ಹೊಸದನ್ನು ರಚಿಸಿ',
  newBtnTitle: 'ಸಂಪೂರ್ಣವಾಗಿ ಹೊಸ ಪತ್ರವನ್ನು ರಚಿಸಿ',
  editBtn: '✏️ ಸಂಪಾದಿಸಿ',
  print: 'ಮುದ್ರಿಸು',
  font: 'ಫಾಂಟ್',
  endorse: '+ ಬೆಂಬಲ',
  copyTo: '+ ನಕಲು',
};

const ML: UiStrings = {
  letterType: 'കത്തിന്റെ തരം',
  generationMode: 'AI നിർമ്മാണ രീതി',
  modeContent: 'ഉള്ളടക്കം മാത്രം',
  modeFull: 'മുഴുവൻ ലെറ്റർഹെഡ്',
  describe: 'നിങ്ങൾക്ക് എന്താണ് വേണ്ടതെന്ന് വിവരിക്കുക',
  describePlaceholder: 'ഉദാ. കഴിഞ്ഞ ആഴ്ച അടയ്ക്കേണ്ട #1234 നമ്പർ കുടിശ്ശിക ഇൻവോയ്സിനെക്കുറിച്ച് ക്ലയന്റിനെ ബന്ധപ്പെടുക. വൈകിയ ഫീസ് വ്യവസ്ഥ പരാമർശിക്കുക. അക്കൗണ്ട്സ് മാനേജരിൽ നിന്ന്.',
  language: 'ഭാഷ',
  generate: 'പൂർണ്ണ കത്ത് തയ്യാറാക്കുക',
  generating: 'പൂർണ്ണ കത്ത് തയ്യാറായിക്കൊണ്ടിരിക്കുന്നു…',
  greeting: 'നമസ്കാരം! ഈ കത്ത് തിരുത്താനോ മലയാളം (Malayalam) ൽ പൂർണ്ണമായും പുതിയ കത്ത് എഴുതാനോ എനിക്ക് സഹായിക്കാനാകും. നിങ്ങളുടെ അഭ്യർത്ഥന താഴെ എഴുതുക.',
  langLabel: '🌐 ഭാഷ:',
  tryExample: 'ഉദാഹരണം പരീക്ഷിക്കുക:',
  inputPlaceholder: 'ഉദാ. ഞങ്ങളുടെ ഹൈടെക് പദ്ധതിക്ക് എൻഒസി ആവശ്യപ്പെട്ട് ജില്ലാ കളക്ടർക്ക് കത്ത് എഴുതുക',
  newBtn: '✨ പുതിയത് തയ്യാറാക്കുക',
  newBtnTitle: 'പൂർണ്ണമായും പുതിയ കത്ത് തയ്യാറാക്കുക',
  editBtn: '✏️ തിരുത്തുക',
  print: 'പ്രിന്റ് ചെയ്യുക',
  font: 'ഫോണ്ട്',
  endorse: '+ പിന്തുണ',
  copyTo: '+ പകർപ്പ്',
};

const UR: UiStrings = {
  letterType: 'خط کی قسم',
  generationMode: 'AI تیاری کا طریقہ',
  modeContent: 'صرف متن',
  modeFull: 'مکمل لیٹر ہیڈ',
  describe: 'آپ کو کیا چاہیے، بیان کریں',
  describePlaceholder: 'مثلاً: پچھلے ہفتے واجب الادا انوائس نمبر #1234 کے بارے میں کلائنٹ سے رابطہ کریں۔ تاخیر فیس کی شق کا ذکر کریں۔ اکاؤنٹس منیجر کی طرف سے۔',
  language: 'زبان',
  generate: 'مکمل خط تیار کریں',
  generating: 'مکمل خط تیار ہو رہا ہے…',
  greeting: 'السلام علیکم! میں اس خط کی تدوین میں یا اردو (Urdu) میں بالکل نیا خط لکھنے میں آپ کی مدد کر سکتا ہوں۔ اپنی درخواست نیچے لکھیں۔',
  langLabel: '🌐 زبان:',
  tryExample: 'مثال آزمائیں:',
  inputPlaceholder: 'مثلاً: ہمارے ہائی ٹیک منصوبے کے لیے این او سی کی درخواست کرتے ہوئے ضلع کلکٹر کو خط لکھیں',
  newBtn: '✨ نیا بنائیں',
  newBtnTitle: 'بالکل نیا خط تیار کریں',
  editBtn: '✏️ تدوین کریں',
  print: 'پرنٹ کریں',
  font: 'فونٹ',
  endorse: '+ توثیق',
  copyTo: '+ نقل',
};

const OR: UiStrings = {
  letterType: 'ଚିଠିର ପ୍ରକାର',
  generationMode: 'AI ତିଆରି ପଦ୍ଧତି',
  modeContent: 'କେବଳ ମୁଖ୍ୟ ଭାଗ',
  modeFull: 'ସମ୍ପୂର୍ଣ୍ଣ ଲେଟରହେଡ୍',
  describe: 'ଆପଣଙ୍କୁ କଣ ଦରକାର ବର୍ଣ୍ଣନା କରନ୍ତୁ',
  describePlaceholder: 'ଉଦା. ଗତ ସପ୍ତାହରେ ଦେୟ #1234 ନମ୍ବର ବକେୟା ଇନଭଏସ୍ ବିଷୟରେ ଗ୍ରାହକଙ୍କ ସହିତ ଅନୁସରଣ କରନ୍ତୁ। ବିଳମ୍ବ ଶୁଳ୍କ ଧାରାର ଉଲ୍ଲେଖ କରନ୍ତୁ। ହିସାବ ପରିଚାଳକଙ୍କ ତରଫରୁ।',
  language: 'ଭାଷା',
  generate: 'ସମ୍ପୂର୍ଣ୍ଣ ଚିଠି ତିଆରି କରନ୍ତୁ',
  generating: 'ସମ୍ପୂର୍ଣ୍ଣ ଚିଠି ତିଆରି ହେଉଛି…',
  greeting: 'ନମସ୍କାର! ମୁଁ ଏହି ଚିଠିକୁ ସମ୍ପାଦନା କରିବାରେ କିମ୍ବା ଓଡ଼ିଆ (Odia) ରେ ସମ୍ପୂର୍ଣ୍ଣ ନୂଆ ଚିଠି ଲେଖିବାରେ ସାହାଯ୍ୟ କରିପାରିବି। ଆପଣଙ୍କ ଅନୁରୋଧ ତଳେ ଲେଖନ୍ତୁ।',
  langLabel: '🌐 ଭାଷା:',
  tryExample: 'ଉଦାହରଣ ଚେଷ୍ଟା କରନ୍ତୁ:',
  inputPlaceholder: 'ଉଦା. ଆମ ହାଇ-ଟେକ୍ ପ୍ରକଳ୍ପ ପାଇଁ ଏନଓସି ମାଗି ଜିଲ୍ଲାପାଳଙ୍କୁ ଚିଠି ଲେଖନ୍ତୁ',
  newBtn: '✨ ନୂଆ ତିଆରି କରନ୍ତୁ',
  newBtnTitle: 'ସମ୍ପୂର୍ଣ୍ଣ ନୂଆ ଚିଠି ତିଆରି କରନ୍ତୁ',
  editBtn: '✏️ ସମ୍ପାଦନା କରନ୍ତୁ',
  print: 'ମୁଦ୍ରଣ କରନ୍ତୁ',
  font: 'ଫଣ୍ଟ',
  endorse: '+ ସମର୍ଥନ',
  copyTo: '+ ନକଲ',
};

const AS: UiStrings = {
  letterType: 'চিঠিৰ ধৰণ',
  generationMode: 'AI সৃষ্টিৰ পদ্ধতি',
  modeContent: 'কেৱল মূল অংশ',
  modeFull: 'সম্পূৰ্ণ লেটাৰহেড',
  describe: 'আপোনাক কি লাগে বৰ্ণনা কৰক',
  describePlaceholder: 'যেনে: যোৱা সপ্তাহত পৰিশোধযোগ্য #1234 নম্বৰৰ বকেয়া চালানৰ বিষয়ে ক্লায়েণ্টৰ সৈতে যোগাযোগ কৰক। পলমৰ মাচুলৰ ধাৰাৰ উল্লেখ কৰক। একাউণ্টছ মেনেজাৰৰ তৰফৰ পৰা।',
  language: 'ভাষা',
  generate: 'সম্পূৰ্ণ চিঠি প্ৰস্তুত কৰক',
  generating: 'সম্পূৰ্ণ চিঠি প্ৰস্তুত হৈ আছে…',
  greeting: 'নমস্কাৰ! মই এই চিঠিখন সম্পাদনা কৰাত বা অসমীয়া (Assamese) ত সম্পূৰ্ণ নতুন চিঠি লিখাত সহায় কৰিব পাৰোঁ। আপোনাৰ অনুৰোধ তলত লিখক।',
  langLabel: '🌐 ভাষা:',
  tryExample: 'উদাহৰণ চেষ্টা কৰক:',
  inputPlaceholder: 'যেনে: আমাৰ উচ্চ-প্ৰযুক্তি প্ৰকল্পৰ বাবে এনঅ’চি বিচাৰি জিলা উপায়ুক্তলৈ চিঠি লিখক',
  newBtn: '✨ নতুন প্ৰস্তুত কৰক',
  newBtnTitle: 'সম্পূৰ্ণ নতুন চিঠি প্ৰস্তুত কৰক',
  editBtn: '✏️ সম্পাদনা কৰক',
  print: 'প্ৰিণ্ট কৰক',
  font: 'ফণ্ট',
  endorse: '+ সমৰ্থন',
  copyTo: '+ প্ৰতিলিপি',
};

const ES: UiStrings = {
  letterType: 'Tipo de carta',
  generationMode: 'Modo de generación de IA',
  modeContent: 'Solo cuerpo y contenido',
  modeFull: 'Membrete completo',
  describe: 'Describe lo que necesitas',
  describePlaceholder: 'p. ej. Seguimiento con un cliente por la factura pendiente n.º 1234 vencida la semana pasada. Menciona la cláusula de recargo por mora. De parte del gerente de cuentas.',
  language: 'Idioma',
  generate: 'Generar carta completa',
  generating: 'Generando carta completa…',
  greeting: '¡Hola! Puedo ayudarte a editar esta carta o a escribir una completamente nueva en español (Spanish). Escribe tu solicitud abajo.',
  langLabel: '🌐 Idioma:',
  tryExample: 'Prueba un ejemplo:',
  inputPlaceholder: 'p. ej. Escribe una carta al recaudador del distrito solicitando un NOC para nuestro proyecto de alta tecnología',
  newBtn: '✨ Generar nueva',
  newBtnTitle: 'Generar una carta completamente nueva',
  editBtn: '✏️ Editar',
  print: 'Imprimir',
  font: 'Fuente',
  endorse: '+ Respaldar',
  copyTo: '+ Copia a',
};

const FR: UiStrings = {
  letterType: 'Type de lettre',
  generationMode: 'Mode de génération IA',
  modeContent: 'Corps et contenu uniquement',
  modeFull: 'Papier à en-tête complet',
  describe: 'Décrivez ce dont vous avez besoin',
  describePlaceholder: 'p. ex. Relance auprès d’un client concernant la facture impayée n° 1234 échue la semaine dernière. Mentionnez la clause de pénalité de retard. De la part du responsable comptable.',
  language: 'Langue',
  generate: 'Générer la lettre complète',
  generating: 'Génération de la lettre complète…',
  greeting: 'Bonjour ! Je peux vous aider à modifier cette lettre ou à en rédiger une entièrement nouvelle en français (French). Saisissez votre demande ci-dessous.',
  langLabel: '🌐 Langue :',
  tryExample: 'Essayez un exemple :',
  inputPlaceholder: 'p. ex. Rédigez une lettre au préfet du district pour demander un certificat de non-objection pour notre projet de haute technologie',
  newBtn: '✨ Générer une nouvelle',
  newBtnTitle: 'Générer une lettre entièrement nouvelle',
  editBtn: '✏️ Modifier',
  print: 'Imprimer',
  font: 'Police',
  endorse: '+ Approuver',
  copyTo: '+ Copie à',
};

const DE: UiStrings = {
  letterType: 'Briefart',
  generationMode: 'KI-Erstellungsmodus',
  modeContent: 'Nur Text und Inhalt',
  modeFull: 'Gesamter Briefkopf',
  describe: 'Beschreiben Sie, was Sie brauchen',
  describePlaceholder: 'z. B. Nachfrage bei einem Kunden wegen der überfälligen Rechnung Nr. 1234 von letzter Woche. Verzugszinsklausel erwähnen. Vom Kundenbetreuer.',
  language: 'Sprache',
  generate: 'Vollständigen Brief erstellen',
  generating: 'Vollständiger Brief wird erstellt…',
  greeting: 'Hallo! Ich kann Ihnen helfen, diesen Brief zu bearbeiten oder einen komplett neuen Brief auf Deutsch (German) zu schreiben. Geben Sie Ihre Anfrage unten ein.',
  langLabel: '🌐 Sprache:',
  tryExample: 'Beispiel ausprobieren:',
  inputPlaceholder: 'z. B. Schreiben Sie einen Brief an den Landrat und bitten Sie um eine Unbedenklichkeitsbescheinigung für unser Hightech-Projekt',
  newBtn: '✨ Neu erstellen',
  newBtnTitle: 'Einen komplett neuen Brief erstellen',
  editBtn: '✏️ Bearbeiten',
  print: 'Drucken',
  font: 'Schriftart',
  endorse: '+ Befürworten',
  copyTo: '+ Kopie an',
};

const PT: UiStrings = {
  letterType: 'Tipo de carta',
  generationMode: 'Modo de geração de IA',
  modeContent: 'Somente corpo e conteúdo',
  modeFull: 'Papel timbrado completo',
  describe: 'Descreva o que você precisa',
  describePlaceholder: 'ex.: Acompanhamento com um cliente sobre a fatura pendente n.º 1234 vencida na semana passada. Mencione a cláusula de multa por atraso. Do gerente de contas.',
  language: 'Idioma',
  generate: 'Gerar carta completa',
  generating: 'Gerando carta completa…',
  greeting: 'Olá! Posso ajudar você a editar esta carta ou a escrever uma carta completamente nova em português (Portuguese). Digite sua solicitação abaixo.',
  langLabel: '🌐 Idioma:',
  tryExample: 'Experimente um exemplo:',
  inputPlaceholder: 'ex.: Escreva uma carta ao coletor distrital solicitando um NOC para nosso projeto de alta tecnologia',
  newBtn: '✨ Gerar nova',
  newBtnTitle: 'Gerar uma carta completamente nova',
  editBtn: '✏️ Editar',
  print: 'Imprimir',
  font: 'Fonte',
  endorse: '+ Endossar',
  copyTo: '+ Cópia para',
};

const AR: UiStrings = {
  letterType: 'نوع الرسالة',
  generationMode: 'وضع إنشاء الذكاء الاصطناعي',
  modeContent: 'النص والمحتوى فقط',
  modeFull: 'الترويسة الكاملة',
  describe: 'صف ما تحتاجه',
  describePlaceholder: 'مثال: متابعة مع عميل بشأن الفاتورة المستحقة رقم 1234 التي حلّ موعدها الأسبوع الماضي. اذكر بند رسوم التأخير. من مدير الحسابات.',
  language: 'اللغة',
  generate: 'إنشاء الرسالة الكاملة',
  generating: 'جارٍ إنشاء الرسالة الكاملة…',
  greeting: 'مرحبًا! يمكنني مساعدتك في تحرير هذه الرسالة أو كتابة رسالة جديدة تمامًا بالعربية (Arabic). اكتب طلبك أدناه.',
  langLabel: '🌐 اللغة:',
  tryExample: 'جرّب مثالًا:',
  inputPlaceholder: 'مثال: اكتب رسالة إلى جامع المقاطعة تطلب شهادة عدم ممانعة لمشروعنا عالي التقنية',
  newBtn: '✨ إنشاء جديدة',
  newBtnTitle: 'إنشاء رسالة جديدة تمامًا',
  editBtn: '✏️ تحرير',
  print: 'طباعة',
  font: 'الخط',
  endorse: '+ تأييد',
  copyTo: '+ نسخة إلى',
};

const RU: UiStrings = {
  letterType: 'Тип письма',
  generationMode: 'Режим генерации ИИ',
  modeContent: 'Только текст и содержание',
  modeFull: 'Полный фирменный бланк',
  describe: 'Опишите, что вам нужно',
  describePlaceholder: 'например: Свяжитесь с клиентом по поводу неоплаченного счёта № 1234, срок оплаты которого истёк на прошлой неделе. Упомяните пункт о пени за просрочку. От менеджера по работе с клиентами.',
  language: 'Язык',
  generate: 'Создать полное письмо',
  generating: 'Создание полного письма…',
  greeting: 'Здравствуйте! Я могу помочь вам отредактировать это письмо или написать совершенно новое письмо на русском (Russian). Введите ваш запрос ниже.',
  langLabel: '🌐 Язык:',
  tryExample: 'Попробуйте пример:',
  inputPlaceholder: 'например: Напишите письмо главе округа с просьбой выдать разрешение (NOC) для нашего высокотехнологичного проекта',
  newBtn: '✨ Создать новое',
  newBtnTitle: 'Создать совершенно новое письмо',
  editBtn: '✏️ Редактировать',
  print: 'Печать',
  font: 'Шрифт',
  endorse: '+ Одобрить',
  copyTo: '+ Копия',
};

const ZH: UiStrings = {
  letterType: '信件类型',
  generationMode: 'AI 生成模式',
  modeContent: '仅正文内容',
  modeFull: '完整信头',
  describe: '描述您的需求',
  describePlaceholder: '例如：跟进客户上周到期的未付发票 #1234。请提及滞纳金条款。来自客户经理。',
  language: '语言',
  generate: '生成完整信件',
  generating: '正在生成完整信件…',
  greeting: '你好！我可以帮你编辑这封信，或用中文 (Chinese) 写一封全新的信。请在下方输入你的请求。',
  langLabel: '🌐 语言：',
  tryExample: '试试示例：',
  inputPlaceholder: '例如：写信给地区长官，请求为我们的高科技项目开具无异议证明 (NOC)',
  newBtn: '✨ 生成新信件',
  newBtnTitle: '生成一封全新的信件',
  editBtn: '✏️ 编辑',
  print: '打印',
  font: '字体',
  endorse: '+ 背书',
  copyTo: '+ 抄送',
};

const JA: UiStrings = {
  letterType: '書簡の種類',
  generationMode: 'AI生成モード',
  modeContent: '本文のみ',
  modeFull: 'レターヘッド全体',
  describe: 'ご要望を説明してください',
  describePlaceholder: '例：先週期限を過ぎた未払い請求書#1234について顧客にフォローアップしてください。遅延料金条項に言及してください。アカウントマネージャーより。',
  language: '言語',
  generate: '完全な書簡を生成',
  generating: '完全な書簡を生成中…',
  greeting: 'こんにちは！この書簡の編集や、日本語 (Japanese) でのまったく新しい書簡の作成をお手伝いできます。ご要望を以下に入力してください。',
  langLabel: '🌐 言語：',
  tryExample: '例を試す：',
  inputPlaceholder: '例：ハイテクプロジェクトのNOCを申請するため、地区長官に書簡を書いてください',
  newBtn: '✨ 新規作成',
  newBtnTitle: 'まったく新しい書簡を生成',
  editBtn: '✏️ 編集',
  print: '印刷',
  font: 'フォント',
  endorse: '+ 推薦',
  copyTo: '+ CC宛先',
};

const KO: UiStrings = {
  letterType: '편지 종류',
  generationMode: 'AI 생성 모드',
  modeContent: '본문만',
  modeFull: '전체 레터헤드',
  describe: '필요한 내용을 설명해 주세요',
  describePlaceholder: '예: 지난주 만기가 지난 미지급 청구서 #1234에 대해 고객에게 후속 조치를 취하세요. 연체료 조항을 언급하세요. 계정 관리자 드림.',
  language: '언어',
  generate: '전체 편지 생성',
  generating: '전체 편지를 생성하는 중…',
  greeting: '안녕하세요! 이 편지를 편집하거나 한국어 (Korean) 로 완전히 새로운 편지를 작성하는 데 도움을 드릴 수 있습니다. 아래에 요청을 입력하세요.',
  langLabel: '🌐 언어:',
  tryExample: '예시를 시도해 보세요:',
  inputPlaceholder: '예: 첨단 기술 프로젝트에 대한 NOC를 요청하는 편지를 지방 장관에게 작성하세요',
  newBtn: '✨ 새로 생성',
  newBtnTitle: '완전히 새로운 편지 생성',
  editBtn: '✏️ 편집',
  print: '인쇄',
  font: '글꼴',
  endorse: '+ 보증',
  copyTo: '+ 참조',
};

const IT: UiStrings = {
  letterType: 'Tipo di lettera',
  generationMode: 'Modalità di generazione IA',
  modeContent: 'Solo corpo e contenuto',
  modeFull: 'Intera carta intestata',
  describe: 'Descrivi ciò di cui hai bisogno',
  describePlaceholder: 'es. Sollecito a un cliente per la fattura insoluta n. 1234 scaduta la scorsa settimana. Cita la clausola di mora. Da parte dell’account manager.',
  language: 'Lingua',
  generate: 'Genera la lettera completa',
  generating: 'Generazione della lettera completa…',
  greeting: 'Ciao! Posso aiutarti a modificare questa lettera o a scriverne una completamente nuova in italiano (Italian). Scrivi la tua richiesta qui sotto.',
  langLabel: '🌐 Lingua:',
  tryExample: 'Prova un esempio:',
  inputPlaceholder: 'es. Scrivi una lettera al prefetto del distretto per richiedere un NOC per il nostro progetto ad alta tecnologia',
  newBtn: '✨ Genera nuova',
  newBtnTitle: 'Genera una lettera completamente nuova',
  editBtn: '✏️ Modifica',
  print: 'Stampa',
  font: 'Carattere',
  endorse: '+ Approva',
  copyTo: '+ Copia a',
};

const TR: UiStrings = {
  letterType: 'Mektup Türü',
  generationMode: 'YZ Oluşturma Modu',
  modeContent: 'Yalnızca Gövde ve İçerik',
  modeFull: 'Tam Antetli Kâğıt',
  describe: 'İhtiyacınızı açıklayın',
  describePlaceholder: 'ör. Geçen hafta vadesi dolan ödenmemiş #1234 numaralı fatura için müşteriyle iletişime geçin. Gecikme ücreti maddesinden bahsedin. Hesap yöneticisinden.',
  language: 'Dil',
  generate: 'Tam Mektubu Oluştur',
  generating: 'Tam mektup oluşturuluyor…',
  greeting: 'Merhaba! Bu mektubu düzenlemenize veya Türkçe (Turkish) tamamen yeni bir mektup yazmanıza yardımcı olabilirim. İsteğinizi aşağıya yazın.',
  langLabel: '🌐 Dil:',
  tryExample: 'Bir örnek deneyin:',
  inputPlaceholder: 'ör. Yüksek teknoloji projemiz için NOC talep eden bir mektubu ilçe kaymakamına yazın',
  newBtn: '✨ Yeni Oluştur',
  newBtnTitle: 'Tamamen yeni bir mektup oluştur',
  editBtn: '✏️ Düzenle',
  print: 'Yazdır',
  font: 'Yazı tipi',
  endorse: '+ Onayla',
  copyTo: '+ Kopya',
};

const NL: UiStrings = {
  letterType: 'Type brief',
  generationMode: 'AI-generatiemodus',
  modeContent: 'Alleen tekst en inhoud',
  modeFull: 'Volledig briefhoofd',
  describe: 'Beschrijf wat u nodig heeft',
  describePlaceholder: 'bijv. Opvolging bij een klant over de openstaande factuur #1234 die vorige week verviel. Vermeld de clausule over de boete bij te late betaling. Van de accountmanager.',
  language: 'Taal',
  generate: 'Volledige brief genereren',
  generating: 'Volledige brief wordt gegenereerd…',
  greeting: 'Hallo! Ik kan u helpen deze brief te bewerken of een volledig nieuwe brief te schrijven in het Nederlands (Dutch). Typ uw verzoek hieronder.',
  langLabel: '🌐 Taal:',
  tryExample: 'Probeer een voorbeeld:',
  inputPlaceholder: 'bijv. Schrijf een brief aan de districtscommissaris met het verzoek om een NOC voor ons hightechproject',
  newBtn: '✨ Nieuwe genereren',
  newBtnTitle: 'Een volledig nieuwe brief genereren',
  editBtn: '✏️ Bewerken',
  print: 'Afdrukken',
  font: 'Lettertype',
  endorse: '+ Steun',
  copyTo: '+ Kopie aan',
};

// One entry per UI language. The Record type enforces that every
// code in ALL_LANGS has an entry — adding a language to the
// catalogue without adding its strings here is a type error.
const TABLE: Record<UiLang, UiStrings> = {
  en: EN, hi: HI, mr: MR, bn: BN, ta: TA, te: TE, gu: GU, pa: PA, kn: KN, ml: ML, ur: UR, or: OR, as: AS,
  es: ES, fr: FR, de: DE, pt: PT, ar: AR, ru: RU, zh: ZH, ja: JA, ko: KO, it: IT, tr: TR, nl: NL,
};

export function uiStrings(lang: UiLang): UiStrings {
  return TABLE[lang] ?? EN;
}
