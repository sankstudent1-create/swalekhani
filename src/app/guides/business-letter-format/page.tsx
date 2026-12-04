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
  title: "Business Letter Format & Writing Guide",
  description:
    "Business letter format with structure, a sample outline, and common mistakes. Write professional company letters — in English, Hindi, and Marathi.",
  alternates: {
    canonical: "/guides/business-letter-format",
  },
  openGraph: {
    title: "Business Letter Format & Writing Guide",
    description:
      "The standard business letter format — structure, sample outline, and mistakes to avoid — with a free letterpad generator.",
    url: "https://swalekhani.swinfosystems.tech/guides/business-letter-format",
    images: ["/og/company-letterpad.png"],
    type: "article",
  },
  twitter: {
    card: "summary_large_image",
    title: "Business Letter Format & Writing Guide",
    description:
      "Standard business letter format, sample outline, and common mistakes — in English, Hindi, and Marathi.",
    images: ["/og/company-letterpad.png"],
  },
};

const FAQS = [
  {
    q: "What is the standard business letter format in India?",
    a: "Sender's address, date, receiver's name and address, subject line, salutation (Dear Sir/Madam), a short introduction, 2–3 body paragraphs, a clear closing line, complimentary close (Yours faithfully / Yours sincerely), signature, name, designation, and enclosures if any.",
  },
  {
    q: "Should a business letter have a subject line?",
    a: "Yes. A one-line subject (starting with 'Subject:' or 'Sub:') tells the reader what the letter is about before they read a word. Keep it under 10 words.",
  },
  {
    q: "What is the difference between 'Yours faithfully' and 'Yours sincerely'?",
    a: "Use 'Yours faithfully' when you addressed the letter to 'Dear Sir/Madam' (you don't know the name). Use 'Yours sincerely' when you used the person's name, e.g. 'Dear Ms Sharma'.",
  },
  {
    q: "How long should a business letter be?",
    a: "One page is ideal. State the purpose in the first paragraph, give facts or a request in the middle, and end with exactly what you want the reader to do and by when.",
  },
  {
    q: "Can I write a business letter in Hindi or Marathi?",
    a: "Yes — for government offices, local vendors, and regional clients, Hindi or Marathi is often better received. Keep the same structure; only the language changes. Swalekhani's letterpad supports both.",
  },
];

export default function BusinessLetterFormatGuide() {
  return (
    <GuideArticle
      slug="business-letter-format"
      title="Business Letter Format & Writing Guide"
      description="A business letter is still the most trusted way to make a formal request, lodge a complaint, or confirm a deal. This guide gives you the standard format used by Indian companies, a sample outline you can copy, and the mistakes that make letters get ignored."
      faqs={FAQS}
    >
      <LangSection lang="en" label="English">
        <GuideH3>Standard format</GuideH3>
        <GuideList
          items={[
            <>
              <strong>Sender&apos;s address</strong> — your company letterhead (name, address, phone,
              email, GSTIN/CIN if applicable).
            </>,
            <>
              <strong>Date</strong> — full date, e.g. 4 December 2026.
            </>,
            <>
              <strong>Reference number</strong> (optional) — e.g. Ref: SW/2026/114.
            </>,
            <>
              <strong>Receiver&apos;s address</strong> — name, designation, company, address.
            </>,
            <>
              <strong>Subject</strong> — one line, e.g. &ldquo;Subject: Request for quotation for 500
              units&rdquo;.
            </>,
            <>
              <strong>Salutation</strong> — Dear Sir/Madam, or Dear Mr/Ms [Name].
            </>,
            <>
              <strong>Body</strong> — paragraph 1: purpose; paragraph 2: facts or details; paragraph
              3: what you want them to do, and by when.
            </>,
            <>
              <strong>Closing</strong> — &ldquo;We look forward to your reply&rdquo;, then Yours
              faithfully/sincerely, signature, name, designation.
            </>,
            <>
              <strong>Enclosures</strong> — &ldquo;Encl: (1) Quotation (2) Catalogue&rdquo;, if any.
            </>,
          ]}
        />
        <GuideH3>Sample outline</GuideH3>
        <SampleBox>
          {`[Your Company Letterhead]

Date: 4 December 2026
Ref: ABC/2026/114

To,
The Purchase Manager,
XYZ Traders, Mumbai

Subject: Request for quotation — 500 units of A4 copier paper

Dear Sir,

We write to request a quotation for 500 reams of A4 copier paper
(75 GSM) for our office use. Please share your best bulk rate,
delivery time, and payment terms by 10 December 2026.

We look forward to your reply.

Yours faithfully,
[Signature]
Amit Verma
Purchase Officer, ABC Enterprises
Encl: Nil`}
        </SampleBox>
        <GuideH3>Common mistakes</GuideH3>
        <GuideBullets
          items={[
            "No subject line — the reader has to guess what the letter is about.",
            "A vague ask — 'please do the needful' without saying what, or by when.",
            "Too long — three pages when one paragraph would do.",
            "Wrong close — 'Yours sincerely' with 'Dear Sir' (use 'faithfully' instead).",
            "Missing contact details — the reader cannot reply without hunting for your number.",
          ]}
        />
      </LangSection>

      <LangSection lang="hi" label="हिन्दी">
        <GuideH3>मानक प्रारूप</GuideH3>
        <GuideList
          items={[
            "प्रेषक का पता — कंपनी के लेटरहेड पर नाम, पता, फ़ोन, ईमेल, GSTIN/CIN (यदि लागू हो)।",
            "दिनांक — पूरी तारीख, जैसे 4 दिसंबर 2026।",
            "संदर्भ संख्या (यदि हो) — जैसे संदर्भ: SW/2026/114।",
            "प्राप्तकर्ता का पता — नाम, पद, कंपनी, पता।",
            "विषय — एक पंक्ति में, जैसे “विषय: 500 यूनिट के लिए दर-सूची हेतु अनुरोध”।",
            "संबोधन — महोदय/महोदया, या प्रिय श्री/श्रीमती [नाम]।",
            "मुख्य भाग — पहला अनुच्छेद: उद्देश्य; दूसरा: तथ्य; तीसरा: आप क्या चाहते हैं और कब तक।",
            "समापन — “आपके उत्तर की प्रतीक्षा रहेगी”, फिर भवदीय, हस्ताक्षर, नाम, पद।",
            "संलग्नक — यदि कोई दस्तावेज़ साथ भेज रहे हों तो सूची दें।",
          ]}
        />
        <GuideH3>नमूना रूपरेखा</GuideH3>
        <SampleBox>
          {`[आपका कंपनी लेटरहेड]

दिनांक: 4 दिसंबर 2026
संदर्भ: ABC/2026/114

सेवा में,
क्रय प्रबंधक,
XYZ ट्रेडर्स, मुंबई

विषय: 500 यूनिट A4 कॉपियर पेपर की दर-सूची हेतु अनुरोध

महोदय,

हम अपने कार्यालय हेतु 500 रिम A4 कॉपियर पेपर (75 GSM) की
दर-सूची का अनुरोध करते हैं। कृपया अपनी सर्वोत्तम थोक दर,
वितरण समय और भुगतान शर्तें 10 दिसंबर 2026 तक भेजें।

आपके उत्तर की प्रतीक्षा रहेगी।

भवदीय,
[हस्ताक्षर]
अमित वर्मा
क्रय अधिकारी, ABC एंटरप्राइज़ेज़`}
        </SampleBox>
        <GuideH3>सामान्य गलतियाँ</GuideH3>
        <GuideBullets
          items={[
            "विषय पंक्ति न लिखना — पाठक को समझ ही नहीं आता पत्र किस बारे में है।",
            "अस्पष्ट माँग — क्या चाहिए और कब तक, यह बताए बिना “कृपया आवश्यक कार्यवाही करें” लिखना।",
            "बहुत लंबा पत्र — एक अनुच्छेद में कही जा सकने वाली बात तीन पन्नों में लिखना।",
            "गलत समापन — “महोदय” के साथ “भवदीय” ही लिखें, “सादर” नहीं।",
            "संपर्क विवरण न देना — पाठक उत्तर देने के लिए आपका नंबर ढूँढता रह जाए।",
          ]}
        />
      </LangSection>

      <LangSection lang="mr" label="मराठी">
        <GuideH3>मानक स्वरूप</GuideH3>
        <GuideList
          items={[
            "पाठवणाऱ्याचा पत्ता — कंपनीच्या लेटरहेडवर नाव, पत्ता, फोन, ईमेल, GSTIN/CIN (लागू असल्यास)।",
            "दिनांक — पूर्ण तारीख, उदा. 4 डिसेंबर 2026।",
            "संदर्भ क्रमांक (असल्यास) — उदा. संदर्भ: SW/2026/114।",
            "प्राप्तकर्त्याचा पत्ता — नाव, पद, कंपनी, पत्ता।",
            "विषय — एका ओळीत, उदा. “विषय: 500 युनिट्सच्या दरपत्रकाबाबत विनंती”।",
            "संबोधन — महोदय/महोदया, किंवा प्रिय श्री/श्रीमती [नाव]।",
            "मुख्य भाग — पहिला परिच्छेद: उद्देश; दुसरा: तपशील; तिसरा: आपल्याला काय हवे आहे आणि केव्हा।",
            "समारोप — “आपल्या उत्तराची प्रतीक्षा राहील”, त्यानंतर आपला विश्वासू, स्वाक्षरी, नाव, पद।",
            "संलग्नके — सोबत कागदपत्रे पाठवत असल्यास यादी द्या।",
          ]}
        />
        <GuideH3>नमुना आराखडा</GuideH3>
        <SampleBox>
          {`[आपले कंपनी लेटरहेड]

दिनांक: 4 डिसेंबर 2026
संदर्भ: ABC/2026/114

प्रति,
खरेदी व्यवस्थापक,
XYZ ट्रेडर्स, मुंबई

विषय: 500 युनिट A4 कॉपियर पेपरच्या दरपत्रकाबाबत विनंती

महोदय,

आमच्या कार्यालयासाठी 500 रिम A4 कॉपियर पेपर (75 GSM) चे
दरपत्रक मिळावे, ही विनंती. कृपया आपला सर्वोत्तम घाऊक दर,
वितरण वेळ आणि पैसे भरण्याच्या अटी 10 डिसेंबर 2026 पर्यंत कळवाव्यात.

आपल्या उत्तराची प्रतीक्षा राहील.

आपला विश्वासू,
[स्वाक्षरी]
अमित वर्मा
खरेदी अधिकारी, ABC एंटरप्रायझेस`}
        </SampleBox>
        <GuideH3>सामान्य चुका</GuideH3>
        <GuideBullets
          items={[
            "विषय ओळ न लिहिणे — पत्र कशाबद्दल आहे हेच वाचकाला कळत नाही।",
            "अस्पष्ट मागणी — काय हवे आहे आणि केव्हा, हे न सांगता “कृपया योग्य ती कार्यवाही करावी” असे लिहिणे।",
            "खूप लांब पत्र — एका परिच्छेदात सांगता येणारी गोष्ट तीन पानांत लिहिणे।",
            "चुकीचा समारोप — “महोदय” सोबत “आपला विश्वासू” लिहावे।",
            "संपर्क तपशील न देणे — उत्तर देण्यासाठी वाचकाला आपला क्रमांक शोधावा लागतो।",
          ]}
        />
        <GuideP>
          टीप: कंपनीचे लेटरहेड तयार करण्यासाठी Swalekhani वरील कंपनी लेटरहेड टेम्पलेट वापरा आणि
          पत्र लेटरपॅड जनरेटरमध्ये लिहून A4 PDF म्हणून निर्यात करा.
        </GuideP>
      </LangSection>
    </GuideArticle>
  );
}
