export const SITE_URL = 'https://www.sarbodaya.com.np';
export const CANONICAL_HOME_URL = 'https://www.sarbodaya.com.np/';
export const OG_IMAGE_URL = 'https://www.sarbodaya.com.np/og-image.png';
export const SITE_LOGO_URL = 'https://www.sarbodaya.com.np/pwa-512x512.png';
export const CONTACT_EMAIL = 'hello@sarbodayatech.com';

export const DEFAULT_SEO_TITLE = 'Ai Sikau – Nepali AI Learning Platform | Sarbodaya Tech';
export const DEFAULT_SEO_DESCRIPTION =
  'Learn AI, understand AI, and apply AI in Nepali. Explore Basic, Intermediate, and Advanced courses for students, teachers, and professionals at Ai Sikau.';

export type SeoViewMode =
  | 'home'
  | 'dashboard'
  | 'course'
  | 'practice'
  | 'quiz'
  | 'reviewer_preview'
  | 'unavailable'
  | 'workshop'
  | 'ai_planner'
  | 'verify'
  | 'admin'
  | 'institutional';

export interface ViewSeoMeta {
  title: string;
  description: string;
  robots: 'index, follow' | 'noindex, nofollow';
}

export const VIEW_SEO_META: Record<SeoViewMode, ViewSeoMeta> = {
  home: {
    title: DEFAULT_SEO_TITLE,
    description: DEFAULT_SEO_DESCRIPTION,
    robots: 'index, follow',
  },
  course: {
    title: 'Course Player – Ai Sikau | Sarbodaya Tech',
    description:
      'Interactive Nepali AI course lessons following Learn, Watch, Practice, Test, and Apply across Basic, Intermediate, and Advanced levels.',
    robots: 'noindex, nofollow',
  },
  practice: {
    title: 'Practice Lab – Ai Sikau | Sarbodaya Tech',
    description:
      'Hands-on prompt writing and practical AI workflow exercises designed for Nepali learners on Ai Sikau.',
    robots: 'noindex, nofollow',
  },
  quiz: {
    title: 'Quiz Workspace – Ai Sikau | Sarbodaya Tech',
    description:
      'Knowledge check and practice quiz workspace for Ai Sikau learning modules.',
    robots: 'noindex, nofollow',
  },
  dashboard: {
    title: 'Learner Dashboard – Ai Sikau | Sarbodaya Tech',
    description:
      'Private learner progress, saved notes, and workshop request workspace on Ai Sikau.',
    robots: 'noindex, nofollow',
  },
  workshop: {
    title: 'Assessment & Certificate Portal – Ai Sikau',
    description:
      'Private assessment, Master Exam, and certificate issuance portal for signed-in Ai Sikau learners.',
    robots: 'noindex, nofollow',
  },
  verify: {
    title: 'Certificate Verification – Ai Sikau',
    description:
      'Verify an Ai Sikau workshop completion certificate ID issued by Sarbodaya Tech.',
    robots: 'noindex, nofollow',
  },
  ai_planner: {
    title: 'AI Lesson Planner – Ai Sikau | Sarbodaya Tech',
    description:
      'Interactive lesson planning tool for educators inside the Ai Sikau workspace.',
    robots: 'noindex, nofollow',
  },
  reviewer_preview: {
    title: 'Reviewer Preview – Ai Sikau | Sarbodaya Tech',
    description:
      'Internal content reviewer interface preview for Ai Sikau.',
    robots: 'noindex, nofollow',
  },
  admin: {
    title: 'Admin CMS Panel – Ai Sikau | Sarbodaya Tech',
    description:
      'Authorized content, video, and platform administration console for Ai Sikau.',
    robots: 'noindex, nofollow',
  },
  unavailable: {
    title: 'Page Unavailable – Ai Sikau | Sarbodaya Tech',
    description:
      'The requested route is unavailable or requires an internet connection.',
    robots: 'noindex, nofollow',
  },
  institutional: {
    title: 'Institutional Programs & Certificates – Ai Sikau',
    description:
      'Partner municipal, ward, and institutional training programs and QR certificate verification on Ai Sikau.',
    robots: 'index, follow',
  },
};

export interface FaqItem {
  id: string;
  questionNe: string;
  questionEn: string;
  answerNe: string;
  answerEn: string;
  /** Plain combined string mirrored exactly inside JSON-LD FAQPage schema in index.html */
  schemaQuestion: string;
  schemaAnswer: string;
  linkType?: 'levels' | 'verify' | 'contact' | 'privacy';
  linkLabel?: string;
}

/**
 * Verified bilingual FAQ strictly grounded in existing Ai Sikau platform features.
 * Synchronized verbatim with the FAQPage JSON-LD block in index.html.
 */
export const SEO_FAQ_ITEMS: FaqItem[] = [
  {
    id: 'what-is-ai-sikau',
    questionNe: 'Ai Sikau के हो?',
    questionEn: 'What is Ai Sikau?',
    answerNe:
      'Ai Sikau Sarbodaya Tech द्वारा सञ्चालित नेपाली-केन्द्रित व्यावहारिक कृत्रिम बुद्धिमत्ता (AI) सिकाइ प्लेटफर्म हो। यसले जटिल AI अवधारणालाई सरल नेपाली व्याख्या, प्रत्यक्ष प्रदर्शन र अभ्यासमार्फत सिकाउँछ।',
    answerEn:
      'Ai Sikau is a Nepali-focused practical AI learning platform operated by Sarbodaya Tech that teaches AI literacy, productivity, reasoning, and automation through simple Nepali explanations and hands-on practice.',
    schemaQuestion: 'Ai Sikau के हो? / What is Ai Sikau?',
    schemaAnswer:
      'Ai Sikau is a Nepali-focused practical AI learning platform operated by Sarbodaya Tech that teaches AI literacy, productivity, reasoning, and automation through simple Nepali explanations, live demonstrations, and hands-on practice.',
  },
  {
    id: 'who-can-learn',
    questionNe: 'Ai Sikau बाट को–को सिक्न सक्छन्?',
    questionEn: 'Who are the courses designed for?',
    answerNe:
      'विद्यार्थी, शिक्षक तथा प्रशिक्षक, महिला र उद्यमी, कार्यालयीय पेशाकर्मी र समुदायका सदस्यहरूका लागि तयार पारिएको हो। कुनै पूर्व कोडिङ वा प्राविधिक पृष्ठभूमि अनिवार्य छैन।',
    answerEn:
      'The platform serves students, teachers and educators, women and entrepreneurs, professionals, and community members. No prior coding or technical background is required.',
    schemaQuestion: 'Ai Sikau बाट को–को सिक्न सक्छन्? / Who are the courses designed for?',
    schemaAnswer:
      'Ai Sikau is designed for students, teachers and educators, women and entrepreneurs, working professionals, and community members. No prior coding or technical background is required.',
  },
  {
    id: 'learning-levels',
    questionNe: 'Ai Sikau मा कति सिकाइ तहहरू छन्?',
    questionEn: 'What are the three learning levels on Ai Sikau?',
    answerNe:
      'तीन संरचित तहहरू छन्: Basic (AI साक्षरता र दैनिक प्रयोग — 4 मोड्युल), Intermediate (AI उत्पादकत्व र व्यावसायिक सीप — 5 मोड्युल), र Advanced (शिक्षक तथा शिक्षाकर्मीका लागि NotebookLM, पाठ योजना, स्लाइड, भिडियो र प्रश्न बैंक — 6 मोड्युल र Capstone प्रोजेक्ट)।',
    answerEn:
      'There are three structured levels: Basic (AI Literacy & Practical Use — 4 modules), Intermediate (AI Productivity & Professional Skills — 5 modules), and Advanced (AI Reasoning & Teaching Tools for Teachers & Educators — 6 modules plus a Capstone project).',
    schemaQuestion: 'Ai Sikau मा कति सिकाइ तहहरू छन्? / What are the three learning levels on Ai Sikau?',
    schemaAnswer:
      'Ai Sikau offers three structured levels: Basic (AI Literacy & Practical Use, 4 modules), Intermediate (AI Productivity & Professional Skills, 5 modules), and Advanced (AI Reasoning & Teaching Tools for Teachers & Educators, 6 modules with a Capstone project).',
    linkType: 'levels',
    linkLabel: 'तीनै सिकाइ तहहरू हेर्नुहोस्',
  },
  {
    id: 'learning-method',
    questionNe: 'सिकाइको 5-Step विधि कसरी काम गर्छ?',
    questionEn: 'How does the Learn, Watch, Practice, Test, Apply method work?',
    answerNe:
      'हरेक पाठ पाँच व्यावहारिक चरणबाट अघि बढ्छ: Learn (सरल नेपाली अवधारणा), Watch (प्रत्यक्ष प्रदर्शन), Practice (हातले गरिने Prompt र कार्यपत्र अभ्यास), Test (स्व-मूल्याङ्कन), र Apply (वास्तविक अध्ययन, कक्षा वा काममा प्रयोग)।',
    answerEn:
      'Each lesson follows five practical stages: Learn (simple Nepali concepts), Watch (step-by-step demonstrations), Practice (hands-on prompts and exercises), Test (self-assessment checks), and Apply (real-world implementation).',
    schemaQuestion: 'सिकाइको 5-Step विधि कसरी काम गर्छ? / How does the Learn, Watch, Practice, Test, Apply method work?',
    schemaAnswer:
      'Every lesson follows five practical stages: Learn (simple Nepali concepts), Watch (step-by-step demonstrations), Practice (hands-on prompts and activities), Test (self-assessment), and Apply (real-world use in study, teaching, or work).',
  },
  {
    id: 'certificate-verification',
    questionNe: 'प्रमाणपत्र कसरी प्राप्त र प्रमाणित गरिन्छ?',
    questionEn: 'How do workshop certificates and verification work?',
    answerNe:
      'प्रत्येक तहको मूल्याङ्कनमा 60% वा सोभन्दा बढी अङ्क प्राप्त गरेपछि डिजिटल प्रमाणपत्र डाउनलोड वा प्रिन्ट गर्न सकिन्छ। जारी गरिएको प्रमाणपत्रको ID वा QR कोडमार्फत आधिकारिक जाँच पृष्ठबाट स्थिति पुष्टि गर्न सकिन्छ।',
    answerEn:
      'After scoring 60% or higher on a level assessment, learners can download or print a digital completion certificate. Anyone can verify a certificate ID or QR code on the official verification view.',
    schemaQuestion: 'प्रमाणपत्र कसरी प्राप्त र प्रमाणित गरिन्छ? / How do workshop certificates and verification work?',
    schemaAnswer:
      'After scoring 60% or higher on a level assessment, learners can download or print a digital completion certificate. Anyone can verify its status using the certificate ID or QR code on the verification page.',
    linkType: 'verify',
    linkLabel: 'प्रमाणपत्र जाँच पृष्ठ खोल्नुहोस्',
  },
  {
    id: 'contact-and-privacy',
    questionNe: 'तालिम अनुरोध वा गोपनीयतासम्बन्धी प्रश्नका लागि कहाँ सम्पर्क गर्ने?',
    questionEn: 'How can I request a workshop or ask about privacy?',
    answerNe:
      'व्यक्तिगत सिकाइ, विद्यालय वा संस्थागत Online तथा Offline कार्यशाला अनुरोध र गोपनीयतासम्बन्धी जिज्ञासाका लागि hello@sarbodayatech.com मा इमेल गर्न सक्नुहुन्छ। तपाईँको Google Sign-In विवरण तेस्रो पक्षलाई बिक्री वा अनाधिकृत रूपमा साझा गरिँदैन।',
    answerEn:
      'For individual learning, school or institutional Online/Offline workshops, or privacy questions, email hello@sarbodayatech.com. Google Sign-In learning data is never sold or shared with unauthorized third parties.',
    schemaQuestion: 'तालिम अनुरोध वा गोपनीयतासम्बन्धी प्रश्नका लागि कहाँ सम्पर्क गर्ने? / How can I request a workshop or ask about privacy?',
    schemaAnswer:
      'For school, community, or institutional Online and Offline workshops or privacy inquiries, email hello@sarbodayatech.com. Google Sign-In profile and progress data are never sold or shared with unauthorized third parties.',
    linkType: 'contact',
    linkLabel: 'सम्पर्क खण्डमा जानुहोस्',
  },
];
