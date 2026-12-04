import type { Metadata } from "next";
import {
  GuideArticle,
  GuideBullets,
  GuideH3,
  GuideList,
  GuideP,
  LangSection,
  SampleBox,
} from "../_components";

export const metadata: Metadata = {
  title: "Legal Notice Format & Drafting Guide",
  description:
    "Legal notice format with a complete structure, what it must contain, a sample outline, and mistakes that weaken it — in English, Hindi, and Marathi.",
  alternates: {
    canonical: "/guides/legal-notice-format",
  },
  openGraph: {
    title: "Legal Notice Format & Drafting Guide",
    description:
      "The standard legal notice format — structure, sample outline, and mistakes to avoid — with a free drafting tool.",
    url: "https://swalekhani.swinfosystems.tech/guides/legal-notice-format",
    images: ["/og/company-letterpad.png"],
    type: "article",
  },
  twitter: {
    card: "summary_large_image",
    title: "Legal Notice Format & Drafting Guide",
    description:
      "Legal notice format, sample outline, and common mistakes — in English, Hindi, and Marathi.",
    images: ["/og/company-letterpad.png"],
  },
};

const FAQS = [
  {
    q: "What is a legal notice?",
    a: "A legal notice is a formal written warning sent before filing a case. It states the facts, the legal grounds, and what the sender wants — usually payment, performance, or stopping an act — within a fixed time, failing which legal proceedings will follow.",
  },
  {
    q: "Is a legal notice mandatory before filing a case?",
    a: "For many civil matters it is not strictly mandatory, but courts look favourably on a party that gave notice first. For claims against the government, Section 80 of the CPC requires a two-month notice.",
  },
  {
    q: "Who can send a legal notice?",
    a: "Anyone can send one, but notices sent through an advocate on the advocate's letterhead carry more weight and are taken more seriously. Use the advocate template for the letterhead.",
  },
  {
    q: "What happens if the other party ignores a legal notice?",
    a: "Nothing automatically — a notice is a warning, not an order. But the notice and the postal proof of delivery become evidence that you gave the other side a fair chance before going to court.",
  },
];

export default function LegalNoticeGuide() {
  return (
    <GuideArticle
      slug="legal-notice-format"
      title="Legal Notice Format & Drafting Guide"
      description="A legal notice is the last formal warning before a case. Done well, it often settles the dispute without court — the other side pays, delivers, or stops. Done badly, it is ignored. This guide gives the standard structure advocates use, a sample outline, and the mistakes that weaken a notice."
      faqs={FAQS}
    >
      <LangSection lang="en" label="English">
        <GuideH3>Standard structure</GuideH3>
        <GuideList
          items={[
            <>
              <strong>Advocate&apos;s letterhead</strong> — name, enrolment number, chamber address,
              phone, email.
            </>,
            <>
              <strong>Date and reference</strong> — e.g. Ref: AN/2026/118.
            </>,
            <>
              <strong>Addressee</strong> — full name and address of the person or company.
            </>,
            <>
              <strong>Subject</strong> — &ldquo;Legal Notice under Section 138 of the Negotiable
              Instruments Act&rdquo;, or the relevant law.
            </>,
            <>
              <strong>On behalf of</strong> — &ldquo;Under instructions from my client, Mr [Name]&hellip;&rdquo;.
            </>,
            <>
              <strong>Facts</strong> — numbered paragraphs: what happened, when, and what was promised.
            </>,
            <>
              <strong>Legal grounds</strong> — the law breached and the relief claimed.
            </>,
            <>
              <strong>Demand and deadline</strong> — exactly what must be done, within how many days
              (commonly 15 or 30).
            </>,
            <>
              <strong>Consequence</strong> — &ldquo;Failing which, my client shall initiate legal
              proceedings at your cost and risk.&rdquo;
            </>,
            <>
              <strong>Signature</strong> — advocate&apos;s signature, name, enrolment number, and a
              copy kept on record.
            </>,
          ]}
        />
        <GuideH3>Sample outline</GuideH3>
        <SampleBox>
          {`[Advocate's Letterhead]

Date: 4 December 2026
Ref: AN/2026/118

To,
Mr Rakesh Shah,
Shah Traders, Andheri West, Mumbai

Subject: Legal Notice for recovery of Rs. 1,50,000/-

Dear Sir,

Under instructions from my client, M/s ABC Enterprises,
I address you as under:

1. My client supplied 200 units of office furniture to you on
   10 October 2026 against Invoice No. 88 for Rs. 1,50,000/-.
2. Despite repeated reminders, the payment remains outstanding.
3. The non-payment amounts to breach of contract and deficiency
   in service.

You are hereby called upon to pay Rs. 1,50,000/- with 18% interest
within 15 days of receipt of this notice, failing which my client
shall initiate appropriate legal proceedings against you at your
cost, risk, and consequences.

A copy of this notice is retained in my office.

Yours faithfully,
[Signature]
Adv. Neha Deshmukh
Enrolment No. MAH/1234/2015`}
        </SampleBox>
        <GuideH3>Common mistakes</GuideH3>
        <GuideBullets
          items={[
            "Vague facts — dates, amounts, and invoice numbers missing, so the notice proves nothing.",
            "No deadline — without 'within 15 days', there is no urgency and no breach to point at.",
            "Threats beyond the law — claiming arrest or criminal action where only a civil claim exists.",
            "No proof of delivery — always send by registered post / speed post and keep the receipt.",
            "Sending it yourself on plain paper — an advocate's letterhead is taken far more seriously.",
          ]}
        />
        <GuideP>
          Note: a legal notice is a drafting aid, not legal advice. For a live dispute, have an
          advocate review the notice before sending it.
        </GuideP>
      </LangSection>

      <LangSection lang="hi" label="हिन्दी">
        <GuideH3>मानक संरचना</GuideH3>
        <GuideList
          items={[
            "अधिवक्ता का लेटरहेड — नाम, नामांकन संख्या, चेंबर का पता, फ़ोन, ईमेल।",
            "दिनांक और संदर्भ — जैसे संदर्भ: AN/2026/118।",
            "प्राप्तकर्ता — व्यक्ति या कंपनी का पूरा नाम व पता।",
            "विषय — जैसे “परक्राम्य लिखत अधिनियम की धारा 138 के अंतर्गत विधिक नोटिस”।",
            "मुवक्किल की ओर से — “मेरे मुवक्किल श्री [नाम] के निर्देशानुसार…”।",
            "तथ्य — क्रमांकित अनुच्छेद: क्या हुआ, कब हुआ, क्या वादा था।",
            "विधिक आधार — किस कानून का उल्लंघन हुआ और क्या राहत माँगी जा रही है।",
            "माँग और समय-सीमा — क्या करना है और कितने दिनों में (आमतौर पर 15 या 30 दिन)।",
            "परिणाम — “ऐसा न करने पर मेरे मुवक्किल आपके खर्च व जोखिम पर विधिक कार्यवाही करेंगे।”",
            "हस्ताक्षर — अधिवक्ता के हस्ताक्षर, नाम, नामांकन संख्या; एक प्रति कार्यालय में रखें।",
          ]}
        />
        <GuideH3>नमूना रूपरेखा</GuideH3>
        <SampleBox>
          {`[अधिवक्ता का लेटरहेड]

दिनांक: 4 दिसंबर 2026
संदर्भ: AN/2026/118

सेवा में,
श्री राकेश शाह,
शाह ट्रेडर्स, अंधेरी पश्चिम, मुंबई

विषय: रु. 1,50,000/- की वसूली हेतु विधिक नोटिस

महोदय,

मेरे मुवक्किल, मैसर्स ABC एंटरप्राइज़ेज़, के निर्देशानुसार
मैं आपको निम्नलिखित सूचित करता हूँ:

1. मेरे मुवक्किल ने 10 अक्टूबर 2026 को बीजक सं. 88 के अनुसार
   200 कार्यालयीन फर्नीचर की इकाइयाँ रु. 1,50,000/- में आपको
   आपूर्ति की थीं।
2. बार-बार स्मरण दिलाने के बावजूद भुगतान बकाया है।
3. भुगतान न करना अनुबंध का उल्लंघन और सेवा में कमी है।

आपको इस नोटिस की प्राप्ति से 15 दिनों के भीतर 18% ब्याज सहित
रु. 1,50,000/- का भुगतान करने का आह्वान किया जाता है। ऐसा न
करने पर मेरे मुवक्किल आपके खर्च, जोखिम व परिणामों पर आपके
विरुद्ध उचित विधिक कार्यवाही करेंगे।

इस नोटिस की एक प्रति मेरे कार्यालय में सुरक्षित है।

भवदीय,
[हस्ताक्षर]
अधिवक्ता नेहा देशमुख
नामांकन सं. MAH/1234/2015`}
        </SampleBox>
        <GuideH3>सामान्य गलतियाँ</GuideH3>
        <GuideBullets
          items={[
            "अस्पष्ट तथ्य — तारीखें, रकम और बीजक संख्या न होने पर नोटिस कुछ सिद्ध नहीं करता।",
            "समय-सीमा न होना — “15 दिनों के भीतर” लिखे बिना न तात्कालिकता है, न उल्लंघन का आधार।",
            "कानून से परे धमकी — जहाँ केवल दीवानी दावा बनता है, वहाँ गिरफ़्तारी की धमकी देना।",
            "वितरण का प्रमाण न रखना — हमेशा रजिस्टर्ड डाक/स्पीड पोस्ट से भेजें और रसीद सँभालें।",
            "सादे काग़ज़ पर स्वयं भेजना — अधिवक्ता के लेटरहेड को कहीं अधिक गंभीरता से लिया जाता है।",
          ]}
        />
        <GuideP>
          टिप्पणी: विधिक नोटिस मसौदा-सहायता है, विधिक सलाह नहीं। वास्तविक विवाद में भेजने से पहले
          अधिवक्ता से जाँच करवाएँ।
        </GuideP>
      </LangSection>

      <LangSection lang="mr" label="मराठी">
        <GuideH3>मानक रचना</GuideH3>
        <GuideList
          items={[
            "वकिलाचे लेटरहेड — नाव, नोंदणी क्रमांक, चेंबरचा पत्ता, फोन, ईमेल।",
            "दिनांक व संदर्भ — उदा. संदर्भ: AN/2026/118।",
            "प्राप्तकर्ता — व्यक्ती किंवा कंपनीचे पूर्ण नाव व पत्ता।",
            "विषय — उदा. “परक्राम्य संलेख अधिनियम कलम 138 अन्वये कायदेशीर नोटीस”।",
            "अशिलाच्या वतीने — “माझे अशील श्री [नाव] यांच्या सूचनेनुसार…”।",
            "तथ्ये — क्रमांकित परिच्छेद: काय घडले, केव्हा, काय आश्वासन दिले होते।",
            "कायदेशीर आधार — कोणत्या कायद्याचे उल्लंघन झाले आणि कोणती दाद मागितली आहे।",
            "मागणी व मुदत — काय करायचे आणि किती दिवसांत (साधारण 15 किंवा 30 दिवस)।",
            "परिणाम — “असे न केल्यास माझे अशील आपल्या खर्च व जोखमीवर कायदेशीर कार्यवाही करतील.”",
            "स्वाक्षरी — वकिलाची स्वाक्षरी, नाव, नोंदणी क्रमांक; एक प्रत कार्यालयात ठेवा।",
          ]}
        />
        <GuideH3>नमुना आराखडा</GuideH3>
        <SampleBox>
          {`[वकिलाचे लेटरहेड]

दिनांक: 4 डिसेंबर 2026
संदर्भ: AN/2026/118

प्रति,
श्री राकेश शाह,
शाह ट्रेडर्स, अंधेरी पश्चिम, मुंबई

विषय: रु. 1,50,000/- च्या वसुलीसाठी कायदेशीर नोटीस

महोदय,

माझे अशील, मे. ABC एंटरप्रायझेस, यांच्या सूचनेनुसार मी
आपणास खालीलप्रमाणे कळवतो:

1. माझ्या अशिलाने 10 ऑक्टोबर 2026 रोजी बीजक क्र. 88 नुसार
   200 कार्यालयीन फर्निचरची युनिटे रु. 1,50,000/- मध्ये आपणास
   पुरवली होती.
2. वारंवार स्मरण देऊनही पैसे अद्याप मिळालेले नाहीत.
3. पैसे न देणे हे कराराचे उल्लंघन आणि सेवेत त्रुटी आहे.

ही नोटीस मिळाल्यापासून 15 दिवसांत 18% व्याजासह रु. 1,50,000/-
द्यावेत, असे आपणास कळवण्यात येते. असे न केल्यास माझे अशील
आपल्या खर्च, जोखीम व परिणामांसह आपल्याविरुद्ध योग्य ती
कायदेशीर कार्यवाही करतील.

या नोटीसची एक प्रत माझ्या कार्यालयात ठेवली आहे.

आपला विश्वासू,
[स्वाक्षरी]
अॅड. नेहा देशमुख
नोंदणी क्र. MAH/1234/2015`}
        </SampleBox>
        <GuideH3>सामान्य चुका</GuideH3>
        <GuideBullets
          items={[
            "अस्पष्ट तथ्ये — तारखा, रक्कम व बीजक क्रमांक नसल्यास नोटीस काहीच सिद्ध करत नाही।",
            "मुदत नसणे — “15 दिवसांत” लिहिल्याशिवाय तातडीही नाही आणि उल्लंघनाचा आधारही नाही।",
            "कायद्याबाहेरच्या धमक्या — जिथे फक्त दिवाणी दावा होतो, तिथे अटकेची धमकी देणे।",
            "वितरणाचा पुरावा न ठेवणे — नेहमी नोंदणीकृत टपाल / स्पीड पोस्टने पाठवा आणि पावती जपा।",
            "साध्या कागदावर स्वतः पाठवणे — वकिलाच्या लेटरहेडला कितीतरी अधिक गांभीर्याने घेतले जाते।",
          ]}
        />
        <GuideP>
          नोंद: कायदेशीर नोटीस हा मसुदा-साहाय्य आहे, कायदेशीर सल्ला नाही. प्रत्यक्ष वादात पाठवण्यापूर्वी
          वकिलाकडून तपासून घ्या.
        </GuideP>
      </LangSection>
    </GuideArticle>
  );
}
