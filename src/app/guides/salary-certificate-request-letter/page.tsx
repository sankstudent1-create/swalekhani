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
  title: "Salary Certificate Request Letter",
  description:
    "Request a salary certificate from your employer: correct format, what to include, a sample letter, and mistakes to avoid — in English, Hindi, and Marathi.",
  alternates: {
    canonical: "/guides/salary-certificate-request-letter",
  },
  openGraph: {
    title: "Salary Certificate Request Letter",
    description:
      "Request a salary certificate from your employer with the right format — sample letter and checklist included.",
    url: "https://swalekhani.swinfosystems.tech/guides/salary-certificate-request-letter",
    images: ["/og/company-letterpad.png"],
    type: "article",
  },
  twitter: {
    card: "summary_large_image",
    title: "Salary Certificate Request Letter",
    description:
      "Salary certificate request format, sample letter, and common mistakes — in English, Hindi, and Marathi.",
    images: ["/og/company-letterpad.png"],
  },
};

const FAQS = [
  {
    q: "What is a salary certificate?",
    a: "A salary certificate is a letter from your employer confirming your job, designation, joining date, and monthly or annual salary. Banks ask for it for loans, landlords for rentals, and embassies for visas.",
  },
  {
    q: "Who should I address the request to?",
    a: "Address it to the HR manager or the head of your department. If your company is small, address it to the proprietor or director.",
  },
  {
    q: "What details must the request mention?",
    a: "Your full name, employee ID, designation, department, date of joining, the purpose (loan, visa, rental), and the period the certificate should cover. Mention if you need it on company letterhead with a seal.",
  },
  {
    q: "How long does it take to get a salary certificate?",
    a: "Most HR departments issue one in 2–5 working days. Ask for a date in your letter so it is not left open-ended.",
  },
];

export default function SalaryCertificateGuide() {
  return (
    <GuideArticle
      slug="salary-certificate-request-letter"
      title="Salary Certificate Request Letter"
      description="Banks, landlords, and visa offices all ask for the same thing: a salary certificate on company letterhead. You cannot issue it yourself — you have to request it from your employer. This guide shows the exact format, what to include, and a sample you can copy."
      faqs={FAQS}
    >
      <LangSection lang="en" label="English">
        <GuideH3>What to include</GuideH3>
        <GuideList
          items={[
            "Your full name, employee ID, designation, and department.",
            "Date of joining and current employment status.",
            "Purpose of the certificate — home loan, personal loan, visa, rental agreement, or admission.",
            "The period it should cover (e.g. last 3 months, or FY 2025–26).",
            "Request for company letterhead, authorised signature, and office seal.",
            "A date by which you need it, and how you will collect it.",
          ]}
        />
        <GuideH3>Sample letter</GuideH3>
        <SampleBox>
          {`Date: 4 December 2026

To,
The Human Resources Manager,
ABC Enterprises Pvt. Ltd., Mumbai

Subject: Request for salary certificate

Respected Sir/Madam,

I, Rohan Patil (Employee ID: ABC-1042), working as Accounts
Executive in the Finance Department since 12 March 2023, request
you to kindly issue a salary certificate in my favour.

I need the certificate for a home loan application with State Bank
of India. Kindly mention my monthly gross salary, allowances, and
deductions, and issue it on the company letterhead with the
authorised signature and office seal.

I would be grateful if the certificate could be issued by
10 December 2026. I will collect it from the HR office.

Thanking you.

Yours faithfully,
Rohan Patil
Accounts Executive, Finance Department
Employee ID: ABC-1042 | Mobile: 98XXX XXXXX`}
        </SampleBox>
        <GuideH3>Common mistakes</GuideH3>
        <GuideBullets
          items={[
            "Not stating the purpose — HR cannot decide what salary details to include.",
            "No deadline — the request sits in a pile with no urgency.",
            "Forgetting the seal — most banks reject a certificate without the company seal and signature.",
            "Asking verbally only — a written request creates a record and a date.",
          ]}
        />
      </LangSection>

      <LangSection lang="hi" label="हिन्दी">
        <GuideH3>क्या-क्या लिखें</GuideH3>
        <GuideList
          items={[
            "आपका पूरा नाम, कर्मचारी संख्या (Employee ID), पद और विभाग।",
            "नियुक्ति की तारीख और वर्तमान कार्य स्थिति।",
            "प्रमाणपत्र का उद्देश्य — होम लोन, पर्सनल लोन, वीज़ा, किराया अनुबंध या प्रवेश।",
            "किस अवधि का प्रमाणपत्र चाहिए (जैसे पिछले 3 महीने, या वित्त वर्ष 2025–26)।",
            "कंपनी के लेटरहेड, अधिकृत हस्ताक्षर और कार्यालय की मुहर के साथ जारी करने का अनुरोध।",
            "कब तक चाहिए और कैसे प्राप्त करेंगे, यह स्पष्ट लिखें।",
          ]}
        />
        <GuideH3>नमूना पत्र</GuideH3>
        <SampleBox>
          {`दिनांक: 4 दिसंबर 2026

सेवा में,
मानव संसाधन प्रबंधक,
ABC एंटरप्राइज़ेज़ प्रा. लि., मुंबई

विषय: वेतन प्रमाणपत्र हेतु अनुरोध

महोदय/महोदया,

मैं, रोहन पाटिल (कर्मचारी सं.: ABC-1042), वित्त विभाग में लेखा
कार्यकारी के पद पर 12 मार्च 2023 से कार्यरत हूँ। आपसे अनुरोध है कि
कृपया मेरे पक्ष में वेतन प्रमाणपत्र जारी करें।

मुझे यह प्रमाणपत्र भारतीय स्टेट बैंक में गृह ऋण हेतु आवेदन के लिए
चाहिए। कृपया इसमें मेरा मासिक सकल वेतन, भत्ते और कटौतियाँ दर्शाएँ
और इसे कंपनी के लेटरहेड पर अधिकृत हस्ताक्षर व कार्यालय की मुहर
सहित जारी करें।

यदि प्रमाणपत्र 10 दिसंबर 2026 तक जारी हो जाए तो आभारी रहूँगा।
मैं इसे मानव संसाधन कार्यालय से प्राप्त कर लूँगा।

धन्यवाद।

भवदीय,
रोहन पाटिल
लेखा कार्यकारी, वित्त विभाग
कर्मचारी सं.: ABC-1042 | मोबाइल: 98XXX XXXXX`}
        </SampleBox>
        <GuideH3>सामान्य गलतियाँ</GuideH3>
        <GuideBullets
          items={[
            "उद्देश्य न लिखना — मानव संसाधन विभाग तय ही नहीं कर पाता कि कौन-सी वेतन जानकारी देनी है।",
            "समय-सीमा न देना — अनुरोध बिना तारीख के ढेर में पड़ा रहता है।",
            "मुहर भूल जाना — अधिकांश बैंक बिना कंपनी की मुहर व हस्ताक्षर के प्रमाणपत्र स्वीकार नहीं करते।",
            "केवल मौखिक अनुरोध — लिखित अनुरोध से रिकॉर्ड और तारीख बनती है।",
          ]}
        />
      </LangSection>

      <LangSection lang="mr" label="मराठी">
        <GuideH3>काय लिहावे</GuideH3>
        <GuideList
          items={[
            "आपले पूर्ण नाव, कर्मचारी क्रमांक, पद आणि विभाग।",
            "नियुक्तीची तारीख आणि सध्याची नोकरीची स्थिती।",
            "प्रमाणपत्राचा उद्देश — गृहकर्ज, वैयक्तिक कर्ज, व्हिसा, भाडेकरार किंवा प्रवेश।",
            "कोणत्या कालावधीचे प्रमाणपत्र हवे आहे (उदा. मागील 3 महिने, किंवा आर्थिक वर्ष 2025–26)।",
            "कंपनीच्या लेटरहेडवर, अधिकृत स्वाक्षरी व कार्यालयाच्या शिक्क्यासह देण्याची विनंती।",
            "केव्हा हवे आहे आणि कसे घेणार, हे स्पष्ट लिहा।",
          ]}
        />
        <GuideH3>नमुना पत्र</GuideH3>
        <SampleBox>
          {`दिनांक: 4 डिसेंबर 2026

प्रति,
मानव संसाधन व्यवस्थापक,
ABC एंटरप्रायझेस प्रा. लि., मुंबई

विषय: वेतन प्रमाणपत्र मिळण्याबाबत विनंती

महोदय/महोदया,

मी, रोहन पाटील (कर्मचारी क्र.: ABC-1042), वित्त विभागात लेखा
कार्यकारी या पदावर 12 मार्च 2023 पासून कार्यरत आहे. कृपया माझ्या
नावे वेतन प्रमाणपत्र द्यावे, ही विनंती।

मला हे प्रमाणपत्र स्टेट बँक ऑफ इंडियाकडे गृहकर्जासाठी अर्ज
करण्याकरिता हवे आहे. कृपया त्यात माझे मासिक एकूण वेतन, भत्ते व
कपात नमूद करावी आणि कंपनीच्या लेटरहेडवर अधिकृत स्वाक्षरी व
कार्यालयाच्या शिक्क्यासह द्यावे।

प्रमाणपत्र 10 डिसेंबर 2026 पर्यंत मिळाल्यास आभारी राहीन.
मी ते मानव संसाधन कार्यालयातून घेईन.

धन्यवाद.

आपला विश्वासू,
रोहन पाटील
लेखा कार्यकारी, वित्त विभाग
कर्मचारी क्र.: ABC-1042 | मोबाईल: 98XXX XXXXX`}
        </SampleBox>
        <GuideH3>सामान्य चुका</GuideH3>
        <GuideBullets
          items={[
            "उद्देश न लिहिणे — कोणती वेतन माहिती द्यायची हे मानव संसाधन विभाग ठरवू शकत नाही।",
            "मुदत न देणे — विनंती तारखेशिवाय ढिगात पडून राहते।",
            "शिक्का विसरणे — बहुतेक बँका कंपनीचा शिक्का व स्वाक्षरी नसलेले प्रमाणपत्र स्वीकारत नाहीत।",
            "फक्त तोंडी विनंती — लेखी विनंतीमुळे नोंद व तारीख तयार होते।",
          ]}
        />
        <GuideP>
          टीप: हे पत्र कंपनीच्या लेटरहेडवर छापण्यासाठी Swalekhani वरील कंपनी लेटरहेड टेम्पलेट
          वापरा.
        </GuideP>
      </LangSection>
    </GuideArticle>
  );
}
