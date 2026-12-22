export type LearnerGroupId =
  | 'students'
  | 'teachers'
  | 'entrepreneurs'
  | 'professionals'
  | 'community';

export type LevelId = 'basic' | 'intermediate' | 'advanced';

export type MethodStepId = 'learn' | 'watch' | 'practice' | 'test' | 'apply';

export type TrainingMode = 'online' | 'offline' | 'hybrid';

export const BLUEPRINT_LIMITS = {
  UID_MAX: 128,
  DISPLAY_NAME_MIN: 1,
  DISPLAY_NAME_MAX: 80,
  PHOTO_URL_MAX: 500,
  SAVED_NOTES_MAX: 500,
  SENDER_NAME_MIN: 2,
  SENDER_NAME_MAX: 80,
  MESSAGE_MIN: 10,
  MESSAGE_MAX: 800,
  MAX_STEPS: 5,
  VALID_ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
} as const;

export interface LessonResource {
  title: string;
  url: string;
  type?: 'pdf' | 'guide' | 'reference' | 'video';
}

export interface CourseModule {
  title: string;
  detail: string;
  topics?: string[];
  videoUrl?: string;
  resources?: LessonResource[];
  objectives?: string[];
  examples?: string[];
  activityNote?: string;
  summary?: string;
}

export interface CourseCapstone {
  title: string;
  exampleTitle: string;
  description: string;
  deliverables: string[];
  reviewNote: string;
}

export interface CourseLevel {
  id: LevelId;
  code: string;
  nepaliTitle: string;
  englishTitle: string;
  audienceNote?: string;
  shortDescription: string;
  detailedSummary: string;
  imagePath: string;
  imageAlt: string;
  accentTone: 'cyan' | 'blue' | 'sky';
  formatLabel: string;
  highlights?: {
    icon: 'notebook' | 'slides' | 'video' | 'assessment' | 'automation';
    label: string;
  }[];
  modules: CourseModule[];
  capstone?: CourseCapstone;
  practicalOutcome: string;
}

export const COURSE_LEVELS: CourseLevel[] = [
  {
    id: 'basic',
    code: 'तह ०१',
    nepaliTitle: 'आधारभूत तह — AI साक्षरता र व्यावहारिक प्रयोग',
    englishTitle: 'Basic – AI Literacy & Practical Use',
    shortDescription:
      'कृत्रिम बुद्धिमत्ता (AI) का आधारभूत सिद्धान्त, दैनिक उपयोगी AI Tools, Prompt Engineering को सुरुवाती अभ्यास र जिम्मेवार AI प्रयोग सिक्नुहोस्।',
    detailedSummary:
      'कुनै पूर्व प्राविधिक अनुभव नभएका विद्यार्थी, शिक्षक तथा सामान्य प्रयोगकर्ताका लागि तयार पारिएको यो तहले AI कसरी काम गर्छ भन्ने सरल नेपाली व्याख्या र दैनिक जीवनमा सुरक्षित प्रयोग गर्ने सीप सिकाउँछ।',
    imagePath: '/src/assets/images/level_basic_literacy_1797523235731.jpg',
    imageAlt: 'Basic AI Literacy isometric visual with compass and foundational cubes',
    accentTone: 'cyan',
    formatLabel: '४ मुख्य मोड्युल · Online + Offline अभ्यास',
    modules: [
      {
        title: 'AI के हो र कसरी काम गर्छ?',
        detail: 'दैनिक जीवनमा प्रयोग भइरहेका AI प्रविधिहरूको सरल नेपाली बुझाइ।',
      },
      {
        title: 'लोकप्रिय AI Tools को परिचय',
        detail: 'लेखन, अनुवाद, सारांश र अध्ययनमा सहयोगी आधुनिक AI उपकरणहरूको सुरक्षित प्रयोग।',
      },
      {
        title: 'Prompt Engineering को आधारभूत कला',
        detail: 'स्पष्ट, सटीक र उपयोगी नतिजा पाउन सही प्रश्न वा निर्देशन लेख्ने तरिका।',
      },
      {
        title: 'जिम्मेवार र सुरक्षित AI प्रयोग',
        detail: 'गोपनीयता संरक्षण, तथ्य जाँच (Fact-checking) र नैतिक अभ्यासको समझ।',
      },
    ],
    practicalOutcome: 'दैनिक अध्ययन, लेखन र आधारभूत कार्यमा आत्मविश्वासका साथ AI प्रयोग गर्न सक्षम हुनुहुनेछ।',
  },
  {
    id: 'intermediate',
    code: 'तह ०२',
    nepaliTitle: 'मध्यम तह — AI उत्पादकत्व र व्यावसायिक सीप',
    englishTitle: 'Intermediate – AI Productivity & Professional Skills',
    shortDescription:
      'उन्नत Prompting, अध्ययन-अनुसन्धान, कागजात तथा डेटा व्यवस्थापन र Image, Audio, Video निर्माणका व्यावहारिक AI सीपहरू सिक्नुहोस्।',
    detailedSummary:
      'शिक्षण, व्यवसाय, कार्यालयीय कार्य र सिर्जनात्मक परियोजनामा समय बचत गर्दै गुणस्तर बढाउन चाहनेहरूका लागि लक्षित व्यावहारिक कार्यशाला र प्रोजेक्ट-आधारित सिकाइ।',
    imagePath: '/src/assets/images/level_intermediate_skills_1797523235785.jpg',
    imageAlt: 'Intermediate AI Productivity visual showing layered glass data and media workflows',
    accentTone: 'blue',
    formatLabel: '५ मुख्य मोड्युल · केस स्टडी र अभ्यास',
    modules: [
      {
        title: 'उन्नत Prompting र भूमिका-आधारित संरचना',
        detail: 'जटिल कार्यका लागि चरणबद्ध Prompt ढाँचा र सन्दर्भ व्यवस्थापन।',
      },
      {
        title: 'अनुसन्धान र कागजात निर्माण',
        detail: 'प्रतिवेदन, पाठ योजना, प्रस्तावना र प्रस्तुतीकरण छिटो र व्यवस्थित बनाउने विधि।',
      },
      {
        title: 'डेटा विश्लेषण र तालिका सहयोग',
        detail: 'Spreadsheet, सर्वेक्षण र व्यावसायिक विवरणबाट स्पष्ट निष्कर्ष निकाल्ने अभ्यास।',
      },
      {
        title: 'Image, Audio र Video उपकरणहरू',
        detail: 'शैक्षिक र व्यावसायिक सामग्रीका लागि दृश्य, आवाज र भिडियो निर्माण प्रयोगशाला।',
      },
      {
        title: 'दैनिक कार्यप्रवाह एकीकरण',
        detail: 'आफ्नो पेशा वा व्यवसायअनुसार नियमित प्रयोग हुने AI कार्यतालिका निर्माण।',
      },
    ],
    practicalOutcome: 'कार्यालय, कक्षा वा व्यवसायको उत्पादकत्व र सिर्जनात्मक गुणस्तरलाई व्यावहारिक रूपमा रूपान्तरण गर्न सक्नुहुनेछ।',
  },
  {
    id: 'advanced',
    code: 'तह ०३',
    nepaliTitle: 'उच्च तह — शिक्षक र शिक्षाकर्मीका लागि AI तर्क, Automation र नवप्रवर्तन',
    englishTitle: 'Advanced – AI Reasoning, Concept Automation & Innovation',
    audienceNote:
      'Especially Designed for Teachers & Educators · शिक्षक, विद्यालय र शिक्षाकर्मीका लागि विशेष रूपले तयार पारिएको',
    shortDescription:
      'NotebookLM, RAG, Lesson Plans, Slides, Videos, Question Banks र शैक्षिक Automation मार्फत शिक्षण तयारी, सिकाइ सामग्री निर्माण र मूल्याङ्कनलाई व्यवस्थित बनाउने व्यावहारिक सीप सिक्नुहोस्।',
    detailedSummary:
      'यो तह विशेष गरी शिक्षक, प्रशिक्षक, विद्यालय तथा शिक्षा क्षेत्रका पेशाकर्मीहरूका लागि तयार पारिएको हो। यसमा सहभागीहरूले शिक्षण, पाठ तयारी, शैक्षिक सामग्री निर्माण, मूल्याङ्कन र कार्यप्रवाह Automation मा AI को व्यावहारिक तथा जिम्मेवार प्रयोग गर्ने सीप विकास गर्नुहुनेछ।',
    imagePath: '/src/assets/images/level_advanced_educators_1797523878947.jpg',
    imageAlt:
      'Advanced AI for Educators isometric visual showing textbooks, lesson plans, presentation slides, and knowledge retrieval nodes',
    accentTone: 'sky',
    formatLabel: '८ मुख्य मोड्युल · शिक्षण Capstone प्रोजेक्ट',
    highlights: [
      { icon: 'notebook', label: 'NotebookLM र RAG' },
      { icon: 'slides', label: 'Lesson Plans र Slides' },
      { icon: 'video', label: 'Video र Multimedia' },
      { icon: 'assessment', label: 'Question Banks' },
      { icon: 'automation', label: 'Educational Automation' },
    ],
    modules: [
      {
        title: 'Module 01: Critical Thinking in the AI Era',
        detail: 'AI युगमा समालोचनात्मक सोच, तथ्य जाँच र मानव निर्णयको भूमिका।',
        topics: [
          'AI को तर्क क्षमता (Reasoning) र सीमाहरू बुझ्ने',
          'AI बाट प्राप्त जानकारीको गुणस्तर र विश्वसनीयता मूल्याङ्कन गर्ने',
          'तथ्य जाँच (Fact-checking), भ्रामक सूचना र पूर्वाग्रह (Bias) पहिचान गर्ने',
          'शिक्षा क्षेत्रमा जिम्मेवार र नैतिक AI प्रयोगको अभ्यास',
          'मानवीय विवेक (Human Judgment) र AI-सहयोगी निर्णयबीच सन्तुलन',
        ],
      },
      {
        title: 'Module 02: NotebookLM for Teachers',
        detail: 'शिक्षकका लागि Google NotebookLM मार्फत स्रोत-आधारित अध्ययन सामग्री निर्माण।',
        topics: [
          'Google NotebookLM को परिचय र कार्यप्रणाली',
          'शिक्षण स्रोत, पाठ्यक्रम र सन्दर्भ सामग्रीहरू व्यवस्थित गर्ने',
          'अपलोड गरिएका स्रोतहरूबाट सिकाइ मार्गदर्शिका (Learning Guides) बनाउने',
          'विद्यार्थीका लागि अध्ययन नोट्स र सारांश तयार पार्ने',
          'शिक्षण तयारीका लागि स्रोत-आधारित (Source-grounded) उत्तरको प्रयोग',
        ],
      },
      {
        title: 'Module 03: RAG and Educational Knowledge Systems',
        detail: 'शैक्षिक दस्तावेज र Knowledge Base लाई AI सँग जोड्ने आधारभूत प्रणाली।',
        topics: [
          'RAG (Retrieval-Augmented Generation) को सरल अवधारणा बुझ्ने',
          'Knowledge Base र Retrieval System के हो र कसरी काम गर्छ?',
          'शैक्षिक कागजात र पाठ्यपुस्तकलाई AI प्रणालीसँग जोड्ने तरिका',
          'सरल शैक्षिक Knowledge Assistant प्रोटोटाइप निर्माण गर्ने',
          'स्रोत उद्धरणसहितको उत्तर र प्रमाणिकरण (Verification) अभ्यास',
        ],
      },
      {
        title: 'Module 04: AI-Powered Lesson Planning',
        detail: 'सिकाइ उद्देश्य र मूल्याङ्कनसँग मिल्दो प्रभावकारी पाठ योजना निर्माण।',
        topics: [
          'आधुनिक पाठ योजना (Lesson Plan) को संरचना बुझ्ने',
          'AI को सहायताले स्पष्ट र व्यवस्थित पाठ योजना तयार पार्ने',
          'सिकाइ उद्देश्य, कक्षा गतिविधि र मूल्याङ्कनबीच तालमेल मिलाउने',
          'विभिन्न सिकाइ स्तरका विद्यार्थीका लागि फरक-फरक गतिविधि तयार गर्ने',
          'AI ले बनाएका पाठ योजनाको समीक्षा र सुधार गर्ने अभ्यास',
        ],
      },
      {
        title: 'Module 05: AI for Slides and Presentations',
        detail: 'आकर्षक शैक्षिक प्रस्तुतीकरण र शिक्षक शिक्षण सामग्री डिजाइन।',
        topics: [
          'शैक्षिक प्रस्तुतीकरण (Presentation) को रूपरेखा तयार पार्ने',
          'AI उपकरणको प्रयोग गरी व्यवस्थित Slides निर्माण गर्ने',
          'विद्यार्थीको ध्यान तान्ने दृश्यात्मक सिकाइ सामग्री डिजाइन गर्ने',
          'कक्षा शिक्षणका लागि आवश्यक प्रस्तुति स्रोतहरू तयार गर्ने',
          'प्रस्तुतीकरणको शुद्धता र कक्षा सुहाउँदो उपयुक्तता जाँच गर्ने',
        ],
      },
      {
        title: 'Module 06: AI Video and Multimedia Creation',
        detail: 'शैक्षिक भिडियो स्क्रिप्ट, दृश्य सामग्री, आवाज र मल्टिमिडिया उत्पादन।',
        topics: [
          'शैक्षिक भिडियो योजना र स्क्रिप्ट लेखन (Scripting)',
          'सिकाइका लागि चित्र र दृश्यात्मक सामग्री निर्माण गर्ने',
          'AI Voice र Narration को प्रयोग गरी अडियो स्पष्ट बनाउने',
          'सरल शैक्षिक भिडियो प्रोटोटाइप तयार पार्ने अभ्यास',
          'प्रतिलिपि अधिकार (Copyright) र जिम्मेवार मिडिया प्रयोग',
        ],
      },
      {
        title: 'Module 07: AI Question Banks and Assessment',
        detail: 'सिकाइ उद्देश्यअनुसार बहुवैकल्पिक प्रश्न, क्विज र उत्तर कुञ्जिका निर्माण।',
        topics: [
          'MCQs तथा विभिन्न प्रकारका प्रश्नहरू तयार पार्ने',
          'सिकाइ उद्देश्यमा आधारित मूल्याङ्कन प्रश्नहरू बनाउने',
          'कक्षा क्विज र अभ्यास प्रश्नपत्रहरू व्यवस्थित रूपमा तयार गर्ने',
          'स्पष्ट उत्तर कुञ्जिका (Answer Keys) र व्याख्या लेख्ने',
          'प्रश्नको गुणस्तर, निष्पक्षता र विषयगत शुद्धता समीक्षा गर्ने',
        ],
      },
      {
        title: 'Module 08: AI Automation and Educational Innovation',
        detail: 'शिक्षक उत्पादकत्व कार्यप्रवाह र शिक्षा-केन्द्रित AI प्रोटोटाइप विकास।',
        topics: [
          'Automation का आधारभूत अवधारणाहरू बुझ्ने',
          'शिक्षकको दैनिक कार्यबोझ घटाउने उत्पादकत्व कार्यप्रवाह डिजाइन गर्ने',
          'दोहोरिने शैक्षिक र प्रशासनिक कार्यहरूलाई स्वचालित बनाउने',
          'AI Agents को परिचय र तिनमा मानवीय निगरानी (Human Oversight)',
          'व्यावहारिक शिक्षा-केन्द्रित AI प्रोटोटाइप निर्माण गर्ने',
        ],
      },
    ],
    capstone: {
      title: 'Advanced Capstone Project',
      exampleTitle: 'AI Teaching Assistant for Teachers',
      description:
        'सहभागी शिक्षक तथा शिक्षाकर्मीहरूले आफ्नो विषय र कक्षाअनुसार एउटा व्यावहारिक AI-सहयोगी शिक्षण समाधान तयार पार्नुहुनेछ।',
      deliverables: [
        'Lesson plan generation (पाठ योजना निर्माण)',
        'Educational slides (शैक्षिक प्रस्तुतीकरण स्लाइड)',
        'Question bank creation (प्रश्न बैंक र अभ्यास सेट निर्माण)',
        'Reference-based knowledge assistance (सन्दर्भ सामग्रीमा आधारित ज्ञान सहयोग)',
        'Learning resource preparation (सिकाइ स्रोत तथा नोट्स तयारी)',
      ],
      reviewNote:
        'कक्षाकोठामा प्रयोग गर्नुअघि शिक्षकले AI द्वारा तयार पारिएको सामग्री अनिवार्य रूपमा समीक्षा (Review) र स्वीकृत (Approve) गर्नुपर्नेछ।',
    },
    practicalOutcome:
      'शिक्षक तथा शिक्षाकर्मीहरूले पाठ तयारी, प्रस्तुतीकरण, प्रश्न बैंक निर्माण र दैनिक शैक्षिक कार्यप्रवाहमा जिम्मेवार ढंगले AI उपयोग गर्न व्यावहारिक सीप हासिल गर्नुहुनेछ।',
  },
];

export interface AudienceGroup {
  id: LearnerGroupId;
  nepaliName: string;
  englishName: string;
  summary: string;
  practicalExample: string;
  recommendedLevel: LevelId;
}

export const AUDIENCE_GROUPS: AudienceGroup[] = [
  {
    id: 'students',
    nepaliName: 'विद्यार्थी र किशोरकिशोरी',
    englishName: 'Students',
    summary: 'कठिन विषय सरल रूपमा बुझ्न, नोट्स व्यवस्थित गर्न र भविष्यका डिजिटल सीप सिक्न।',
    practicalExample: 'विज्ञान वा गणितका अवधारणा अभ्यास प्रश्नमार्फत बुझ्ने र प्रोजेक्ट विचार तयार पार्ने।',
    recommendedLevel: 'basic',
  },
  {
    id: 'teachers',
    nepaliName: 'शिक्षक र प्रशिक्षक',
    englishName: 'Teachers',
    summary: 'NotebookLM, RAG, पाठ योजना, स्लाइड, प्रश्न बैंक र शिक्षण सामग्री प्रभावकारी रूपमा तयार गर्न।',
    practicalExample: 'नेपाली र अङ्ग्रेजीमा पाठ्यक्रममा आधारित पाठ योजना, क्विज र प्रस्तुतीकरण सामग्री निर्माण गरी कक्षाअघि समीक्षा गर्ने।',
    recommendedLevel: 'advanced',
  },
  {
    id: 'entrepreneurs',
    nepaliName: 'महिला र उद्यमी',
    englishName: 'Women & Entrepreneurs',
    summary: 'घरबाटै वा स्थानीय व्यवसाय प्रवर्द्धन, हिसाबकिताब र ग्राहक संवाद सहज बनाउन।',
    practicalExample: 'सामाजिक सञ्जालका पोस्ट, उत्पादन विवरण र व्यवसायिक योजना स्पष्ट भाषामा तयार पार्ने।',
    recommendedLevel: 'basic',
  },
  {
    id: 'professionals',
    nepaliName: 'व्यवसायी र पेशाकर्मी',
    englishName: 'Professionals',
    summary: 'कार्यालयको प्रतिवेदन, इमेल, डेटा विश्लेषण र कार्यप्रवाहलाई छिटो र गुणस्तरीय बनाउन।',
    practicalExample: 'बैठकको सारांश, प्रस्तावना मस्यौदा र स्वचालित कार्यतालिका निर्माण गर्ने अभ्यास।',
    recommendedLevel: 'intermediate',
  },
  {
    id: 'community',
    nepaliName: 'समुदायका सदस्यहरू',
    englishName: 'Community Members',
    summary: 'प्रविधिको डर हटाई दैनिक सूचना, सेवा र डिजिटल सुरक्षालाई आत्मविश्वासका साथ बुझ्न।',
    practicalExample: 'दैनिक जानकारी खोज्न, अनलाइन ठगीबाट जोगिन र परिवारमा सुरक्षित डिजिटल अभ्यास सिकाउन।',
    recommendedLevel: 'basic',
  },
];

export interface LearningMethodStep {
  id: MethodStepId;
  order: string;
  englishLabel: string;
  nepaliLabel: string;
  description: string;
  modeDetail: string;
}

export const LEARNING_METHOD_STEPS: LearningMethodStep[] = [
  {
    id: 'learn',
    order: '०१',
    englishLabel: 'Learn',
    nepaliLabel: 'सिक्नुहोस्',
    description: 'सरल नेपाली भाषामा मूल अवधारणा, शब्दार्थ र वास्तविक उदाहरण बुझ्नुहोस्।',
    modeDetail: 'Online पाठ र निर्देशित अध्ययन पुस्तिका',
  },
  {
    id: 'watch',
    order: '०२',
    englishLabel: 'Watch',
    nepaliLabel: 'हेर्नुहोस्',
    description: 'प्रशिक्षकले प्रत्यक्ष रूपमा AI Tool चलाएर देखाएको चरणबद्ध प्रदर्शन अवलोकन गर्नुहोस्।',
    modeDetail: 'व्यावहारिक डेमो भिडियो र प्रत्यक्ष सत्र',
  },
  {
    id: 'practice',
    order: '०३',
    englishLabel: 'Practice',
    nepaliLabel: 'अभ्यास गर्नुहोस्',
    description: 'आफ्नै विषय वा कामसँग मिल्ने Prompt र कार्यपत्रमा हातले अभ्यास गर्नुहोस्।',
    modeDetail: 'Online अभ्यास र Offline कार्यशाला सहयोग',
  },
  {
    id: 'test',
    order: '०४',
    englishLabel: 'Test',
    nepaliLabel: 'परीक्षण गर्नुहोस्',
    description: 'छोटो मूल्याङ्कन र परिस्थितिगत प्रश्नमार्फत आफ्नो बुझाइ जाँच गर्नुहोस्।',
    modeDetail: 'स्व-मूल्याङ्कन र प्रशिक्षक प्रतिक्रिया',
  },
  {
    id: 'apply',
    order: '०५',
    englishLabel: 'Apply',
    nepaliLabel: 'प्रयोग गर्नुहोस्',
    description: 'आफ्नो अध्ययन, कक्षा, व्यवसाय वा समुदायमा सिकेको सीपलाई वास्तविक रूपमा लागू गर्नुहोस्।',
    modeDetail: 'वास्तविक जीवनको प्रोजेक्ट र निरन्तर मार्गदर्शन',
  },
];

export interface WhyPillar {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  featured?: boolean;
}

export const WHY_AI_SIKAU_PILLARS: WhyPillar[] = [
  {
    id: 'nepali-explanations',
    title: 'सरल नेपाली भाषामा व्याख्या',
    subtitle: 'Simple Nepali Explanations',
    description:
      'जटिल प्राविधिक शब्दहरूलाई पनि दैनिक जीवनका उदाहरणसहित सहज नेपालीमा बुझाइन्छ, ताकि भाषा कहिल्यै सिकाइको बाधा नबनोस्।',
    featured: true,
  },
  {
    id: 'practical-demos',
    title: 'व्यावहारिक प्रदर्शन',
    subtitle: 'Practical Demonstrations',
    description: 'सिद्धान्तमा मात्र सीमित नरही प्रत्येक पाठमा वास्तविक AI उपकरण चलाएर देखाइन्छ।',
  },
  {
    id: 'real-life',
    title: 'वास्तविक जीवनमा उपयोग',
    subtitle: 'Real-Life Applications',
    description: 'अध्ययन, शिक्षण, साना व्यवसाय र कार्यालयीय काममा तुरुन्तै प्रयोग गर्न सकिने सीपमा जोड दिइन्छ।',
  },
  {
    id: 'responsible-ai',
    title: 'जिम्मेवार AI सिकाइ',
    subtitle: 'Responsible AI Learning',
    description: 'तथ्य जाँच, डेटा गोपनीयता, प्रतिलिपि अधिकार र नैतिक प्रयोगलाई प्रत्येक तहमा प्राथमिकता दिइन्छ।',
  },
  {
    id: 'beginner-friendly',
    title: 'सुरुवाती मैत्री दृष्टिकोण',
    subtitle: 'Beginner-Friendly Approach',
    description: 'कोडिङ वा प्राविधिक पृष्ठभूमि नभएका जोकोहीले पनि डर नमानी पहिलो पाइलाबाटै सुरु गर्न सक्छन्।',
  },
  {
    id: 'hybrid-learning',
    title: 'Online + Offline सिकाइ',
    subtitle: 'Blended Learning Experience',
    description:
      'घरमै बसेर Online डिजिटल सामग्रीबाट सिक्ने र स्थानीय विद्यालय, संस्था वा समुदायमा प्रत्यक्ष Offline कार्यशालामार्फत अभ्यास गर्ने संयोजन।',
    featured: true,
  },
];
