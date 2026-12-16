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
  title: "Bank Letter Format & Writing Guide",
  description:
    "Bank letter format for statements, cheque book, address change, and loan requests — structure, sample, and mistakes to avoid, in English, Hindi, and Marathi.",
  alternates: {
    canonical: "/guides/bank-letter-format",
  },
  openGraph: {
    title: "Bank Letter Format & Writing Guide",
    description:
      "The standard bank letter format — structure, sample outline, and mistakes to avoid — with a free drafting tool.",
    url: "https://swalekhani.swinfosystems.tech/guides/bank-letter-format",
    images: ["/og/company-letterpad.png"],
    type: "article",
  },
  twitter: {
    card: "summary_large_image",
    title: "Bank Letter Format & Writing Guide",
    description:
      "Bank letter format, sample outline, and common mistakes — in English, Hindi, and Marathi.",
    images: ["/og/company-letterpad.png"],
  },
};

const FAQS = [
  {
    q: "What details must every bank letter include?",
    a: "Your full name, account number, account type (savings/current), branch name, registered mobile number, and a clear subject line. Without the account number, the bank cannot act on the letter.",
  },
  {
    q: "Do I need to visit the branch for every bank letter?",
    a: "No. Many requests — statement, cheque book, address change — can be raised through net banking or the bank's app. A written letter is still needed for account closure, adding a nominee, and formal complaints.",
  },
  {
    q: "Should a bank letter be signed?",
    a: "Yes. Sign exactly as per the bank's records. For joint accounts, all holders usually need to sign, and the bank may ask for ID proof along with the letter.",
  },
  {
    q: "How do I write a bank letter for a lost passbook or ATM card?",
    a: "State the account number, when you noticed the loss, and ask the bank to block the card or issue a duplicate passbook. Mention the date and keep a stamped acknowledgement copy.",
  },
];

export default function BankLetterGuide() {
  return (
    <GuideArticle
      slug="bank-letter-format"
      title="Bank Letter Format & Writing Guide"
      description="Banks run on paperwork. Whether you need an account statement, a new cheque book, an address change, or a duplicate passbook, a short letter with the right details gets it done in one visit. This guide gives the standard format banks expect, a sample, and the mistakes that send people back to the queue."
      faqs={FAQS}
    >
      <LangSection lang="en" label="English">
        <GuideH3>Standard format</GuideH3>
        <GuideList
          items={[
            "Your name and address, then the date.",
            "Branch manager's designation and branch address — 'To, The Branch Manager, State Bank of India, [Branch]'.",
            "Subject — one line, e.g. 'Subject: Request for account statement (Jan–Nov 2026)'.",
            "Account details in the first line — account number, account type, and CIF/customer ID if you know it.",
            "The request — exactly what you want, and for which period or purpose.",
            "Your registered mobile number and email for follow-up.",
            "Signature exactly as per bank records, with your name and date below it.",
            "Enclosures — copy of passbook, ID proof, or old cheque book, if the bank asks.",
          ]}
        />
        <GuideH3>Sample outline</GuideH3>
        <SampleBox>
          {`Date: 4 December 2026

To,
The Branch Manager,
State Bank of India, Example Nagar Branch

Subject: Request for account statement — January to November 2026

Respected Sir/Madam,

I, Ramesh Kumar, hold Savings Bank Account No. 12345678901
with your branch. I request you to kindly issue my account
statement for the period 1 January 2026 to 30 November 2026.

The statement is required for my income tax return filing.
Kindly issue it at the earliest and inform me on my registered
mobile number 98XXX XXXXX.

Thanking you.

Yours faithfully,
[Signature]
Ramesh Kumar
Savings A/c No. 12345678901
Mobile: 98XXX XXXXX`}
        </SampleBox>
        <GuideH3>Common mistakes</GuideH3>
        <GuideBullets
          items={[
            "Missing account number — the single most common reason a letter is returned.",
            "No subject line — the clerk has to read the whole letter to route it.",
            "Wrong signature — a signature that does not match bank records means a second visit.",
            "No acknowledgement — always get the bank's receiving stamp and date on your copy.",
            "Vague period — 'old statement' means nothing; give exact from–to dates.",
          ]}
        />
      </LangSection>

      <LangSection lang="hi" label="हिन्दी">
        <GuideH3>मानक प्रारूप</GuideH3>
        <GuideList
          items={[
            "आपका नाम व पता, फिर दिनांक।",
            "शाखा प्रबंधक का पद व शाखा का पता — “सेवा में, शाखा प्रबंधक, भारतीय स्टेट बैंक, [शाखा]”।",
            "विषय — एक पंक्ति, जैसे “विषय: खाता विवरण हेतु अनुरोध (जनवरी–नवंबर 2026)”।",
            "पहली पंक्ति में खाता विवरण — खाता संख्या, खाते का प्रकार और CIF/ग्राहक ID (यदि ज्ञात हो)।",
            "अनुरोध — आपको क्या चाहिए और किस अवधि या उद्देश्य के लिए।",
            "संपर्क हेतु आपका पंजीकृत मोबाइल नंबर व ईमेल।",
            "बैंक के रिकॉर्ड के अनुसार हस्ताक्षर, नीचे नाम व दिनांक।",
            "संलग्नक — पासबुक की प्रति, पहचान प्रमाण, या पुरानी चेक बुक, यदि बैंक माँगे।",
          ]}
        />
        <GuideH3>नमूना रूपरेखा</GuideH3>
        <SampleBox>
          {`दिनांक: 4 दिसंबर 2026

सेवा में,
शाखा प्रबंधक,
भारतीय स्टेट बैंक, गंगामसला शाखा

विषय: खाता विवरण हेतु अनुरोध — जनवरी से नवंबर 2026

महोदय/महोदया,

मैं, संकेत वानवे, आपकी शाखा में बचत बैंक खाता सं. 12345678901
का धारक हूँ। आपसे अनुरोध है कि कृपया 1 जनवरी 2026 से 30 नवंबर
2026 की अवधि का मेरा खाता विवरण जारी करें।

यह विवरण मुझे आयकर विवरणी भरने हेतु चाहिए। कृपया इसे शीघ्र
जारी करें और मेरे पंजीकृत मोबाइल नंबर 98XXX XXXXX पर सूचित करें।

धन्यवाद।

भवदीय,
[हस्ताक्षर]
संकेत वानवे
बचत खाता सं. 12345678901
मोबाइल: 98XXX XXXXX`}
        </SampleBox>
        <GuideH3>सामान्य गलतियाँ</GuideH3>
        <GuideBullets
          items={[
            "खाता संख्या न लिखना — पत्र लौटने का सबसे आम कारण।",
            "विषय पंक्ति न होना — क्लर्क को पत्र भेजने से पहले पूरा पत्र पढ़ना पड़ता है।",
            "गलत हस्ताक्षर — बैंक रिकॉर्ड से मेल न खाने वाले हस्ताक्षर का अर्थ है दूसरी बार आना।",
            "प्राप्ति की मुहर न लेना — अपनी प्रति पर बैंक की प्राप्ति-मुहर व तारीख़ हमेशा लें।",
            "अस्पष्ट अवधि — “पुराना विवरण” का कोई अर्थ नहीं; सटीक तारीखें दें।",
          ]}
        />
      </LangSection>

      <LangSection lang="mr" label="मराठी">
        <GuideH3>मानक स्वरूप</GuideH3>
        <GuideList
          items={[
            "आपले नाव व पत्ता, त्यानंतर दिनांक।",
            "शाखा व्यवस्थापकाचे पद व शाखेचा पत्ता — “प्रति, शाखा व्यवस्थापक, स्टेट बँक ऑफ इंडिया, [शाखा]”।",
            "विषय — एका ओळीत, उदा. “विषय: खाते उतारा मिळण्याबाबत विनंती (जानेवारी–नोव्हेंबर 2026)”।",
            "पहिल्याच ओळीत खात्याचा तपशील — खाते क्रमांक, खात्याचा प्रकार आणि CIF/ग्राहक क्रमांक (माहीत असल्यास)।",
            "विनंती — आपल्याला नेमके काय हवे आहे आणि कोणत्या कालावधीसाठी।",
            "संपर्कासाठी आपला नोंदणीकृत मोबाईल क्रमांक व ईमेल।",
            "बँकेच्या नोंदीनुसार स्वाक्षरी, खाली नाव व दिनांक।",
            "संलग्नके — पासबुकची प्रत, ओळखपत्र किंवा जुने चेकबुक, बँकेने मागितल्यास।",
          ]}
        />
        <GuideH3>नमुना आराखडा</GuideH3>
        <SampleBox>
          {`दिनांक: 4 डिसेंबर 2026

प्रति,
शाखा व्यवस्थापक,
स्टेट बँक ऑफ इंडिया, गंगामसला शाखा

विषय: खाते उतारा मिळण्याबाबत विनंती — जानेवारी ते नोव्हेंबर 2026

महोदय/महोदया,

मी, संकेत वानवे, आपल्या शाखेत बचत बँक खाते क्र. 12345678901
चा धारक आहे. कृपया 1 जानेवारी 2026 ते 30 नोव्हेंबर 2026 या
कालावधीचा माझा खाते उतारा द्यावा, ही विनंती।

हा उतारा मला आयकर विवरणपत्र भरण्यासाठी हवा आहे. कृपया तो
लवकरात लवकर द्यावा व माझ्या नोंदणीकृत मोबाईल क्रमांक 98XXX XXXXX
वर कळवावे.

धन्यवाद.

आपला विश्वासू,
[स्वाक्षरी]
संकेत वानवे
बचत खाते क्र. 12345678901
मोबाईल: 98XXX XXXXX`}
        </SampleBox>
        <GuideH3>सामान्य चुका</GuideH3>
        <GuideBullets
          items={[
            "खाते क्रमांक न लिहिणे — पत्र परत येण्याचे सर्वांत सामान्य कारण।",
            "विषय ओळ नसणे — पत्र कोणाकडे पाठवायचे हे ठरवण्यासाठी लिपिकाला संपूर्ण पत्र वाचावे लागते।",
            "चुकीची स्वाक्षरी — बँकेच्या नोंदीशी न जुळणारी स्वाक्षरी म्हणजे दुसरी भेट।",
            "पोच मुहर न घेणे — आपल्या प्रतीवर बँकेची पोच-मुहर व तारीख नेहमी घ्या।",
            "अस्पष्ट कालावधी — “जुना उतारा” याला काही अर्थ नाही; अचूक तारखा द्या।",
          ]}
        />
        <GuideP>
          टीप: खाते बंद करणे, नामनिर्देशन (nominee) जोडणे आणि औपचारिक तक्रारींसाठी लेखी पत्र
          अजूनही आवश्यक असते — ते Swalekhani च्या लेटरपॅड जनरेटरमध्ये तयार करा.
        </GuideP>
      </LangSection>
    </GuideArticle>
  );
}
