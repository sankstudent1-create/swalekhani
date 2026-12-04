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
  title: "Experience Letter Request Format",
  description:
    "Request an experience letter from your employer: correct format, what it must mention, a sample letter, and mistakes to avoid — in English, Hindi, and Marathi.",
  alternates: {
    canonical: "/guides/experience-letter-request",
  },
  openGraph: {
    title: "Experience Letter Request Format",
    description:
      "Request an experience letter from your employer with the right format — sample letter and checklist included.",
    url: "https://swalekhani.swinfosystems.tech/guides/experience-letter-request",
    images: ["/og/company-letterpad.png"],
    type: "article",
  },
  twitter: {
    card: "summary_large_image",
    title: "Experience Letter Request Format",
    description:
      "Experience letter request format, sample letter, and common mistakes — in English, Hindi, and Marathi.",
    images: ["/og/company-letterpad.png"],
  },
};

const FAQS = [
  {
    q: "What is an experience letter?",
    a: "An experience letter is issued by an employer when you leave a job. It confirms your designation, department, dates of employment, and usually a line about your conduct and work. New employers ask for it during background verification.",
  },
  {
    q: "When should I request an experience letter?",
    a: "Request it in writing in your last week, or along with your resignation. Most companies issue it on or after your last working day, once dues are settled.",
  },
  {
    q: "What should an experience letter mention?",
    a: "Full name, designation(s), department, date of joining, last working day, and a short line on conduct and performance. It must be on company letterhead with an authorised signature and seal.",
  },
  {
    q: "What if my employer refuses to give an experience letter?",
    a: "First, request it in writing by email or letter so there is a record. If the company still refuses, your appointment letter, payslips, and relieving letter together usually satisfy a new employer's verification.",
  },
];

export default function ExperienceLetterGuide() {
  return (
    <GuideArticle
      slug="experience-letter-request"
      title="Experience Letter Request Format"
      description="Your next employer will almost certainly ask for an experience letter from your last job. Most people ask for it verbally on their last day — and then wait weeks. A short written request, sent at the right time, gets it issued faster. Here is the format and a sample."
      faqs={FAQS}
    >
      <LangSection lang="en" label="English">
        <GuideH3>What to include</GuideH3>
        <GuideList
          items={[
            "Your full name, employee ID, designation, and department.",
            "Date of joining and last working day (or resignation date).",
            "A clear request for the experience letter on company letterhead.",
            "Ask for designation, tenure, and a conduct/performance line to be mentioned.",
            "Your personal email and phone number, so HR can send a soft copy.",
            "A polite deadline — e.g. 'on or before my last working day'.",
          ]}
        />
        <GuideH3>Sample letter</GuideH3>
        <SampleBox>
          {`Date: 4 December 2026

To,
The Human Resources Manager,
ABC Enterprises Pvt. Ltd., Mumbai

Subject: Request for experience letter

Respected Sir/Madam,

I, Rohan Patil (Employee ID: ABC-1042), joined ABC Enterprises as
Accounts Executive on 12 March 2023, and my last working day is
31 December 2026.

I request you to kindly issue my experience letter on the company
letterhead, mentioning my designation, department, and period of
employment, along with the authorised signature and office seal.

Kindly send a soft copy to rohan.patil@example.com and hand over
the original on my last working day. I will collect it from the
HR office.

Thanking you for your support during my tenure.

Yours faithfully,
Rohan Patil
Accounts Executive, Finance Department
Employee ID: ABC-1042 | Mobile: 98XXX XXXXX`}
        </SampleBox>
        <GuideH3>Common mistakes</GuideH3>
        <GuideBullets
          items={[
            "Asking only verbally — with no written record, the request is easy to forget.",
            "Asking after leaving — HR is slower once you are no longer on the rolls.",
            "Not giving a personal email — the soft copy has nowhere to go.",
            "Accepting a letter without dates — a letter without tenure is useless for verification.",
          ]}
        />
      </LangSection>

      <LangSection lang="hi" label="हिन्दी">
        <GuideH3>क्या-क्या लिखें</GuideH3>
        <GuideList
          items={[
            "आपका पूरा नाम, कर्मचारी संख्या, पद और विभाग।",
            "नियुक्ति की तारीख और अंतिम कार्य दिवस (या इस्तीफ़े की तारीख)।",
            "कंपनी के लेटरहेड पर अनुभव प्रमाणपत्र जारी करने का स्पष्ट अनुरोध।",
            "पद, कार्यकाल और आचरण/प्रदर्शन संबंधी पंक्ति लिखने का अनुरोध।",
            "अपना व्यक्तिगत ईमेल व फ़ोन नंबर, ताकि मानव संसाधन विभाग सॉफ्ट कॉपी भेज सके।",
            "विनम्र समय-सीमा — जैसे “मेरे अंतिम कार्य दिवस तक”।",
          ]}
        />
        <GuideH3>नमूना पत्र</GuideH3>
        <SampleBox>
          {`दिनांक: 4 दिसंबर 2026

सेवा में,
मानव संसाधन प्रबंधक,
ABC एंटरप्राइज़ेज़ प्रा. लि., मुंबई

विषय: अनुभव प्रमाणपत्र हेतु अनुरोध

महोदय/महोदया,

मैं, रोहन पाटिल (कर्मचारी सं.: ABC-1042), 12 मार्च 2023 को ABC
एंटरप्राइज़ेज़ में लेखा कार्यकारी के पद पर नियुक्त हुआ था और
मेरा अंतिम कार्य दिवस 31 दिसंबर 2026 है।

आपसे अनुरोध है कि कृपया मेरा अनुभव प्रमाणपत्र कंपनी के लेटरहेड
पर जारी करें, जिसमें मेरा पद, विभाग और कार्य अवधि दर्शाई गई हो,
और उस पर अधिकृत हस्ताक्षर व कार्यालय की मुहर लगी हो।

कृपया इसकी सॉफ्ट कॉपी rohan.patil@example.com पर भेजें और मूल प्रति
मेरे अंतिम कार्य दिवस को सौंपें। मैं इसे मानव संसाधन कार्यालय से
प्राप्त कर लूँगा।

मेरे कार्यकाल के दौरान आपके सहयोग के लिए धन्यवाद।

भवदीय,
रोहन पाटिल
लेखा कार्यकारी, वित्त विभाग
कर्मचारी सं.: ABC-1042 | मोबाइल: 98XXX XXXXX`}
        </SampleBox>
        <GuideH3>सामान्य गलतियाँ</GuideH3>
        <GuideBullets
          items={[
            "केवल मौखिक अनुरोध — लिखित रिकॉर्ड न होने पर अनुरोध भुलाया जाना आसान है।",
            "नौकरी छोड़ने के बाद माँगना — रोल से हटने के बाद मानव संसाधन विभाग धीमा पड़ जाता है।",
            "व्यक्तिगत ईमेल न देना — सॉफ्ट कॉपी भेजने का कोई पता ही नहीं रहता।",
            "बिना तारीख वाला पत्र स्वीकार करना — कार्यकाल बिना लिखा पत्र सत्यापन के लिए बेकार है।",
          ]}
        />
      </LangSection>

      <LangSection lang="mr" label="मराठी">
        <GuideH3>काय लिहावे</GuideH3>
        <GuideList
          items={[
            "आपले पूर्ण नाव, कर्मचारी क्रमांक, पद आणि विभाग।",
            "नियुक्तीची तारीख आणि शेवटचा कामाचा दिवस (किंवा राजीनाम्याची तारीख)।",
            "कंपनीच्या लेटरहेडवर अनुभव प्रमाणपत्र देण्याची स्पष्ट विनंती।",
            "पद, कार्यकाळ आणि वर्तन/कामगिरी याबद्दलची ओळ लिहिण्याची विनंती।",
            "आपला वैयक्तिक ईमेल व फोन क्रमांक, जेणेकरून सॉफ्ट कॉपी पाठवता येईल।",
            "विनम्र मुदत — उदा. “माझ्या शेवटच्या कामाच्या दिवसापर्यंत”।",
          ]}
        />
        <GuideH3>नमुना पत्र</GuideH3>
        <SampleBox>
          {`दिनांक: 4 डिसेंबर 2026

प्रति,
मानव संसाधन व्यवस्थापक,
ABC एंटरप्रायझेस प्रा. लि., मुंबई

विषय: अनुभव प्रमाणपत्र मिळण्याबाबत विनंती

महोदय/महोदया,

मी, रोहन पाटील (कर्मचारी क्र.: ABC-1042), 12 मार्च 2023 रोजी ABC
एंटरप्रायझेसमध्ये लेखा कार्यकारी या पदावर रुजू झालो होतो आणि
माझा शेवटचा कामाचा दिवस 31 डिसेंबर 2026 आहे।

कृपया माझे अनुभव प्रमाणपत्र कंपनीच्या लेटरहेडवर द्यावे, ज्यात
माझे पद, विभाग आणि कामाचा कालावधी नमूद असावा, तसेच त्यावर अधिकृत
स्वाक्षरी व कार्यालयाचा शिक्का असावा, ही विनंती।

कृपया त्याची सॉफ्ट कॉपी rohan.patil@example.com वर पाठवावी आणि
मूळ प्रत माझ्या शेवटच्या कामाच्या दिवशी द्यावी. मी ती मानव संसाधन
कार्यालयातून घेईन.

माझ्या कार्यकाळातील सहकार्याबद्दल धन्यवाद.

आपला विश्वासू,
रोहन पाटील
लेखा कार्यकारी, वित्त विभाग
कर्मचारी क्र.: ABC-1042 | मोबाईल: 98XXX XXXXX`}
        </SampleBox>
        <GuideH3>सामान्य चुका</GuideH3>
        <GuideBullets
          items={[
            "फक्त तोंडी विनंती — लेखी नोंद नसल्यास विनंती विसरणे सोपे जाते।",
            "नोकरी सोडल्यानंतर मागणे — नाव यादीतून गेल्यावर प्रक्रिया मंदावते।",
            "वैयक्तिक ईमेल न देणे — सॉफ्ट कॉपी पाठवायला पत्ताच नसतो।",
            "तारखांशिवायचे पत्र स्वीकारणे — कार्यकाळ नसलेले पत्र पडताळणीसाठी निरुपयोगी असते।",
          ]}
        />
        <GuideP>
          टीप: अनुभव प्रमाणपत्र नेहमी कंपनीच्या लेटरहेडवरच घ्यावे — साध्या कागदावरचे पत्र नवीन
          नियोक्ता स्वीकारत नाही.
        </GuideP>
      </LangSection>
    </GuideArticle>
  );
}
