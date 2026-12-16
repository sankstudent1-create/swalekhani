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
  title: "Bonafide Certificate Application",
  description:
    "Apply for a bonafide certificate from your school or college: format, documents, a sample application, and mistakes to avoid — in English, Hindi, Marathi.",
  alternates: {
    canonical: "/guides/bonafide-certificate-application",
  },
  openGraph: {
    title: "Bonafide Certificate Application",
    description:
      "Apply for a bonafide certificate from your school or college — format, sample application, and checklist included.",
    url: "https://swalekhani.swinfosystems.tech/guides/bonafide-certificate-application",
    images: ["/og/school-letterpad.png"],
    type: "article",
  },
  twitter: {
    card: "summary_large_image",
    title: "Bonafide Certificate Application",
    description:
      "Bonafide certificate application format, sample, and common mistakes — in English, Hindi, and Marathi.",
    images: ["/og/school-letterpad.png"],
  },
};

const FAQS = [
  {
    q: "What is a bonafide certificate?",
    a: "A bonafide certificate is issued by a school or college confirming that a person is (or was) a genuine student of that institution, with their class/course, roll number, and period of study. It is commonly asked for passports, bank accounts, scholarships, and bus/train passes.",
  },
  {
    q: "Who should I address the application to?",
    a: "Address it to the Principal (for schools) or the Principal/Director/Registrar (for colleges). Submit it at the school/college office, or to your class teacher who forwards it.",
  },
  {
    q: "What documents are needed with the application?",
    a: "Usually a copy of your school/college ID card and the fee receipt, if the institution charges a fee. Some institutions also ask for the purpose — passport, scholarship, or bank account — to mention it on the certificate.",
  },
  {
    q: "How long does a bonafide certificate take?",
    a: "Most schools and colleges issue it in 2–7 working days. Apply a week before you need it, and collect it in person with your ID card.",
  },
];

export default function BonafideGuide() {
  return (
    <GuideArticle
      slug="bonafide-certificate-application"
      title="Bonafide Certificate Application"
      description="A bonafide certificate is one of the most-requested documents in Indian schools and colleges — for passports, bank accounts, scholarships, and travel passes. The application itself is short, but a missing roll number or a missing purpose is what delays it. Here is the exact format and a sample."
      faqs={FAQS}
    >
      <LangSection lang="en" label="English">
        <GuideH3>What to include</GuideH3>
        <GuideList
          items={[
            "Your full name, class/course, division/section, and roll number.",
            "Academic year and period of study (e.g. 2024–25, or 'since June 2023').",
            "The purpose — passport, bank account, scholarship, bus pass, or other.",
            "Your parent's name (for school students) and your contact number.",
            "A request for the certificate on the institution's letterhead with the principal's signature and seal.",
            "The date by which you need it.",
          ]}
        />
        <GuideH3>Sample application</GuideH3>
        <SampleBox>
          {`Date: 4 December 2026

To,
The Principal,
Example High School, Example Nagar

Subject: Application for bonafide certificate

Respected Sir/Madam,

I, Aarav Kumar, am a student of Class 10, Division A (Roll No. 23)
in your school for the academic year 2026–27.

I request you to kindly issue a bonafide certificate in my favour.
I need the certificate for applying for a passport. Kindly mention
my name, class, and period of study on the certificate.

I will collect the certificate from the school office on
10 December 2026. The prescribed fee, if any, will be paid.

Thanking you.

Yours obediently,
Aarav Kumar
Class 10, Division A, Roll No. 23
Mobile: 98XXX XXXXX`}
        </SampleBox>
        <GuideH3>Common mistakes</GuideH3>
        <GuideBullets
          items={[
            "Missing roll number or class — the office cannot identify the student.",
            "No purpose stated — the certificate wording depends on why you need it.",
            "Applying the day you need it — most institutions take 2–7 working days.",
            "Forgetting the fee — some schools charge a small fee; attach the receipt.",
          ]}
        />
      </LangSection>

      <LangSection lang="hi" label="हिन्दी">
        <GuideH3>क्या-क्या लिखें</GuideH3>
        <GuideList
          items={[
            "आपका पूरा नाम, कक्षा/पाठ्यक्रम, विभाग/अनुभाग और अनुक्रमांक।",
            "शैक्षणिक वर्ष व अध्ययन अवधि (जैसे 2024–25, या “जून 2023 से”)।",
            "उद्देश्य — पासपोर्ट, बैंक खाता, छात्रवृत्ति, बस पास या अन्य।",
            "अभिभावक का नाम (स्कूली विद्यार्थियों के लिए) और आपका संपर्क नंबर।",
            "संस्थान के लेटरहेड पर प्रधानाचार्य के हस्ताक्षर व मुहर सहित प्रमाणपत्र जारी करने का अनुरोध।",
            "कब तक चाहिए, यह स्पष्ट लिखें।",
          ]}
        />
        <GuideH3>नमूना आवेदन</GuideH3>
        <SampleBox>
          {`दिनांक: 4 दिसंबर 2026

सेवा में,
प्रधानाचार्य,
श्री शिवाजी हाई स्कूल, बीड

विषय: बोनाफाइड प्रमाणपत्र हेतु आवेदन

महोदय/महोदया,

मैं, आरव वानवे, शैक्षणिक वर्ष 2026–27 में आपके विद्यालय में
कक्षा 10, विभाग A (अनुक्रमांक 23) का विद्यार्थी हूँ।

आपसे अनुरोध है कि कृपया मेरे पक्ष में बोनाफाइड प्रमाणपत्र जारी
करें। मुझे यह प्रमाणपत्र पासपोर्ट हेतु आवेदन के लिए चाहिए।
कृपया प्रमाणपत्र पर मेरा नाम, कक्षा और अध्ययन अवधि दर्शाएँ।

मैं प्रमाणपत्र 10 दिसंबर 2026 को विद्यालय कार्यालय से प्राप्त
कर लूँगा। निर्धारित शुल्क, यदि कोई हो, अदा कर दिया जाएगा।

धन्यवाद।

आपका आज्ञाकारी,
आरव वानवे
कक्षा 10, विभाग A, अनुक्रमांक 23
मोबाइल: 98XXX XXXXX`}
        </SampleBox>
        <GuideH3>सामान्य गलतियाँ</GuideH3>
        <GuideBullets
          items={[
            "अनुक्रमांक या कक्षा न लिखना — कार्यालय विद्यार्थी की पहचान ही नहीं कर पाता।",
            "उद्देश्य न लिखना — प्रमाणपत्र का मजमून इस बात पर निर्भर करता है कि वह किस लिए चाहिए।",
            "जिस दिन चाहिए उसी दिन आवेदन — अधिकांश संस्थानों को 2–7 कार्य दिवस लगते हैं।",
            "शुल्क भूल जाना — कुछ विद्यालय छोटा शुल्क लेते हैं; रसीद संलग्न करें।",
          ]}
        />
      </LangSection>

      <LangSection lang="mr" label="मराठी">
        <GuideH3>काय लिहावे</GuideH3>
        <GuideList
          items={[
            "आपले पूर्ण नाव, इयत्ता/अभ्यासक्रम, तुकडी/विभाग आणि हजेरी क्रमांक।",
            "शैक्षणिक वर्ष व अध्ययनाचा कालावधी (उदा. 2024–25, किंवा “जून 2023 पासून”)।",
            "उद्देश — पासपोर्ट, बँक खाते, शिष्यवृत्ती, बस पास किंवा इतर।",
            "पालकांचे नाव (शालेय विद्यार्थ्यांसाठी) आणि आपला संपर्क क्रमांक।",
            "संस्थेच्या लेटरहेडवर प्राचार्यांच्या स्वाक्षरी व शिक्क्यासह प्रमाणपत्र देण्याची विनंती।",
            "केव्हा हवे आहे, हे स्पष्ट लिहा।",
          ]}
        />
        <GuideH3>नमुना अर्ज</GuideH3>
        <SampleBox>
          {`दिनांक: 4 डिसेंबर 2026

प्रति,
प्राचार्य,
श्री शिवाजी हायस्कूल, बीड

विषय: बोनाफाईड प्रमाणपत्र मिळण्याबाबत अर्ज

महोदय/महोदया,

मी, आरव वानवे, शैक्षणिक वर्ष 2026–27 मध्ये आपल्या शाळेत
इयत्ता 10, तुकडी A (हजेरी क्र. 23) चा विद्यार्थी आहे।

कृपया माझ्या नावे बोनाफाईड प्रमाणपत्र द्यावे, ही विनंती.
मला हे प्रमाणपत्र पासपोर्टसाठी अर्ज करण्याकरिता हवे आहे.
कृपया प्रमाणपत्रावर माझे नाव, इयत्ता आणि अध्ययनाचा कालावधी
नमूद करावा।

मी प्रमाणपत्र 10 डिसेंबर 2026 रोजी शाळा कार्यालयातून घेईन.
विहित शुल्क असल्यास ते भरले जाईल.

धन्यवाद.

आपला आज्ञाधारक,
आरव वानवे
इयत्ता 10, तुकडी A, हजेरी क्र. 23
मोबाईल: 98XXX XXXXX`}
        </SampleBox>
        <GuideH3>सामान्य चुका</GuideH3>
        <GuideBullets
          items={[
            "हजेरी क्रमांक किंवा इयत्ता न लिहिणे — कार्यालय विद्यार्थ्याची ओळख पटवू शकत नाही।",
            "उद्देश न लिहिणे — प्रमाणपत्राचा मजकूर ते कशासाठी हवे आहे यावर अवलंबून असतो।",
            "ज्या दिवशी हवे आहे त्याच दिवशी अर्ज करणे — बहुतेक संस्थांना 2–7 कामाचे दिवस लागतात।",
            "शुल्क विसरणे — काही शाळा छोटे शुल्क घेतात; पावती जोडा।",
          ]}
        />
        <GuideP>
          टीप: बोनाफाईड प्रमाणपत्र नेहमी शाळेच्या/महाविद्यालयाच्या लेटरहेडवरच घ्यावे — Swalekhani
          वरील स्कूल लेटरहेड टेम्पलेटवर ते कसे दिसते ते पाहा.
        </GuideP>
      </LangSection>
    </GuideArticle>
  );
}
